// Критерий T1: неверный файл ломает сборку. Каждый случай — настоящая `astro build` в копии проекта.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
// Внутри проекта, чтобы пакеты находились в его node_modules.
const sandbox = join(root, '.content-test');
const astroBin = join(root, 'node_modules/astro', JSON.parse(readFileSync(join(root, 'node_modules/astro/package.json'), 'utf8')).bin.astro);
const product = readFileSync(join(root, 'tests/fixtures/product.yaml'), 'utf8');

const clean = () => rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });

function swap(source, from, to) {
  assert.ok(source.includes(from), `в образце нет «${from}»`);
  return source.replace(from, to);
}

let counter = 0;
async function build(files) {
  const dir = join(sandbox, String(counter++));
  mkdirSync(dir, { recursive: true });
  for (const name of ['src', 'public', 'astro.config.mjs', 'tsconfig.json', 'package.json']) {
    cpSync(join(root, name), join(dir, name), { recursive: true });
  }
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    if (content === null) {
      rmSync(path);
    } else {
      mkdirSync(join(path, '..'), { recursive: true });
      writeFileSync(path, content);
    }
  }
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [astroBin, 'build'], {
      cwd: dir,
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ASTRO_TELEMETRY_DISABLED: '1' },
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', fail);
    child.on('close', (code) => done({ code, output }));
  });
}

const PRODUCT = 'src/content/products/test-product.yaml';
const CONTACTS = 'src/content/contacts/main.yaml';
const CATEGORY = 'src/content/categories/grunty.yaml';
const contacts = readFileSync(join(root, CONTACTS), 'utf8');
const phone = (number, main) => `  - { department: "Тест", number: "${number}", main: ${main} }\n`;
const withPhones = (...phones) => swap(contacts, 'phones: []', `phones:\n${phones.join('')}`);

const valid = {
  'без правок': {},
  'с образцом продукта': { [PRODUCT]: product },
  'со ссылкой на существующий продукт': {
    [PRODUCT]: swap(product, 'nextCoats: []', 'nextCoats: [other]'),
    'src/content/products/other.yaml': swap(product, 'slug: test-product', 'slug: other'),
  },
  'с документом и датой без кавычек': {
    [PRODUCT]: swap(
      product,
      'documents: []',
      'documents:\n  - { type: TDS, file: "tds.pdf", version: "", date: 2024-01-31 }',
    ),
    'public/documents/tds.pdf': '%PDF',
  },
  'с одним главным телефоном': { [CONTACTS]: withPhones(phone('+375000000000', true), phone('+375000000001', false)) },
  'с УНП из 9 цифр': { [CONTACTS]: swap(contacts, 'unp: ""', 'unp: "000000000"') },
};

const invalid = {
  'неизвестное поле': [{ [PRODUCT]: `${product}extra: "1"\n` }, /extra/],
  'нет обязательного поля': [{ [PRODUCT]: swap(product, 'storage: ""\n', '') }, /storage/],
  'пустое название': [{ [PRODUCT]: swap(product, '"Тестовый продукт"', '""') }, /не может быть пустым/],
  'название из пробелов': [{ [PRODUCT]: swap(product, '"Тестовый продукт"', '"  "') }, /не может быть пустым/],
  'число вместо строки': [{ [PRODUCT]: swap(product, 'value: "1.10"', 'value: 1.10') }, /Нужна строка в кавычках/],
  'поле без значения': [{ [PRODUCT]: swap(product, 'summary: ""', 'summary: # TODO') }, /Нужна строка в кавычках/],
  'TODO в значении': [{ [PRODUCT]: swap(product, 'summary: ""', 'summary: "TODO"') }, /TODO пишите в комментарии/],
  'неизвестное число компонентов': [{ [PRODUCT]: swap(product, 'components: 1K', 'components: 3K') }, /components/],
  'неизвестная категория': [{ [PRODUCT]: swap(product, 'category: grunty', 'category: kraski') }, /category/],
  'NEOZRC в чужой категории': [{ [PRODUCT]: swap(product, 'INDOCOAT', 'NEOZRC') }, /только вместе/],
  'slug не совпадает с файлом': [{ [PRODUCT]: swap(product, 'slug: test-product', 'slug: other') }, /не совпадает/],
  'кириллица в имени файла': [{ 'src/content/products/тест.yaml': product }, /имя файла/],
  'файл .yml': [{ 'src/content/products/test-product.yml': product }, /имя файла/],
  'битая ссылка nextCoats': [{ [PRODUCT]: swap(product, 'nextCoats: []', 'nextCoats: [missing]') }, /несуществующий продукт «missing»/],
  'нет картинки': [{ [PRODUCT]: swap(product, 'images: []', 'images: [{ file: "./missing.jpg", alt: "Тест" }]') }, /missing\.jpg/],
  'нет PDF': [{ [PRODUCT]: swap(product, 'documents: []', 'documents: [{ type: TDS, file: "missing.pdf", version: "", date: "" }]') }, /Файла нет/],
  'ссылка на Drive вместо PDF': [{ [PRODUCT]: swap(product, 'documents: []', 'documents: [{ type: TDS, file: "https://drive.google.com/x.pdf", version: "", date: "" }]') }, /без пути/],
  'дата не ISO': [
    {
      [PRODUCT]: swap(product, 'documents: []', 'documents: [{ type: TDS, file: "tds.pdf", version: "", date: "01.02.2024" }]'),
      'public/documents/tds.pdf': '%PDF',
    },
    /ГГГГ-ММ-ДД/,
  ],
  'синтаксис YAML продукта': [{ [PRODUCT]: 'slug: "test-product\n' }, /test-product/],
  'пустой файл продукта': [{ [PRODUCT]: '' }, /test-product/],
  'синтаксис YAML категории': [{ [CATEGORY]: 'name: "Грунты\n' }, /grunty/],
  'удалена категория': [{ [CATEGORY]: null }, /categories: ожидаются/],
  'лишняя категория': [{ 'src/content/categories/other.yaml': readFileSync(join(root, CATEGORY), 'utf8') }, /categories: ожидаются/],
  'удалены контакты': [{ [CONTACTS]: null }, /нужен один файл main\.yaml/],
  'второй файл контактов': [{ 'src/content/contacts/second.yaml': contacts }, /нужен один файл main\.yaml/],
  'телефон в неверном формате': [{ [CONTACTS]: withPhones(phone('+375-00-000-00-00', true)) }, /\+375XXXXXXXXX/],
  'два главных телефона': [{ [CONTACTS]: withPhones(phone('+375000000000', true), phone('+375000000001', true)) }, /Ровно у одного/],
  'УНП не из 9 цифр': [{ [CONTACTS]: swap(contacts, 'unp: ""', 'unp: "12345"') }, /9 цифр/],
  'сертификат без владельца': [
    {
      'src/content/documents/test.yaml': 'type: certificate\ntitle: "Тест"\nfile: "test.pdf"\nversion: ""\ndate: ""\n',
      'public/documents/test.pdf': '%PDF',
    },
    /issuedTo/,
  ],
};

before(clean);
after(clean);

describe('верный контент собирается', { concurrency: 4 }, () => {
  for (const [name, files] of Object.entries(valid)) {
    test(name, async () => {
      const { code, output } = await build(files);
      assert.equal(code, 0, output);
    });
  }
});

describe('неверный контент ломает сборку', { concurrency: 4 }, () => {
  for (const [name, [files, message]] of Object.entries(invalid)) {
    test(name, async () => {
      const { code, output } = await build(files);
      assert.notEqual(code, 0, `сборка прошла:\n${output}`);
      assert.match(output, message);
    });
  }
});

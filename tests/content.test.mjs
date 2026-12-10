// Критерий T1: неверный файл ломает сборку. Каждый случай — настоящая `astro build` в копии проекта.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createSandbox, root } from './helpers.mjs';

const { build, clean } = createSandbox('content');
const product = readFileSync(join(root, 'tests/fixtures/product.yaml'), 'utf8');

function swap(source, from, to) {
  assert.ok(source.includes(from), `в образце нет «${from}»`);
  return source.replace(from, to);
}

const PRODUCT = 'src/content/products/test-product.yaml';
const CONTACTS = 'src/content/contacts/main.yaml';
const CATEGORY = 'src/content/categories/grunty.yaml';
const contacts = readFileSync(join(root, 'tests/fixtures/contacts.yaml'), 'utf8');
const phone = (number, main) => `  - { department: "Тест", number: "${number}", main: ${main} }\n`;
const withPhones = (...phones) => swap(contacts, 'phones: []', `phones:\n${phones.join('')}`);

const png = readFileSync(join(root, 'tests/fixtures/pixel.png'));
// Без места на сайте: настоящий ролик в том же месте сломал бы сборку не по той причине.
const videoCase = (src, captions, placement = '', name = 'test') => ({
  'src/content/videos/t.png': png,
  [`src/content/videos/${name}.yaml`]: `title: "Т"\nsrc: "${src}"\nposter: "./t.png"\ncaptions: "${captions}"\nowner: "ЧП «Неофарб»"\nplacement: [${placement}]\nconsent: true\n`,
  'public/videos/t.mp4': 'mp4',
  'public/videos/t.vtt': 'WEBVTT',
});
const home = readFileSync(join(root, 'src/content/pages/home.yaml'), 'utf8');
const heroCase = (bytes, poster) => ({
  'src/content/pages/t.png': png,
  'src/content/pages/home.yaml': home
    .replace(/^images: .*$/m, poster ? 'images: [{ file: "./t.png", alt: "Т" }]' : 'images: []')
    .replace(/^heroVideo: .*$/m, 'heroVideo: "/videos/hero.mp4"'),
  'public/videos/hero.mp4': Buffer.alloc(bytes),
});

const valid = {
  'без правок': {},
  'с образцом продукта': { [PRODUCT]: product },
  'со ссылкой на существующий продукт': {
    [PRODUCT]: swap(product, 'nextCoats: []', 'nextCoats: [{ name: "Другой", product: other }, { name: "Не из каталога" }]'),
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
  'с видео по https': videoCase('https://example.com/embed/1', ''),
  'с видео и субтитрами': videoCase('/videos/t.mp4', '/videos/t.vtt'),
  'с петлёй ровно 3 МБ': heroCase(3 * 1024 * 1024, true),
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
  'битая ссылка nextCoats': [{ [PRODUCT]: swap(product, 'nextCoats: []', 'nextCoats: [{ name: "Нет", product: missing }]') }, /несуществующий продукт «missing»/],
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
  'кейс без согласия клиента': [
    { 'src/content/cases/test.yaml': 'title: "Т"\nclient: "Т"\ntask: "Т"\nsystem: "Т"\nimages: []\nconsent: false\n' },
    /письменного согласия/,
  ],
  'видео без разрешения': [
    {
      'src/content/videos/t.png': readFileSync(join(root, 'tests/fixtures/pixel.png')),
      'src/content/videos/test.yaml':
        'title: "Т"\nsrc: "/t.mp4"\nposter: "./t.png"\ncaptions: "/videos/t.vtt"\nowner: "ООО «ЭКОПОЛ»"\nplacement: [about]\nconsent: false\n'.replace('/t.mp4', '/videos/t.mp4'),
      'public/videos/t.mp4': 'mp4',
      'public/videos/t.vtt': 'WEBVTT',
    },
    /письменного согласия/,
  ],
  'видео без субтитров': [videoCase('/videos/t.mp4', ''), /должны быть субтитры/],
  'нет файла видео': [videoCase('/videos/missing.mp4', ''), /Файла нет в public\/videos/],
  'нет файла субтитров': [videoCase('/videos/t.mp4', '/videos/missing.vtt'), /captions/],
  'видео с Google Drive': [videoCase('https://drive.google.com/file/d/x/preview', ''), /не Google Drive/],
  'видео по http': [videoCase('http://example.com/embed', ''), /https-адрес/],
  'фирма-партнёр без согласия': [
    { 'src/content/pages/home.yaml': home.replace(/^ {2}companies: .*$/m, '  companies: [{ name: "Т", images: [], consent: false }]') },
    /письменного согласия/,
  ],
  'два ролика в одном месте': [
    { ...videoCase('https://example.com/embed/1', '', 'neozrc'), ...videoCase('https://example.com/embed/2', '', 'neozrc', 'second') },
    /в одном месте — один ролик/,
  ],
  'петля тяжелее 3 МБ': [heroCase(3 * 1024 * 1024 + 1, true), /не тяжелее 3 МБ/],
  'петля без постера': [heroCase(10, false), /должен быть постер/],
  'битая ссылка на видео продукта': [
    { [PRODUCT]: swap(product, 'videos: []', 'videos: [missing]') },
    /несуществующий ролик «missing»/,
  ],
  'сравнение ссылается на несуществующий показатель': [
    {
      'src/content/pages/neozrc.yaml': swap(
        readFileSync(join(root, 'src/content/pages/neozrc.yaml'), 'utf8'),
        'neozrc-ac: "Адгезия покрытия',
        'neozrc-ac: "Выдуманная адгезия',
      ),
    },
    /в neozrc-ac нет показателя/,
  ],
  'удалена страница': [{ 'src/content/pages/about.yaml': null }, /нет файла about\.yaml/],
  'неизвестное поле страницы': [
    { 'src/content/pages/about.yaml': `${readFileSync(join(root, 'src/content/pages/about.yaml'), 'utf8')}extra: 1\n` },
    /extra/,
  ],
  'удалена политика': [{ 'src/content/legal/privacy.md': null }, /нет файла privacy\.md/],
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

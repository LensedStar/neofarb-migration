// Критерии T4 и T5 на боевой сборке: страницы, ссылки, блоки, отсутствие макетов и Google Drive.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createSandbox, root } from './helpers.mjs';

const products = readdirSync(join(root, 'src/content/products')).map((file) => {
  const source = readFileSync(join(root, 'src/content/products', file), 'utf8');
  const value = (key) => source.match(new RegExp(`^${key}: "?([^"#\n]*?)"?(?: #.*)?$`, 'm'))?.[1] ?? '';
  const slug = value('slug');
  const category = value('category');
  const url = category === 'neozrc' ? `/neozrc/${slug}/` : `/catalog/${category}/${slug}/`;
  return { slug, category, url, driveId: value('sourceDriveId') };
});

const mb = (count) => Buffer.alloc(count * 1024 * 1024);
const headings = (html) => [...html.matchAll(/<h([12])[^>]*>([^<]*)</g)].map((match) => match[2].trim());

describe('боевая сборка', () => {
  const sandbox = createSandbox('site');
  let dist = '';
  let files = [];
  const page = (url) => readFileSync(join(dist, url, 'index.html'), 'utf8');
  const main = (url) => page(url).match(/<main[^]*<\/main>/)[0];

  before(async () => {
    sandbox.clean();
    const result = await sandbox.build({}, { SITE_ENV: 'production' });
    assert.equal(result.code, 0, result.output);
    dist = result.dist;
    files = readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dist, join(entry.parentPath, entry.name)).replaceAll('\\', '/'));
  });
  after(sandbox.clean);

  test('инвентарь PRD: 21 позиция', () => assert.equal(products.length, 21));

  test('все страницы на месте', () => {
    const pages = ['', 'catalog/', 'neozrc/', 'documents/', 'about/', 'contacts/', 'privacy/'];
    for (const category of ['grunty', 'grunt-emali', 'emali', 'vspomogatelnye']) pages.push(`catalog/${category}/`);
    for (const { url } of products) pages.push(url.slice(1));
    for (const url of pages) assert.ok(existsSync(join(dist, url, 'index.html')), url);
    assert.ok(existsSync(join(dist, '404.html')));
  });

  test('каталог ведёт на каждый продукт одним кликом, HTML содержит весь список', () => {
    const html = page('/catalog/');
    for (const { url } of products) assert.ok(html.includes(`href="${url}"`), url);
  });

  test('страница категории ведёт на свои продукты', () => {
    for (const { url, slug } of products) assert.ok(page(url.replace(`${slug}/`, '')).includes(`href="${url}"`), url);
  });

  test('на каждой странице lang, один H1, canonical; title и description не повторяются', () => {
    const titles = new Set();
    const descriptions = new Set();
    const pages = files.filter((file) => file.endsWith('.html'));
    for (const file of pages) {
      const html = readFileSync(join(dist, file), 'utf8');
      assert.match(html, /<html lang="ru"/, file);
      assert.match(html, /<link rel="canonical" href="https:\/\/neofarb\.by\//, file);
      assert.equal(html.match(/<h1[ >]/g)?.length, 1, file);
      titles.add(html.match(/<title>([^<]+)<\/title>/)?.[1]);
      descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)?.[1]);
    }
    assert.ok(!titles.has(undefined) && !descriptions.has(undefined));
    assert.equal(titles.size, pages.length, 'title');
    assert.equal(descriptions.size, pages.length, 'description');
  });

  test('внутренние ссылки и якоря не битые', () => {
    const broken = [];
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      const html = readFileSync(join(dist, file), 'utf8');
      for (const [, href] of html.matchAll(/<a\s[^>]*href="([^"]*)"/g)) {
        if (/^(tel:|mailto:|https?:)/.test(href)) continue;
        const [path, hash] = href.split('#');
        const target = path === '' ? file : path.endsWith('/') ? `${path.slice(1)}index.html` : path.slice(1);
        const ok =
          files.includes(target) &&
          (!hash || readFileSync(join(dist, target), 'utf8').includes(`id="${hash}"`));
        if (!ok || href === '#') broken.push(`${file}: ${href}`);
      }
    }
    assert.deepEqual(broken, []);
  });

  test('в тексте нет следов пустых данных и TODO', () => {
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      const html = readFileSync(join(dist, file), 'utf8');
      assert.doesNotMatch(html, />\s*(?:0+|undefined|null|false|NaN|\[object Object\])\s*</, file);
      assert.doesNotMatch(html, /TODO/, file);
    }
  });

  test('пустые блоки не выводятся', () => {
    assert.deepEqual(headings(main('/catalog/emali/indolak-50/')), ['Индолак 50', 'Запросить КП']);
    // Нет кейсов и видео — нет заголовков над пустотой.
    assert.deepEqual(headings(main('/')), [
      'Промышленные покрытия для защиты металла',
      'Каталог',
      'NEOZRC: наши цинконаполненные составы',
      'Отрасли применения',
      'Как работаем',
      'Партнёр: завод ЭКОПОЛ',
      'Запросить КП',
    ]);
  });

  test('ISO ЭКОПОЛ не публикуем без разрешения', () => {
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      assert.doesNotMatch(readFileSync(join(dist, file), 'utf8'), /ISO\s*(9001|14001)/, file);
    }
  });

  test('нет ссылок на Google Drive и макетов', () => {
    for (const file of files.filter((name) => /\.(html|js|css|json|xml)$/.test(name))) {
      const content = readFileSync(join(dist, file), 'utf8');
      assert.ok(!content.includes('drive.google'), file);
      assert.ok(!content.includes('/ui/'), file);
      for (const { driveId } of products) assert.ok(!driveId || !content.includes(driveId), file);
    }
  });
});

describe('страницы с данными', () => {
  const sandbox = createSandbox('site-filled');
  const png = readFileSync(join(root, 'tests/fixtures/pixel.png'));
  let dist = '';
  const main = (url) => readFileSync(join(dist, url, 'index.html'), 'utf8').match(/<main[^]*<\/main>/)[0];
  const edit = (path, ...pairs) =>
    pairs.reduce((source, [from, to]) => {
      assert.match(source, from, path);
      return source.replace(from, to);
    }, readFileSync(join(root, path), 'utf8'));
  const specs = (value) => `specs: [{ name: "Тестовый показатель", value: "${value}", unit: "ед.", standard: "" }]`;
  const video = (placement) =>
    `title: "Тестовый ролик ${placement}"\nsrc: "/videos/test.mp4"\nposter: "./t.png"\ncaptions: "/videos/test.vtt"\nowner: "ООО «ЭКОПОЛ»"\nplacement: [${placement}]\nconsent: true\n`;

  before(async () => {
    sandbox.clean();
    const result = await sandbox.build(
      {
        'src/content/products/neozrc-ac.yaml': edit('src/content/products/neozrc-ac.yaml', [/^specs: .*$/m, specs('11')]),
        'src/content/products/neozrc-es.yaml': edit(
          'src/content/products/neozrc-es.yaml',
          [/^specs: .*$/m, specs('22')],
          [/^documents: .*$/m, 'documents: [{ type: TDS, file: "test.pdf", version: "1", date: "2000-01-31" }]'],
        ),
        'src/content/pages/neozrc.yaml': edit(
          'src/content/pages/neozrc.yaml',
          [/^coldGalvanizing: .*$/m, 'coldGalvanizing: "Тестовое определение"'],
          [/^systems: .*$/m, 'systems: [{ title: "Тестовая система", layers: ["Слой 1"] }]'],
          [/^limitations: .*$/m, 'limitations: ["Тестовое ограничение"]'],
        ),
        'src/content/products/indopur.yaml': edit('src/content/products/indopur.yaml', [/^videos: .*$/m, 'videos: [product]']),
        'src/content/pages/home.yaml': edit(
          'src/content/pages/home.yaml',
          [/^images: .*$/m, 'images: [{ file: "./t.png", alt: "Тестовый постер" }]'],
          [/^heroVideo: .*$/m, 'heroVideo: "/videos/hero.mp4"'],
        ),
        'src/content/pages/t.png': png,
        'src/content/pages/about.yaml': edit('src/content/pages/about.yaml', [
          /^team: .*$/m,
          'team: [{ name: "Тест", role: "Роль", images: [], consent: true }]',
        ]),
        'src/content/cases/test.yaml':
          'title: "Тестовый объект"\nclient: "Тест"\ntask: "Тест"\nsystem: "Тест"\nimages: []\nconsent: true\n',
        'src/content/videos/t.png': png,
        'src/content/videos/product.yaml': video('').replace('Тестовый ролик ', 'Ролик продукта'),
        'src/content/videos/home.yaml': video('home'),
        'src/content/videos/partner.yaml': video('partner'),
        'src/content/videos/neozrc.yaml': video('neozrc'),
        'src/content/videos/about.yaml': video('about'),
        'src/content/documents/iso.yaml':
          'type: certificate\ntitle: "Тестовый сертификат"\nissuedTo: "ООО «ЭКОПОЛ»"\nfile: "iso.pdf"\nversion: ""\ndate: ""\n',
        'src/content/documents/tu.yaml':
          'type: specification\ntitle: "Тестовые ТУ"\nissuedTo: "ЧП «Неофарб»"\nfile: "tu.pdf"\nversion: ""\ndate: ""\n',
        'src/content/legal/privacy.md': '---\ndate: "2000-01-31"\n---\n\n## Тестовый раздел\n\nТекст.\n',
        'public/documents/test.pdf': '%PDF',
        'public/documents/iso.pdf': '%PDF',
        'public/documents/tu.pdf': '%PDF',
        'public/videos/test.mp4': 'mp4',
        'public/videos/test.vtt': 'WEBVTT',
        'public/videos/hero.mp4': mb(3),
      },
      { SITE_ENV: 'production' },
    );
    assert.equal(result.code, 0, result.output);
    dist = result.dist;
  });
  after(sandbox.clean);

  test('главная показывает кейсы, видео и сравнение NEOZRC', () => {
    const html = main('/');
    for (const text of ['Кейсы и клиенты', 'Тестовый объект', 'О нас на видео', 'Тестовый показатель', 'Видео: ООО «ЭКОПОЛ»']) {
      assert.ok(html.includes(text), text);
    }
  });

  test('NEOZRC показывает все блоки', () => {
    assert.deepEqual(headings(main('/neozrc/')), [
      'NEOZRC',
      'Что такое холодное цинкование',
      'Составы и сравнение',
      'Примеры систем',
      'Видео',
      'Ограничения применения',
      'Документы',
      'Запросить КП',
    ]);
  });

  test('о компании показывает команду, видео и блок ЭКОПОЛ', () => {
    assert.deepEqual(headings(main('/about/')), [
      'О компании',
      'История',
      'Своё производство',
      'Склад',
      'Команда',
      'Видео',
      'Документы',
      'Партнёр: завод ЭКОПОЛ',
      'Запросить КП',
    ]);
  });

  test('документы: список с размером, датой и владельцем', () => {
    const html = main('/documents/');
    for (const text of ['NEOZRC ES: Техническое описание (TDS)', '31.01.2000', '1 КБ', 'Выдан: ООО «ЭКОПОЛ»', '3 документа']) {
      assert.ok(html.includes(text), text);
    }
  });

  test('петля: постер, адрес файла и кнопка паузы, в HTML самого видео нет', () => {
    const html = main('/');
    assert.ok(html.includes('data-hero-video="/videos/hero.mp4"'));
    assert.ok(html.includes('alt="Тестовый постер"'));
    assert.ok(html.includes('Остановить видео'));
    assert.doesNotMatch(html, /<video/);
  });

  test('видео продукта выводится на его странице и не выводится на других', () => {
    assert.ok(main('/catalog/emali/indopur/').includes('Ролик продукта'));
    assert.ok(!main('/catalog/emali/indopur-hs/').includes('Ролик продукта'));
    assert.ok(!main('/').includes('Ролик продукта'));
  });

  test('чужое видео подписано, плеера до клика нет', () => {
    const html = main('/about/');
    assert.ok(html.includes('Видео: ООО «ЭКОПОЛ»'));
    assert.doesNotMatch(html, /<(video|iframe)/);
  });

  test('политика выводит текст юриста', () => {
    const html = main('/privacy/');
    assert.ok(html.includes('Тестовый раздел') && html.includes('31.01.2000') && !html.includes('готовится'));
  });
});

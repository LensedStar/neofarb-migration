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
// Текст страницы без тегов: FactStrip оборачивает каждое слово значения в <span>.
const plain = (html) => html.replace(/<[^>]+>/g, '');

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

  test('на каждой странице lang, один H1, canonical, Open Graph; title и description не повторяются', () => {
    const titles = new Set();
    const descriptions = new Set();
    const pages = files.filter((file) => file.endsWith('.html'));
    for (const file of pages) {
      const html = readFileSync(join(dist, file), 'utf8');
      assert.match(html, /<html lang="ru"/, file);
      if (file === '404.html') {
        assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
        assert.doesNotMatch(html, /rel="canonical"/);
      } else {
        const url = `https://neofarb.by/${file.replace(/index\.html$/, '')}`;
        assert.ok(html.includes(`<link rel="canonical" href="${url}">`), file);
        assert.ok(html.includes(`<meta property="og:url" content="${url}">`), file);
        assert.doesNotMatch(html, /name="robots"/, file);
      }
      for (const name of ['og:title', 'og:description', 'og:type', 'og:locale']) {
        assert.match(html, new RegExp(`<meta property="${name}" content="[^"]+"`), file);
      }
      assert.equal(html.match(/<h1[ >]/g)?.length, 1, file);
      titles.add(html.match(/<title>([^<]+)<\/title>/)?.[1]);
      descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)?.[1]);
    }
    assert.ok(!titles.has(undefined) && !descriptions.has(undefined));
    assert.equal(titles.size, pages.length, 'title');
    assert.equal(descriptions.size, pages.length, 'description');
  });

  test('sitemap.xml перечисляет все страницы сборки, robots.txt ссылается на него', () => {
    const listed = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)</g)].map(([, url]) => url);
    const built = files
      .filter((file) => file.endsWith('index.html'))
      .map((file) => `https://neofarb.by/${file.replace(/index\.html$/, '')}`);
    assert.deepEqual([...listed].sort(), [...built].sort());
    const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
    assert.match(robots, /^Sitemap: https:\/\/neofarb\.by\/sitemap\.xml$/m);
    assert.doesNotMatch(robots, /Disallow/);
  });

  test('JSON-LD: верный JSON, нужные типы, без цен и рейтингов', () => {
    const schemas = (html) =>
      [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(([, json]) => JSON.parse(json));
    assert.deepEqual(schemas(page('/')).map((item) => item['@type']), ['Organization']);
    for (const { url } of products) {
      const found = schemas(page(url));
      assert.deepEqual(found.map((item) => item['@type']).sort(), ['BreadcrumbList', 'Product'], url);
      const { itemListElement } = found.find((item) => item['@type'] === 'BreadcrumbList');
      assert.equal(itemListElement.at(-1).item, `https://neofarb.by${url}`);
    }
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      const html = readFileSync(join(dist, file), 'utf8');
      assert.doesNotMatch(JSON.stringify(schemas(html)), /offers|price|aggregateRating|review/i, file);
    }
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
      // В ячейках таблиц 0 — настоящее значение из TDS.
      const noCells = html.replace(/<td[^>]*>[^<]*<\/td>/g, '');
      assert.doesNotMatch(noCells, />\s*(?:0+|undefined|null|false|NaN|\[object Object\])\s*</, file);
      assert.doesNotMatch(html, /TODO/, file);
    }
  });

  test('пустые блоки не выводятся', () => {
    assert.deepEqual(headings(main('/catalog/emali/indolak-50/')), ['Индолак 50', 'Запросить КП']);
    // Нет кейсов и видео — нет заголовков над пустотой.
    assert.deepEqual(headings(main('/')), [
      'Промышленные покрытия для защиты металла',
      'Поставляем покрытия для промышленности — от грунта до финишной эмали',
      'О нас',
      'NEOZRC: наши цинконаполненные составы',
      'Отрасли применения',
      'Как работаем',
      'Партнёр: завод ЭКОПОЛ',
      'Наши партнёры',
      'Запросить КП',
    ]);
  });

  test('TDS: у каждого продукта, кроме Индолак 50, есть PDF на своём домене', () => {
    for (const { slug, url } of products) {
      const links = [...main(url).matchAll(/href="(\/documents\/[^"]+\.pdf)"/g)].map((match) => match[1]);
      if (slug === 'indolak-50') assert.deepEqual(links, []);
      else assert.ok(links.length > 0 && links.every((link) => files.includes(link.slice(1))), url);
    }
  });

  test('значения TDS доходят до страницы', () => {
    const html = main('/catalog/grunty/epiprimer-hs/');
    for (const text of ['72±5', 'Отвердитель №012', '8,3 м²/литр', '0,011-0,015 дюйм', 'До монтажной твёрдости', '5-6 часов', 'Жизнеспособность композиции при 20°C: 8 часов', 'канистра 2,5 кг']) {
      assert.ok(html.includes(text), text);
    }
    assert.ok(html.includes('href="/catalog/emali/indopur/"'));
  });

  test('лист чужого бренда Reoflex не опубликован', () => {
    assert.ok(!files.includes('documents/indocleaner-tds.pdf'));
    assert.doesNotMatch(main('/catalog/vspomogatelnye/indocleaner/'), /Reoflex/i);
  });

  test('сравнение NEOZRC собрано из показателей трёх составов', () => {
    const html = main('/neozrc/');
    for (const text of ['2,0-2,5', '2,5-2,7', '1,2 – 1,5', 'до 400°С']) assert.ok(html.includes(text), text);
  });

  test('заглушек фото и видео в боевой сборке нет', () => {
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      assert.doesNotMatch(readFileSync(join(dist, file), 'utf8'), /data-placeholder/, file);
    }
  });

  test('движение только внутри prefers-reduced-motion: no-preference', () => {
    const css = files
      .filter((name) => name.endsWith('.css'))
      .map((name) => readFileSync(join(dist, name), 'utf8'))
      .join('\n')
      .replace(/\/\*[^]*?\*\//g, '');
    const marker = /@media screen and \(prefers-reduced-motion: ?no-preference\) ?\{/g;
    let rest = '';
    let from = 0;
    for (let match = marker.exec(css); match; match = marker.exec(css)) {
      rest += css.slice(from, match.index);
      let depth = 1;
      let end = match.index + match[0].length;
      for (; depth > 0; end += 1) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
      from = end;
      marker.lastIndex = end;
    }
    rest += css.slice(from);
    assert.ok(from > 0, 'motion.css не попал в сборку');
    assert.doesNotMatch(rest, /@keyframes|[;{\s](?:animation|transition)(?:-[a-z]+)?:/);
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      const inline = [...readFileSync(join(dist, file), 'utf8').matchAll(/<style[^>]*>([^]*?)<\/style>/g)].map(([, text]) => text).join('');
      assert.doesNotMatch(inline, /@keyframes|[;{\s](?:animation|transition)(?:-[a-z]+)?:/, file);
    }
  });

  test('ISO ЭКОПОЛ не публикуем без разрешения', () => {
    for (const file of files.filter((name) => name.endsWith('.html'))) {
      assert.doesNotMatch(plain(readFileSync(join(dist, file), 'utf8')), /ISO\s*(9001|14001)/, file);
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

describe('превью', () => {
  const sandbox = createSandbox('preview');
  let dist = '';
  before(async () => {
    sandbox.clean();
    const result = await sandbox.build({}, { SITE_ENV: 'preview' });
    assert.equal(result.code, 0, result.output);
    dist = result.dist;
  });
  after(sandbox.clean);

  test('у каждого продукта четыре заглушки фото, страницы закрыты от индексации', () => {
    for (const { url } of products) {
      const html = readFileSync(join(dist, url, 'index.html'), 'utf8');
      assert.equal(html.match(/data-placeholder/g)?.length, 4, url);
      assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    }
  });

  // В боевой сборке их не пропустит тест «ISO ЭКОПОЛ не публикуем без разрешения».
  test('факты ЭКОПОЛ без разрешения видны на превью, с подписью', () => {
    for (const url of ['/', '/about/']) {
      const html = plain(readFileSync(join(dist, url, 'index.html'), 'utf8'));
      for (const text of ['ISO 9001', 'ISO 14001', 'Данные завода ЭКОПОЛ']) assert.ok(html.includes(text), `${url}: ${text}`);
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
  const video = (placement) =>
    `title: "Тестовый ролик ${placement}"\nsrc: "/videos/test.mp4"\nposter: "./t.png"\ncaptions: "/videos/test.vtt"\nowner: "ООО «ЭКОПОЛ»"\nplacement: [${placement}]\nconsent: true\n`;
  // В одном месте — один ролик, поэтому настоящие ролики снимаем с мест, иначе тестовые с ними столкнутся.
  const realVideos = Object.fromEntries(
    readdirSync(join(root, 'src/content/videos'))
      .filter((file) => file.endsWith('.yaml'))
      .map((file) => [`src/content/videos/${file}`, edit(`src/content/videos/${file}`, [/^placement: .*$/m, 'placement: []'])]),
  );

  before(async () => {
    sandbox.clean();
    const result = await sandbox.build(
      {
        'src/content/products/indolak-50.yaml': edit('src/content/products/indolak-50.yaml', [
          /^documents: .*$/m,
          'documents: [{ type: TDS, file: "test.pdf", version: "1", date: "2000-01-31" }]',
        ]),
        'src/content/pages/neozrc.yaml': edit(
          'src/content/pages/neozrc.yaml',
          [/^coldGalvanizing: .*$/m, 'coldGalvanizing: "Тестовое определение"'],
        ),
        'src/content/products/indopur.yaml': edit(
          'src/content/products/indopur.yaml',
          [/^videos: .*$/m, 'videos: [product]'],
          [/^summary: .*$/m, 'summary: "Тест </script><b>разметки</b>"'],
        ),
        'src/content/pages/home.yaml': edit(
          'src/content/pages/home.yaml',
          [/^images: .*$/m, 'images: [{ file: "./t.png", alt: "Тестовый постер" }]'],
          [/^heroVideo: .*$/m, 'heroVideo: "/videos/hero.mp4"'],
          [/^heroCaption: .*$/m, 'heroCaption: "Тестовая подпись петли"'],
          [/^ {2}companies: .*$/m, '  companies: [{ name: "Тестовая фирма", images: [], consent: true }]'],
        ),
        'src/content/pages/t.png': png,
        'src/content/pages/about.yaml': edit('src/content/pages/about.yaml', [
          /^team: .*$/m,
          'team: [{ name: "Тест", role: "Роль", images: [], consent: true }]',
        ]),
        'src/content/cases/test.yaml':
          'title: "Тестовый объект"\nclient: "Тест"\ntask: "Тест"\nsystem: "Тест"\nimages: []\nconsent: true\n',
        ...realVideos,
        'src/content/videos/t.png': png,
        'src/content/videos/product.yaml': video('').replace('Тестовый ролик ', 'Ролик продукта'),
        'src/content/videos/home-partner.yaml': video('home-partner'),
        'src/content/videos/about-partner.yaml': video('about-partner'),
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
    for (const text of ['Кейсы и клиенты', 'Тестовый объект', 'Наши партнёры', 'Тестовая фирма','Плотность, г/см³', 'Видео: ООО «ЭКОПОЛ»']) {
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
    for (const text of ['Индолак 50: Техническое описание (TDS)', '31.01.2000', '1 КБ', 'Выдан: ООО «ЭКОПОЛ»', '23 документа']) {
      assert.ok(html.includes(text), text);
    }
  });

  test('петля: постер, подпись, адрес файла и кнопка паузы, в HTML самого видео нет', () => {
    const html = main('/');
    assert.ok(html.includes('data-hero-video="/videos/hero.mp4"'));
    assert.ok(html.includes('alt="Тестовый постер"'));
    assert.match(html, /<figcaption[^>]*>Тестовая подпись петли<\/figcaption>/);
    assert.ok(html.includes('Остановить видео'));
    assert.doesNotMatch(html, /<video/);
  });

  test('блок ЭКОПОЛ на главной и в «О компании» показывает каждый свой ролик', () => {
    assert.ok(main('/').includes('Тестовый ролик home-partner'));
    assert.ok(!main('/').includes('Тестовый ролик about-partner'));
    assert.ok(main('/about/').includes('Тестовый ролик about-partner'));
    assert.ok(!main('/about/').includes('Тестовый ролик home-partner'));
  });

  test('видео продукта выводится в «Нанесении» и не выводится на других страницах', () => {
    const html = main('/catalog/emali/indopur/');
    const start = html.indexOf('>Нанесение<');
    const section = html.slice(start, html.indexOf('<h2', start));
    assert.ok(start > 0 && section.includes('Ролик продукта'), 'ролик внутри «Нанесения»');
    assert.ok(!headings(html).includes('Видео'), 'отдельного блока «Видео» нет');
    assert.ok(!main('/catalog/emali/indopur-hs/').includes('Ролик продукта'));
    assert.ok(!main('/').includes('Ролик продукта'));
  });

  test('текст из данных не ломает HTML и JSON-LD', () => {
    const html = readFileSync(join(dist, 'catalog/emali/indopur/index.html'), 'utf8');
    // В атрибутах в кавычках знак < безопасен, поэтому смотрим содержимое страницы.
    assert.doesNotMatch(main('/catalog/emali/indopur/'), /<b>разметки/);
    const product = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)]
      .map(([, json]) => JSON.parse(json))
      .find((item) => item['@type'] === 'Product');
    assert.equal(product.description, 'Тест </script><b>разметки</b>');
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

// Критерии T4: у каждого продукта своя страница, до неё 2 клика, ссылок на Google Drive нет.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { matches } from '../src/lib/catalog-filter.ts';
import { createSandbox, root } from './helpers.mjs';

const item = { name: 'Тестовый Чёрный HS', values: { components: ['2K'], base: ['А'], substrate: ['сталь', 'цинк'] } };
const found = (q, groups = {}) => matches(item, { q, groups });

describe('фильтр', () => {
  test('без условий подходит всё', () => assert.ok(found('')));
  test('поиск не различает регистр и ё', () => assert.ok(found('  ЧЕРНЫЙ ')));
  test('поиск по нескольким словам в любом порядке', () => assert.ok(found('hs тест')));
  test('поиск требует все слова', () => assert.ok(!found('hs другой')));
  test('внутри группы — «или»', () => assert.ok(found('', { substrate: ['цинк', 'алюминий'] })));
  test('между группами — «и»', () => {
    assert.ok(found('', { components: ['2K'], base: ['А'] }));
    assert.ok(!found('', { components: ['2K'], base: ['Б'] }));
  });
  test('нет данных — под выбранный фильтр не подходит', () => {
    assert.ok(!matches({ name: 'Тест', values: { base: [] } }, { q: '', groups: { base: ['А'] } }));
  });
});

describe('боевая сборка', () => {
  const sandbox = createSandbox('catalog');
  const products = readdirSync(join(root, 'src/content/products')).map((file) => {
    const source = readFileSync(join(root, 'src/content/products', file), 'utf8');
    const value = (key) => source.match(new RegExp(`^${key}: "?([^"#\n]*?)"?(?: #.*)?$`, 'm'))?.[1] ?? '';
    const slug = value('slug');
    const category = value('category');
    const url = category === 'neozrc' ? `/neozrc/${slug}/` : `/catalog/${category}/${slug}/`;
    return { slug, category, url, driveId: value('sourceDriveId') };
  });
  let dist = '';
  const page = (url) => readFileSync(join(dist, url, 'index.html'), 'utf8');

  before(async () => {
    sandbox.clean();
    const result = await sandbox.build({}, { SITE_ENV: 'production' });
    assert.equal(result.code, 0, result.output);
    dist = result.dist;
  });
  after(sandbox.clean);

  test('инвентарь PRD: 21 позиция', () => assert.equal(products.length, 21));

  test('у каждого продукта есть страница', () => {
    for (const { url } of products) assert.ok(existsSync(join(dist, url, 'index.html')), url);
  });

  test('каталог ведёт на каждый продукт одним кликом, HTML содержит весь список', () => {
    const html = page('/catalog/');
    for (const { url } of products) assert.ok(html.includes(`href="${url}"`), url);
  });

  test('страница категории ведёт на свои продукты', () => {
    for (const { url, slug } of products) assert.ok(page(url.replace(`${slug}/`, '')).includes(`href="${url}"`), url);
  });

  test('title, description и H1 на каждой странице, title не повторяется', () => {
    const titles = new Set();
    const urls = ['/catalog/', '/neozrc/', ...products.map(({ url }) => url)];
    for (const url of urls) {
      const html = page(url);
      titles.add(html.match(/<title>([^<]+)<\/title>/)?.[1]);
      assert.match(html, /<meta name="description" content="[^"]+"/, url);
      assert.equal(html.match(/<h1[ >]/g)?.length, 1, url);
    }
    assert.equal(titles.size, urls.length);
  });

  test('пустые блоки не выводятся', () => {
    const { url } = products.find(({ slug }) => slug === 'indolak-50');
    const main = page(url).match(/<main[^]*<\/main>/)[0];
    const headings = [...main.matchAll(/<h[123][^>]*>([^<]*)</g)].map((match) => match[1].trim());
    assert.deepEqual(headings, ['Индолак 50', 'Запросить КП']);
    assert.doesNotMatch(main, />\s*(?:0+|undefined|null|false|\[object Object\])\s*</);
  });

  test('нет ссылок на Google Drive и макетов', () => {
    for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(html|js|css|json|xml)$/.test(entry.name)) continue;
      const path = join(entry.parentPath, entry.name);
      const content = readFileSync(path, 'utf8');
      assert.ok(!content.includes('drive.google'), path);
      assert.ok(!content.includes('/ui/'), path);
      for (const { driveId } of products) assert.ok(!driveId || !content.includes(driveId), path);
    }
  });
});

import { getCollection } from 'astro:content';
import { CATEGORY_IDS } from './categories';

/**
 * Проверки между файлами. О битых ссылках reference() Astro только пишет в лог,
 * поэтому сборку останавливаем сами. Вызывается из BaseLayout.
 */
export async function assertContentIntegrity(): Promise<void> {
  const problems: string[] = [];

  const products = await getCollection('products');
  const slugs = new Set(products.map((product) => product.id));
  const videos = new Set((await getCollection('videos')).map((video) => video.id));
  for (const product of products) {
    for (const next of product.data.nextCoats) {
      if (next.product && !slugs.has(next.product.id)) {
        problems.push(
          `products/${product.id}.yaml: в nextCoats указан несуществующий продукт «${next.product.id}»`,
        );
      }
    }
    for (const video of product.data.videos) {
      if (!videos.has(video.id)) {
        problems.push(`products/${product.id}.yaml: в videos указан несуществующий ролик «${video.id}»`);
      }
    }
  }

  const categories = (await getCollection('categories')).map((category) => category.id).sort();
  const expected = [...CATEGORY_IDS].sort();
  if (categories.join() !== expected.join()) {
    problems.push(`categories: ожидаются файлы ${expected.join(', ')}, найдены ${categories.join(', ') || '—'}`);
  }

  const contacts = (await getCollection('contacts')).map((entry) => entry.id);
  if (contacts.join() !== 'main') {
    problems.push(`contacts: нужен один файл main.yaml, найдены ${contacts.join(', ') || '—'}`);
  }

  const pages = await getCollection('pages');
  const neozrc = pages.find((page) => page.id === 'neozrc')?.data;
  if (neozrc?.page === 'neozrc') {
    for (const row of neozrc.comparison) {
      for (const id of ['neozrc-ac', 'neozrc-es', 'neozrc-shine-ac'] as const) {
        const specs = products.find((product) => product.id === id)?.data.specs ?? [];
        if (row[id] && !specs.some((spec) => spec.name === row[id])) {
          problems.push(`pages/neozrc.yaml: в ${id} нет показателя «${row[id]}»`);
        }
      }
    }
  }
  for (const id of ['home', 'neozrc', 'about']) {
    if (pages.find((page) => page.id === id)?.data.page !== id) problems.push(`pages: нет файла ${id}.yaml с page: ${id}`);
  }
  if (!(await getCollection('legal')).some((entry) => entry.id === 'privacy')) problems.push('legal: нет файла privacy.md');

  if (problems.length > 0) throw new Error(`Ошибки в контенте:\n- ${problems.join('\n- ')}`);
}

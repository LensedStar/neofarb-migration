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
  for (const product of products) {
    for (const next of product.data.nextCoats) {
      if (!slugs.has(next.id)) {
        problems.push(`products/${product.id}.yaml: в nextCoats указан несуществующий продукт «${next.id}»`);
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

  if (problems.length > 0) throw new Error(`Ошибки в контенте:\n- ${problems.join('\n- ')}`);
}

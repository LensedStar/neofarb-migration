import { getCollection, type CollectionEntry } from 'astro:content';
import type { CategoryId } from './categories';
import type { CatalogItem } from './catalog-filter';
import type { FilterGroup } from './types';

export type Product = CollectionEntry<'products'>;
export type Category = CollectionEntry<'categories'>;

export function categoryUrl(id: string): string {
  return id === 'neozrc' ? '/neozrc/' : `/catalog/${id}/`;
}

export function productUrl(product: Product): string {
  return `${categoryUrl(product.data.category)}${product.id}/`;
}

export function tdsHref(product: Product): string | undefined {
  const tds = product.data.documents.find((document) => document.type === 'TDS');
  return tds && `/documents/${tds.file}`;
}

/** В данных 1K и 2K латиницей, на странице — кириллицей. */
export function componentsLabel(components: string): string {
  return components.replace('K', 'К');
}

export async function getCategories(): Promise<Category[]> {
  return (await getCollection('categories')).sort((a, b) => a.data.order - b.data.order);
}

/** Продукты по порядку категорий, внутри категории — по алфавиту. */
export async function getProducts(category?: CategoryId): Promise<Product[]> {
  const order = (await getCategories()).map((item) => item.id);
  const products = await getCollection('products', ({ data }) => !category || data.category === category);
  return products.sort(
    (a, b) =>
      order.indexOf(a.data.category) - order.indexOf(b.data.category) ||
      a.data.name.localeCompare(b.data.name, 'ru'),
  );
}

export function catalogItem({ data }: Product): CatalogItem {
  return {
    name: data.name,
    values: {
      category: [data.category],
      components: data.components ? [data.components] : [],
      base: data.base ? [data.base] : [],
      substrate: data.substrates,
    },
  };
}

/** Варианты фильтра берутся только из данных. Группа без вариантов на страницу не выводится. */
export function filterGroups(products: Product[], categories: Category[]): FilterGroup[] {
  const items = products.map(catalogItem);
  const options = (group: string, labels?: Map<string, string>) => {
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const value of new Set(item.values[group])) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const values = labels ? [...labels.keys()].filter((value) => counts.has(value)) : [...counts.keys()].sort((a, b) => a.localeCompare(b, 'ru'));
    return values.map((value) => ({ value, label: labels?.get(value) ?? value, count: counts.get(value) ?? 0 }));
  };

  return [
    {
      name: 'category',
      legend: 'Категория',
      options: options('category', new Map(categories.map((item) => [item.id, item.data.name]))),
    },
    {
      name: 'components',
      legend: 'Компоненты',
      options: options('components', new Map([['1K', '1К'], ['2K', '2К']])),
    },
    { name: 'base', legend: 'Основа', options: options('base') },
    { name: 'substrate', legend: 'Подложка', options: options('substrate') },
  ];
}

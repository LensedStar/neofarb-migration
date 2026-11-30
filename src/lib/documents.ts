import { statSync } from 'node:fs';
import { getCollection } from 'astro:content';
import { getProducts, type Product } from './catalog';
import { categoryPaint } from './paint';
import type { DocumentItem, FilterGroup } from './types';

const titles = {
  TDS: 'Техническое описание (TDS)',
  SDS: 'Паспорт безопасности',
  certificate: 'Сертификат',
  declaration: 'Декларация',
  specification: 'Технические условия',
};

const href = (file: string) => `/documents/${file}`;
const size = (file: string) => statSync(`public/documents/${file}`).size;

export function productDocuments(product: Product): DocumentItem[] {
  return product.data.documents.map((document) => ({
    title: titles[document.type],
    paint: categoryPaint(product.data.category),
    href: href(document.file),
    bytes: size(document.file),
    version: document.version,
    date: document.date,
    filter: { name: `${product.data.name} ${titles[document.type]}`, values: { type: [document.type] } },
  }));
}

export async function companyDocuments(issuedTo?: string): Promise<DocumentItem[]> {
  const documents = await getCollection('documents', ({ data }) => !issuedTo || data.issuedTo === issuedTo);
  return documents.map(({ data }) => ({
    title: data.title,
    href: href(data.file),
    bytes: size(data.file),
    version: data.version,
    date: data.date,
    issuedTo: data.issuedTo,
    filter: { name: `${data.title} ${data.issuedTo}`, values: { type: [data.type] } },
  }));
}

/** Документы компании, затем документы продуктов в порядке каталога. */
export async function allDocuments(): Promise<DocumentItem[]> {
  const products = (await getProducts()).flatMap((product) =>
    productDocuments(product).map((item) => ({ ...item, title: `${product.data.name}: ${item.title}` })),
  );
  return [...(await companyDocuments()), ...products];
}

export function documentGroups(documents: DocumentItem[]): FilterGroup[] {
  const types = documents.flatMap((item) => item.filter?.values.type ?? []);
  return [
    {
      name: 'type',
      legend: 'Тип документа',
      options: Object.entries(titles)
        .map(([value, label]) => ({ value, label, count: types.filter((type) => type === value).length }))
        .filter((option) => option.count > 0),
    },
  ];
}

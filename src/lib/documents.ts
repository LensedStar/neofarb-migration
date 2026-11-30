import { statSync } from 'node:fs';
import type { Product } from './catalog';
import type { DocumentItem } from './types';

const titles = {
  TDS: 'Техническое описание (TDS)',
  SDS: 'Паспорт безопасности',
  certificate: 'Сертификат',
};

export function productDocuments(product: Product): DocumentItem[] {
  return product.data.documents.map((document) => ({
    title: titles[document.type],
    href: `/documents/${document.file}`,
    bytes: statSync(`public/documents/${document.file}`).size,
    version: document.version,
    date: document.date,
  }));
}

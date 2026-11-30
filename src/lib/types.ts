import type { CollectionEntry } from 'astro:content';
import type { CatalogItem } from './catalog-filter';

export type Contacts = CollectionEntry<'contacts'>['data'];

export interface DocumentItem {
  title: string;
  href: string;
  bytes: number;
  version?: string;
  date?: Date | null;
  issuedTo?: string;
  /** Данные для поиска и фильтра. */
  filter?: CatalogItem;
}

export interface FilterGroup {
  name: string;
  legend: string;
  options: { value: string; label: string; count: number }[];
}

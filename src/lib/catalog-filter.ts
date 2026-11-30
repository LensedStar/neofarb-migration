// Чистая логика фильтра: работает в браузере и в тестах, без Astro и DOM.

export interface CatalogItem {
  name: string;
  /** Значения по группам фильтра, например { components: ['2K'] }. */
  values: Record<string, string[]>;
}

export interface FilterState {
  q: string;
  groups: Record<string, string[]>;
}

export function normalize(text: string): string {
  return text.toLowerCase().replaceAll('ё', 'е').trim();
}

/** Внутри группы — «или», между группами — «и». Поиск: все слова запроса есть в названии. */
export function matches(item: CatalogItem, state: FilterState): boolean {
  const name = normalize(item.name);
  const words = normalize(state.q).split(' ').filter(Boolean);
  if (!words.every((word) => name.includes(word))) return false;

  return Object.entries(state.groups).every(
    ([group, selected]) =>
      selected.length === 0 || selected.some((value) => item.values[group]?.includes(value)),
  );
}

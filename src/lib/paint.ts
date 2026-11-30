import type { CategoryId } from './categories';

/** Краски сайта. Значения — в src/styles/global.css, [data-paint]. */
export type Paint = 'oxide' | 'pine' | 'blue' | 'plum' | 'zinc' | 'yellow' | 'graphite';

const byCategory: Record<CategoryId, Paint> = {
  grunty: 'oxide',
  'grunt-emali': 'pine',
  emali: 'blue',
  vspomogatelnye: 'plum',
  neozrc: 'zinc',
};

/** Цвет категории: ведёт через карточки, страницы категорий и продуктов. К цвету материала не относится. */
export function categoryPaint(id: CategoryId): Paint {
  return byCategory[id];
}

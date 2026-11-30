import { SITE_ENV } from 'astro:env/server';

/** Заглушки фото и видео видны при разработке и на превью. В боевой сборке их нет: пустой блок скрыт. */
export const SHOW_PLACEHOLDERS = SITE_ENV !== 'production';

/** Какие фото нужны каждому продукту, по порядку. */
export const PRODUCT_PHOTOS = ['Фото тары', 'Покрытие', 'Нанесение', 'Объект'];

import { readdirSync } from 'node:fs';
import { defineCollection, reference, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORY_IDS } from './lib/categories';

// Загрузчик file() не используем: при ошибке в файле он пишет в лог, но сборку не останавливает.
const yaml = (collection: string) =>
  glob({
    base: `./src/content/${collection}`,
    pattern: '**/*.{yaml,yml}',
    generateId: ({ entry, data }) => {
      const id = entry.match(/^([a-z0-9]+(?:-[a-z0-9]+)*)\.yaml$/)?.[1];
      if (!id) {
        throw new Error(
          `${collection}/${entry}: имя файла — латиница в нижнем регистре, цифры и дефисы, расширение .yaml`,
        );
      }
      // Тип этого не отражает, но у пустого файла data — undefined.
      if (!data) throw new Error(`${collection}/${entry}: файл пустой`);
      if (data.slug !== undefined && data.slug !== id) {
        throw new Error(`${collection}/${entry}: slug «${data.slug}» не совпадает с именем файла`);
      }
      return id;
    },
  });

// Все значения из TDS — строки: число 1.10 в YAML без кавычек превратилось бы в 1.1.
// TODO живёт в комментарии YAML, иначе он попал бы на страницу.
const text = z
  .string({ error: 'Нужна строка в кавычках; если данных нет — "" и комментарий # TODO' })
  .refine((value) => !/\bTODO\b/.test(value), 'TODO пишите в комментарии YAML, а не в значении');
const required = text.refine((value) => value.trim() !== '', 'Поле не может быть пустым');

const date = z.union(
  [
    z.literal('').transform(() => null),
    z.date(),
    z.iso.date().transform((value) => new Date(value)),
  ],
  { error: 'Дата в формате ГГГГ-ММ-ДД или ""' },
);

// Сверяем с листингом папки: на Windows обычная проверка пути не учла бы регистр.
const pdf = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._-]*\.pdf$/, 'Имя PDF — латиница в нижнем регистре, без пути')
  .refine((name) => readdirSync('public/documents').includes(name), 'Файла нет в public/documents/');

const photos = (image: SchemaContext['image']) => z.array(z.strictObject({ file: image(), alt: required }));

// Чужие материалы, кейсы и люди — только с письменного согласия.
const consent = z.literal(true, { error: 'Публикуем только с письменного согласия: consent: true' });

const products = defineCollection({
  loader: yaml('products'),
  schema: ({ image }) =>
    z
      .strictObject({
        slug: required,
        name: required,
        brand: z.enum(['INDOCOAT', 'NEOZRC']),
        category: z.enum(CATEGORY_IDS),
        summary: text,
        description: text,
        components: z.enum(['1K', '2K', '']),
        base: text,
        substrates: z.array(required),
        properties: z.array(required),
        specs: z.array(z.strictObject({ name: required, value: required, unit: text, standard: text })),
        surfacePrep: z.array(required),
        conditions: text,
        thinner: z.strictObject({ name: text, percent: text }).partial(),
        hardeners: z.array(required),
        thickness: z.array(z.strictObject({ wetUm: text, dryUm: text, coverage: text, unit: text })),
        application: z.array(z.strictObject({ method: required, pressure: text, nozzle: text, coats: text })),
        drying: z.array(z.strictObject({ tempC: text, dustFree: text, tackFree: text, handling: text })),
        nextCoats: z.array(reference('products')),
        packaging: z.array(required),
        storage: text,
        images: photos(image),
        videos: z.array(z.strictObject({ title: required, src: required, poster: image(), captions: text })),
        documents: z.array(
          z.strictObject({ type: z.enum(['TDS', 'SDS', 'certificate']), file: pdf, version: text, date }),
        ),
        // Только для сверки при переносе. На страницах не выводить.
        sourceDriveId: text,
      })
      .refine((product) => (product.brand === 'NEOZRC') === (product.category === 'neozrc'), {
        path: ['category'],
        error: 'Бренд NEOZRC и категория neozrc используются только вместе',
      }),
});

const categories = defineCollection({
  loader: yaml('categories'),
  schema: z.strictObject({
    name: required,
    order: z.int().positive(),
    // Подпись на схеме слоёв и вступление на странице категории.
    short: text,
    description: text,
    // Для 301-редиректа на боевом сервере.
    oldPath: z.union([z.literal(''), z.string().regex(/^\/page\d+\.html$/)]),
  }),
});

const place = z.strictObject({ address: text, hours: text, mapUrl: z.union([z.literal(''), z.url()]) });

const contacts = defineCollection({
  loader: yaml('contacts'),
  schema: z.strictObject({
    phones: z
      .array(
        z.strictObject({
          department: required,
          number: z.string().regex(/^\+375\d{9}$/, 'Номер в формате "+375XXXXXXXXX"'),
          // Номер отдела продаж для шапки.
          main: z.boolean(),
        }),
      )
      .refine((phones) => phones.length === 0 || phones.filter((phone) => phone.main).length === 1, {
        error: 'Ровно у одного номера должно быть main: true',
      }),
    emails: z.array(z.strictObject({ department: required, address: z.email() })),
    office: place,
    warehouse: place,
    legal: z.strictObject({
      name: required,
      unp: z.string().regex(/^(\d{9})?$/, 'УНП — 9 цифр в кавычках или ""'),
      address: text,
      bank: text,
    }),
  }),
});

// Документы компании и партнёра. Документы продукта лежат в его файле.
const documents = defineCollection({
  loader: yaml('documents'),
  schema: z.strictObject({
    type: z.enum(['certificate', 'declaration', 'specification']),
    title: required,
    issuedTo: z.enum(['ЧП «Неофарб»', 'ООО «ЭКОПОЛ»']),
    file: pdf,
    version: text,
    date,
  }),
});

const facts = z.array(z.strictObject({ value: required, text: required }));

const pages = defineCollection({
  loader: yaml('pages'),
  schema: ({ image }) =>
    z.discriminatedUnion('page', [
      z.strictObject({
        page: z.literal('home'),
        title: required,
        subtitle: required,
        images: photos(image),
        facts,
        industries: z.array(z.strictObject({ name: required, images: photos(image) })),
        steps: z.array(z.strictObject({ title: required, text })),
      }),
      z.strictObject({
        page: z.literal('neozrc'),
        intro: required,
        coldGalvanizing: text,
        facts,
        systems: z.array(z.strictObject({ title: required, layers: z.array(required).min(1) })),
        limitations: z.array(required),
      }),
      z.strictObject({
        page: z.literal('about'),
        intro: required,
        history: z.array(z.strictObject({ year: required, text: required })),
        production: z.strictObject({ text, images: photos(image) }),
        warehouse: z.strictObject({ text, images: photos(image) }),
        team: z.array(z.strictObject({ name: required, role: required, images: photos(image), consent })),
        partner: z.strictObject({ text, facts }),
      }),
    ]),
});

const videos = defineCollection({
  loader: yaml('videos'),
  schema: ({ image }) =>
    z.strictObject({
      title: required,
      src: required,
      poster: image(),
      captions: text,
      owner: z.enum(['ЧП «Неофарб»', 'ООО «ЭКОПОЛ»']),
      placement: z.array(z.enum(['home', 'about', 'neozrc', 'partner'])).min(1),
      consent,
    }),
});

const cases = defineCollection({
  loader: yaml('cases'),
  schema: ({ image }) =>
    z.strictObject({
      title: required,
      client: required,
      task: required,
      system: required,
      images: photos(image),
      consent,
    }),
});

const legal = defineCollection({
  loader: glob({ base: './src/content/legal', pattern: '*.md' }),
  schema: z.strictObject({ date }),
});

export const collections = { products, categories, contacts, documents, pages, videos, cases, legal };

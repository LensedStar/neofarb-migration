import type { Contacts, DocumentItem, FilterGroup } from '@/lib/types';

// Заглушки для макетов. Настоящие контакты — только в src/content/contacts/main.yaml.
export const demoContacts: Contacts = {
  phones: [
    { department: 'Отдел продаж', number: '+375000000000', main: true },
    { department: '[Технолог]', number: '+375000000000', main: false },
  ],
  emails: [{ department: 'Заявки', address: 'email@example.com' }],
  office: { address: '[Адрес офиса]', hours: '[Часы работы]', mapUrl: '' },
  warehouse: { address: '[Адрес склада]', hours: '[Часы работы]', mapUrl: '' },
  legal: { name: 'ЧП «Неофарб»', unp: '000000000', address: '[Юридический адрес]', bank: '[Банковские реквизиты]' },
};

const demoProducts = ['[Продукт]', '[Продукт]', '[Продукт]'];

export const demoCategories: {
  name: string;
  text: string;
  description: string;
  products: string[];
  href: string;
}[] = [
  { name: 'Грунты', text: '[Текст]', description: '[Описание]', products: demoProducts, href: '#' },
  { name: 'Грунт-эмали', text: '[Текст]', description: '[Описание]', products: demoProducts, href: '#' },
  { name: 'Эмали', text: '[Текст]', description: '[Описание]', products: demoProducts, href: '#' },
  { name: 'NEOZRC', text: '[Текст]', description: '', products: demoProducts, href: '#' },
  { name: 'Вспомогательные', text: '[Текст]', description: '', products: demoProducts, href: '#' },
];

// Факты — из PRD.
export const demoFacts = [
  { value: 'С 2009 года', text: 'представляем завод ЭКОПОЛ' },
  { value: 'С 2024 года', text: 'своя линия NEOZRC' },
  { value: '3 состава NEOZRC', text: 'AC, ES и Shine AC' },
  { value: 'ТУ BY 191201941.001-2024', text: 'технические условия' },
];

export const demoDocuments: DocumentItem[] = [
  { title: '[TDS продукта]', href: '#', bytes: 0, version: '00', date: null },
  { title: '[Паспорт безопасности]', href: '#', bytes: 0, version: '00', date: null },
];

export const demoPartnerDocuments: DocumentItem[] = [
  { title: '[Сертификат ISO 9001]', href: '#', bytes: 0, issuedTo: 'ООО «ЭКОПОЛ»' },
  { title: '[Сертификат ISO 14001]', href: '#', bytes: 0, issuedTo: 'ООО «ЭКОПОЛ»' },
];

export const demoFilters: FilterGroup[] = [
  {
    name: 'category',
    legend: 'Категория',
    options: [
      { value: 'grunty', label: 'Грунты', count: 6 },
      { value: 'grunt-emali', label: 'Грунт-эмали', count: 4 },
      { value: 'emali', label: 'Эмали', count: 4 },
      { value: 'vspomogatelnye', label: 'Вспомогательные', count: 4 },
      { value: 'neozrc', label: 'NEOZRC', count: 3 },
    ],
  },
  {
    name: 'components',
    legend: 'Компоненты',
    options: [
      { value: '1K', label: '1К', count: 0 },
      { value: '2K', label: '2К', count: 0 },
    ],
  },
  { name: 'base', legend: 'Основа', options: [{ value: 'demo', label: '[Основа из TDS]', count: 0 }] },
  { name: 'substrate', legend: 'Подложка', options: [{ value: 'demo', label: '[Подложка из TDS]', count: 0 }] },
];

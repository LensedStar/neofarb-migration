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

// Названия и число продуктов — из инвентаря в PRD.
export const demoCategories = {
  emali: { name: 'Эмали', text: 'Наружный слой', href: '/catalog/emali/', count: 4 },
  grunty: { name: 'Грунты', text: 'Слой на металле', href: '/catalog/grunty/', count: 6 },
  gruntEmali: { name: 'Грунт-эмали', text: 'Грунт и эмаль в одном материале', href: '/catalog/grunt-emali/', count: 4 },
  neozrc: { name: 'NEOZRC', text: 'Холодное цинкование, наше производство', href: '/neozrc/', count: 3 },
  other: { name: 'Вспомогательные', text: 'Лак, антигравий, антисиликон, добавки', href: '/catalog/vspomogatelnye/', count: 4 },
};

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

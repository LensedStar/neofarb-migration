/** Номер хранится как +375XXXXXXXXX (проверяет схема), показываем +375 XX XXX-XX-XX. */
export function formatPhone(number: string): string {
  return [number.slice(0, 4), number.slice(4, 6), `${number.slice(6, 9)}-${number.slice(9, 11)}-${number.slice(11)}`].join(' ');
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('ru-RU', { timeZone: 'UTC' });
}

export function formatSize(bytes: number): string {
  const kb = bytes / 1024;
  return kb < 1000 ? `${Math.ceil(kb)} КБ` : `${(kb / 1024).toFixed(1).replace('.', ',')} МБ`;
}

export function plural(count: number, one: string, few: string, many: string): string {
  const form = new Intl.PluralRules('ru').select(count);
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
}

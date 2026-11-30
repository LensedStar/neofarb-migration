// Логика поиска и фильтров.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { matches } from '../src/lib/catalog-filter.ts';

const item = { name: 'Тестовый Чёрный HS', values: { components: ['2K'], base: ['А'], substrate: ['сталь', 'цинк'] } };
const found = (q, groups = {}) => matches(item, { q, groups });

describe('фильтр', () => {
  test('без условий подходит всё', () => assert.ok(found('')));
  test('поиск не различает регистр и ё', () => assert.ok(found('  ЧЕРНЫЙ ')));
  test('поиск по нескольким словам в любом порядке', () => assert.ok(found('hs тест')));
  test('поиск требует все слова', () => assert.ok(!found('hs другой')));
  test('внутри группы — «или»', () => assert.ok(found('', { substrate: ['цинк', 'алюминий'] })));
  test('между группами — «и»', () => {
    assert.ok(found('', { components: ['2K'], base: ['А'] }));
    assert.ok(!found('', { components: ['2K'], base: ['Б'] }));
  });
  test('нет данных — под выбранный фильтр не подходит', () => {
    assert.ok(!matches({ name: 'Тест', values: { base: [] } }, { q: '', groups: { base: ['А'] } }));
  });
});

// Checks the calculations and the translations. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { emptyData, summarize, periodRange, shiftPeriod, parseAmount, series, filterExpenses, filterIncomes, normalize, fmt } from '../src/js/core.js';

globalThis.document = { documentElement: {} };
const { _T, LANGS } = await import('../src/js/i18n.js');

const d = emptyData();
d.types = [{ id: 'A', name: 'Type A', color: '#111' }, { id: 'B', name: 'Type B', color: '#222' }];
d.categories = [{ id: 'a1', typeId: 'A', name: 'A one' }, { id: 'a2', typeId: 'A', name: 'A two' }, { id: 'a3', typeId: 'A', name: 'A three' }, { id: 'b1', typeId: 'B', name: 'B one' }];
d.items = [{ id: 'k1', name: 'Item 1' }, { id: 'k2', name: 'Item 2' }];
d.people = [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }];
d.incomes = [
  { id: 'i1', amount: 5000, typeId: 'A', categoryId: 'a1', personId: 'p1', date: '2026-10-05', details: 'x' },
  { id: 'i2', amount: 4000, typeId: 'A', categoryId: 'a2', personId: 'p1', date: '2026-10-20', details: '' },
  { id: 'i3', amount: 19000, typeId: 'A', categoryId: 'a3', personId: 'p1', date: '2026-10-21', details: '' },
  { id: 'i4', amount: 70000, typeId: 'B', categoryId: '', personId: 'p1', date: '2026-11-02', details: '' },
  { id: 'i5', amount: 30000, typeId: 'B', categoryId: 'b1', personId: 'p2', date: '2025-12-31', details: '' },
];
d.expenses = [
  { id: 'e1', kind: 'type', typeId: 'A', itemId: 'k1', amount: 6000, personId: 'p2', date: '2026-10-06', details: '' },
  { id: 'e2', kind: 'type', typeId: 'A', itemId: 'k2', amount: 3000, personId: 'p2', date: '2026-10-07', details: '' },
  { id: 'e3', kind: 'general', typeId: '', itemId: 'k1', amount: 15000, personId: 'p2', date: '2026-10-10', details: 'rent' },
  { id: 'e4', kind: 'type', typeId: 'B', itemId: '', amount: 5000, personId: 'p2', date: '2026-11-03', details: '' },
];

// the user's own example: one type, three categories, two expense items
let s = summarize(d, periodRange({ mode: 'month', month: '2026-10' }));
const A = s.byType.find((r) => r.id === 'A');
assert.equal(A.income, 28000); assert.equal(A.expense, 9000); assert.equal(A.net, 19000);
assert.deepEqual(A.cats.map((c) => [c.name, c.income]), [['A one', 5000], ['A two', 4000], ['A three', 19000]]);
assert.deepEqual(A.items.map((i) => [i.name, i.amount]), [['Item 1', 6000], ['Item 2', 3000]]);
assert.equal(s.totalIncome, 28000); assert.equal(s.typeExpenses, 9000); assert.equal(s.generalExpenses, 15000);
assert.equal(s.totalExpenses, 24000); assert.equal(s.net, 4000);
// one shared item list: totals per item across types and general
assert.deepEqual(s.byItem.map((r) => [r.name, r.type, r.general, r.amount]), [['Item 1', 6000, 15000, 21000], ['Item 2', 3000, 0, 3000]]);
assert.deepEqual(s.byPerson.map((r) => [r.id, r.income, r.expense]), [['p1', 28000, 0], ['p2', 0, 24000]]);
// day / year / all time
s = summarize(d, periodRange({ mode: 'day', day: '2026-10-05' }));
assert.equal(s.totalIncome, 5000); assert.equal(s.totalExpenses, 0);
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
assert.equal(s.totalIncome, 98000); assert.equal(s.totalExpenses, 29000); assert.equal(s.net, 69000);
const B = s.byType.find((r) => r.id === 'B');
assert.deepEqual(B.cats.filter((c) => c.income).map((c) => [c.name, c.income]), [[null, 70000]]); // income without a category
assert.deepEqual(B.items.map((i) => [i.name, i.amount]), [[null, 5000]]); // expense without an item
s = summarize(d, null);
assert.equal(s.totalIncome, 128000); assert.equal(s.net, 99000);
// type filter leaves general expenses out
s = summarize(d, null, { typeId: 'A' });
assert.equal(s.totalIncome, 28000); assert.equal(s.typeExpenses, 9000); assert.equal(s.generalExpenses, 0); assert.equal(s.net, 19000);
// category filter leaves all expenses out
s = summarize(d, null, { typeId: 'A', categoryId: 'a3' });
assert.equal(s.totalIncome, 19000); assert.equal(s.totalExpenses, 0); assert.equal(s.byType[0].cats.length, 1);
// person filter
s = summarize(d, null, { personId: 'p2' });
assert.equal(s.totalIncome, 30000); assert.equal(s.totalExpenses, 29000);
assert.equal(filterExpenses(d, null, { kind: 'general' }).length, 1);
assert.equal(filterExpenses(d, null, { itemId: 'k1' }).length, 2);
assert.equal(filterIncomes(d, null, { typeId: 'A', categoryId: 'a2' }).length, 1);

assert.deepEqual(periodRange({ mode: 'custom', from: '2026-12-31', to: '2026-01-01' }), { from: '2026-01-01', to: '2026-12-31' });
assert.deepEqual(periodRange({ mode: 'month', month: '2028-02' }), { from: '2028-02-01', to: '2028-02-29' });
assert.equal(shiftPeriod({ mode: 'month', month: '2026-01' }, -1).month, '2025-12');
assert.equal(shiftPeriod({ mode: 'day', day: '2026-03-01' }, -1).day, '2026-02-28');
assert.equal(parseAmount('١٢٥٬٠٠٠'), 125000); assert.equal(parseAmount('25,000 د.ع'), 25000); assert.equal(parseAmount(''), 0);
assert.equal(fmt(1234567), '1,234,567');
// chart buckets add up to the totals
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
let ser = series(d, periodRange({ mode: 'year', year: 2026 }), s);
assert.equal(ser.unit, 'month'); assert.equal(ser.buckets.length, 12);
assert.equal(ser.buckets.reduce((a, b) => a + b.income, 0), s.totalIncome);
assert.equal(ser.buckets.reduce((a, b) => a + b.expense, 0), s.totalExpenses);
s = summarize(d, null); ser = series(d, null, s);
assert.equal(ser.buckets.reduce((a, b) => a + b.income, 0), 128000);

// data saved by version 1.0.x (one level of "categories") is carried over
const old = { app: 'mizan', schema: 1, settings: { lang: 'ckb', splash: false, pw: null }, categories: [{ id: 'c1', name: 'Old', color: '#333' }], people: [{ id: 'p', name: 'P' }],
  incomes: [{ id: 'i', amount: 100, categoryId: 'c1', personId: 'p', date: '2026-01-01', details: '' }],
  expenses: [{ id: 'e', kind: 'category', categoryId: 'c1', incomeId: 'i', amount: 30, personId: 'p', date: '2026-01-02', details: '' }, { id: 'g', kind: 'private', categoryId: '', amount: 10, personId: 'p', date: '2026-01-03', details: '' }] };
const m = normalize(old);
assert.equal(m.schema, 2); assert.equal(m.settings.lang, 'ckb'); assert.equal(m.settings.sound, true);
assert.deepEqual(m.types, [{ id: 'c1', name: 'Old', color: '#333' }]); assert.deepEqual(m.categories, []);
assert.equal(m.incomes[0].typeId, 'c1'); assert.equal(m.incomes[0].categoryId, '');
assert.deepEqual(m.expenses.map((e) => [e.kind, e.typeId, e.itemId]), [['type', 'c1', ''], ['general', '', '']]);
s = summarize(m, null); assert.equal(s.net, 60); assert.equal(s.byType[0].net, 70);
assert.equal(normalize({ foo: 1 }), null); assert.equal(normalize(d).incomes.length, 5); assert.equal(normalize(normalize(old)).types.length, 1);

// translations: every key has 4 languages, and every key used in the code exists
for (const [k, row] of Object.entries(_T)) { assert.equal(row.length, LANGS.length, `translation "${k}"`); for (const v of row) assert.ok(v && v.trim(), `empty translation "${k}"`); }
const code = ['main.js', 'report.js'].map((f) => fs.readFileSync(new URL('../src/js/' + f, import.meta.url), 'utf8')).join('\n');
const used = new Set([...code.matchAll(/\bt\('([A-Za-z]+)'/g)].map((x) => x[1]));
for (const x of code.matchAll(/\['[a-zA-Z]+', '([a-zA-Z]+)'(?:, '[a-z0-9-]+')?\]/g)) used.add(x[1]);
for (const k of used) assert.ok(_T[k], `missing translation key "${k}"`);
const unused = Object.keys(_T).filter((k) => !used.has(k) && !/^(newType|newCategory|newItem|newPerson|newTypeName|newCategoryName|newItemName|newPersonName)$/.test(k));
console.log(`All checks passed (${Object.keys(_T).length} translation keys, ${used.size} used${unused.length ? ', unused: ' + unused.join(' ') : ''})`);

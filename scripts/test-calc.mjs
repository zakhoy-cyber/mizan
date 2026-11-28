// Checks the calculations and the translations. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { emptyData, summarize, periodRange, shiftPeriod, parseAmount, series, filterExpenses, normalize, fmt } from '../src/js/core.js';

globalThis.document = { documentElement: {} };
const { _T, LANGS } = await import('../src/js/i18n.js');

const d = emptyData();
d.categories = [{ id: 'a', name: 'A', color: '#111' }, { id: 'b', name: 'B', color: '#222' }];
d.people = [{ id: 'p1', name: 'Ali' }, { id: 'p2', name: 'Omar' }];
d.incomes = [
  { id: 'i1', amount: 100000, categoryId: 'a', personId: 'p1', date: '2026-10-05', details: 'x' },
  { id: 'i2', amount: 50000, categoryId: 'a', personId: 'p1', date: '2026-10-20', details: '' },
  { id: 'i3', amount: 70000, categoryId: 'b', personId: 'p1', date: '2026-11-02', details: '' },
  { id: 'i4', amount: 30000, categoryId: 'b', personId: 'p2', date: '2025-12-31', details: '' },
];
d.expenses = [
  { id: 'e1', kind: 'category', amount: 20000, categoryId: 'a', incomeId: 'i1', personId: 'p2', date: '2026-10-06', details: '' },
  { id: 'e2', kind: 'private', amount: 15000, categoryId: '', incomeId: '', personId: 'p2', date: '2026-10-10', details: 'rent' },
  { id: 'e3', kind: 'category', amount: 5000, categoryId: 'b', incomeId: '', personId: 'p2', date: '2026-11-03', details: '' },
];

// month
let s = summarize(d, periodRange({ mode: 'month', month: '2026-10' }));
assert.equal(s.totalIncome, 150000); assert.equal(s.catExpenses, 20000); assert.equal(s.privExpenses, 15000);
assert.equal(s.totalExpenses, 35000); assert.equal(s.net, 115000);
assert.deepEqual(s.byCategory.map((r) => [r.id, r.income, r.expense, r.net]), [['a', 150000, 20000, 130000], ['b', 0, 0, 0]]);
assert.deepEqual(s.byPerson.map((r) => [r.id, r.income, r.expense]), [['p1', 150000, 0], ['p2', 0, 35000]]);
// day
s = summarize(d, periodRange({ mode: 'day', day: '2026-10-05' }));
assert.equal(s.totalIncome, 100000); assert.equal(s.totalExpenses, 0); assert.equal(s.net, 100000);
// year
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
assert.equal(s.totalIncome, 220000); assert.equal(s.totalExpenses, 40000); assert.equal(s.net, 180000);
// all time
s = summarize(d, periodRange({ mode: 'all' }));
assert.equal(s.totalIncome, 250000); assert.equal(s.net, 210000);
// one category: private expenses are not counted against a category
s = summarize(d, null, { categoryId: 'a' });
assert.equal(s.totalIncome, 150000); assert.equal(s.catExpenses, 20000); assert.equal(s.privExpenses, 0); assert.equal(s.net, 130000);
// one person
s = summarize(d, null, { personId: 'p2' });
assert.equal(s.totalIncome, 30000); assert.equal(s.totalExpenses, 40000); assert.equal(s.net, -10000);
// income without expenses keeps its full amount as net
s = summarize(d, periodRange({ mode: 'custom', from: '2025-12-01', to: '2025-12-31' }));
assert.equal(s.net, 30000);
// reversed custom range still works
assert.deepEqual(periodRange({ mode: 'custom', from: '2026-12-31', to: '2026-01-01' }), { from: '2026-01-01', to: '2026-12-31' });
assert.deepEqual(periodRange({ mode: 'month', month: '2028-02' }), { from: '2028-02-01', to: '2028-02-29' });
assert.equal(shiftPeriod({ mode: 'month', month: '2026-01' }, -1).month, '2025-12');
assert.equal(shiftPeriod({ mode: 'day', day: '2026-03-01' }, -1).day, '2026-02-28');
assert.equal(parseAmount('١٢٥٬٠٠٠'), 125000); assert.equal(parseAmount('25,000 د.ع'), 25000); assert.equal(parseAmount(''), 0);
assert.equal(fmt(1234567), '1,234,567');
assert.equal(filterExpenses(d, null, { kind: 'private' }).length, 1);
// chart buckets add up to the totals
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
let ser = series(d, periodRange({ mode: 'year', year: 2026 }), s);
assert.equal(ser.unit, 'month'); assert.equal(ser.buckets.length, 12);
assert.equal(ser.buckets.reduce((a, b) => a + b.income, 0), s.totalIncome);
assert.equal(ser.buckets.reduce((a, b) => a + b.expense, 0), s.totalExpenses);
s = summarize(d, null); ser = series(d, null, s);
assert.equal(ser.buckets.reduce((a, b) => a + b.income, 0), 250000);
assert.equal(normalize({ foo: 1 }), null); assert.equal(normalize(d).incomes.length, 4);

// translations: every key has 4 languages, and every key used in the code exists
for (const [k, row] of Object.entries(_T)) { assert.equal(row.length, LANGS.length, `translation "${k}"`); for (const v of row) assert.ok(v && v.trim(), `empty translation "${k}"`); }
const code = ['main.js', 'report.js'].map((f) => fs.readFileSync(new URL('../src/js/' + f, import.meta.url), 'utf8')).join('\n');
const used = new Set([...code.matchAll(/\bt\('([A-Za-z]+)'/g)].map((m) => m[1]));
for (const m of code.matchAll(/\['[a-zA-Z]+', '([a-zA-Z]+)'(?:, '[a-z0-9-]+')?\]/g)) used.add(m[1]);
for (const k of used) assert.ok(_T[k], `missing translation key "${k}"`);
console.log(`All checks passed (${Object.keys(_T).length} translation keys, ${used.size} used)`);

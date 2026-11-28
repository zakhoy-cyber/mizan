// Checks the calculations and the translations. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { emptyData, summarize, periodRange, shiftPeriod, parseAmount, series, filterExpenses, filterIncomes, normalize, fmt } from '../src/js/core.js';

globalThis.document = { documentElement: {} };
const { _T, LANGS } = await import('../src/js/i18n.js');

const d = emptyData();
d.files = [{ id: 'A', kind: 'income', name: 'File A', color: '#111' }, { id: 'B', kind: 'income', name: 'File B', color: '#222' }, { id: 'X', kind: 'expense', name: 'Office', color: '#333' }];
d.branches = [
  { id: 'a1', fileId: 'A', side: 'income', name: 'A one' }, { id: 'a2', fileId: 'A', side: 'income', name: 'A two' }, { id: 'a3', fileId: 'A', side: 'income', name: 'A three' },
  { id: 'ax1', fileId: 'A', side: 'expense', name: 'Ads 1' }, { id: 'ax2', fileId: 'A', side: 'expense', name: 'Ads 2' },
  { id: 'x1', fileId: 'X', side: 'expense', name: 'Rent' }, { id: 'x2', fileId: 'X', side: 'expense', name: 'Power' },
];
d.people = [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }];
d.incomes = [
  { id: 'i1', amount: 5000, fileId: 'A', branchId: 'a1', personId: 'p1', date: '2026-10-05', details: 'x' },
  { id: 'i2', amount: 4000, fileId: 'A', branchId: 'a2', personId: 'p1', date: '2026-10-20', details: '' },
  { id: 'i3', amount: 19000, fileId: 'A', branchId: 'a3', personId: 'p1', date: '2026-10-21', details: '' },
  { id: 'i4', amount: 70000, fileId: 'B', branchId: '', personId: 'p1', date: '2026-11-02', details: '' },
  { id: 'i5', amount: 30000, fileId: 'B', branchId: '', personId: 'p2', date: '2025-12-31', details: '' },
];
d.expenses = [
  { id: 'e1', amount: 6000, fileId: 'A', branchId: 'ax1', personId: 'p2', date: '2026-10-06', details: '' },
  { id: 'e2', amount: 3000, fileId: 'A', branchId: 'ax2', personId: 'p2', date: '2026-10-07', details: '' },
  { id: 'e3', amount: 15000, fileId: 'X', branchId: 'x1', personId: 'p2', date: '2026-10-10', details: 'rent' },
  { id: 'e4', amount: 2000, fileId: 'X', branchId: '', personId: 'p2', date: '2026-10-11', details: '' },
  { id: 'e5', amount: 5000, fileId: 'B', branchId: '', personId: 'p2', date: '2026-11-03', details: '' },
];

// the user's own example: one income file with three income branches and two expense branches
let s = summarize(d, periodRange({ mode: 'month', month: '2026-10' }));
const A = s.byFile.find((r) => r.id === 'A');
assert.equal(A.income, 28000); assert.equal(A.expense, 9000); assert.equal(A.net, 19000);
assert.deepEqual(A.incBranches.map((b) => [b.name, b.amount]), [['A one', 5000], ['A two', 4000], ['A three', 19000]]);
assert.deepEqual(A.expBranches.map((b) => [b.name, b.amount]), [['Ads 1', 6000], ['Ads 2', 3000]]);
// an expense file with branches, plus one expense without a branch
const X = s.byFile.find((r) => r.id === 'X');
assert.equal(X.income, 0); assert.equal(X.expense, 17000); assert.deepEqual(X.incBranches, []);
assert.deepEqual(X.expBranches.map((b) => [b.name, b.amount]), [['Rent', 15000], ['Power', 0], [null, 2000]]);
// final net = remaining of income files - expense files
assert.equal(s.totalIncome, 28000); assert.equal(s.fileExpenses, 9000); assert.equal(s.otherExpenses, 17000);
assert.equal(s.totalExpenses, 26000); assert.equal(s.net, 2000);
assert.equal(s.incomeFiles.length, 2); assert.equal(s.expenseFiles.length, 1);
assert.deepEqual(s.byPerson.map((r) => [r.id, r.income, r.expense]), [['p1', 28000, 0], ['p2', 0, 26000]]);
// day / year / all time
s = summarize(d, periodRange({ mode: 'day', day: '2026-10-05' }));
assert.equal(s.totalIncome, 5000); assert.equal(s.totalExpenses, 0);
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
assert.equal(s.totalIncome, 98000); assert.equal(s.totalExpenses, 31000); assert.equal(s.net, 67000);
const B = s.byFile.find((r) => r.id === 'B');
assert.deepEqual(B.incBranches, [{ id: '', name: null, amount: 70000, n: 1 }]); // income straight into the file, no branch
s = summarize(d, null);
assert.equal(s.totalIncome, 128000); assert.equal(s.net, 97000);
// one file only
s = summarize(d, null, { fileId: 'A' });
assert.equal(s.byFile.length, 1); assert.equal(s.totalIncome, 28000); assert.equal(s.totalExpenses, 9000); assert.equal(s.net, 19000);
s = summarize(d, null, { fileId: 'X' });
assert.equal(s.totalIncome, 0); assert.equal(s.otherExpenses, 17000); assert.equal(s.net, -17000);
s = summarize(d, null, { personId: 'p2' });
assert.equal(s.totalIncome, 30000); assert.equal(s.totalExpenses, 31000);
assert.equal(filterExpenses(d, null, { fileId: 'X', branchId: 'x1' }).length, 1);
assert.equal(filterIncomes(d, null, { fileId: 'A', branchId: 'a2' }).length, 1);
assert.equal(filterIncomes(d, null, { q: 'X' }).length, 1);

assert.deepEqual(periodRange({ mode: 'custom', from: '2026-12-31', to: '2026-01-01' }), { from: '2026-01-01', to: '2026-12-31' });
assert.deepEqual(periodRange({ mode: 'month', month: '2028-02' }), { from: '2028-02-01', to: '2028-02-29' });
assert.equal(shiftPeriod({ mode: 'month', month: '2026-01' }, -1).month, '2025-12');
assert.equal(shiftPeriod({ mode: 'day', day: '2026-03-01' }, -1).day, '2026-02-28');
assert.equal(parseAmount('١٢٥٬٠٠٠'), 125000); assert.equal(parseAmount('25,000 د.ع'), 25000); assert.equal(parseAmount(''), 0);
assert.equal(fmt(1234567), '1,234,567');
s = summarize(d, periodRange({ mode: 'year', year: 2026 }));
let ser = series(d, periodRange({ mode: 'year', year: 2026 }), s);
assert.equal(ser.unit, 'month'); assert.equal(ser.buckets.length, 12);
assert.equal(ser.buckets.reduce((a, b) => a + b.income, 0), s.totalIncome);
assert.equal(ser.buckets.reduce((a, b) => a + b.expense, 0), s.totalExpenses);

// data saved by version 1.0.2 (types, categories, shared items) is carried over
const v2 = { app: 'mizan', schema: 2, settings: { lang: 'ckb', splash: false, pw: null, sound: false, volume: 0.3 },
  types: [{ id: 't1', name: 'T1', color: '#111' }, { id: 't2', name: 'T2', color: '#222' }], categories: [{ id: 'c1', typeId: 't1', name: 'C1' }],
  items: [{ id: 'k1', name: 'Item 1' }, { id: 'k2', name: 'Item 2' }], people: [{ id: 'p', name: 'P' }],
  incomes: [{ id: 'i', amount: 100, typeId: 't1', categoryId: 'c1', personId: 'p', date: '2026-01-01', details: '' }, { id: 'j', amount: 50, typeId: 't2', categoryId: '', personId: 'p', date: '2026-01-01', details: '' }],
  expenses: [{ id: 'e', kind: 'type', typeId: 't1', itemId: 'k1', amount: 30, personId: 'p', date: '2026-01-02', details: '' }, { id: 'f', kind: 'type', typeId: 't2', itemId: 'k1', amount: 5, personId: 'p', date: '2026-01-02', details: '' },
    { id: 'g', kind: 'general', typeId: '', itemId: 'k2', amount: 10, personId: 'p', date: '2026-01-03', details: '' }, { id: 'h', kind: 'general', typeId: '', itemId: '', amount: 4, personId: 'p', date: '2026-01-03', details: '' }] };
const m = normalize(v2, 'General');
assert.equal(m.schema, 3); assert.equal(m.settings.lang, 'ckb'); assert.equal(m.settings.sound, false);
assert.deepEqual(m.files.map((f) => [f.kind, f.name]), [['income', 'T1'], ['income', 'T2'], ['expense', 'General']]);
assert.equal(m.types, undefined); assert.equal(m.items, undefined);
assert.deepEqual(m.branches.map((b) => [b.side, b.name]).sort(), [['expense', 'Item 1'], ['expense', 'Item 1'], ['expense', 'Item 2'], ['income', 'C1']]);
assert.equal(m.incomes[0].fileId, 't1'); assert.equal(m.incomes[0].branchId, 'c1');
s = summarize(m, null);
assert.equal(s.totalIncome, 150); assert.equal(s.fileExpenses, 35); assert.equal(s.otherExpenses, 14); assert.equal(s.net, 101);
assert.deepEqual(s.byFile.map((r) => [r.name, r.income, r.expense]), [['T1', 100, 30], ['T2', 50, 5], ['General', 0, 14]]);
assert.deepEqual(s.byFile[2].expBranches.map((b) => [b.name, b.amount]), [['Item 2', 10], [null, 4]]);
// data saved by version 1.0.0 / 1.0.1 (one level of categories)
const v1 = { app: 'mizan', schema: 1, settings: { lang: 'ar' }, categories: [{ id: 'c1', name: 'Old', color: '#333' }], people: [],
  incomes: [{ id: 'i', amount: 100, categoryId: 'c1', date: '2026-01-01' }],
  expenses: [{ id: 'e', kind: 'category', categoryId: 'c1', incomeId: 'i', amount: 30, date: '2026-01-02' }, { id: 'g', kind: 'private', categoryId: '', amount: 10, date: '2026-01-03' }] };
const m1 = normalize(v1, 'General');
s = summarize(m1, null); assert.equal(s.net, 60); assert.equal(s.byFile[0].net, 70); assert.equal(s.expenseFiles[0].expense, 10);
assert.equal(normalize({ foo: 1 }), null); assert.equal(normalize(d).incomes.length, 5); assert.equal(normalize(normalize(v2, 'G')).files.length, 3);

// translations: every key has 4 languages, and every key used in the code exists
for (const [k, row] of Object.entries(_T)) { assert.equal(row.length, LANGS.length, `translation "${k}"`); for (const v of row) assert.ok(v && v.trim(), `empty translation "${k}"`); }
const code = ['main.js', 'report.js'].map((f) => fs.readFileSync(new URL('../src/js/' + f, import.meta.url), 'utf8')).join('\n');
const used = new Set([...code.matchAll(/\bt\('([A-Za-z]+)'/g)].map((x) => x[1]));
for (const x of code.matchAll(/'([a-zA-Z]+)'/g)) if (_T[x[1]]) used.add(x[1]);
for (const k of [...code.matchAll(/\bt\('([A-Za-z]+)'\)/g)].map((x) => x[1])) assert.ok(_T[k], `missing translation key "${k}"`);
for (const k of ['addIncome', 'addExpense', 'editIncome', 'editExpense']) assert.ok(_T[k], k);
const unused = Object.keys(_T).filter((k) => !used.has(k));
console.log(`All checks passed (${Object.keys(_T).length} translation keys${unused.length ? ', unused: ' + unused.join(' ') : ''})`);

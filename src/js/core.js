// Data model, storage adapter and calculations. No DOM code here, so the
// same file can be reused by a future phone version.

export const SCHEMA = 1;
export const COLORS = ['#2F55C8', '#0B8A6B', '#C8372D', '#E5A520', '#7A4FD0', '#0E7C86', '#D4577E', '#5A6B8C', '#A6591A', '#3F8F2F'];

export function emptyData() {
  return {
    app: 'mizan', schema: SCHEMA,
    settings: { lang: 'ar', splash: true, pw: null },
    categories: [], people: [], incomes: [], expenses: [],
  };
}

export function normalize(d) {
  const base = emptyData();
  if (!d || typeof d !== 'object' || d.app !== 'mizan') return null;
  const out = { ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) } };
  for (const k of ['categories', 'people', 'incomes', 'expenses']) if (!Array.isArray(out[k])) out[k] = [];
  return out;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function toStr(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); }
export function lastDay(y, m) { return new Date(y, m, 0).getDate(); }
export function fmtDate(s) { return s ? s.replaceAll('-', '/') : ''; }

export function defaultPeriod() {
  const t = todayStr();
  return { mode: 'month', day: t, month: t.slice(0, 7), year: Number(t.slice(0, 4)), from: t.slice(0, 8) + '01', to: t };
}

// Returns {from, to} as YYYY-MM-DD strings, or null for "all time".
export function periodRange(p) {
  if (p.mode === 'day') return { from: p.day, to: p.day };
  if (p.mode === 'month') {
    const [y, m] = p.month.split('-').map(Number);
    return { from: `${p.month}-01`, to: `${p.month}-${pad(lastDay(y, m))}` };
  }
  if (p.mode === 'year') return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  if (p.mode === 'custom') {
    const a = p.from || '0000-01-01', b = p.to || '9999-12-31';
    return a <= b ? { from: a, to: b } : { from: b, to: a };
  }
  return null;
}

export function shiftPeriod(p, step) {
  const q = { ...p };
  if (p.mode === 'day') { const d = parse(p.day); d.setDate(d.getDate() + step); q.day = toStr(d); }
  if (p.mode === 'month') { const d = parse(p.month + '-01'); d.setMonth(d.getMonth() + step); q.month = toStr(d).slice(0, 7); }
  if (p.mode === 'year') q.year = p.year + step;
  return q;
}

const inRange = (date, r) => !r || (date >= r.from && date <= r.to);

// ---------- money ----------
const nf = new Intl.NumberFormat('en-US');
export function fmt(n) { return nf.format(Math.round(n || 0)); }
export function parseAmount(s) {
  if (typeof s === 'number') return s;
  const map = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
  const digits = String(s || '').replace(/[٠-٩۰-۹]/g, (c) => map[c]).replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

// ---------- queries ----------
export function filterIncomes(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.incomes.filter((x) => inRange(x.date, range)
    && (!f.categoryId || x.categoryId === f.categoryId)
    && (!f.personId || x.personId === f.personId)
    && (!q || (x.details || '').toLowerCase().includes(q)))
    .sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
}

export function filterExpenses(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.expenses.filter((x) => inRange(x.date, range)
    && (!f.kind || x.kind === f.kind)
    && (!f.categoryId || (x.kind === 'category' && x.categoryId === f.categoryId))
    && (!f.personId || x.personId === f.personId)
    && (!q || (x.details || '').toLowerCase().includes(q)))
    .sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
}

const sum = (arr) => arr.reduce((s, x) => s + (x.amount || 0), 0);

// Full summary for a period, optionally narrowed to one category and/or person.
// When a category is chosen, private expenses are left out (they belong to no category).
export function summarize(data, range, f = {}) {
  const incomes = filterIncomes(data, range, f);
  let expenses = filterExpenses(data, range, f);
  const catExp = expenses.filter((x) => x.kind === 'category');
  const privExp = expenses.filter((x) => x.kind === 'private');

  const byCategory = data.categories.map((c) => {
    const inc = incomes.filter((x) => x.categoryId === c.id);
    const exp = catExp.filter((x) => x.categoryId === c.id);
    const income = sum(inc), expense = sum(exp);
    return { id: c.id, name: c.name, color: c.color, income, expense, net: income - expense, nInc: inc.length, nExp: exp.length };
  }).filter((r) => (!f.categoryId || r.id === f.categoryId));

  const byPerson = data.people.map((p) => {
    const inc = incomes.filter((x) => x.personId === p.id);
    const exp = expenses.filter((x) => x.personId === p.id);
    return { id: p.id, name: p.name, income: sum(inc), expense: sum(exp), nInc: inc.length, nExp: exp.length };
  }).filter((r) => (!f.personId || r.id === f.personId));

  const totalIncome = sum(incomes), catExpenses = sum(catExp), privExpenses = sum(privExp);
  return {
    incomes, expenses, catExp, privExp, byCategory, byPerson,
    totalIncome, catExpenses, privExpenses,
    totalExpenses: catExpenses + privExpenses,
    net: totalIncome - catExpenses - privExpenses,
  };
}

// Time buckets for the chart. Returns {unit, buckets:[{key,label,income,expense}]}.
export function series(data, range, s) {
  const all = [...s.incomes, ...s.expenses];
  if (!all.length) return { unit: 'none', buckets: [] };
  let from = range ? range.from : all.reduce((m, x) => (x.date < m ? x.date : m), all[0].date);
  let to = range ? range.to : all.reduce((m, x) => (x.date > m ? x.date : m), all[0].date);
  if (!range || from < '1900') { from = all.reduce((m, x) => (x.date < m ? x.date : m), all[0].date); }
  if (!range || to > '9000') { to = all.reduce((m, x) => (x.date > m ? x.date : m), all[0].date); }
  const days = Math.round((parse(to) - parse(from)) / 864e5) + 1;
  const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  let unit = 'day';
  if (days > 62) unit = 'month';
  if (months > 36) unit = 'year';
  if (days === 1) unit = 'day';
  const keyOf = (d) => (unit === 'day' ? d : unit === 'month' ? d.slice(0, 7) : d.slice(0, 4));
  const buckets = [];
  const idx = {};
  const push = (key) => { idx[key] = buckets.length; buckets.push({ key, income: 0, expense: 0 }); };
  if (unit === 'day') { const d = parse(from), e = parse(to); for (; d <= e; d.setDate(d.getDate() + 1)) push(toStr(d)); }
  else if (unit === 'month') { const d = parse(from.slice(0, 7) + '-01'), e = parse(to.slice(0, 7) + '-01'); for (; d <= e; d.setMonth(d.getMonth() + 1)) push(toStr(d).slice(0, 7)); }
  else { for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) push(String(y)); }
  for (const x of s.incomes) { const b = buckets[idx[keyOf(x.date)]]; if (b) b.income += x.amount; }
  for (const x of s.expenses) { const b = buckets[idx[keyOf(x.date)]]; if (b) b.expense += x.amount; }
  return { unit, buckets };
}

// ---------- password (an app lock, kept as a salted PBKDF2 hash) ----------
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function derive(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}
export async function makePassword(password) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(password, salt) };
}
export async function checkPassword(password, pw) {
  if (!pw) return true;
  return (await derive(password, pw.salt)) === pw.hash;
}

// Data model, storage adapter and calculations. No DOM code here, so the
// same file can be reused by a future phone version.
//
// Model (schema 2):
//   types       income types                       {id, name, color}
//   categories  categories inside one income type  {id, typeId, name}
//   items       expense items, one shared list     {id, name}
//   people      names for the "by" field           {id, name}
//   incomes     {id, amount, typeId, categoryId?, personId?, date, details}
//   expenses    {id, kind:'type'|'general', typeId?, itemId?, amount, personId?, date, details}
// An expense of kind 'type' is charged to a whole income type; 'general' belongs to no type.

export const SCHEMA = 2;
export const COLORS = ['#2F55C8', '#0B8A6B', '#C8372D', '#E5A520', '#7A4FD0', '#0E7C86', '#D4577E', '#5A6B8C', '#A6591A', '#3F8F2F'];

export function emptyData() {
  return {
    app: 'mizan', schema: SCHEMA,
    settings: { lang: 'ar', splash: true, pw: null, sound: true, volume: 0.5 },
    types: [], categories: [], items: [], people: [], incomes: [], expenses: [],
  };
}

// Accepts saved data of any earlier schema and returns it in the current one, or null if it is not Mizan data.
export function normalize(d) {
  const base = emptyData();
  if (!d || typeof d !== 'object' || d.app !== 'mizan') return null;
  let out = { ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) } };
  if ((d.schema || 1) < 2) {
    // Schema 1 had a single level called "categories": they become income types.
    out.types = (Array.isArray(d.categories) ? d.categories : []).map((c) => ({ id: c.id, name: c.name, color: c.color }));
    out.categories = [];
    out.items = [];
    out.incomes = (Array.isArray(d.incomes) ? d.incomes : []).map((x) => ({ ...x, typeId: x.categoryId || '', categoryId: '' }));
    out.expenses = (Array.isArray(d.expenses) ? d.expenses : []).map((x) => {
      const { incomeId, categoryId, ...rest } = x;
      return { ...rest, kind: x.kind === 'private' ? 'general' : 'type', typeId: x.kind === 'private' ? '' : (categoryId || ''), itemId: '' };
    });
  }
  out.schema = SCHEMA;
  for (const k of ['types', 'categories', 'items', 'people', 'incomes', 'expenses']) if (!Array.isArray(out[k])) out[k] = [];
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
const byNewest = (a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''));

export function filterIncomes(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.incomes.filter((x) => inRange(x.date, range)
    && (!f.typeId || x.typeId === f.typeId)
    && (!f.categoryId || x.categoryId === f.categoryId)
    && (!f.personId || x.personId === f.personId)
    && (!q || (x.details || '').toLowerCase().includes(q))).sort(byNewest);
}

export function filterExpenses(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.expenses.filter((x) => inRange(x.date, range)
    && (!f.kind || x.kind === f.kind)
    && (!f.typeId || (x.kind === 'type' && x.typeId === f.typeId))
    && (!f.itemId || x.itemId === f.itemId)
    && (!f.personId || x.personId === f.personId)
    && (!q || (x.details || '').toLowerCase().includes(q))).sort(byNewest);
}

const sum = (arr) => arr.reduce((s, x) => s + (x.amount || 0), 0);

// Full summary for a period. Optional filter: {typeId, categoryId, personId}.
// - With a type chosen, general expenses are left out (they belong to no type).
// - With a category chosen, all expenses are left out (expenses belong to the whole type).
export function summarize(data, range, f = {}) {
  const incomes = filterIncomes(data, range, f);
  const expenses = f.categoryId ? [] : filterExpenses(data, range, { typeId: f.typeId, personId: f.personId });
  const typeExp = expenses.filter((x) => x.kind === 'type');
  const genExp = expenses.filter((x) => x.kind === 'general');
  const itemName = (id) => (data.items.find((i) => i.id === id) || {}).name || null;

  const groupItems = (list) => {
    const m = new Map();
    for (const x of list) {
      const k = itemName(x.itemId) ? x.itemId : '';
      const g = m.get(k) || { id: k, name: itemName(k), amount: 0, n: 0 };
      g.amount += x.amount; g.n += 1; m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.amount - a.amount);
  };

  const byType = data.types.filter((tp) => !f.typeId || tp.id === f.typeId).map((tp) => {
    const inc = incomes.filter((x) => x.typeId === tp.id);
    const exp = typeExp.filter((x) => x.typeId === tp.id);
    const known = new Set();
    const cats = data.categories.filter((c) => c.typeId === tp.id && (!f.categoryId || c.id === f.categoryId)).map((c) => {
      known.add(c.id);
      const l = inc.filter((x) => x.categoryId === c.id);
      return { id: c.id, name: c.name, income: sum(l), n: l.length };
    });
    const rest = inc.filter((x) => !known.has(x.categoryId));
    if (rest.length) cats.push({ id: '', name: null, income: sum(rest), n: rest.length });
    const income = sum(inc), expense = sum(exp);
    return { id: tp.id, name: tp.name, color: tp.color, income, expense, net: income - expense, nInc: inc.length, nExp: exp.length, cats, items: groupItems(exp) };
  });

  const byItem = groupItems(expenses).map((g) => {
    const own = expenses.filter((x) => (itemName(x.itemId) ? x.itemId : '') === g.id);
    return { ...g, type: sum(own.filter((x) => x.kind === 'type')), general: sum(own.filter((x) => x.kind === 'general')) };
  });

  const byPerson = data.people.filter((p) => !f.personId || p.id === f.personId).map((p) => {
    const inc = incomes.filter((x) => x.personId === p.id);
    const exp = expenses.filter((x) => x.personId === p.id);
    return { id: p.id, name: p.name, income: sum(inc), expense: sum(exp), nInc: inc.length, nExp: exp.length };
  });

  const totalIncome = sum(incomes), typeExpenses = sum(typeExp), generalExpenses = sum(genExp);
  return {
    incomes, expenses, typeExp, genExp, byType, byItem, byPerson, generalItems: groupItems(genExp),
    totalIncome, typeExpenses, generalExpenses,
    totalExpenses: typeExpenses + generalExpenses,
    net: totalIncome - typeExpenses - generalExpenses,
  };
}

// Time buckets for the chart. Returns {unit, buckets:[{key,income,expense}]}.
export function series(data, range, s) {
  const all = [...s.incomes, ...s.expenses];
  if (!all.length) return { unit: 'none', buckets: [] };
  const minD = all.reduce((m, x) => (x.date < m ? x.date : m), all[0].date);
  const maxD = all.reduce((m, x) => (x.date > m ? x.date : m), all[0].date);
  const from = range && range.from >= '1900' ? range.from : minD;
  const to = range && range.to <= '9000' ? range.to : maxD;
  const days = Math.round((parse(to) - parse(from)) / 864e5) + 1;
  const months = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  let unit = 'day';
  if (days > 62) unit = 'month';
  if (months > 36) unit = 'year';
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

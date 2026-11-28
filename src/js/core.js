// Data model, storage adapter and calculations. No DOM code here, so the
// same file can be reused by a future phone version.
//
// Model (schema 3): everything lives inside files.
//   files     {id, kind:'income'|'expense', name, color}
//             an income file holds income and the expenses spent for it;
//             an expense file holds expenses that belong to no income.
//   branches  {id, fileId, side:'income'|'expense', name}   subdivisions inside one file
//   people    {id, name}                                    names for the "by" field
//   incomes   {id, amount, fileId, branchId?, personId?, date, details}
//   expenses  {id, amount, fileId, branchId?, personId?, date, details}

export const SCHEMA = 3;
export const COLORS = ['#2F55C8', '#0B8A6B', '#C8372D', '#E5A520', '#7A4FD0', '#0E7C86', '#D4577E', '#5A6B8C', '#A6591A', '#3F8F2F'];

export function emptyData() {
  return {
    app: 'mizan', schema: SCHEMA,
    settings: { lang: 'ar', splash: true, pw: null, sound: true, volume: 0.5 },
    files: [], branches: [], people: [], incomes: [], expenses: [],
  };
}

const arr = (x) => (Array.isArray(x) ? x : []);

// Schema 1 (one level of "categories") -> schema 2 (types, categories, shared items).
function to2(d) {
  return {
    ...d, schema: 2,
    types: arr(d.categories).map((c) => ({ id: c.id, name: c.name, color: c.color })),
    categories: [], items: [],
    incomes: arr(d.incomes).map((x) => ({ ...x, typeId: x.categoryId || '', categoryId: '' })),
    expenses: arr(d.expenses).map((x) => {
      const { incomeId, categoryId, ...rest } = x;
      return { ...rest, kind: x.kind === 'private' ? 'general' : 'type', typeId: x.kind === 'private' ? '' : (categoryId || ''), itemId: '' };
    }),
  };
}

// Schema 2 -> schema 3: each type becomes an income file, its categories become income branches,
// each shared item becomes an expense branch inside every file it was used in, and general
// expenses move into one expense file named `generalName`.
function to3(d, generalName) {
  const files = arr(d.types).map((tp) => ({ id: tp.id, kind: 'income', name: tp.name, color: tp.color }));
  const branches = arr(d.categories).map((c) => ({ id: c.id, fileId: c.typeId, side: 'income', name: c.name }));
  const itemName = Object.fromEntries(arr(d.items).map((i) => [i.id, i.name]));
  let generalId = '';
  const made = {};
  const expBranch = (fileId, itemId) => {
    if (!itemId || !itemName[itemId]) return '';
    const k = fileId + '|' + itemId;
    if (!made[k]) { made[k] = 'b' + uid(); branches.push({ id: made[k], fileId, side: 'expense', name: itemName[itemId] }); }
    return made[k];
  };
  const expenses = arr(d.expenses).map((x) => {
    const { kind, typeId, itemId, ...rest } = x;
    let fileId = kind === 'general' ? '' : (typeId || '');
    if (!fileId) {
      if (!generalId) { generalId = 'f' + uid(); files.push({ id: generalId, kind: 'expense', name: generalName, color: '#5A6B8C' }); }
      fileId = generalId;
    }
    return { ...rest, fileId, branchId: expBranch(fileId, itemId) };
  });
  const incomes = arr(d.incomes).map((x) => { const { typeId, categoryId, ...rest } = x; return { ...rest, fileId: typeId || '', branchId: categoryId || '' }; });
  const { types, categories, items, ...rest } = d;
  return { ...rest, schema: 3, files, branches, incomes, expenses };
}

// Accepts saved data of any earlier schema and returns it in the current one, or null if it is not Mizan data.
export function normalize(d, generalName = 'General expenses') {
  const base = emptyData();
  if (!d || typeof d !== 'object' || d.app !== 'mizan') return null;
  let x = d;
  if ((x.schema || 1) < 2) x = to2(x);
  if (x.schema < 3) x = to3(x, generalName);
  const out = { ...base, ...x, schema: SCHEMA, settings: { ...base.settings, ...(d.settings || {}) } };
  for (const k of ['files', 'branches', 'people', 'incomes', 'expenses']) out[k] = arr(out[k]);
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
const match = (x, range, f, q) => inRange(x.date, range)
  && (!f.fileId || x.fileId === f.fileId)
  && (!f.branchId || x.branchId === f.branchId)
  && (!f.personId || x.personId === f.personId)
  && (!q || (x.details || '').toLowerCase().includes(q));

// Filter: {fileId, branchId, personId, q}
export function filterIncomes(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.incomes.filter((x) => match(x, range, f, q)).sort(byNewest);
}
export function filterExpenses(data, range, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return data.expenses.filter((x) => match(x, range, f, q)).sort(byNewest);
}

const sum = (list) => list.reduce((s, x) => s + (x.amount || 0), 0);

// Full summary for a period. Optional filter: {fileId, personId}.
//   remaining of an income file = its income - its expenses
//   final net = remaining of all income files - total of all expense files
export function summarize(data, range, f = {}) {
  const incomes = filterIncomes(data, range, { fileId: f.fileId, personId: f.personId });
  const expenses = filterExpenses(data, range, { fileId: f.fileId, personId: f.personId });
  const kindOf = Object.fromEntries(data.files.map((x) => [x.id, x.kind]));

  // Groups entries by branch; entries without a (known) branch are gathered in one row with name null.
  const group = (list, fileId, side) => {
    const own = data.branches.filter((b) => b.fileId === fileId && b.side === side);
    const ids = new Set(own.map((b) => b.id));
    const rows = own.map((b) => { const l = list.filter((x) => x.branchId === b.id); return { id: b.id, name: b.name, amount: sum(l), n: l.length }; });
    const rest = list.filter((x) => !ids.has(x.branchId));
    if (rest.length) rows.push({ id: '', name: null, amount: sum(rest), n: rest.length });
    return rows;
  };

  const byFile = data.files.filter((fl) => !f.fileId || fl.id === f.fileId).map((fl) => {
    const inc = incomes.filter((x) => x.fileId === fl.id);
    const exp = expenses.filter((x) => x.fileId === fl.id);
    const income = sum(inc), expense = sum(exp);
    return {
      id: fl.id, kind: fl.kind, name: fl.name, color: fl.color, income, expense, net: income - expense, nInc: inc.length, nExp: exp.length,
      incBranches: fl.kind === 'income' ? group(inc, fl.id, 'income') : [], expBranches: group(exp, fl.id, 'expense'),
    };
  });

  const byPerson = data.people.filter((p) => !f.personId || p.id === f.personId).map((p) => {
    const inc = incomes.filter((x) => x.personId === p.id);
    const exp = expenses.filter((x) => x.personId === p.id);
    return { id: p.id, name: p.name, income: sum(inc), expense: sum(exp), nInc: inc.length, nExp: exp.length };
  });

  const fileExp = expenses.filter((x) => kindOf[x.fileId] !== 'expense');
  const otherExp = expenses.filter((x) => kindOf[x.fileId] === 'expense');
  const totalIncome = sum(incomes), fileExpenses = sum(fileExp), otherExpenses = sum(otherExp);
  return {
    incomes, expenses, byFile, byPerson, nFileExp: fileExp.length, nOtherExp: otherExp.length,
    incomeFiles: byFile.filter((r) => r.kind === 'income'), expenseFiles: byFile.filter((r) => r.kind === 'expense'),
    totalIncome, fileExpenses, otherExpenses,
    totalExpenses: fileExpenses + otherExpenses,
    net: totalIncome - fileExpenses - otherExpenses,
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

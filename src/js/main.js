import { api } from './api.js';
import { t, setLang, lang, dir, LANGS, monthName } from './i18n.js';
import {
  emptyData, normalize, uid, todayStr, fmt, fmtDate, parseAmount, defaultPeriod, periodRange, shiftPeriod,
  filterIncomes, filterExpenses, summarize, series, makePassword, checkPassword, COLORS,
} from './core.js';
import { buildReport, periodLabel, balanceBars, esc, ic, money } from './report.js';

const $ = (sel, root = document) => root.querySelector(sel);

const S = {
  data: emptyData(),
  view: 'dashboard',
  period: defaultPeriod(),
  fInc: { q: '', categoryId: '', personId: '' },
  fExp: { q: '', kind: '', categoryId: '', personId: '' },
  rep: { categoryId: '', personId: '', sec: { summary: true, byCategory: true, byPerson: true, incomes: true, expenses: true } },
  upd: { state: 'idle', version: '', percent: 0, dismissed: false, manual: false },
  version: '',
};

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api.save(S.data), 120);
}

const cat = (id) => S.data.categories.find((c) => c.id === id);
const per = (id) => S.data.people.find((p) => p.id === id);
const range = () => periodRange(S.period);

// ============ shell ============
const NAV = [
  ['dashboard', 'navDashboard', 'layout-dashboard'],
  ['incomes', 'navIncomes', 'arrow-down-left'],
  ['expenses', 'navExpenses', 'arrow-up-right'],
  ['categories', 'navCategories', 'category'],
  ['people', 'navPeople', 'users'],
  ['reports', 'navReports', 'file-analytics'],
  ['settings', 'navSettings', 'settings'],
  ['about', 'navAbout', 'info-circle'],
];

function renderShell() {
  setLang(S.data.settings.lang);
  document.title = `${t('appName')} — ${t('tagline')}`;
  $('#tb-name').textContent = t('appName');
  $('#tb-tag').textContent = t('tagline');
  $('#nav').innerHTML = NAV.map(([id, key, icon]) => `
    <button class="nav-item${S.view === id ? ' on' : ''}" data-act="nav" data-v="${id}">${ic(icon)}<span>${t(key)}</span></button>`).join('');
  $('#side-credit').innerHTML = `<button class="credit" data-act="nav" data-v="about"><img src="assets/tavrio-mark.svg" alt=""><span>Tavrio Studio</span></button>`;
  renderUpdateBar();
  renderView();
}

function go(view) {
  S.view = view;
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
  renderView();
  $('#main').scrollTop = 0;
}

function renderView() {
  const views = { dashboard: vDashboard, incomes: vIncomes, expenses: vExpenses, categories: vCategories, people: vPeople, reports: vReports, settings: vSettings, about: vAbout };
  $('#view').innerHTML = views[S.view]();
  if (S.view === 'reports') fitPaper();
}

function head(title, actions = '') {
  return `<div class="page-head"><h1>${title}</h1><div class="head-actions">${actions}</div></div>`;
}

// ============ period control ============
function periodCtl() {
  const p = S.period;
  const rtl = dir() === 'rtl';
  const prevIc = rtl ? 'chevron-right' : 'chevron-left';
  const nextIc = rtl ? 'chevron-left' : 'chevron-right';
  const modes = [['day', 'pDay'], ['month', 'pMonth'], ['year', 'pYear'], ['all', 'pAll'], ['custom', 'pCustom']];
  const stepper = (inner) => `<button class="icon-btn" data-act="pstep" data-v="-1" title="${t('prev')}" aria-label="${t('prev')}">${ic(prevIc)}</button>${inner}<button class="icon-btn" data-act="pstep" data-v="1" title="${t('next')}" aria-label="${t('next')}">${ic(nextIc)}</button>`;
  let ctl = '';
  if (p.mode === 'day') ctl = stepper(`<input type="date" class="inp" data-ch="pday" value="${p.day}">`) + `<button class="btn btn-ghost btn-sm" data-act="ptoday">${t('today')}</button>`;
  if (p.mode === 'month') {
    const [py, pm] = p.month.split('-').map(Number);
    ctl = stepper(`<select class="inp" data-ch="pmon" aria-label="${t('pMonth')}">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${pm === i + 1 ? ' selected' : ''}>${monthName(i + 1)}</option>`).join('')}</select><input type="number" class="inp inp-year" data-ch="pmyear" min="2000" max="2100" value="${py}" aria-label="${t('pYear')}">`);
  }
  if (p.mode === 'year') ctl = stepper(`<input type="number" class="inp inp-year" data-ch="pyear" min="2000" max="2100" value="${p.year}">`);
  if (p.mode === 'custom') ctl = `<label class="inline">${t('from')}<input type="date" class="inp" data-ch="pfrom" value="${p.from}"></label><label class="inline">${t('to')}<input type="date" class="inp" data-ch="pto" value="${p.to}"></label>`;
  return `<div class="period">
    <div class="seg" role="tablist">${modes.map(([m, k]) => `<button role="tab" aria-selected="${p.mode === m}" class="seg-btn${p.mode === m ? ' on' : ''}" data-act="pmode" data-v="${m}">${t(k)}</button>`).join('')}</div>
    <div class="period-ctl">${ctl}</div>
    <div class="period-label">${ic('calendar-event')} ${esc(periodLabel(p))}</div>
  </div>`;
}

// ============ dashboard ============
function vDashboard() {
  const s = summarize(S.data, range());
  const hasAny = s.incomes.length || s.expenses.length;
  const netCls = s.net < 0 ? ' neg' : '';
  const hero = `<section class="hero">
    <div class="hero-net">
      <div class="hero-l">${t('netProfit')}</div>
      <div class="hero-v${netCls}">${money(s.net)}</div>
      <div class="hero-sub">${esc(periodLabel(S.period))}</div>
    </div>
    <div class="hero-bal">${balanceBars(s)}</div>
  </section>`;

  const tiles = `<section class="tiles">
    ${tile('k-inc', 'arrow-down-left', t('totalIncome'), s.totalIncome, s.incomes.length)}
    ${tile('k-exp', 'arrow-up-right', t('catExpenses'), s.catExpenses, s.catExp.length)}
    ${tile('k-priv', 'wallet', t('privExpenses'), s.privExpenses, s.privExp.length)}
  </section>`;

  const maxInc = Math.max(1, ...s.byCategory.map((r) => r.income));
  const rows = s.byCategory.filter((r) => r.income || r.expense);
  const catCard = `<section class="card">
    <div class="card-h"><h2>${ic('category')} ${t('byCategory')}</h2></div>
    ${rows.length || s.privExpenses ? `<table class="tbl"><thead><tr><th>${t('category')}</th><th class="n">${t('incomes')}</th><th class="n">${t('expenses')}</th><th class="n">${t('net')}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><div class="cat-cell"><i class="dot" style="background:${esc(r.color)}"></i><span>${esc(r.name)}</span></div><div class="mini-track"><span style="width:${(r.income / maxInc * 100).toFixed(1)}%;background:${esc(r.color)}"></span></div></td><td class="n">${money(r.income)}</td><td class="n">${money(r.expense)}</td><td class="n b${r.net < 0 ? ' neg' : ''}">${money(r.net)}</td></tr>`).join('')}
      ${s.privExpenses ? `<tr><td><div class="cat-cell"><i class="dot" style="background:#8A93AE"></i><span>${t('privateRow')}</span></div></td><td class="n muted">—</td><td class="n">${money(s.privExpenses)}</td><td class="n b neg">${money(-s.privExpenses)}</td></tr>` : ''}
      </tbody><tfoot><tr><td>${t('total')}</td><td class="n">${money(s.totalIncome)}</td><td class="n">${money(s.totalExpenses)}</td><td class="n${s.net < 0 ? ' neg' : ''}">${money(s.net)}</td></tr></tfoot></table>` : emptyBox('chart-bar', t('noData'))}
  </section>`;

  const pRows = s.byPerson.filter((r) => r.income || r.expense);
  const perCard = `<section class="card">
    <div class="card-h"><h2>${ic('users')} ${t('byPerson')}</h2></div>
    ${pRows.length ? `<table class="tbl"><thead><tr><th>${t('name')}</th><th class="n">${t('broughtIncome')}</th><th class="n">${t('paidExpenses')}</th></tr></thead><tbody>
      ${pRows.map((r) => `<tr><td><div class="cat-cell"><span class="avatar">${ic('user')}</span><span>${esc(r.name)}</span></div></td><td class="n">${money(r.income)}</td><td class="n">${money(r.expense)}</td></tr>`).join('')}
    </tbody></table>` : emptyBox('users', t('noData'))}
  </section>`;

  const recent = [...s.incomes.map((x) => ({ ...x, _k: 'inc' })), ...s.expenses.map((x) => ({ ...x, _k: 'exp' }))]
    .sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 7);
  const recentCard = `<section class="card">
    <div class="card-h"><h2>${ic('history')} ${t('recent')}</h2></div>
    ${recent.length ? `<ul class="feed">${recent.map((x) => {
    const title = x._k === 'inc' ? (cat(x.categoryId)?.name || '') : (x.kind === 'private' ? t('kindPrivateShort') : (cat(x.categoryId)?.name || ''));
    return `<li><span class="feed-ic ${x._k}">${ic(x._k === 'inc' ? 'arrow-down-left' : 'arrow-up-right')}</span>
        <div class="feed-main"><div class="feed-t">${esc(title)}${x.details ? ` <span class="muted">· ${esc(x.details)}</span>` : ''}</div><div class="feed-s"><span dir="ltr">${fmtDate(x.date)}</span>${per(x.personId) ? ` · ${t('by')} ${esc(per(x.personId).name)}` : ''}</div></div>
        <div class="feed-a">${x._k === 'exp' ? '<span class="sign">−</span>' : '<span class="sign">+</span>'}${money(x.amount)}</div></li>`;
  }).join('')}</ul>` : emptyBox('history', t('noData'))}
  </section>`;

  return head(t('navDashboard'), `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button><button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button>`)
    + periodCtl()
    + (S.data.categories.length ? '' : `<section class="card">${emptyBox('category', t('emptyCategories'), `<button class="btn btn-gold" data-act="addCategory">${ic('plus')}${t('addCategory')}</button>`)}</section>`)
    + hero + tiles
    + (hasAny && S.period.mode !== 'day' ? chartCard(s) : '')
    + `<div class="grid-2">${catCard}<div class="stack">${perCard}${recentCard}</div></div>`;
}

function tile(cls, icon, label, value, n) {
  return `<div class="tile ${cls}"><div class="tile-ic">${ic(icon)}</div><div><div class="tile-l">${label}</div><div class="tile-v">${money(value)}</div><div class="tile-s">${t('count')}: <span dir="ltr">${n}</span></div></div></div>`;
}

function emptyBox(icon, text, action = '') {
  return `<div class="empty-box">${ic(icon)}<p>${text}</p>${action}</div>`;
}

function chartCard(s) {
  const { unit, buckets } = series(S.data, range(), s);
  if (!buckets.length) return '';
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.income, b.expense)));
  const nice = niceMax(max);
  const n = buckets.length;
  const every = Math.ceil(n / 12);
  const label = (b) => {
    if (unit === 'day') return String(Number(b.key.slice(8)));
    if (unit === 'month') return monthName(Number(b.key.slice(5)));
    return b.key;
  };
  const full = (b) => {
    if (unit === 'day') return fmtDate(b.key);
    if (unit === 'month') return `${monthName(Number(b.key.slice(5)))} ${b.key.slice(0, 4)}`;
    return b.key;
  };
  return `<section class="card">
    <div class="card-h"><h2>${ic('chart-bar')} ${t('overTime')}</h2>
      <div class="legend"><span><i class="sw inc"></i>${t('incomes')}</span><span><i class="sw exp"></i>${t('expenses')}</span></div></div>
    <div class="chart">
      <div class="chart-y"><span>${fmt(nice)}</span><span>${fmt(nice / 2)}</span><span>0</span></div>
      <div class="chart-plot">
        <div class="chart-grid"><i></i><i></i><i></i></div>
        <div class="chart-cols">${buckets.map((b, i) => `<div class="col" tabindex="0" data-tip="${esc(full(b))}|${b.income}|${b.expense}">
          <div class="bars"><span class="bar inc" style="height:${(b.income / nice * 100).toFixed(2)}%"></span><span class="bar exp" style="height:${(b.expense / nice * 100).toFixed(2)}%"></span></div>
          <div class="xl">${i % every === 0 ? esc(label(b)) : ''}</div></div>`).join('')}</div>
      </div>
    </div>
  </section>`;
}

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  const step = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return step * p;
}

// ============ incomes ============
function opts(list, sel, allLabel) {
  return `<option value="">${allLabel}</option>` + list.map((x) => `<option value="${x.id}"${sel === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
}

function vIncomes() {
  const f = S.fInc;
  return head(t('navIncomes'), `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button>`)
    + periodCtl()
    + `<div class="toolbar">
      <div class="search">${ic('search')}<input class="inp" data-in="incQ" placeholder="${t('search')}" value="${esc(f.q)}"></div>
      <select class="inp" data-ch="incCat">${opts(S.data.categories, f.categoryId, t('allCategories'))}</select>
      <select class="inp" data-ch="incPer">${opts(S.data.people, f.personId, t('allPeople'))}</select>
    </div><div id="list">${incomesList()}</div>`;
}

function incomesList() {
  const list = filterIncomes(S.data, range(), S.fInc);
  if (!list.length) return `<section class="card">${emptyBox('arrow-down-left', t('emptyIncomes'))}</section>`;
  const total = list.reduce((a, x) => a + x.amount, 0);
  const linked = {};
  for (const e of S.data.expenses) if (e.incomeId) linked[e.incomeId] = (linked[e.incomeId] || 0) + e.amount;
  return `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('date')}</th><th>${t('category')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th><th class="n">${t('itsExpenses')}</th><th class="act"></th></tr></thead><tbody>
    ${list.map((x) => `<tr>
      <td dir="ltr" class="d">${fmtDate(x.date)}</td>
      <td><span class="chip"><i class="dot" style="background:${esc(cat(x.categoryId)?.color || '#999')}"></i>${esc(cat(x.categoryId)?.name || t('unspecified'))}</span></td>
      <td class="w">${esc(x.details) || '<span class="muted">—</span>'}</td>
      <td>${esc(per(x.personId)?.name || '') || '<span class="muted">—</span>'}</td>
      <td class="n b">${money(x.amount)}</td>
      <td class="n">${linked[x.id] ? money(linked[x.id]) : '<span class="muted">—</span>'}</td>
      <td class="act"><button class="icon-btn" data-act="addExpenseFor" data-id="${x.id}" title="${t('addExpenseFor')}" aria-label="${t('addExpenseFor')}">${ic('receipt-2')}</button><button class="icon-btn" data-act="editIncome" data-id="${x.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delIncome" data-id="${x.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td>
    </tr>`).join('')}
    </tbody><tfoot><tr><td colspan="4">${t('total')} <span class="muted">(${list.length})</span></td><td class="n">${money(total)}</td><td colspan="2"></td></tr></tfoot></table></section>`;
}

// ============ expenses ============
function vExpenses() {
  const f = S.fExp;
  return head(t('navExpenses'), `<button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button>`)
    + periodCtl()
    + `<div class="toolbar">
      <div class="search">${ic('search')}<input class="inp" data-in="expQ" placeholder="${t('search')}" value="${esc(f.q)}"></div>
      <select class="inp" data-ch="expKind"><option value="">${t('allTypes')}</option><option value="category"${f.kind === 'category' ? ' selected' : ''}>${t('kindCategoryShort')}</option><option value="private"${f.kind === 'private' ? ' selected' : ''}>${t('kindPrivateShort')}</option></select>
      <select class="inp" data-ch="expCat">${opts(S.data.categories, f.categoryId, t('allCategories'))}</select>
      <select class="inp" data-ch="expPer">${opts(S.data.people, f.personId, t('allPeople'))}</select>
    </div><div id="list">${expensesList()}</div>`;
}

function incomeLabel(x) {
  return `${fmtDate(x.date)} — ${x.details || cat(x.categoryId)?.name || ''} — ${fmt(x.amount)}`;
}

function expensesList() {
  const list = filterExpenses(S.data, range(), S.fExp);
  if (!list.length) return `<section class="card">${emptyBox('arrow-up-right', t('emptyExpenses'))}</section>`;
  const total = list.reduce((a, x) => a + x.amount, 0);
  return `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('date')}</th><th>${t('type')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th><th class="act"></th></tr></thead><tbody>
    ${list.map((x) => {
    const inc = x.incomeId ? S.data.incomes.find((i) => i.id === x.incomeId) : null;
    return `<tr>
      <td dir="ltr" class="d">${fmtDate(x.date)}</td>
      <td>${x.kind === 'private' ? `<span class="chip chip-priv">${ic('wallet')}${t('kindPrivateShort')}</span>` : `<span class="chip"><i class="dot" style="background:${esc(cat(x.categoryId)?.color || '#999')}"></i>${esc(cat(x.categoryId)?.name || t('unspecified'))}</span>`}</td>
      <td class="w">${esc(x.details) || '<span class="muted">—</span>'}${inc ? `<div class="sub">${ic('link')} ${t('linkedTo')}: <span dir="auto">${esc(incomeLabel(inc))}</span></div>` : ''}</td>
      <td>${esc(per(x.personId)?.name || '') || '<span class="muted">—</span>'}</td>
      <td class="n b">${money(x.amount)}</td>
      <td class="act"><button class="icon-btn" data-act="editExpense" data-id="${x.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delExpense" data-id="${x.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td>
    </tr>`;
  }).join('')}
    </tbody><tfoot><tr><td colspan="4">${t('total')} <span class="muted">(${list.length})</span></td><td class="n">${money(total)}</td><td></td></tr></tfoot></table></section>`;
}

// ============ categories & people ============
function vCategories() {
  const s = summarize(S.data, null);
  const body = S.data.categories.length ? `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('category')}</th><th class="n">${t('incomes')}</th><th class="n">${t('expenses')}</th><th class="n">${t('net')}</th><th class="act"></th></tr></thead><tbody>
    ${s.byCategory.map((r) => `<tr><td><div class="cat-cell"><i class="dot dot-lg" style="background:${esc(r.color)}"></i><span class="b">${esc(r.name)}</span></div></td>
      <td class="n">${money(r.income)} <span class="muted">(${r.nInc})</span></td><td class="n">${money(r.expense)} <span class="muted">(${r.nExp})</span></td><td class="n b${r.net < 0 ? ' neg' : ''}">${money(r.net)}</td>
      <td class="act"><button class="icon-btn" data-act="editCategory" data-id="${r.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delCategory" data-id="${r.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td></tr>`).join('')}
    </tbody></table></section><p class="note">${ic('info-circle')} ${t('pAll')}</p>`
    : `<section class="card">${emptyBox('category', t('emptyCategories'), `<button class="btn btn-primary" data-act="addCategory">${ic('plus')}${t('addCategory')}</button>`)}</section>`;
  return head(t('navCategories'), `<button class="btn btn-primary" data-act="addCategory">${ic('plus')}${t('addCategory')}</button>`) + body;
}

function vPeople() {
  const s = summarize(S.data, null);
  const body = S.data.people.length ? `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('name')}</th><th class="n">${t('broughtIncome')}</th><th class="n">${t('paidExpenses')}</th><th class="act"></th></tr></thead><tbody>
    ${s.byPerson.map((r) => `<tr><td><div class="cat-cell"><span class="avatar">${ic('user')}</span><span class="b">${esc(r.name)}</span></div></td>
      <td class="n">${money(r.income)} <span class="muted">(${r.nInc})</span></td><td class="n">${money(r.expense)} <span class="muted">(${r.nExp})</span></td>
      <td class="act"><button class="icon-btn" data-act="editPerson" data-id="${r.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delPerson" data-id="${r.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td></tr>`).join('')}
    </tbody></table></section><p class="note">${ic('info-circle')} ${t('pAll')}</p>`
    : `<section class="card">${emptyBox('users', t('emptyPeople'), `<button class="btn btn-primary" data-act="addPerson">${ic('plus')}${t('addPerson')}</button>`)}</section>`;
  return head(t('navPeople'), `<button class="btn btn-primary" data-act="addPerson">${ic('plus')}${t('addPerson')}</button>`) + body;
}

// ============ reports ============
function reportDoc() {
  const r = buildReport(S.data, { period: S.period, ...S.rep });
  const stamp = periodLabel(S.period).replace(/[\\/:*?"<>|]/g, '-');
  return { html: r.html, lang: document.documentElement.lang, dir: dir(), title: `${t('reportTitle')} - ${stamp}`, fileName: `${t('appName')} - ${stamp}.pdf` };
}

function vReports() {
  const secs = [['summary', 'secSummary'], ['byCategory', 'secByCategory'], ['byPerson', 'secByPerson'], ['incomes', 'secIncomes'], ['expenses', 'secExpenses']];
  return head(t('navReports'), `<button class="btn btn-ghost" data-act="printReport">${ic('printer')}${t('print')}</button><button class="btn btn-gold" data-act="pdfReport">${ic('file-type-pdf')}${t('savePdf')}</button>`)
    + periodCtl()
    + `<div class="report-layout">
      <aside class="card report-opts">
        <h2>${ic('filter')} ${t('filterLabel')}</h2>
        <label class="fld"><span>${t('category')}</span><select class="inp" data-ch="repCat">${opts(S.data.categories, S.rep.categoryId, t('allCategories'))}</select></label>
        <label class="fld"><span>${t('by')}</span><select class="inp" data-ch="repPer">${opts(S.data.people, S.rep.personId, t('allPeople'))}</select></label>
        <h2>${ic('list-check')} ${t('reportOptions')}</h2>
        ${secs.map(([k, key]) => `<label class="check"><input type="checkbox" data-ch="repSec" data-v="${k}"${S.rep.sec[k] ? ' checked' : ''}><span>${t(key)}</span></label>`).join('')}
      </aside>
      <div class="paper-wrap" id="paper-wrap"><div class="paper" id="paper">${reportDoc().html}</div></div>
    </div>`;
}

function fitPaper() {
  const wrap = $('#paper-wrap'), paper = $('#paper');
  if (!wrap || !paper) return;
  const scale = Math.min(1, (wrap.clientWidth - 32) / 794);
  paper.style.zoom = scale;
}

// ============ settings & about ============
function vSettings() {
  const st = S.data.settings;
  const u = S.upd;
  let updMsg = '';
  if (u.state === 'checking') updMsg = `<span class="status">${ic('loader-2')} ${t('checking')}</span>`;
  else if (u.state === 'none') updMsg = `<span class="status ok">${ic('circle-check')} ${t('upToDate')}</span>`;
  else if (u.state === 'available') updMsg = `<span class="status gold">${ic('sparkles')} ${t('updAvailable', { v: u.version })}</span>`;
  else if (u.state === 'downloading') updMsg = `<span class="status">${ic('download')} ${t('updDownloading', { p: u.percent })}</span>`;
  else if (u.state === 'ready') updMsg = `<span class="status ok">${ic('circle-check')} ${t('updReady')}</span>`;
  else if (u.state === 'error') updMsg = `<span class="status bad">${ic('alert-triangle')} ${t('updError')}</span>`;
  else if (u.state === 'disabled') updMsg = `<span class="status">${ic('info-circle')} ${t('updOff')}</span>`;

  return head(t('navSettings')) + `<div class="settings">
    <section class="card"><h2>${ic('language')} ${t('language')}</h2>
      <div class="lang-grid">${LANGS.map((l) => `<button class="lang-btn${st.lang === l.code ? ' on' : ''}" data-act="setLang" data-v="${l.code}" dir="${l.dir}">${esc(l.name)}${st.lang === l.code ? ic('check') : ''}</button>`).join('')}</div>
    </section>
    <section class="card"><h2>${ic('lock')} ${t('security')}</h2>
      <p class="p">${st.pw ? t('pwOn') : t('pwOff')}</p>
      <div class="row">${st.pw ? `<button class="btn btn-ghost" data-act="pwChange">${ic('key')}${t('pwChange')}</button><button class="btn btn-ghost danger" data-act="pwRemove">${ic('lock-open')}${t('pwRemove')}</button>` : `<button class="btn btn-primary" data-act="pwSet">${ic('key')}${t('pwSet')}</button>`}</div>
    </section>
    <section class="card"><h2>${ic('database')} ${t('backup')}</h2>
      <p class="p">${t('backupNote')}</p>
      <div class="row"><button class="btn btn-primary" data-act="backupExport">${ic('download')}${t('backupExport')}</button><button class="btn btn-ghost" data-act="backupImport">${ic('upload')}${t('backupImport')}</button></div>
    </section>
    <section class="card"><h2>${ic('player-play')} ${t('startup')}</h2>
      <label class="switch"><input type="checkbox" data-ch="splash"${st.splash ? ' checked' : ''}><i></i><span>${t('splashToggle')}</span></label>
    </section>
    <section class="card"><h2>${ic('refresh')} ${t('updates')}</h2>
      <p class="p">${t('version')}: <b dir="ltr">${esc(S.version)}</b></p>
      <div class="row"><button class="btn btn-ghost" data-act="checkUpdates"${u.state === 'checking' || u.state === 'downloading' ? ' disabled' : ''}>${ic('refresh')}${t('checkUpdates')}</button>
      ${u.state === 'available' ? `<button class="btn btn-gold" data-act="updNow">${ic('download')}${t('updNow')}</button>` : ''}
      ${u.state === 'ready' ? `<button class="btn btn-gold" data-act="updInstall">${ic('refresh')}${t('updRestart')}</button>` : ''}
      ${updMsg}</div>
    </section>
  </div>`;
}

function vAbout() {
  return head(t('navAbout')) + `<div class="about">
    <section class="card about-app">
      <img class="about-icon" src="assets/icon.svg" alt="">
      <h2>${t('appName')}</h2>
      <p class="about-tag">${t('tagline')}</p>
      <p class="p">${t('aboutText')}</p>
      <p class="ver">${t('version')} <b dir="ltr">${esc(S.version)}</b></p>
    </section>
    <section class="card about-dev">
      <p class="about-by">${t('developedBy')}</p>
      <img class="about-logo" src="assets/tavrio-logo-horizontal.svg" alt="Tavrio Studio">
      <button class="btn btn-primary" data-act="openSite">${ic('external-link')}${t('visitSite')}</button>
      <p class="about-url" dir="ltr">tavriostudio.com</p>
      <p class="muted small">© <span dir="ltr">${new Date().getFullYear()}</span> Tavrio Studio. ${t('rights')}.</p>
    </section>
  </div>`;
}

// ============ update bar ============
function renderUpdateBar() {
  const bar = $('#updbar');
  const u = S.upd;
  let html = '';
  if (u.state === 'available' && !u.dismissed) {
    html = `<div class="upd-in">${ic('sparkles')}<span>${t('updAvailable', { v: u.version })}</span><button class="btn btn-navy btn-sm" data-act="updNow">${ic('download')}${t('updNow')}</button><button class="btn btn-clear btn-sm" data-act="updLater">${t('updLater')}</button></div>`;
  } else if (u.state === 'downloading') {
    html = `<div class="upd-in">${ic('download')}<span>${t('updDownloading', { p: u.percent })}</span><div class="upd-prog"><i style="width:${u.percent}%"></i></div></div>`;
  } else if (u.state === 'ready') {
    html = `<div class="upd-in">${ic('circle-check')}<span>${t('updReady')}</span><button class="btn btn-navy btn-sm" data-act="updInstall">${ic('refresh')}${t('updRestart')}</button></div>`;
  }
  bar.innerHTML = html;
  bar.hidden = !html;
}

function onUpdate(evt) {
  const u = S.upd;
  if (evt.type === 'checking') u.state = 'checking';
  if (evt.type === 'available') { u.state = 'available'; u.version = evt.version; u.dismissed = false; }
  if (evt.type === 'none') u.state = 'none';
  if (evt.type === 'progress') { u.state = 'downloading'; u.percent = Math.round(evt.percent || 0); }
  if (evt.type === 'ready') u.state = 'ready';
  if (evt.type === 'error') u.state = u.manual || u.state === 'downloading' ? 'error' : 'idle';
  if (evt.type === 'disabled') u.state = u.manual ? 'disabled' : 'idle';
  renderUpdateBar();
  if (S.view === 'settings') renderView();
}

// ============ modal, toast ============
let modalState = null;
function openModal({ title, icon, body, submit, submitCls = 'btn-primary', onSubmit, onChange, wide }) {
  modalState = { onSubmit, onChange };
  $('#modal-root').innerHTML = `<div class="overlay" data-act="overlay"><form class="modal${wide ? ' wide' : ''}" novalidate>
    <div class="modal-h"><h2>${icon ? ic(icon) : ''}${title}</h2><button type="button" class="icon-btn" data-act="closeModal" aria-label="${t('close')}">${ic('x')}</button></div>
    <div class="modal-b">${body}</div>
    <div class="modal-f"><button type="button" class="btn btn-ghost" data-act="closeModal">${t('cancel')}</button><button type="submit" class="btn ${submitCls}">${submit}</button></div>
  </form></div>`;
  const first = $('#modal-root [autofocus]') || $('#modal-root input, #modal-root select');
  if (first) setTimeout(() => first.focus(), 30);
}
function closeModal() { modalState = null; $('#modal-root').innerHTML = ''; }
function fieldErr(name, msg) {
  const el = $(`#modal-root [data-err="${name}"]`);
  if (el) el.textContent = msg || '';
  return !msg;
}
function confirmBox(text, yes, cb, cls = 'btn-exp') {
  openModal({ title: yes, icon: 'alert-triangle', body: `<p class="p">${text}</p>`, submit: yes, submitCls: cls, onSubmit: () => { closeModal(); cb(); } });
}
let toastTimer = null;
function toast(msg, action) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast">${ic('circle-check')}<span>${esc(msg)}</span>${action ? `<button class="btn btn-clear btn-sm" data-act="toastAct">${esc(action.label)}</button>` : ''}</div>`;
  root._action = action;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, action ? 7000 : 2600);
}

// ============ forms ============
function pickOrNew(name, list, value, newKey, placeholderKey, allowEmpty) {
  return `<select class="inp" name="${name}" data-pick>
      ${allowEmpty ? `<option value="">${t('unspecified')}</option>` : (list.length ? '' : `<option value="" disabled selected hidden></option>`)}
      ${list.map((x) => `<option value="${x.id}"${value === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}
      <option value="__new">${t(newKey)}</option>
    </select>
    <input class="inp new-inp" name="${name}New" placeholder="${t(placeholderKey)}" hidden>`;
}
function syncPick(form) {
  form.querySelectorAll('select[data-pick]').forEach((sel) => {
    const inp = sel.nextElementSibling;
    const on = sel.value === '__new';
    if (inp.hidden === on) { inp.hidden = !on; if (on) inp.focus(); }
  });
}
// Resolves a select-or-new field to an id, creating the item when needed. Returns null when a new name is missing.
function resolvePick(fd, name, listKey) {
  const v = fd.get(name);
  if (v !== '__new') return v || '';
  const nm = (fd.get(name + 'New') || '').trim();
  if (!nm) return null;
  const list = S.data[listKey];
  const hit = list.find((x) => x.name.trim() === nm);
  if (hit) return hit.id;
  const item = listKey === 'categories' ? { id: uid(), name: nm, color: COLORS[list.length % COLORS.length] } : { id: uid(), name: nm };
  list.push(item);
  return item.id;
}

function amountField(value) {
  return `<label class="fld"><span>${t('amount')}</span><div class="amount"><input class="inp" name="amount" dir="ltr" inputmode="numeric" autocomplete="off" data-in="amount" value="${value ? fmt(value) : ''}" autofocus><em>${t('cur')}</em></div><div class="err" data-err="amount"></div></label>`;
}

function incomeForm(id) {
  const x = id ? S.data.incomes.find((i) => i.id === id) : null;
  const st = S.data.settings;
  const v = x || { amount: 0, categoryId: S.fInc.categoryId || S.data.categories[0]?.id || '', personId: st.lastIncPerson && per(st.lastIncPerson) ? st.lastIncPerson : '', date: S.period.mode === 'day' ? S.period.day : todayStr(), details: '' };
  openModal({
    title: x ? t('editIncome') : t('addIncome'), icon: 'arrow-down-left', submit: `${ic('check')}${t('save')}`, submitCls: 'btn-inc',
    body: `<div class="form-grid">
      ${amountField(v.amount)}
      <label class="fld"><span>${t('date')}</span><input class="inp" type="date" name="date" value="${v.date}"><div class="err" data-err="date"></div></label>
      <label class="fld"><span>${t('category')}</span>${pickOrNew('categoryId', S.data.categories, v.categoryId, 'newCategory', 'newCategoryName', false)}<div class="err" data-err="categoryId"></div></label>
      <label class="fld"><span>${t('by')}</span>${pickOrNew('personId', S.data.people, v.personId, 'newPerson', 'newPersonName', true)}<div class="err" data-err="personId"></div></label>
      <label class="fld span-2"><span>${t('details')}</span><textarea class="inp" name="details" rows="3" placeholder="${t('detailsHint')}">${esc(v.details)}</textarea></label>
    </div>`,
    onChange: (form) => syncPick(form),
    onSubmit: (form) => {
      const fd = new FormData(form);
      const amount = parseAmount(fd.get('amount'));
      let ok = fieldErr('amount', amount > 0 ? '' : t('errAmount'));
      ok = fieldErr('date', fd.get('date') ? '' : t('errDate')) && ok;
      const rawCat = fd.get('categoryId');
      if (!rawCat || (rawCat === '__new' && !(fd.get('categoryIdNew') || '').trim())) ok = fieldErr('categoryId', t('errCategory')) && false; else fieldErr('categoryId', '');
      if (fd.get('personId') === '__new' && !(fd.get('personIdNew') || '').trim()) ok = fieldErr('personId', t('errName')) && false; else fieldErr('personId', '');
      if (!ok) return;
      const rec = { amount, date: fd.get('date'), categoryId: resolvePick(fd, 'categoryId', 'categories'), personId: resolvePick(fd, 'personId', 'people'), details: (fd.get('details') || '').trim() };
      if (x) Object.assign(x, rec); else S.data.incomes.push({ id: uid(), createdAt: new Date().toISOString(), ...rec });
      S.data.settings.lastIncPerson = rec.personId;
      persist(); closeModal(); renderView(); toast(t('saved'));
    },
  });
  syncPick($('#modal-root form'));
}

function incomeOptions(categoryId, selected) {
  const list = S.data.incomes.filter((i) => i.categoryId === categoryId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 150);
  return `<option value="">${t('notLinked')}</option>` + list.map((i) => `<option value="${i.id}"${selected === i.id ? ' selected' : ''}>${esc(incomeLabel(i))}</option>`).join('');
}

function expenseForm(id, preset) {
  const x = id ? S.data.expenses.find((i) => i.id === id) : null;
  const st = S.data.settings;
  const v = x || {
    amount: 0, kind: S.fExp.kind || 'category', categoryId: S.fExp.categoryId || S.data.categories[0]?.id || '', incomeId: '',
    personId: st.lastExpPerson && per(st.lastExpPerson) ? st.lastExpPerson : '', date: S.period.mode === 'day' ? S.period.day : todayStr(), details: '', ...(preset || {}),
  };
  openModal({
    title: x ? t('editExpense') : t('addExpense'), icon: 'arrow-up-right', submit: `${ic('check')}${t('save')}`, submitCls: 'btn-exp',
    body: `<div class="form-grid">
      <div class="fld span-2"><span>${t('type')}</span><div class="seg seg-full">
        <label class="seg-btn"><input type="radio" name="kind" value="category"${v.kind === 'category' ? ' checked' : ''}>${ic('category')}${t('kindCategory')}</label>
        <label class="seg-btn"><input type="radio" name="kind" value="private"${v.kind === 'private' ? ' checked' : ''}>${ic('wallet')}${t('kindPrivate')}</label></div></div>
      ${amountField(v.amount)}
      <label class="fld"><span>${t('date')}</span><input class="inp" type="date" name="date" value="${v.date}"><div class="err" data-err="date"></div></label>
      <label class="fld" data-only="category"><span>${t('category')}</span>${pickOrNew('categoryId', S.data.categories, v.categoryId, 'newCategory', 'newCategoryName', false)}<div class="err" data-err="categoryId"></div></label>
      <label class="fld"><span>${t('by')}</span>${pickOrNew('personId', S.data.people, v.personId, 'newPerson', 'newPersonName', true)}<div class="err" data-err="personId"></div></label>
      <label class="fld span-2" data-only="category"><span>${t('linkedIncome')}</span><select class="inp" name="incomeId">${incomeOptions(v.categoryId, v.incomeId)}</select></label>
      <label class="fld span-2"><span>${t('details')}</span><textarea class="inp" name="details" rows="3" placeholder="${t('detailsHint')}">${esc(v.details)}</textarea></label>
    </div>`,
    onChange: (form, e) => {
      syncPick(form);
      const kind = form.elements.kind.value;
      form.querySelectorAll('[data-only="category"]').forEach((el) => { el.hidden = kind !== 'category'; });
      if (e && e.target.name === 'categoryId') form.elements.incomeId.innerHTML = incomeOptions(e.target.value, '');
    },
    onSubmit: (form) => {
      const fd = new FormData(form);
      const kind = fd.get('kind');
      const amount = parseAmount(fd.get('amount'));
      let ok = fieldErr('amount', amount > 0 ? '' : t('errAmount'));
      ok = fieldErr('date', fd.get('date') ? '' : t('errDate')) && ok;
      if (kind === 'category') {
        const rawCat = fd.get('categoryId');
        if (!rawCat || (rawCat === '__new' && !(fd.get('categoryIdNew') || '').trim())) ok = fieldErr('categoryId', t('errCategory')) && false; else fieldErr('categoryId', '');
      }
      if (fd.get('personId') === '__new' && !(fd.get('personIdNew') || '').trim()) ok = fieldErr('personId', t('errName')) && false; else fieldErr('personId', '');
      if (!ok) return;
      const rec = {
        kind, amount, date: fd.get('date'),
        categoryId: kind === 'category' ? resolvePick(fd, 'categoryId', 'categories') : '',
        incomeId: kind === 'category' ? (fd.get('incomeId') || '') : '',
        personId: resolvePick(fd, 'personId', 'people'), details: (fd.get('details') || '').trim(),
      };
      if (x) Object.assign(x, rec); else S.data.expenses.push({ id: uid(), createdAt: new Date().toISOString(), ...rec });
      S.data.settings.lastExpPerson = rec.personId;
      persist(); closeModal(); renderView(); toast(t('saved'));
    },
  });
  const form = $('#modal-root form');
  syncPick(form);
  form.querySelectorAll('[data-only="category"]').forEach((el) => { el.hidden = v.kind !== 'category'; });
}

function categoryForm(id) {
  const x = id ? cat(id) : null;
  const color = x?.color || COLORS[S.data.categories.length % COLORS.length];
  openModal({
    title: x ? t('editCategory') : t('addCategory'), icon: 'category', submit: `${ic('check')}${t('save')}`,
    body: `<label class="fld"><span>${t('name')}</span><input class="inp" name="name" value="${esc(x?.name || '')}" autofocus><div class="err" data-err="name"></div></label>
      <div class="fld"><span>${t('color')}</span><div class="swatches">${COLORS.map((c) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}"${c === color ? ' checked' : ''}><i></i></label>`).join('')}</div></div>`,
    onSubmit: (form) => {
      const fd = new FormData(form);
      const name = (fd.get('name') || '').trim();
      if (!fieldErr('name', name ? '' : t('errName'))) return;
      if (S.data.categories.some((c) => c.name.trim() === name && c !== x)) return fieldErr('name', t('errExists'));
      if (x) { x.name = name; x.color = fd.get('color'); } else S.data.categories.push({ id: uid(), name, color: fd.get('color') });
      persist(); closeModal(); renderView(); toast(t('saved'));
    },
  });
}

function personForm(id) {
  const x = id ? per(id) : null;
  openModal({
    title: x ? t('editPerson') : t('addPerson'), icon: 'user', submit: `${ic('check')}${t('save')}`,
    body: `<label class="fld"><span>${t('name')}</span><input class="inp" name="name" value="${esc(x?.name || '')}" autofocus><div class="err" data-err="name"></div></label>`,
    onSubmit: (form) => {
      const name = (new FormData(form).get('name') || '').trim();
      if (!fieldErr('name', name ? '' : t('errName'))) return;
      if (S.data.people.some((c) => c.name.trim() === name && c !== x)) return fieldErr('name', t('errExists'));
      if (x) x.name = name; else S.data.people.push({ id: uid(), name });
      persist(); closeModal(); renderView(); toast(t('saved'));
    },
  });
}

function passwordForm(mode) {
  const has = !!S.data.settings.pw;
  const needCurrent = has;
  const fields = [];
  if (needCurrent) fields.push(`<label class="fld"><span>${t('pwCurrent')}</span><input class="inp" type="password" name="cur" autofocus><div class="err" data-err="cur"></div></label>`);
  if (mode !== 'remove') {
    fields.push(`<label class="fld"><span>${t('pwNew')}</span><input class="inp" type="password" name="p1"${needCurrent ? '' : ' autofocus'}><div class="err" data-err="p1"></div></label>`);
    fields.push(`<label class="fld"><span>${t('pwConfirm')}</span><input class="inp" type="password" name="p2"><div class="err" data-err="p2"></div></label>`);
    fields.push(`<p class="note">${ic('alert-triangle')} ${t('pwForgetNote')}</p>`);
  }
  openModal({
    title: mode === 'remove' ? t('pwRemove') : has ? t('pwChange') : t('pwSet'), icon: 'lock', submit: `${ic('check')}${mode === 'remove' ? t('pwRemove') : t('save')}`, submitCls: mode === 'remove' ? 'btn-exp' : 'btn-primary',
    body: fields.join(''),
    onSubmit: async (form) => {
      const fd = new FormData(form);
      if (needCurrent && !(await checkPassword(fd.get('cur') || '', S.data.settings.pw))) return fieldErr('cur', t('pwWrong'));
      fieldErr('cur', '');
      if (mode === 'remove') S.data.settings.pw = null;
      else {
        const p1 = fd.get('p1') || '';
        if (!fieldErr('p1', p1.length >= 4 ? '' : t('pwShort'))) return;
        if (!fieldErr('p2', p1 === fd.get('p2') ? '' : t('pwMismatch'))) return;
        S.data.settings.pw = await makePassword(p1);
      }
      persist(); closeModal(); renderView(); toast(t('saved'));
    },
  });
}

// ============ actions ============
const ACT = {
  nav: (el) => go(el.dataset.v),
  pmode: (el) => { S.period.mode = el.dataset.v; renderView(); },
  pstep: (el) => { S.period = shiftPeriod(S.period, Number(el.dataset.v)); renderView(); },
  ptoday: () => { S.period.day = todayStr(); renderView(); },
  addIncome: () => incomeForm(),
  editIncome: (el) => incomeForm(el.dataset.id),
  delIncome: (el) => confirmBox(t('confirmDeleteIncome'), t('yesDelete'), () => {
    S.data.incomes = S.data.incomes.filter((x) => x.id !== el.dataset.id);
    S.data.expenses.forEach((e) => { if (e.incomeId === el.dataset.id) e.incomeId = ''; });
    persist(); renderView(); toast(t('deleted'));
  }),
  addExpense: () => expenseForm(),
  addExpenseFor: (el) => {
    const inc = S.data.incomes.find((x) => x.id === el.dataset.id);
    if (inc) expenseForm(null, { kind: 'category', categoryId: inc.categoryId, incomeId: inc.id });
  },
  editExpense: (el) => expenseForm(el.dataset.id),
  delExpense: (el) => confirmBox(t('confirmDelete'), t('yesDelete'), () => {
    S.data.expenses = S.data.expenses.filter((x) => x.id !== el.dataset.id);
    persist(); renderView(); toast(t('deleted'));
  }),
  addCategory: () => categoryForm(),
  editCategory: (el) => categoryForm(el.dataset.id),
  delCategory: (el) => {
    const id = el.dataset.id;
    if (S.data.incomes.some((x) => x.categoryId === id) || S.data.expenses.some((x) => x.categoryId === id)) {
      return openModal({ title: t('del'), icon: 'info-circle', body: `<p class="p">${t('inUse')}</p>`, submit: t('close'), onSubmit: closeModal });
    }
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { S.data.categories = S.data.categories.filter((c) => c.id !== id); persist(); renderView(); toast(t('deleted')); });
  },
  addPerson: () => personForm(),
  editPerson: (el) => personForm(el.dataset.id),
  delPerson: (el) => {
    const id = el.dataset.id;
    if (S.data.incomes.some((x) => x.personId === id) || S.data.expenses.some((x) => x.personId === id)) {
      return openModal({ title: t('del'), icon: 'info-circle', body: `<p class="p">${t('inUse')}</p>`, submit: t('close'), onSubmit: closeModal });
    }
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { S.data.people = S.data.people.filter((c) => c.id !== id); persist(); renderView(); toast(t('deleted')); });
  },
  closeModal,
  overlay: (el, e) => { if (e.target === el) closeModal(); },
  setLang: (el) => { S.data.settings.lang = el.dataset.v; persist(); renderShell(); },
  pwSet: () => passwordForm('set'),
  pwChange: () => passwordForm('change'),
  pwRemove: () => passwordForm('remove'),
  backupExport: async () => {
    const r = await api.backupExport(S.data, `mizan-backup-${todayStr()}.json`);
    if (r && r.ok) toast(t('backupDone'));
  },
  backupImport: async () => {
    const r = await api.backupImport();
    if (!r || (!r.ok && !r.error)) return;
    const d = r.ok ? normalize(r.data) : null;
    if (!d) return openModal({ title: t('backupImport'), icon: 'alert-triangle', body: `<p class="p">${t('badFile')}</p>`, submit: t('close'), onSubmit: closeModal });
    confirmBox(t('restoreConfirm'), t('yesRestore'), () => { S.data = d; persist(); renderShell(); toast(t('restored')); });
  },
  pdfReport: async (el) => {
    el.disabled = true;
    const r = await api.pdf(reportDoc());
    el.disabled = false;
    if (r && r.ok && r.path) toast(t('pdfSaved'), { label: t('openFile'), run: () => api.openPath(r.path) });
  },
  printReport: async () => { await api.print(reportDoc()); },
  toastAct: () => { const a = $('#toast-root')._action; if (a) a.run(); $('#toast-root').innerHTML = ''; },
  checkUpdates: async () => {
    S.upd.manual = true; S.upd.state = 'checking'; renderView();
    const r = await api.update.check();
    if (r && r.enabled === false) onUpdate({ type: 'disabled' });
  },
  updNow: () => { S.upd.state = 'downloading'; S.upd.percent = 0; renderUpdateBar(); if (S.view === 'settings') renderView(); api.update.download(); },
  updLater: () => { S.upd.dismissed = true; renderUpdateBar(); },
  updInstall: () => api.update.install(),
  openSite: () => api.openExternal('https://tavriostudio.com/'),
  unlock: () => {},
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) fn(el, e);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'lock-form') return tryUnlock();
  if (modalState && modalState.onSubmit) modalState.onSubmit(e.target);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalState) closeModal();
});

const refreshList = () => {
  const el = $('#list');
  if (el) el.innerHTML = S.view === 'incomes' ? incomesList() : expensesList();
};

document.addEventListener('input', (e) => {
  const k = e.target.dataset.in;
  if (k === 'incQ') { S.fInc.q = e.target.value; refreshList(); }
  if (k === 'expQ') { S.fExp.q = e.target.value; refreshList(); }
  if (k === 'amount') { const n = parseAmount(e.target.value); e.target.value = n ? fmt(n) : ''; }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (modalState && modalState.onChange && el.closest('#modal-root')) modalState.onChange(el.closest('form'), e);
  const k = el.dataset.ch;
  if (!k) return;
  const P = S.period;
  if (k === 'pday' && el.value) { P.day = el.value; renderView(); }
  if (k === 'pmon') { P.month = `${P.month.slice(0, 4)}-${String(el.value).padStart(2, '0')}`; renderView(); }
  if (k === 'pmyear' && el.value) { const y = Math.min(2100, Math.max(2000, Number(el.value) || Number(P.month.slice(0, 4)))); P.month = `${y}-${P.month.slice(5)}`; renderView(); }
  if (k === 'pyear' && el.value) { P.year = Math.min(2100, Math.max(2000, Number(el.value) || P.year)); renderView(); }
  if (k === 'pfrom' && el.value) { P.from = el.value; renderView(); }
  if (k === 'pto' && el.value) { P.to = el.value; renderView(); }
  if (k === 'incCat') { S.fInc.categoryId = el.value; refreshList(); }
  if (k === 'incPer') { S.fInc.personId = el.value; refreshList(); }
  if (k === 'expKind') { S.fExp.kind = el.value; refreshList(); }
  if (k === 'expCat') { S.fExp.categoryId = el.value; refreshList(); }
  if (k === 'expPer') { S.fExp.personId = el.value; refreshList(); }
  if (k === 'repCat') { S.rep.categoryId = el.value; renderView(); }
  if (k === 'repPer') { S.rep.personId = el.value; renderView(); }
  if (k === 'repSec') { S.rep.sec[el.dataset.v] = el.checked; renderView(); }
  if (k === 'splash') { S.data.settings.splash = el.checked; persist(); }
});

window.addEventListener('resize', fitPaper);

// chart tooltip
const tip = document.createElement('div');
tip.className = 'tip'; tip.hidden = true;
document.body.appendChild(tip);
function showTip(col) {
  const [label, inc, exp] = col.dataset.tip.split('|');
  tip.innerHTML = `<b>${esc(label)}</b><span><i class="sw inc"></i>${t('incomes')}<em>${money(Number(inc))}</em></span><span><i class="sw exp"></i>${t('expenses')}<em>${money(Number(exp))}</em></span>`;
  tip.hidden = false;
  const r = col.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
}
document.addEventListener('mouseover', (e) => { const c = e.target.closest('.col'); if (c) showTip(c); else tip.hidden = true; });
document.addEventListener('focusin', (e) => { const c = e.target.closest('.col'); if (c) showTip(c); });
document.addEventListener('focusout', () => { tip.hidden = true; });

// ============ lock & splash ============
async function tryUnlock() {
  const inp = $('#lock-input');
  if (await checkPassword(inp.value, S.data.settings.pw)) { $('#lock').remove(); return; }
  $('#lock-err').textContent = t('pwWrong');
  inp.value = ''; inp.focus();
  $('#lock .lock-box').classList.remove('shake'); void $('#lock .lock-box').offsetWidth; $('#lock .lock-box').classList.add('shake');
}

function showLock() {
  const el = document.createElement('div');
  el.id = 'lock';
  el.innerHTML = `<form id="lock-form" class="lock-box"><img src="assets/icon.svg" alt=""><h2>${t('appName')}</h2><p>${t('enterPassword')}</p>
    <input id="lock-input" class="inp" type="password" autofocus><div class="err" id="lock-err"></div>
    <button class="btn btn-gold" type="submit">${ic('lock-open')}${t('unlock')}</button></form>`;
  document.body.appendChild(el);
  setTimeout(() => $('#lock-input').focus(), 50);
}

function runSplash() {
  const sp = $('#splash');
  if (!sp) return Promise.resolve();
  $('#sp-name').textContent = t('appName');
  $('#sp-tag').textContent = t('tagline');
  if (!S.data.settings.splash) { sp.remove(); return Promise.resolve(); }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  sp.classList.add('play');
  return new Promise((res) => {
    setTimeout(() => { sp.classList.add('out'); setTimeout(() => { sp.remove(); res(); }, 520); }, reduce ? 900 : 2900);
  });
}

// ============ start ============
async function start() {
  const loaded = normalize(await api.load());
  if (loaded) S.data = loaded;
  S.version = await api.version();
  setLang(S.data.settings.lang);
  if (S.data.settings.pw) showLock();
  renderShell();
  document.body.classList.add('ready');
  api.update.on(onUpdate);
  await runSplash();
  setTimeout(() => api.update.check(), 2500);
}

window.__mizan = { S, renderShell, renderView, onUpdate, go, reportDoc };
start();

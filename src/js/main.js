import { api } from './api.js';
import { t, setLang, dir, LANGS, monthName } from './i18n.js';
import {
  emptyData, normalize, uid, todayStr, fmt, fmtDate, parseAmount, defaultPeriod, periodRange, shiftPeriod,
  filterIncomes, filterExpenses, summarize, series, makePassword, checkPassword, COLORS,
} from './core.js';
import { buildReport, periodLabel, balanceBars, esc, ic, money, GENERAL_COLOR } from './report.js';
import { play, setSound } from './sound.js';

const $ = (sel, root = document) => root.querySelector(sel);
const dash = '<span class="muted">—</span>';

const S = {
  data: emptyData(),
  view: 'dashboard',
  period: defaultPeriod(),
  fInc: { q: '', typeId: '', categoryId: '', personId: '' },
  fExp: { q: '', kind: '', typeId: '', itemId: '', personId: '' },
  rep: { typeId: '', categoryId: '', personId: '', sec: { summary: true, byType: true, byItem: true, byPerson: true, incomes: true, expenses: true } },
  upd: { state: 'idle', version: '', percent: 0, dismissed: false, manual: false },
  version: '',
};

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api.save(S.data), 120);
}

const typeOf = (id) => S.data.types.find((c) => c.id === id);
const catOf = (id) => S.data.categories.find((c) => c.id === id);
const itemOf = (id) => S.data.items.find((c) => c.id === id);
const per = (id) => S.data.people.find((p) => p.id === id);
const catsOf = (typeId) => S.data.categories.filter((c) => c.typeId === typeId);
const range = () => periodRange(S.period);

// ============ shell ============
const NAV = [
  ['dashboard', 'navDashboard', 'layout-dashboard'],
  ['incomes', 'navIncomes', 'arrow-down-left'],
  ['expenses', 'navExpenses', 'arrow-up-right'],
  ['types', 'navTypes', 'category'],
  ['items', 'navItems', 'list-details'],
  ['people', 'navPeople', 'users'],
  ['reports', 'navReports', 'file-analytics'],
  ['settings', 'navSettings', 'settings'],
  ['about', 'navAbout', 'info-circle'],
];

function renderShell() {
  setLang(S.data.settings.lang);
  setSound(S.data.settings.sound, S.data.settings.volume);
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
  const v = $('#view');
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  $('#main').scrollTop = 0;
}

function renderView() {
  const views = { dashboard: vDashboard, incomes: vIncomes, expenses: vExpenses, types: vTypes, items: vItems, people: vPeople, reports: vReports, settings: vSettings, about: vAbout };
  $('#view').innerHTML = (views[S.view] || vDashboard)();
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
  const hero = `<section class="hero">
    <div class="hero-net">
      <div class="hero-l">${t('netProfit')}</div>
      <div class="hero-v${s.net < 0 ? ' neg' : ''}">${money(s.net)}</div>
      <div class="hero-sub">${esc(periodLabel(S.period))}</div>
    </div>
    <div class="hero-bal">${balanceBars(s)}</div>
  </section>`;

  const tiles = `<section class="tiles">
    ${tile('k-inc', 'arrow-down-left', t('totalIncome'), s.totalIncome, s.incomes.length)}
    ${tile('k-exp', 'arrow-up-right', t('typeExpenses'), s.typeExpenses, s.typeExp.length)}
    ${tile('k-priv', 'wallet', t('generalExpenses'), s.generalExpenses, s.genExp.length)}
  </section>`;

  const rows = s.byType.filter((r) => r.income || r.expense);
  const maxInc = Math.max(1, ...rows.map((r) => r.income));
  const detail = (cats, items) => `<div class="tdetail">
      <div><h3>${ic('arrow-down-left')} ${t('incomeByCategory')}</h3>${cats.filter((c) => c.income).map((c) => `<div class="drow"><span>${esc(c.name ?? t('noCategory'))}</span><b>${money(c.income)}</b></div>`).join('') || `<p class="muted small">${t('noData')}</p>`}</div>
      <div><h3>${ic('arrow-up-right')} ${t('byItem')}</h3>${items.map((i) => `<div class="drow"><span>${esc(i.name ?? t('noItem'))}</span><b>${money(i.amount)}</b></div>`).join('') || `<p class="muted small">${t('noData')}</p>`}</div>
    </div>`;
  const typeCard = `<section class="card">
    <div class="card-h"><h2>${ic('category')} ${t('byType')}</h2>${rows.length ? `<span class="hint">${t('openDetails')}</span>` : ''}</div>
    ${rows.length || s.generalExpenses ? `<div class="tree">
      <div class="trow thead"><span>${t('incomeType')}</span><span class="n">${t('incomes')}</span><span class="n">${t('expenses')}</span><span class="n">${t('remaining')}</span><span></span></div>
      ${rows.map((r) => `<details class="tnode"><summary class="trow"><span><span class="cat-cell"><i class="dot" style="background:${esc(r.color)}"></i><span class="b">${esc(r.name)}</span></span><span class="mini-track"><span style="width:${(r.income / maxInc * 100).toFixed(1)}%;background:${esc(r.color)}"></span></span></span><span class="n">${money(r.income)}</span><span class="n">${money(r.expense)}</span><span class="n b${r.net < 0 ? ' neg' : ''}">${money(r.net)}</span><span class="chev">${ic('chevron-down')}</span></summary>${detail(r.cats, r.items)}</details>`).join('')}
      ${s.generalExpenses ? `<details class="tnode"><summary class="trow"><span class="cat-cell"><i class="dot" style="background:${GENERAL_COLOR}"></i><span class="b">${t('generalExpenses')}</span></span><span class="n">${dash}</span><span class="n">${money(s.generalExpenses)}</span><span class="n b neg">${money(-s.generalExpenses)}</span><span class="chev">${ic('chevron-down')}</span></summary><div class="tdetail one"><div><h3>${ic('arrow-up-right')} ${t('byItem')}</h3>${s.generalItems.map((i) => `<div class="drow"><span>${esc(i.name ?? t('noItem'))}</span><b>${money(i.amount)}</b></div>`).join('')}</div></div></details>` : ''}
      <div class="trow tfoot"><span>${t('netProfit')}</span><span class="n">${money(s.totalIncome)}</span><span class="n">${money(s.totalExpenses)}</span><span class="n${s.net < 0 ? ' neg' : ''}">${money(s.net)}</span><span></span></div>
    </div>` : emptyBox('chart-bar', t('noData'))}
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
    const main = x._k === 'inc' ? (typeOf(x.typeId)?.name || '') : (x.kind === 'general' ? t('kindGeneralShort') : (typeOf(x.typeId)?.name || ''));
    const subName = x._k === 'inc' ? catOf(x.categoryId)?.name : itemOf(x.itemId)?.name;
    const extra = [subName, x.details].filter(Boolean).join(' · ');
    return `<li><span class="feed-ic ${x._k}">${ic(x._k === 'inc' ? 'arrow-down-left' : 'arrow-up-right')}</span>
        <div class="feed-main"><div class="feed-t">${esc(main)}${extra ? ` <span class="muted">· ${esc(extra)}</span>` : ''}</div><div class="feed-s"><span dir="ltr">${fmtDate(x.date)}</span>${per(x.personId) ? ` · ${t('by')} ${esc(per(x.personId).name)}` : ''}</div></div>
        <div class="feed-a"><span class="sign">${x._k === 'exp' ? '−' : '+'}</span>${money(x.amount)}</div></li>`;
  }).join('')}</ul>` : emptyBox('history', t('noData'))}
  </section>`;

  return head(t('navDashboard'), `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button><button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button>`)
    + periodCtl()
    + (S.data.types.length ? '' : `<section class="card">${emptyBox('category', t('emptyTypes'), `<button class="btn btn-gold" data-act="addType">${ic('plus')}${t('addType')}</button>`)}</section>`)
    + hero + tiles
    + (hasAny && S.period.mode !== 'day' ? chartCard(s) : '')
    + typeCard
    + `<div class="grid-2">${recentCard}${perCard}</div>`;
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
  const nice = niceMax(Math.max(1, ...buckets.map((b) => Math.max(b.income, b.expense))));
  const every = Math.ceil(buckets.length / 12);
  const label = (b) => (unit === 'day' ? String(Number(b.key.slice(8))) : unit === 'month' ? monthName(Number(b.key.slice(5))) : b.key);
  const full = (b) => (unit === 'day' ? fmtDate(b.key) : unit === 'month' ? `${monthName(Number(b.key.slice(5)))} ${b.key.slice(0, 4)}` : b.key);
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
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

// ============ incomes ============
function opts(list, sel, allLabel) {
  return `<option value="">${allLabel}</option>` + list.map((x) => `<option value="${x.id}"${sel === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
}
const typeChip = (id) => `<span class="chip"><i class="dot" style="background:${esc(typeOf(id)?.color || '#999')}"></i>${esc(typeOf(id)?.name || t('unspecified'))}</span>`;

function vIncomes() {
  const f = S.fInc;
  return head(t('navIncomes'), `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button>`)
    + periodCtl()
    + `<div class="toolbar">
      <div class="search">${ic('search')}<input class="inp" data-in="incQ" placeholder="${t('search')}" value="${esc(f.q)}"></div>
      <select class="inp" data-ch="incType" aria-label="${t('incomeType')}">${opts(S.data.types, f.typeId, t('allTypes'))}</select>
      <select class="inp" data-ch="incCat" aria-label="${t('category')}"${f.typeId ? '' : ' disabled'}>${opts(catsOf(f.typeId), f.categoryId, t('allCategories'))}</select>
      <select class="inp" data-ch="incPer" aria-label="${t('by')}">${opts(S.data.people, f.personId, t('allPeople'))}</select>
    </div><div id="list">${incomesList()}</div>`;
}

function incomesList() {
  const list = filterIncomes(S.data, range(), S.fInc);
  if (!list.length) return `<section class="card">${emptyBox('arrow-down-left', t('emptyIncomes'))}</section>`;
  const total = list.reduce((a, x) => a + x.amount, 0);
  return `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('date')}</th><th>${t('incomeType')}</th><th>${t('category')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th><th class="act"></th></tr></thead><tbody>
    ${list.map((x) => `<tr>
      <td dir="ltr" class="d">${fmtDate(x.date)}</td>
      <td>${typeChip(x.typeId)}</td>
      <td>${esc(catOf(x.categoryId)?.name || '') || dash}</td>
      <td class="w">${esc(x.details) || dash}</td>
      <td>${esc(per(x.personId)?.name || '') || dash}</td>
      <td class="n b">${money(x.amount)}</td>
      <td class="act"><button class="icon-btn" data-act="editIncome" data-id="${x.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delIncome" data-id="${x.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td>
    </tr>`).join('')}
    </tbody><tfoot><tr><td colspan="5">${t('total')} <span class="muted">(${list.length})</span></td><td class="n">${money(total)}</td><td></td></tr></tfoot></table></section>`;
}

// ============ expenses ============
function vExpenses() {
  const f = S.fExp;
  return head(t('navExpenses'), `<button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button>`)
    + periodCtl()
    + `<div class="toolbar">
      <div class="search">${ic('search')}<input class="inp" data-in="expQ" placeholder="${t('search')}" value="${esc(f.q)}"></div>
      <select class="inp" data-ch="expKind" aria-label="${t('kind')}"><option value="">${t('allKinds')}</option><option value="type"${f.kind === 'type' ? ' selected' : ''}>${t('kindType')}</option><option value="general"${f.kind === 'general' ? ' selected' : ''}>${t('kindGeneral')}</option></select>
      <select class="inp" data-ch="expType" aria-label="${t('incomeType')}">${opts(S.data.types, f.typeId, t('allTypes'))}</select>
      <select class="inp" data-ch="expItem" aria-label="${t('item')}">${opts(S.data.items, f.itemId, t('allItems'))}</select>
      <select class="inp" data-ch="expPer" aria-label="${t('by')}">${opts(S.data.people, f.personId, t('allPeople'))}</select>
    </div><div id="list">${expensesList()}</div>`;
}

function expensesList() {
  const list = filterExpenses(S.data, range(), S.fExp);
  if (!list.length) return `<section class="card">${emptyBox('arrow-up-right', t('emptyExpenses'))}</section>`;
  const total = list.reduce((a, x) => a + x.amount, 0);
  return `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('date')}</th><th>${t('incomeType')}</th><th>${t('item')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th><th class="act"></th></tr></thead><tbody>
    ${list.map((x) => `<tr>
      <td dir="ltr" class="d">${fmtDate(x.date)}</td>
      <td>${x.kind === 'general' ? `<span class="chip chip-priv">${ic('wallet')}${t('kindGeneralShort')}</span>` : typeChip(x.typeId)}</td>
      <td>${esc(itemOf(x.itemId)?.name || '') || dash}</td>
      <td class="w">${esc(x.details) || dash}</td>
      <td>${esc(per(x.personId)?.name || '') || dash}</td>
      <td class="n b">${money(x.amount)}</td>
      <td class="act"><button class="icon-btn" data-act="editExpense" data-id="${x.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delExpense" data-id="${x.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td>
    </tr>`).join('')}
    </tbody><tfoot><tr><td colspan="5">${t('total')} <span class="muted">(${list.length})</span></td><td class="n">${money(total)}</td><td></td></tr></tfoot></table></section>`;
}

// ============ types & categories, items, people ============
function vTypes() {
  const s = summarize(S.data, null);
  const addBtn = `<button class="btn btn-primary" data-act="addType">${ic('plus')}${t('addType')}</button>`;
  if (!S.data.types.length) return head(t('navTypes'), addBtn) + `<section class="card">${emptyBox('category', t('emptyTypes'), addBtn)}</section>`;
  return head(t('navTypes'), addBtn) + s.byType.map((r) => `<section class="card type-card" style="--c:${esc(r.color)}">
      <div class="type-h">
        <div class="cat-cell"><i class="dot dot-lg" style="background:${esc(r.color)}"></i><h2>${esc(r.name)}</h2></div>
        <div class="type-nums"><span>${t('incomes')} <b>${money(r.income)}</b></span><span>${t('expenses')} <b>${money(r.expense)}</b></span><span>${t('remaining')} <b class="${r.net < 0 ? 'neg' : ''}">${money(r.net)}</b></span></div>
        <div class="type-act"><button class="btn btn-ghost btn-sm" data-act="addCategory" data-id="${r.id}">${ic('plus')}${t('addCategory')}</button><button class="icon-btn" data-act="editType" data-id="${r.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delType" data-id="${r.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></div>
      </div>
      ${r.cats.length ? `<ul class="cat-list">${r.cats.map((c) => `<li><span class="cat-name">${ic('tag')} ${esc(c.name ?? t('noCategory'))}</span><span class="n">${money(c.income)} <span class="muted">(${c.n})</span></span><span class="act">${c.id ? `<button class="icon-btn" data-act="editCategory" data-id="${c.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delCategory" data-id="${c.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button>` : ''}</span></li>`).join('')}</ul>` : `<p class="muted small type-empty">${t('emptyCategories')}</p>`}
    </section>`).join('') + `<p class="note">${ic('info-circle')} ${t('pAll')}</p>`;
}

function vItems() {
  const s = summarize(S.data, null);
  const addBtn = `<button class="btn btn-primary" data-act="addItem">${ic('plus')}${t('addItem')}</button>`;
  if (!S.data.items.length) return head(t('navItems'), addBtn) + `<section class="card">${emptyBox('list-details', t('emptyItems'), addBtn)}</section>`;
  const got = Object.fromEntries(s.byItem.map((r) => [r.id, r]));
  return head(t('navItems'), addBtn) + `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('item')}</th><th class="n">${t('forTypes')}</th><th class="n">${t('general')}</th><th class="n">${t('total')}</th><th class="act"></th></tr></thead><tbody>
    ${S.data.items.map((it) => { const r = got[it.id] || { type: 0, general: 0, amount: 0, n: 0 }; return `<tr><td><div class="cat-cell"><span class="avatar">${ic('receipt-2')}</span><span class="b">${esc(it.name)}</span></div></td><td class="n">${money(r.type)}</td><td class="n">${money(r.general)}</td><td class="n b">${money(r.amount)} <span class="muted">(${r.n})</span></td>
      <td class="act"><button class="icon-btn" data-act="editItem" data-id="${it.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delItem" data-id="${it.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td></tr>`; }).join('')}
    </tbody></table></section><p class="note">${ic('info-circle')} ${t('pAll')}</p>`;
}

function vPeople() {
  const s = summarize(S.data, null);
  const addBtn = `<button class="btn btn-primary" data-act="addPerson">${ic('plus')}${t('addPerson')}</button>`;
  if (!S.data.people.length) return head(t('navPeople'), addBtn) + `<section class="card">${emptyBox('users', t('emptyPeople'), addBtn)}</section>`;
  return head(t('navPeople'), addBtn) + `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('name')}</th><th class="n">${t('broughtIncome')}</th><th class="n">${t('paidExpenses')}</th><th class="act"></th></tr></thead><tbody>
    ${s.byPerson.map((r) => `<tr><td><div class="cat-cell"><span class="avatar">${ic('user')}</span><span class="b">${esc(r.name)}</span></div></td>
      <td class="n">${money(r.income)} <span class="muted">(${r.nInc})</span></td><td class="n">${money(r.expense)} <span class="muted">(${r.nExp})</span></td>
      <td class="act"><button class="icon-btn" data-act="editPerson" data-id="${r.id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="delPerson" data-id="${r.id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button></td></tr>`).join('')}
    </tbody></table></section><p class="note">${ic('info-circle')} ${t('pAll')}</p>`;
}

// ============ reports ============
function reportDoc() {
  const r = buildReport(S.data, { period: S.period, ...S.rep });
  const stamp = periodLabel(S.period).replace(/[\\/:*?"<>|]/g, '-');
  return { html: r.html, lang: document.documentElement.lang, dir: dir(), title: `${t('reportTitle')} - ${stamp}`, fileName: `${t('appName')} - ${stamp}.pdf` };
}

function vReports() {
  const secs = [['summary', 'secSummary'], ['byType', 'secByType'], ['byItem', 'secByItem'], ['byPerson', 'secByPerson'], ['incomes', 'secIncomes'], ['expenses', 'secExpenses']];
  return head(t('navReports'), `<button class="btn btn-ghost" data-act="printReport">${ic('printer')}${t('print')}</button><button class="btn btn-gold" data-act="pdfReport">${ic('file-type-pdf')}${t('savePdf')}</button>`)
    + periodCtl()
    + `<div class="report-layout">
      <aside class="card report-opts">
        <h2>${ic('filter')} ${t('filterLabel')}</h2>
        <label class="fld"><span>${t('incomeType')}</span><select class="inp" data-ch="repType">${opts(S.data.types, S.rep.typeId, t('allTypes'))}</select></label>
        <label class="fld"><span>${t('category')}</span><select class="inp" data-ch="repCat"${S.rep.typeId ? '' : ' disabled'}>${opts(catsOf(S.rep.typeId), S.rep.categoryId, t('allCategories'))}</select></label>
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
  paper.style.zoom = Math.min(1, (wrap.clientWidth - 32) / 794);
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
    <section class="card"><h2>${ic('volume')} ${t('sounds')}</h2>
      <label class="switch"><input type="checkbox" data-ch="sound"${st.sound ? ' checked' : ''}><i></i><span>${t('soundToggle')}</span></label>
      <label class="range"><span>${t('volume')}</span><input type="range" min="0" max="100" step="5" value="${Math.round((st.volume ?? 0.5) * 100)}" data-ch="volume"${st.sound ? '' : ' disabled'}></label>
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
  modalState = { onSubmit, onChange, busy: false };
  $('#modal-root').innerHTML = `<div class="overlay" data-act="overlay"><form class="modal${wide ? ' wide' : ''}" novalidate>
    <div class="modal-h"><h2>${icon ? ic(icon) : ''}${title}</h2><button type="button" class="icon-btn" data-act="closeModal" aria-label="${t('close')}">${ic('x')}</button></div>
    <div class="modal-b">${body}</div>
    <div class="modal-f"><button type="button" class="btn btn-ghost" data-act="closeModal">${t('cancel')}</button><button type="submit" class="btn ${submitCls}">${submit}</button></div>
  </form></div>`;
  const first = $('#modal-root [autofocus]') || $('#modal-root input, #modal-root select');
  if (first) setTimeout(() => first.focus(), 30);
}
function closeModal() {
  modalState = null;
  const root = $('#modal-root');
  const ov = root.firstElementChild;
  if (!ov) return;
  ov.classList.add('closing');
  setTimeout(() => { if (root.firstElementChild === ov) root.innerHTML = ''; }, 170);
}
// Shows a check mark in the save button, then closes the window and refreshes the screen.
function finish(form, msg = t('saved')) {
  if (modalState) modalState.busy = true;
  persist();
  play('save');
  const btn = form.querySelector('[type="submit"]');
  if (btn) { btn.classList.add('done'); btn.innerHTML = ic('check'); }
  setTimeout(() => { closeModal(); renderView(); toast(msg); }, 360);
}
function fieldErr(name, msg) {
  const el = $(`#modal-root [data-err="${name}"]`);
  if (el) el.textContent = msg || '';
  if (msg) play('error');
  return !msg;
}
function confirmBox(text, yes, cb, cls = 'btn-exp') {
  openModal({ title: yes, icon: 'alert-triangle', body: `<p class="p">${text}</p>`, submit: yes, submitCls: cls, onSubmit: () => { closeModal(); cb(); } });
}
function infoBox(title, text) {
  openModal({ title, icon: 'info-circle', body: `<p class="p">${text}</p>`, submit: t('close'), onSubmit: closeModal });
}
let toastTimer = null;
function toast(msg, action) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast">${ic('circle-check')}<span>${esc(msg)}</span>${action ? `<button class="btn btn-clear btn-sm" data-act="toastAct">${esc(action.label)}</button>` : ''}</div>`;
  root._action = action;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, action ? 7000 : 2600);
}
function removed() { persist(); play('del'); renderView(); toast(t('deleted')); }

// ============ forms ============
// A select whose last option creates a new entry; a text box for the new name appears under it.
function pick(name, options, newKey, placeholderKey) {
  return `<select class="inp" name="${name}" data-pick>${options}<option value="__new">${t(newKey)}</option></select>
    <input class="inp new-inp" name="${name}New" placeholder="${t(placeholderKey)}" hidden>`;
}
function syncPick(form) {
  form.querySelectorAll('select[data-pick]').forEach((sel) => {
    const inp = sel.nextElementSibling;
    const on = sel.value === '__new';
    if (inp.hidden === on) { inp.hidden = !on; if (on) inp.focus(); }
  });
}
const optList = (list, selected) => list.map((x) => `<option value="${x.id}"${selected === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
const typeOptions = (selected) => (S.data.types.length ? '' : '<option value="" disabled selected hidden></option>') + optList(S.data.types, selected);
const catOptions = (typeId, selected) => `<option value="">${t('noCategory')}</option>` + optList(catsOf(typeId), selected);
const personOptions = (selected) => `<option value="">${t('unspecified')}</option>` + optList(S.data.people, selected);
// Items already used with the chosen type come first.
function itemOptions(typeId, selected) {
  const used = {};
  for (const e of S.data.expenses) if (e.itemId && (typeId ? e.typeId === typeId : e.kind === 'general')) used[e.itemId] = (used[e.itemId] || 0) + 1;
  const list = [...S.data.items].sort((a, b) => (used[b.id] || 0) - (used[a.id] || 0));
  return `<option value="">${t('noItem')}</option>` + optList(list, selected);
}
function setOptions(sel, html) {
  sel.innerHTML = html + `<option value="__new">${sel.querySelector('option[value="__new"]').textContent}</option>`;
}
// Returns the chosen id, creating the entry when "+ new" was used. `null` means a new name is missing.
function resolvePick(fd, name, list, make, same = () => true) {
  const v = fd.get(name);
  if (v !== '__new') return v || '';
  const nm = (fd.get(name + 'New') || '').trim();
  if (!nm) return null;
  const hit = list.find((x) => x.name.trim() === nm && same(x));
  if (hit) return hit.id;
  const item = { id: uid(), name: nm, ...make() };
  list.push(item);
  return item.id;
}
const missingNew = (fd, name) => fd.get(name) === '__new' && !(fd.get(name + 'New') || '').trim();

function amountField(value) {
  return `<label class="fld"><span>${t('amount')}</span><div class="amount"><input class="inp" name="amount" dir="ltr" inputmode="numeric" autocomplete="off" data-in="amount" value="${value ? fmt(value) : ''}" autofocus><em>${t('cur')}</em></div><div class="err" data-err="amount"></div></label>`;
}
const saveLabel = () => `${ic('check')}${t('save')}`;

function incomeForm(id) {
  const x = id ? S.data.incomes.find((i) => i.id === id) : null;
  const st = S.data.settings;
  const v = x || { amount: 0, typeId: S.fInc.typeId || st.lastIncType || S.data.types[0]?.id || '', categoryId: S.fInc.categoryId || '', personId: st.lastIncPerson && per(st.lastIncPerson) ? st.lastIncPerson : '', date: S.period.mode === 'day' ? S.period.day : todayStr(), details: '' };
  if (!typeOf(v.typeId)) v.typeId = S.data.types[0]?.id || '';
  if (catOf(v.categoryId)?.typeId !== v.typeId) v.categoryId = '';
  openModal({
    title: x ? t('editIncome') : t('addIncome'), icon: 'arrow-down-left', submit: saveLabel(), submitCls: 'btn-inc',
    body: `<div class="form-grid">
      ${amountField(v.amount)}
      <label class="fld"><span>${t('date')}</span><input class="inp" type="date" name="date" value="${v.date}"><div class="err" data-err="date"></div></label>
      <label class="fld"><span>${t('incomeType')}</span>${pick('typeId', typeOptions(v.typeId), 'newType', 'newTypeName')}<div class="err" data-err="typeId"></div></label>
      <label class="fld"><span>${t('category')}</span>${pick('categoryId', catOptions(v.typeId, v.categoryId), 'newCategory', 'newCategoryName')}<div class="err" data-err="categoryId"></div></label>
      <label class="fld span-2"><span>${t('by')}</span>${pick('personId', personOptions(v.personId), 'newPerson', 'newPersonName')}<div class="err" data-err="personId"></div></label>
      <label class="fld span-2"><span>${t('details')}</span><textarea class="inp" name="details" rows="3" placeholder="${t('detailsHint')}">${esc(v.details)}</textarea></label>
    </div>`,
    onChange: (form, e) => {
      if (e && e.target.name === 'typeId') setOptions(form.elements.categoryId, catOptions(e.target.value, ''));
      syncPick(form);
    },
    onSubmit: (form) => {
      const fd = new FormData(form);
      const amount = parseAmount(fd.get('amount'));
      let ok = fieldErr('amount', amount > 0 ? '' : t('errAmount'));
      ok = fieldErr('date', fd.get('date') ? '' : t('errDate')) && ok;
      ok = fieldErr('typeId', !fd.get('typeId') || missingNew(fd, 'typeId') ? t('errType') : '') && ok;
      ok = fieldErr('categoryId', missingNew(fd, 'categoryId') ? t('errName') : '') && ok;
      ok = fieldErr('personId', missingNew(fd, 'personId') ? t('errName') : '') && ok;
      if (!ok) return;
      const typeId = resolvePick(fd, 'typeId', S.data.types, () => ({ color: COLORS[S.data.types.length % COLORS.length] }));
      const categoryId = resolvePick(fd, 'categoryId', S.data.categories, () => ({ typeId }), (c) => c.typeId === typeId);
      const rec = { amount, date: fd.get('date'), typeId, categoryId, personId: resolvePick(fd, 'personId', S.data.people, () => ({})), details: (fd.get('details') || '').trim() };
      if (x) Object.assign(x, rec); else S.data.incomes.push({ id: uid(), createdAt: new Date().toISOString(), ...rec });
      st.lastIncPerson = rec.personId; st.lastIncType = rec.typeId;
      finish(form);
    },
  });
  syncPick($('#modal-root form'));
}

function expenseForm(id) {
  const x = id ? S.data.expenses.find((i) => i.id === id) : null;
  const st = S.data.settings;
  const v = x || {
    amount: 0, kind: S.fExp.kind || 'type', typeId: S.fExp.typeId || st.lastExpType || S.data.types[0]?.id || '', itemId: S.fExp.itemId || '',
    personId: st.lastExpPerson && per(st.lastExpPerson) ? st.lastExpPerson : '', date: S.period.mode === 'day' ? S.period.day : todayStr(), details: '',
  };
  if (!typeOf(v.typeId)) v.typeId = S.data.types[0]?.id || '';
  const showType = (form) => { const k = form.elements.kind.value; form.querySelectorAll('[data-only="type"]').forEach((el) => { el.hidden = k !== 'type'; }); };
  openModal({
    title: x ? t('editExpense') : t('addExpense'), icon: 'arrow-up-right', submit: saveLabel(), submitCls: 'btn-exp',
    body: `<div class="form-grid">
      <div class="fld span-2"><span>${t('kind')}</span><div class="seg seg-full">
        <label class="seg-btn"><input type="radio" name="kind" value="type"${v.kind === 'type' ? ' checked' : ''}>${ic('category')}${t('kindType')}</label>
        <label class="seg-btn"><input type="radio" name="kind" value="general"${v.kind === 'general' ? ' checked' : ''}>${ic('wallet')}${t('kindGeneral')}</label></div></div>
      ${amountField(v.amount)}
      <label class="fld"><span>${t('date')}</span><input class="inp" type="date" name="date" value="${v.date}"><div class="err" data-err="date"></div></label>
      <label class="fld" data-only="type"><span>${t('incomeType')}</span>${pick('typeId', typeOptions(v.typeId), 'newType', 'newTypeName')}<div class="err" data-err="typeId"></div></label>
      <label class="fld"><span>${t('item')}</span>${pick('itemId', itemOptions(v.kind === 'type' ? v.typeId : '', v.itemId), 'newItem', 'newItemName')}<div class="err" data-err="itemId"></div></label>
      <label class="fld span-2"><span>${t('by')}</span>${pick('personId', personOptions(v.personId), 'newPerson', 'newPersonName')}<div class="err" data-err="personId"></div></label>
      <label class="fld span-2"><span>${t('details')}</span><textarea class="inp" name="details" rows="3" placeholder="${t('detailsHint')}">${esc(v.details)}</textarea></label>
    </div>`,
    onChange: (form, e) => {
      const n = e && e.target.name;
      if (n === 'typeId' || n === 'kind') {
        const keep = form.elements.itemId.value;
        setOptions(form.elements.itemId, itemOptions(form.elements.kind.value === 'type' ? form.elements.typeId.value : '', keep));
      }
      showType(form);
      syncPick(form);
    },
    onSubmit: (form) => {
      const fd = new FormData(form);
      const kind = fd.get('kind');
      const amount = parseAmount(fd.get('amount'));
      let ok = fieldErr('amount', amount > 0 ? '' : t('errAmount'));
      ok = fieldErr('date', fd.get('date') ? '' : t('errDate')) && ok;
      if (kind === 'type') ok = fieldErr('typeId', !fd.get('typeId') || missingNew(fd, 'typeId') ? t('errType') : '') && ok;
      ok = fieldErr('itemId', missingNew(fd, 'itemId') ? t('errName') : '') && ok;
      ok = fieldErr('personId', missingNew(fd, 'personId') ? t('errName') : '') && ok;
      if (!ok) return;
      const rec = {
        kind, amount, date: fd.get('date'),
        typeId: kind === 'type' ? resolvePick(fd, 'typeId', S.data.types, () => ({ color: COLORS[S.data.types.length % COLORS.length] })) : '',
        itemId: resolvePick(fd, 'itemId', S.data.items, () => ({})),
        personId: resolvePick(fd, 'personId', S.data.people, () => ({})), details: (fd.get('details') || '').trim(),
      };
      if (x) Object.assign(x, rec); else S.data.expenses.push({ id: uid(), createdAt: new Date().toISOString(), ...rec });
      st.lastExpPerson = rec.personId; if (rec.typeId) st.lastExpType = rec.typeId;
      finish(form);
    },
  });
  const form = $('#modal-root form');
  showType(form);
  syncPick(form);
}

function nameForm({ title, icon, list, entry, withColor, same = () => true, make = () => ({}) }) {
  const color = entry?.color || COLORS[list.length % COLORS.length];
  openModal({
    title, icon, submit: saveLabel(),
    body: `<label class="fld"><span>${t('name')}</span><input class="inp" name="name" value="${esc(entry?.name || '')}" autofocus><div class="err" data-err="name"></div></label>
      ${withColor ? `<div class="fld"><span>${t('color')}</span><div class="swatches">${COLORS.map((c) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}"${c === color ? ' checked' : ''}><i></i></label>`).join('')}</div></div>` : ''}`,
    onSubmit: (form) => {
      const fd = new FormData(form);
      const name = (fd.get('name') || '').trim();
      if (!fieldErr('name', name ? '' : t('errName'))) return;
      if (list.some((c) => c.name.trim() === name && c !== entry && same(c))) return fieldErr('name', t('errExists'));
      if (entry) { entry.name = name; if (withColor) entry.color = fd.get('color'); } else list.push({ id: uid(), name, ...(withColor ? { color: fd.get('color') } : {}), ...make() });
      finish(form);
    },
  });
}

function passwordForm(mode) {
  const has = !!S.data.settings.pw;
  const fields = [];
  if (has) fields.push(`<label class="fld"><span>${t('pwCurrent')}</span><input class="inp" type="password" name="cur" autofocus><div class="err" data-err="cur"></div></label>`);
  if (mode !== 'remove') {
    fields.push(`<label class="fld"><span>${t('pwNew')}</span><input class="inp" type="password" name="p1"${has ? '' : ' autofocus'}><div class="err" data-err="p1"></div></label>`);
    fields.push(`<label class="fld"><span>${t('pwConfirm')}</span><input class="inp" type="password" name="p2"><div class="err" data-err="p2"></div></label>`);
    fields.push(`<p class="note">${ic('alert-triangle')} ${t('pwForgetNote')}</p>`);
  }
  openModal({
    title: mode === 'remove' ? t('pwRemove') : has ? t('pwChange') : t('pwSet'), icon: 'lock', submit: `${ic('check')}${mode === 'remove' ? t('pwRemove') : t('save')}`, submitCls: mode === 'remove' ? 'btn-exp' : 'btn-primary',
    body: fields.join(''),
    onSubmit: async (form) => {
      const fd = new FormData(form);
      if (has && !(await checkPassword(fd.get('cur') || '', S.data.settings.pw))) return fieldErr('cur', t('pwWrong'));
      fieldErr('cur', '');
      if (mode === 'remove') S.data.settings.pw = null;
      else {
        const p1 = fd.get('p1') || '';
        if (!fieldErr('p1', p1.length >= 4 ? '' : t('pwShort'))) return;
        if (!fieldErr('p2', p1 === fd.get('p2') ? '' : t('pwMismatch'))) return;
        S.data.settings.pw = await makePassword(p1);
      }
      finish(form);
    },
  });
}

// ============ actions ============
const dropWhere = (key, id) => { S.data[key] = S.data[key].filter((x) => x.id !== id); };
const ACT = {
  nav: (el) => go(el.dataset.v),
  pmode: (el) => { S.period.mode = el.dataset.v; renderView(); },
  pstep: (el) => { S.period = shiftPeriod(S.period, Number(el.dataset.v)); renderView(); },
  ptoday: () => { S.period.day = todayStr(); renderView(); },
  addIncome: () => incomeForm(),
  editIncome: (el) => incomeForm(el.dataset.id),
  delIncome: (el) => confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('incomes', el.dataset.id); removed(); }),
  addExpense: () => expenseForm(),
  editExpense: (el) => expenseForm(el.dataset.id),
  delExpense: (el) => confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('expenses', el.dataset.id); removed(); }),
  addType: () => nameForm({ title: t('addType'), icon: 'category', list: S.data.types, withColor: true }),
  editType: (el) => nameForm({ title: t('editType'), icon: 'category', list: S.data.types, entry: typeOf(el.dataset.id), withColor: true }),
  delType: (el) => {
    const id = el.dataset.id;
    if (S.data.incomes.some((x) => x.typeId === id) || S.data.expenses.some((x) => x.typeId === id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDeleteType'), t('yesDelete'), () => { dropWhere('types', id); S.data.categories = S.data.categories.filter((c) => c.typeId !== id); removed(); });
  },
  addCategory: (el) => { const typeId = el.dataset.id; nameForm({ title: `${t('addCategory')} — ${typeOf(typeId)?.name || ''}`, icon: 'tag', list: S.data.categories, same: (c) => c.typeId === typeId, make: () => ({ typeId }) }); },
  editCategory: (el) => { const c = catOf(el.dataset.id); nameForm({ title: t('editCategory'), icon: 'tag', list: S.data.categories, entry: c, same: (o) => o.typeId === c.typeId }); },
  delCategory: (el) => {
    const id = el.dataset.id;
    if (S.data.incomes.some((x) => x.categoryId === id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('categories', id); removed(); });
  },
  addItem: () => nameForm({ title: t('addItem'), icon: 'list-details', list: S.data.items }),
  editItem: (el) => nameForm({ title: t('editItem'), icon: 'list-details', list: S.data.items, entry: itemOf(el.dataset.id) }),
  delItem: (el) => {
    const id = el.dataset.id;
    if (S.data.expenses.some((x) => x.itemId === id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('items', id); removed(); });
  },
  addPerson: () => nameForm({ title: t('addPerson'), icon: 'user', list: S.data.people }),
  editPerson: (el) => nameForm({ title: t('editPerson'), icon: 'user', list: S.data.people, entry: per(el.dataset.id) }),
  delPerson: (el) => {
    const id = el.dataset.id;
    if (S.data.incomes.some((x) => x.personId === id) || S.data.expenses.some((x) => x.personId === id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('people', id); removed(); });
  },
  closeModal,
  overlay: (el, e) => { if (e.target === el) closeModal(); },
  setLang: (el) => { S.data.settings.lang = el.dataset.v; persist(); renderShell(); },
  pwSet: () => passwordForm('set'),
  pwChange: () => passwordForm('change'),
  pwRemove: () => passwordForm('remove'),
  backupExport: async () => {
    const r = await api.backupExport(S.data, `mizan-backup-${todayStr()}.json`);
    if (r && r.ok) { play('save'); toast(t('backupDone')); }
  },
  backupImport: async () => {
    const r = await api.backupImport();
    if (!r || (!r.ok && !r.error)) return;
    const d = r.ok ? normalize(r.data) : null;
    if (!d) { play('error'); return infoBox(t('backupImport'), t('badFile')); }
    confirmBox(t('restoreConfirm'), t('yesRestore'), () => { S.data = d; persist(); renderShell(); play('save'); toast(t('restored')); });
  },
  pdfReport: async (el) => {
    el.disabled = true;
    const r = await api.pdf(reportDoc());
    el.disabled = false;
    if (r && r.ok && r.path) { play('save'); toast(t('pdfSaved'), { label: t('openFile'), run: () => api.openPath(r.path) }); }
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
  if (modalState && modalState.onSubmit && !modalState.busy) modalState.onSubmit(e.target);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalState) closeModal();
});

// Press feedback: a ripple from the pointer position, and a short sound.
const PRESSABLE = '.btn, .icon-btn, .seg-btn, .lang-btn, .nav-item, .credit, .swatch, .tnode > summary';
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(PRESSABLE);
  if (!el || el.disabled) return;
  play(el.matches('.nav-item, .credit') ? 'nav' : 'click');
  if (!el.matches('.btn, .icon-btn, .seg-btn, .lang-btn')) return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2.2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.appendChild(dot);
  dot.addEventListener('animationend', () => dot.remove());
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
  if (el.matches('input[type="checkbox"], input[type="radio"]')) play('toggle');
  const k = el.dataset.ch;
  if (!k) return;
  const P = S.period;
  if (k === 'pday' && el.value) { P.day = el.value; renderView(); }
  if (k === 'pmon') { P.month = `${P.month.slice(0, 4)}-${String(el.value).padStart(2, '0')}`; renderView(); }
  if (k === 'pmyear' && el.value) { const y = Math.min(2100, Math.max(2000, Number(el.value) || Number(P.month.slice(0, 4)))); P.month = `${y}-${P.month.slice(5)}`; renderView(); }
  if (k === 'pyear' && el.value) { P.year = Math.min(2100, Math.max(2000, Number(el.value) || P.year)); renderView(); }
  if (k === 'pfrom' && el.value) { P.from = el.value; renderView(); }
  if (k === 'pto' && el.value) { P.to = el.value; renderView(); }
  if (k === 'incType') { S.fInc.typeId = el.value; S.fInc.categoryId = ''; renderView(); }
  if (k === 'incCat') { S.fInc.categoryId = el.value; refreshList(); }
  if (k === 'incPer') { S.fInc.personId = el.value; refreshList(); }
  if (k === 'expKind') { S.fExp.kind = el.value; refreshList(); }
  if (k === 'expType') { S.fExp.typeId = el.value; refreshList(); }
  if (k === 'expItem') { S.fExp.itemId = el.value; refreshList(); }
  if (k === 'expPer') { S.fExp.personId = el.value; refreshList(); }
  if (k === 'repType') { S.rep.typeId = el.value; S.rep.categoryId = ''; renderView(); }
  if (k === 'repCat') { S.rep.categoryId = el.value; renderView(); }
  if (k === 'repPer') { S.rep.personId = el.value; renderView(); }
  if (k === 'repSec') { S.rep.sec[el.dataset.v] = el.checked; renderView(); }
  if (k === 'splash') { S.data.settings.splash = el.checked; persist(); }
  if (k === 'sound') { S.data.settings.sound = el.checked; setSound(el.checked, S.data.settings.volume); persist(); renderView(); play('toggle'); }
  if (k === 'volume') { S.data.settings.volume = Number(el.value) / 100; setSound(S.data.settings.sound, S.data.settings.volume); persist(); play('click'); }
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
  if (await checkPassword(inp.value, S.data.settings.pw)) { play('save'); $('#lock').remove(); return; }
  play('error');
  $('#lock-err').textContent = t('pwWrong');
  inp.value = ''; inp.focus();
  const box = $('#lock .lock-box');
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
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
  const raw = await api.load();
  const loaded = normalize(raw);
  if (loaded) { S.data = loaded; if (raw && (raw.schema || 1) < loaded.schema) persist(); }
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

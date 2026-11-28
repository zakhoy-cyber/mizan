import { api } from './api.js';
import { t, setLang, dir, LANGS, monthName } from './i18n.js';
import {
  emptyData, normalize, uid, todayStr, fmt, fmtDate, parseAmount, defaultPeriod, periodRange, shiftPeriod,
  filterIncomes, filterExpenses, summarize, series, makePassword, checkPassword, COLORS,
} from './core.js';
import { buildReport, periodLabel, balanceBars, esc, ic, money } from './report.js';
import { play, setSound } from './sound.js';

const $ = (sel, root = document) => root.querySelector(sel);
const dash = '<span class="muted">—</span>';

const S = {
  data: emptyData(),
  view: 'dashboard',
  fileId: '',
  period: defaultPeriod(),
  fInc: { q: '', fileId: '', branchId: '', personId: '' },
  fExp: { q: '', fileId: '', branchId: '', personId: '' },
  rep: { fileId: '', personId: '', sec: { summary: true, files: true, byPerson: true, incomes: true, expenses: true } },
  upd: { state: 'idle', version: '', percent: 0, dismissed: false, manual: false },
  version: '',
};

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api.save(S.data), 120);
}

const fileOf = (id) => S.data.files.find((c) => c.id === id);
const branchOf = (id) => S.data.branches.find((c) => c.id === id);
const per = (id) => S.data.people.find((p) => p.id === id);
const branchesOf = (fileId, side) => S.data.branches.filter((b) => b.fileId === fileId && (!side || b.side === side));
const filesOf = (kind) => S.data.files.filter((f) => f.kind === kind);
const range = () => periodRange(S.period);

// ============ shell ============
const NAV = [
  ['dashboard', 'navDashboard', 'layout-dashboard'],
  ['incomes', 'navIncomes', 'arrow-down-left'],
  ['expenses', 'navExpenses', 'arrow-up-right'],
  ['people', 'navPeople', 'users'],
  ['reports', 'navReports', 'file-analytics'],
  ['settings', 'navSettings', 'settings'],
  ['about', 'navAbout', 'info-circle'],
];
const navKey = () => (S.view === 'file' ? 'dashboard' : S.view);

function renderShell() {
  setLang(S.data.settings.lang);
  setSound(S.data.settings.sound, S.data.settings.volume);
  document.title = `${t('appName')} — ${t('tagline')}`;
  $('#tb-name').textContent = t('appName');
  $('#tb-tag').textContent = t('tagline');
  $('#nav').innerHTML = NAV.map(([id, key, icon]) => `
    <button class="nav-item${navKey() === id ? ' on' : ''}" data-act="nav" data-v="${id}">${ic(icon)}<span>${t(key)}</span></button>`).join('');
  $('#side-credit').innerHTML = `<button class="credit" data-act="nav" data-v="about"><img src="assets/tavrio-mark.svg" alt=""><span>Tavrio Studio</span></button>`;
  renderUpdateBar();
  renderView();
}

function go(view, fileId) {
  S.view = view;
  if (fileId !== undefined) S.fileId = fileId;
  document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('on', b.dataset.v === navKey()));
  renderView();
  const v = $('#view');
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  $('#main').scrollTop = 0;
}

function renderView() {
  if (S.view === 'file' && !fileOf(S.fileId)) S.view = 'dashboard';
  const views = { dashboard: vDashboard, file: vFile, incomes: vIncomes, expenses: vExpenses, people: vPeople, reports: vReports, settings: vSettings, about: vAbout };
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

// ============ dashboard: the files ============
const editDel = (kind, id) => `<button class="icon-btn" data-act="edit${kind}" data-id="${id}" title="${t('edit')}" aria-label="${t('edit')}">${ic('pencil')}</button><button class="icon-btn danger" data-act="del${kind}" data-id="${id}" title="${t('del')}" aria-label="${t('del')}">${ic('trash')}</button>`;

function fileCard(r) {
  const inc = r.kind === 'income';
  return `<button class="file-card" data-act="openFile" data-id="${r.id}" style="--c:${esc(r.color)}">
    <span class="fc-top"><span class="fc-ic">${ic('folder')}</span><span class="fc-name">${esc(r.name)}</span><span class="fc-go">${ic(dir() === 'rtl' ? 'chevron-left' : 'chevron-right')}</span></span>
    ${inc ? `<span class="fc-rows"><span>${t('incomes')}<b>${money(r.income)}</b></span><span>${t('expenses')}<b>${money(r.expense)}</b></span></span>
    <span class="fc-net${r.net < 0 ? ' neg' : ''}">${t('remaining')}<b>${money(r.net)}</b></span>`
    : `<span class="fc-rows one"><span>${t('count')}<b dir="ltr">${r.nExp}</b></span></span><span class="fc-net exp">${t('total')}<b>${money(r.expense)}</b></span>`}
  </button>`;
}
const newFileCard = (act, key) => `<button class="file-card file-new" data-act="${act}">${ic('plus')}<span>${t(key)}</span></button>`;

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

  const filesSec = (title, rows, act, key, emptyKey) => `<section class="files-sec">
    <div class="sec-h"><h2>${ic('folders')} ${title}</h2></div>
    ${rows.length ? '' : `<p class="muted files-empty">${t(emptyKey)}</p>`}
    <div class="files-grid">${rows.map(fileCard).join('')}${newFileCard(act, key)}</div>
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
    const extra = [branchOf(x.branchId)?.name, x.details].filter(Boolean).join(' · ');
    return `<li><span class="feed-ic ${x._k}">${ic(x._k === 'inc' ? 'arrow-down-left' : 'arrow-up-right')}</span>
        <div class="feed-main"><div class="feed-t">${esc(fileOf(x.fileId)?.name || '')}${extra ? ` <span class="muted">· ${esc(extra)}</span>` : ''}</div><div class="feed-s"><span dir="ltr">${fmtDate(x.date)}</span>${per(x.personId) ? ` · ${t('by')} ${esc(per(x.personId).name)}` : ''}</div></div>
        <div class="feed-a"><span class="sign">${x._k === 'exp' ? '−' : '+'}</span>${money(x.amount)}</div></li>`;
  }).join('')}</ul>` : emptyBox('history', t('noData'))}
  </section>`;

  return head(t('navDashboard'), `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button><button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button>`)
    + periodCtl() + hero
    + filesSec(t('incomeFiles'), s.incomeFiles, 'addIncomeFile', 'addIncomeFile', 'emptyIncomeFiles')
    + filesSec(t('expenseFiles'), s.expenseFiles, 'addExpenseFile', 'addExpenseFile', 'emptyExpenseFiles')
    + (hasAny && S.period.mode !== 'day' ? chartCard(s) : '')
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

// ============ one file ============
function entryRows(list, kind, withFile) {
  return list.map((x) => `<tr>
      <td dir="ltr" class="d">${fmtDate(x.date)}</td>
      ${withFile ? `<td>${fileChip(x.fileId)}</td>` : ''}
      <td>${esc(branchOf(x.branchId)?.name || '') || dash}</td>
      <td class="w">${esc(x.details) || dash}</td>
      <td>${esc(per(x.personId)?.name || '') || dash}</td>
      <td class="n b">${money(x.amount)}</td>
      <td class="act">${editDel(kind, x.id)}</td>
    </tr>`).join('');
}
function entryTable(list, kind, withFile) {
  const total = list.reduce((a, x) => a + x.amount, 0);
  return `<table class="tbl tbl-list"><thead><tr><th>${t('date')}</th>${withFile ? `<th>${t('file')}</th>` : ''}<th>${t('branch')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th><th class="act"></th></tr></thead><tbody>
    ${entryRows(list, kind, withFile)}
    </tbody><tfoot><tr><td colspan="${withFile ? 5 : 4}">${t('total')} <span class="muted">(${list.length})</span></td><td class="n">${money(total)}</td><td></td></tr></tfoot></table>`;
}

function vFile() {
  const fl = fileOf(S.fileId);
  const s = summarize(S.data, range(), { fileId: fl.id });
  const r = s.byFile[0];
  const inc = fl.kind === 'income';
  const backIc = dir() === 'rtl' ? 'arrow-right' : 'arrow-left';
  const branchCard = (side, rows, key) => `<section class="card branch-card ${side}">
      <div class="card-h"><h2>${ic(side === 'income' ? 'arrow-down-left' : 'arrow-up-right')} ${t(key)}</h2><button class="btn btn-branch btn-sm" data-act="addBranch" data-id="${fl.id}" data-side="${side}">${ic('plus')}${t('addBranch')}</button></div>
      ${rows.length ? `<ul class="cat-list">${rows.map((b) => `<li><span class="cat-name">${ic('git-branch')} ${esc(b.name ?? t('noBranch'))}</span><span class="n">${money(b.amount)} <span class="muted">(${b.n})</span></span><span class="act">${b.id ? editDel('Branch', b.id) : ''}</span></li>`).join('')}</ul>` : `<p class="muted small type-empty">${t('emptyBranches')}</p>`}
    </section>`;
  return `<div class="page-head file-head" style="--c:${esc(fl.color)}">
      <div class="file-title"><button class="icon-btn back" data-act="nav" data-v="dashboard" title="${t('back')}" aria-label="${t('back')}">${ic(backIc)}</button>
        <span class="fc-ic lg">${ic('folder-open')}</span>
        <div><div class="crumb">${t(inc ? 'incomeFiles' : 'expenseFiles')}</div><h1>${esc(fl.name)}</h1></div></div>
      <div class="head-actions">${inc ? `<button class="btn btn-inc" data-act="addIncome">${ic('plus')}${t('addIncome')}</button>` : ''}<button class="btn btn-exp" data-act="addExpense">${ic('plus')}${t('addExpense')}</button><span class="sep"></span>${editDel('File', fl.id)}</div>
    </div>`
    + periodCtl()
    + (inc ? `<section class="tiles">${tile('k-inc', 'arrow-down-left', t('incomes'), r.income, r.nInc)}${tile('k-exp', 'arrow-up-right', t('expenses'), r.expense, r.nExp)}
        <div class="tile k-net${r.net < 0 ? ' neg' : ''}"><div class="tile-ic">${ic('scale')}</div><div><div class="tile-l">${t('remaining')}</div><div class="tile-v">${money(r.net)}</div><div class="tile-s">${esc(periodLabel(S.period))}</div></div></div></section>`
      : `<section class="tiles one">${tile('k-exp', 'arrow-up-right', t('total'), r.expense, r.nExp)}</section>`)
    + (inc ? `<div class="grid-2 even">${branchCard('income', r.incBranches, 'incomeBranches')}${branchCard('expense', r.expBranches, 'expenseBranches')}</div>` : branchCard('expense', r.expBranches, 'expenseBranches'))
    + (inc ? `<h2 class="list-h inc">${ic('arrow-down-left')} ${t('incomes')}</h2>` + (s.incomes.length ? `<section class="card card-flush">${entryTable(s.incomes, 'Income', false)}</section>` : `<section class="card">${emptyBox('arrow-down-left', t('emptyIncomes'))}</section>`) : '')
    + `<h2 class="list-h exp">${ic('arrow-up-right')} ${t('expenses')}</h2>` + (s.expenses.length ? `<section class="card card-flush">${entryTable(s.expenses, 'Expense', false)}</section>` : `<section class="card">${emptyBox('arrow-up-right', t('emptyExpenses'))}</section>`);
}

// ============ all incomes / all expenses ============
function opts(list, sel, allLabel) {
  return `<option value="">${allLabel}</option>` + list.map((x) => `<option value="${x.id}"${sel === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
}
const fileChip = (id) => `<span class="chip"><i class="dot" style="background:${esc(fileOf(id)?.color || '#999')}"></i>${esc(fileOf(id)?.name || t('unspecified'))}</span>`;

function listView(kind) {
  const inc = kind === 'inc';
  const f = inc ? S.fInc : S.fExp;
  const files = inc ? filesOf('income') : S.data.files;
  return head(t(inc ? 'navIncomes' : 'navExpenses'), `<button class="btn ${inc ? 'btn-inc' : 'btn-exp'}" data-act="${inc ? 'addIncome' : 'addExpense'}">${ic('plus')}${t(inc ? 'addIncome' : 'addExpense')}</button>`)
    + periodCtl()
    + `<div class="toolbar">
      <div class="search">${ic('search')}<input class="inp" data-in="${kind}Q" placeholder="${t('search')}" value="${esc(f.q)}"></div>
      <select class="inp" data-ch="${kind}File" aria-label="${t('file')}">${opts(files, f.fileId, t('allFiles'))}</select>
      <select class="inp" data-ch="${kind}Branch" aria-label="${t('branch')}"${f.fileId ? '' : ' disabled'}>${opts(branchesOf(f.fileId, inc ? 'income' : 'expense'), f.branchId, t('allBranches'))}</select>
      <select class="inp" data-ch="${kind}Per" aria-label="${t('by')}">${opts(S.data.people, f.personId, t('allPeople'))}</select>
    </div><div id="list">${listBody(kind)}</div>`;
}
function listBody(kind) {
  const inc = kind === 'inc';
  const list = inc ? filterIncomes(S.data, range(), S.fInc) : filterExpenses(S.data, range(), S.fExp);
  if (!list.length) return `<section class="card">${emptyBox(inc ? 'arrow-down-left' : 'arrow-up-right', t(inc ? 'emptyIncomes' : 'emptyExpenses'))}</section>`;
  return `<section class="card card-flush">${entryTable(list, inc ? 'Income' : 'Expense', true)}</section>`;
}
const vIncomes = () => listView('inc');
const vExpenses = () => listView('exp');

// ============ people ============
function vPeople() {
  const s = summarize(S.data, null);
  const addBtn = `<button class="btn btn-primary" data-act="addPerson">${ic('plus')}${t('addPerson')}</button>`;
  if (!S.data.people.length) return head(t('navPeople'), addBtn) + `<section class="card">${emptyBox('users', t('emptyPeople'), addBtn)}</section>`;
  return head(t('navPeople'), addBtn) + `<section class="card card-flush"><table class="tbl tbl-list"><thead><tr><th>${t('name')}</th><th class="n">${t('broughtIncome')}</th><th class="n">${t('paidExpenses')}</th><th class="act"></th></tr></thead><tbody>
    ${s.byPerson.map((r) => `<tr><td><div class="cat-cell"><span class="avatar">${ic('user')}</span><span class="b">${esc(r.name)}</span></div></td>
      <td class="n">${money(r.income)} <span class="muted">(${r.nInc})</span></td><td class="n">${money(r.expense)} <span class="muted">(${r.nExp})</span></td>
      <td class="act">${editDel('Person', r.id)}</td></tr>`).join('')}
    </tbody></table></section><p class="note">${ic('info-circle')} ${t('pAll')}</p>`;
}

// ============ reports ============
function reportDoc() {
  const r = buildReport(S.data, { period: S.period, ...S.rep });
  const stamp = periodLabel(S.period).replace(/[\\/:*?"<>|]/g, '-');
  return { html: r.html, lang: document.documentElement.lang, dir: dir(), title: `${t('reportTitle')} - ${stamp}`, fileName: `${t('appName')} - ${stamp}.pdf` };
}

function vReports() {
  const secs = [['summary', 'secSummary'], ['files', 'secFiles'], ['byPerson', 'secByPerson'], ['incomes', 'secIncomes'], ['expenses', 'secExpenses']];
  return head(t('navReports'), `<button class="btn btn-ghost" data-act="printReport">${ic('printer')}${t('print')}</button><button class="btn btn-gold" data-act="pdfReport">${ic('file-type-pdf')}${t('savePdf')}</button>`)
    + periodCtl()
    + `<div class="report-layout">
      <aside class="card report-opts">
        <h2>${ic('filter')} ${t('filterLabel')}</h2>
        <label class="fld"><span>${t('file')}</span><select class="inp" data-ch="repFile">${opts(S.data.files, S.rep.fileId, t('allFiles'))}</select></label>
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
const branchOptions = (fileId, side, selected) => `<option value="">${t('noBranch')}</option>` + optList(branchesOf(fileId, side), selected);
const personOptions = (selected) => `<option value="">${t('unspecified')}</option>` + optList(S.data.people, selected);
function setOptions(sel, html) {
  sel.innerHTML = html + `<option value="__new">${sel.querySelector('option[value="__new"]').textContent}</option>`;
}
// Returns the chosen id, creating the entry when "+ new" was used.
function resolvePick(fd, name, list, make, same = () => true) {
  const v = fd.get(name);
  if (v !== '__new') return v || '';
  const nm = (fd.get(name + 'New') || '').trim();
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

// One form for both sides. `side` is 'income' or 'expense'.
function entryForm(side, id) {
  const inc = side === 'income';
  const listKey = inc ? 'incomes' : 'expenses';
  const x = id ? S.data[listKey].find((i) => i.id === id) : null;
  const st = S.data.settings;
  const choices = inc ? filesOf('income') : S.data.files;
  if (!choices.length) return fileForm(inc ? 'income' : 'expense', null, t(inc ? 'needIncomeFile' : 'needFile'));
  const filt = inc ? S.fInc : S.fExp;
  const lastFile = inc ? st.lastIncFile : st.lastExpFile, lastPer = inc ? st.lastIncPerson : st.lastExpPerson;
  const pickFile = [S.view === 'file' ? S.fileId : '', S.view === (inc ? 'incomes' : 'expenses') ? filt.fileId : '', lastFile, choices[0].id].find((f) => choices.some((c) => c.id === f));
  const v = x || { amount: 0, fileId: pickFile, branchId: '', personId: lastPer && per(lastPer) ? lastPer : '', date: S.period.mode === 'day' ? S.period.day : todayStr(), details: '' };
  if (!choices.some((c) => c.id === v.fileId)) v.fileId = choices[0].id;
  if (branchOf(v.branchId)?.fileId !== v.fileId) v.branchId = '';
  const fileOpts = inc ? optList(choices, v.fileId)
    : [['income', 'incomeFiles'], ['expense', 'expenseFiles']].map(([k, key]) => (filesOf(k).length ? `<optgroup label="${t(key)}">${optList(filesOf(k), v.fileId)}</optgroup>` : '')).join('');
  openModal({
    title: t((x ? 'edit' : 'add') + (inc ? 'Income' : 'Expense')), icon: inc ? 'arrow-down-left' : 'arrow-up-right', submit: saveLabel(), submitCls: inc ? 'btn-inc' : 'btn-exp',
    body: `<div class="form-grid">
      ${amountField(v.amount)}
      <label class="fld"><span>${t('date')}</span><input class="inp" type="date" name="date" value="${v.date}"><div class="err" data-err="date"></div></label>
      <label class="fld"><span>${t('file')}</span><select class="inp" name="fileId">${fileOpts}</select><div class="err" data-err="fileId"></div></label>
      <label class="fld"><span>${t('branch')}</span>${pick('branchId', branchOptions(v.fileId, side, v.branchId), 'newBranch', 'newBranchName')}<div class="err" data-err="branchId"></div></label>
      <label class="fld span-2"><span>${t('by')}</span>${pick('personId', personOptions(v.personId), 'newPerson', 'newPersonName')}<div class="err" data-err="personId"></div></label>
      <label class="fld span-2"><span>${t('details')}</span><textarea class="inp" name="details" rows="3" placeholder="${t('detailsHint')}">${esc(v.details)}</textarea></label>
    </div>`,
    onChange: (form, e) => {
      if (e && e.target.name === 'fileId') setOptions(form.elements.branchId, branchOptions(e.target.value, side, ''));
      syncPick(form);
    },
    onSubmit: (form) => {
      const fd = new FormData(form);
      const amount = parseAmount(fd.get('amount'));
      let ok = fieldErr('amount', amount > 0 ? '' : t('errAmount'));
      ok = fieldErr('date', fd.get('date') ? '' : t('errDate')) && ok;
      ok = fieldErr('fileId', fd.get('fileId') ? '' : t('errFile')) && ok;
      ok = fieldErr('branchId', missingNew(fd, 'branchId') ? t('errName') : '') && ok;
      ok = fieldErr('personId', missingNew(fd, 'personId') ? t('errName') : '') && ok;
      if (!ok) return;
      const fileId = fd.get('fileId');
      const rec = {
        amount, date: fd.get('date'), fileId,
        branchId: resolvePick(fd, 'branchId', S.data.branches, () => ({ fileId, side }), (b) => b.fileId === fileId && b.side === side),
        personId: resolvePick(fd, 'personId', S.data.people, () => ({})), details: (fd.get('details') || '').trim(),
      };
      if (x) Object.assign(x, rec); else S.data[listKey].push({ id: uid(), createdAt: new Date().toISOString(), ...rec });
      if (inc) { st.lastIncPerson = rec.personId; st.lastIncFile = fileId; } else { st.lastExpPerson = rec.personId; st.lastExpFile = fileId; }
      finish(form);
    },
  });
  syncPick($('#modal-root form'));
}

function nameForm({ title, icon, list, entry, withColor, note, same = () => true, make = () => ({}), after }) {
  const color = entry?.color || COLORS[list.length % COLORS.length];
  openModal({
    title, icon, submit: saveLabel(),
    body: `${note ? `<p class="note">${ic('info-circle')} ${note}</p>` : ''}<label class="fld"><span>${t('name')}</span><input class="inp" name="name" value="${esc(entry?.name || '')}" autofocus><div class="err" data-err="name"></div></label>
      ${withColor ? `<div class="fld"><span>${t('color')}</span><div class="swatches">${COLORS.map((c) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}"${c === color ? ' checked' : ''}><i></i></label>`).join('')}</div></div>` : ''}`,
    onSubmit: (form) => {
      const fd = new FormData(form);
      const name = (fd.get('name') || '').trim();
      if (!fieldErr('name', name ? '' : t('errName'))) return;
      if (list.some((c) => c.name.trim() === name && c !== entry && same(c))) return fieldErr('name', t('errExists'));
      let made = entry;
      if (entry) { entry.name = name; if (withColor) entry.color = fd.get('color'); } else { made = { id: uid(), name, ...(withColor ? { color: fd.get('color') } : {}), ...make() }; list.push(made); }
      if (after) after(made);
      finish(form);
    },
  });
}
function fileForm(kind, entry, note) {
  nameForm({
    title: entry ? t('editFile') : t(kind === 'income' ? 'addIncomeFile' : 'addExpenseFile'), icon: 'folder', list: S.data.files, entry, withColor: true, note,
    same: (f) => f.kind === (entry ? entry.kind : kind), make: () => ({ kind }),
    after: (f) => { if (!entry) { S.view = 'file'; S.fileId = f.id; document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('on', b.dataset.v === 'dashboard')); } },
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
const usedBy = (field, id) => S.data.incomes.some((x) => x[field] === id) || S.data.expenses.some((x) => x[field] === id);
const ACT = {
  nav: (el) => go(el.dataset.v),
  openFile: (el) => go('file', el.dataset.id),
  pmode: (el) => { S.period.mode = el.dataset.v; renderView(); },
  pstep: (el) => { S.period = shiftPeriod(S.period, Number(el.dataset.v)); renderView(); },
  ptoday: () => { S.period.day = todayStr(); renderView(); },
  addIncome: () => entryForm('income'),
  editIncome: (el) => entryForm('income', el.dataset.id),
  delIncome: (el) => confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('incomes', el.dataset.id); removed(); }),
  addExpense: () => entryForm('expense'),
  editExpense: (el) => entryForm('expense', el.dataset.id),
  delExpense: (el) => confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('expenses', el.dataset.id); removed(); }),
  addIncomeFile: () => fileForm('income'),
  addExpenseFile: () => fileForm('expense'),
  editFile: (el) => fileForm(null, fileOf(el.dataset.id)),
  delFile: (el) => {
    const id = el.dataset.id;
    if (usedBy('fileId', id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDeleteFile'), t('yesDelete'), () => { dropWhere('files', id); S.data.branches = S.data.branches.filter((b) => b.fileId !== id); S.view = 'dashboard'; renderShell(); removed(); });
  },
  addBranch: (el) => { const fileId = el.dataset.id, side = el.dataset.side; nameForm({ title: t('addBranch'), icon: 'git-branch', list: S.data.branches, same: (b) => b.fileId === fileId && b.side === side, make: () => ({ fileId, side }) }); },
  editBranch: (el) => { const b = branchOf(el.dataset.id); nameForm({ title: t('editBranch'), icon: 'git-branch', list: S.data.branches, entry: b, same: (o) => o.fileId === b.fileId && o.side === b.side }); },
  delBranch: (el) => {
    const id = el.dataset.id;
    if (usedBy('branchId', id)) return infoBox(t('del'), t('inUse'));
    confirmBox(t('confirmDelete'), t('yesDelete'), () => { dropWhere('branches', id); removed(); });
  },
  addPerson: () => nameForm({ title: t('addPerson'), icon: 'user', list: S.data.people }),
  editPerson: (el) => nameForm({ title: t('editPerson'), icon: 'user', list: S.data.people, entry: per(el.dataset.id) }),
  delPerson: (el) => {
    const id = el.dataset.id;
    if (usedBy('personId', id)) return infoBox(t('del'), t('inUse'));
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
    const d = r.ok ? normalize(r.data, t('generalFileName')) : null;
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
const PRESSABLE = '.btn, .icon-btn, .seg-btn, .lang-btn, .nav-item, .credit, .swatch, .file-card';
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest(PRESSABLE);
  if (!el || el.disabled) return;
  play(el.matches('.nav-item, .credit') ? 'nav' : 'click');
  if (!el.matches('.btn, .icon-btn, .seg-btn, .lang-btn, .file-card')) return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2.2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.appendChild(dot);
  dot.addEventListener('animationend', () => dot.remove());
});

// Wraps the text of every button so it can roll on hover (see .lbl in the styles).
function decorate(root) {
  root.querySelectorAll('.btn:not([data-d])').forEach((b) => {
    b.dataset.d = '1';
    [...b.childNodes].forEach((n) => {
      if (n.nodeType !== 3 || !n.textContent.trim()) return;
      const txt = n.textContent.trim();
      const w = document.createElement('span');
      w.className = 'lbl'; w.dataset.t = txt;
      const inner = document.createElement('span'); inner.textContent = txt;
      w.appendChild(inner); n.replaceWith(w);
    });
  });
}
new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) decorate(n.matches && n.matches('.btn') ? n.parentNode : n); }).observe(document.body, { childList: true, subtree: true });

const refreshList = () => {
  const el = $('#list');
  if (el) el.innerHTML = listBody(S.view === 'incomes' ? 'inc' : 'exp');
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
  if (k === 'incFile') { S.fInc.fileId = el.value; S.fInc.branchId = ''; renderView(); }
  if (k === 'incBranch') { S.fInc.branchId = el.value; refreshList(); }
  if (k === 'incPer') { S.fInc.personId = el.value; refreshList(); }
  if (k === 'expFile') { S.fExp.fileId = el.value; S.fExp.branchId = ''; renderView(); }
  if (k === 'expBranch') { S.fExp.branchId = el.value; refreshList(); }
  if (k === 'expPer') { S.fExp.personId = el.value; refreshList(); }
  if (k === 'repFile') { S.rep.fileId = el.value; renderView(); }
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
  setLang(raw && raw.settings && raw.settings.lang);
  const loaded = normalize(raw, t('generalFileName'));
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

import { t, monthName, lang } from './i18n.js';
import { fmt, fmtDate, periodRange, summarize, todayStr } from './core.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (name) => `<i class="ti ti-${name}" aria-hidden="true"></i>`;
export const money = (n) => `<span class="num" dir="ltr">${fmt(n)}</span><span class="cur">${t('cur')}</span>`;
const dash = '<span class="muted">—</span>';

export function periodLabel(p) {
  if (p.mode === 'day') return fmtDate(p.day);
  if (p.mode === 'month') { const [y, m] = p.month.split('-').map(Number); return `${monthName(m)} ${y}`; }
  if (p.mode === 'year') return String(p.year);
  if (p.mode === 'custom') return `${t('from')} ${fmtDate(p.from)} ${t('to')} ${fmtDate(p.to)}`;
  return t('pAll');
}

export function balanceBars(s) {
  const max = Math.max(s.totalIncome, s.totalExpenses, 1);
  const w = (n) => (n / max * 100).toFixed(2);
  return `<div class="bal">
    <div class="bal-row">
      <div class="bal-lbl">${ic('arrow-down-left')} ${t('incomes')}</div>
      <div class="bal-track"><span class="bal-fill inc" style="width:${w(s.totalIncome)}%"></span></div>
      <div class="bal-val">${money(s.totalIncome)}</div>
    </div>
    <div class="bal-row">
      <div class="bal-lbl">${ic('arrow-up-right')} ${t('expenses')}</div>
      <div class="bal-track"><span class="bal-fill exp" style="width:${w(s.fileExpenses)}%"></span><span class="bal-fill priv" style="width:${w(s.otherExpenses)}%"></span></div>
      <div class="bal-val">${money(s.totalExpenses)}</div>
    </div>
    <div class="bal-key"><span><i class="sw exp"></i>${t('fileExpenses')}</span><span><i class="sw priv"></i>${t('expenseFiles')}</span></div>
  </div>`;
}

// Builds the printable report body. `opt` = {period, fileId, personId, sec:{...}}
export function buildReport(data, opt) {
  const range = periodRange(opt.period);
  const f = { fileId: opt.fileId || '', personId: opt.personId || '' };
  const s = summarize(data, range, f);
  const file = (id) => data.files.find((c) => c.id === id);
  const branch = (id) => data.branches.find((c) => c.id === id);
  const per = (id) => data.people.find((p) => p.id === id);
  const sec = opt.sec;
  const out = [];
  const fileCell = (id) => `<i class="dot" style="background:${esc(file(id)?.color || '#999')}"></i>${esc(file(id)?.name || '')}`;

  out.push(`<header class="rpt-head">
    <div class="rpt-brand"><img src="assets/icon.svg" alt=""><div><div class="rpt-app">${t('appName')}</div><div class="rpt-tag">${t('tagline')}</div></div></div>
    <div class="rpt-title"><h1>${t('reportTitle')}</h1><div class="rpt-period">${ic('calendar-event')} ${esc(periodLabel(opt.period))}</div></div>
  </header>
  <div class="rpt-chips">
    <span>${ic('folder')} ${esc(f.fileId ? (file(f.fileId)?.name || '') : t('allFiles'))}</span>
    <span>${ic('user')} ${esc(f.personId ? (per(f.personId)?.name || '') : t('allPeople'))}</span>
    <span>${ic('clock')} ${t('issuedOn')}: <b dir="ltr">${fmtDate(todayStr())}</b></span>
  </div>`);

  if (sec.summary) {
    out.push(`<section class="rpt-sec">
      <div class="rpt-kpis">
        <div class="kpi k-inc"><div class="kpi-ic">${ic('arrow-down-left')}</div><div class="kpi-l">${t('totalIncome')}</div><div class="kpi-v">${money(s.totalIncome)}</div></div>
        <div class="kpi k-exp"><div class="kpi-ic">${ic('arrow-up-right')}</div><div class="kpi-l">${t('fileExpenses')}</div><div class="kpi-v">${money(s.fileExpenses)}</div></div>
        <div class="kpi k-priv"><div class="kpi-ic">${ic('wallet')}</div><div class="kpi-l">${t('expenseFiles')}</div><div class="kpi-v">${money(s.otherExpenses)}</div></div>
        <div class="kpi k-net"><div class="kpi-ic">${ic('scale')}</div><div class="kpi-l">${t('netProfit')}</div><div class="kpi-v">${money(s.net)}</div></div>
      </div>
      ${balanceBars(s)}
    </section>`);
  }

  if (sec.files) {
    const active = (r) => r.income || r.expense || f.fileId;
    const fileRows = (r) => `<tr class="tr-type"><td><i class="dot" style="background:${esc(r.color)}"></i>${esc(r.name)}</td><td class="n">${r.kind === 'income' ? money(r.income) : dash}</td><td class="n">${money(r.expense)}</td><td class="n b">${money(r.net)}</td></tr>`
      + r.incBranches.filter((b) => b.amount).map((b) => `<tr class="tr-sub"><td>${ic('arrow-down-left')} ${esc(b.name ?? t('noBranch'))}</td><td class="n">${money(b.amount)}</td><td class="n">${dash}</td><td class="n">${dash}</td></tr>`).join('')
      + r.expBranches.filter((b) => b.amount).map((b) => `<tr class="tr-sub"><td>${ic('arrow-up-right')} ${esc(b.name ?? t('noBranch'))}</td><td class="n">${dash}</td><td class="n">${money(b.amount)}</td><td class="n">${dash}</td></tr>`).join('');
    const part = (title, icon, cls, rows) => (rows.length ? `<tr class="tr-group"><td colspan="4">${ic(icon)} ${title}</td></tr>${rows.map(fileRows).join('')}` : '');
    const inc = s.incomeFiles.filter(active), exp = s.expenseFiles.filter(active);
    if (inc.length || exp.length) {
      out.push(`<section class="rpt-sec"><h2>${ic('folders')} ${t('secFiles')}</h2>
      <table class="rpt-table rpt-tree"><thead><tr><th>${t('name')}</th><th class="n">${t('incomes')}</th><th class="n">${t('expenses')}</th><th class="n">${t('remaining')}</th></tr></thead><tbody>
      ${part(t('incomeFiles'), 'folder', 'inc', inc)}${part(t('expenseFiles'), 'folder', 'exp', exp)}
      </tbody><tfoot><tr><td>${t('netProfit')}</td><td class="n">${money(s.totalIncome)}</td><td class="n">${money(s.totalExpenses)}</td><td class="n">${money(s.net)}</td></tr></tfoot></table></section>`);
    }
  }

  if (sec.byPerson) {
    const rows = s.byPerson.filter((r) => r.income || r.expense);
    if (rows.length) {
      out.push(`<section class="rpt-sec"><h2>${ic('users')} ${t('byPerson')}</h2>
      <table class="rpt-table"><thead><tr><th>${t('name')}</th><th class="n">${t('broughtIncome')}</th><th class="n">${t('paidExpenses')}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td>${ic('user')} ${esc(r.name)}</td><td class="n">${money(r.income)}</td><td class="n">${money(r.expense)}</td></tr>`).join('')}
      </tbody></table></section>`);
    }
  }

  const detail = (list, total, key, cls, icon) => `<section class="rpt-sec"><h2 class="${cls}">${ic(icon)} ${t(key)} <small>(${list.length})</small></h2>
      <table class="rpt-table"><thead><tr><th class="c">#</th><th>${t('date')}</th><th>${t('file')}</th><th>${t('branch')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th></tr></thead><tbody>
      ${list.map((x, i) => `<tr><td class="c">${i + 1}</td><td dir="ltr" class="d">${fmtDate(x.date)}</td><td>${fileCell(x.fileId)}</td><td>${esc(branch(x.branchId)?.name || '')}</td><td class="w">${esc(x.details)}</td><td>${esc(per(x.personId)?.name || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">${t('noData')}</td></tr>`}
      </tbody><tfoot><tr><td colspan="6">${t('total')}</td><td class="n">${money(total)}</td></tr></tfoot></table></section>`;
  if (sec.incomes && !(f.fileId && file(f.fileId)?.kind === 'expense')) out.push(detail(s.incomes, s.totalIncome, 'secIncomes', 'h-inc', 'arrow-down-left'));
  if (sec.expenses) out.push(detail(s.expenses, s.totalExpenses, 'secExpenses', 'h-exp', 'arrow-up-right'));

  out.push(`<footer class="rpt-foot"><span>${t('developedBy')}</span><img src="assets/tavrio-logo-horizontal.svg" alt="Tavrio Studio"><span dir="ltr">tavriostudio.com</span></footer>`);
  return { html: `<div class="rpt" lang="${lang()}">${out.join('')}</div>`, summary: s };
}

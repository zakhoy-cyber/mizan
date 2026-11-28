import { t, monthName, lang } from './i18n.js';
import { fmt, fmtDate, periodRange, summarize, todayStr } from './core.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (name) => `<i class="ti ti-${name}" aria-hidden="true"></i>`;
export const money = (n) => `<span class="num" dir="ltr">${fmt(n)}</span><span class="cur">${t('cur')}</span>`;
const dash = '<span class="muted">—</span>';
export const GENERAL_COLOR = '#8A93AE';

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
      <div class="bal-track"><span class="bal-fill exp" style="width:${w(s.typeExpenses)}%"></span><span class="bal-fill priv" style="width:${w(s.generalExpenses)}%"></span></div>
      <div class="bal-val">${money(s.totalExpenses)}</div>
    </div>
    <div class="bal-key"><span><i class="sw exp"></i>${t('typeExpenses')}</span><span><i class="sw priv"></i>${t('generalExpenses')}</span></div>
  </div>`;
}

// Builds the printable report body. `opt` = {period, typeId, categoryId, personId, sec:{...}}
export function buildReport(data, opt) {
  const range = periodRange(opt.period);
  const f = { typeId: opt.typeId || '', categoryId: opt.categoryId || '', personId: opt.personId || '' };
  const s = summarize(data, range, f);
  const type = (id) => data.types.find((c) => c.id === id);
  const cat = (id) => data.categories.find((c) => c.id === id);
  const item = (id) => data.items.find((c) => c.id === id);
  const per = (id) => data.people.find((p) => p.id === id);
  const sec = opt.sec;
  const out = [];

  out.push(`<header class="rpt-head">
    <div class="rpt-brand"><img src="assets/icon.svg" alt=""><div><div class="rpt-app">${t('appName')}</div><div class="rpt-tag">${t('tagline')}</div></div></div>
    <div class="rpt-title"><h1>${t('reportTitle')}</h1><div class="rpt-period">${ic('calendar-event')} ${esc(periodLabel(opt.period))}</div></div>
  </header>
  <div class="rpt-chips">
    <span>${ic('category')} ${esc(f.typeId ? (type(f.typeId)?.name || '') : t('allTypes'))}</span>
    ${f.categoryId ? `<span>${ic('tag')} ${esc(cat(f.categoryId)?.name || '')}</span>` : ''}
    <span>${ic('user')} ${esc(f.personId ? (per(f.personId)?.name || '') : t('allPeople'))}</span>
    <span>${ic('clock')} ${t('issuedOn')}: <b dir="ltr">${fmtDate(todayStr())}</b></span>
  </div>
  ${f.categoryId ? `<p class="rpt-note">${ic('info-circle')} ${t('catFilterNote')}</p>` : ''}`);

  if (sec.summary) {
    out.push(`<section class="rpt-sec">
      <div class="rpt-kpis">
        <div class="kpi k-inc"><div class="kpi-ic">${ic('arrow-down-left')}</div><div class="kpi-l">${t('totalIncome')}</div><div class="kpi-v">${money(s.totalIncome)}</div></div>
        <div class="kpi k-exp"><div class="kpi-ic">${ic('arrow-up-right')}</div><div class="kpi-l">${t('typeExpenses')}</div><div class="kpi-v">${money(s.typeExpenses)}</div></div>
        <div class="kpi k-priv"><div class="kpi-ic">${ic('wallet')}</div><div class="kpi-l">${t('generalExpenses')}</div><div class="kpi-v">${money(s.generalExpenses)}</div></div>
        <div class="kpi k-net"><div class="kpi-ic">${ic('scale')}</div><div class="kpi-l">${t('netProfit')}</div><div class="kpi-v">${money(s.net)}</div></div>
      </div>
      ${balanceBars(s)}
    </section>`);
  }

  if (sec.byType) {
    const rows = s.byType.filter((r) => r.income || r.expense || f.typeId);
    const sub = (r) => r.cats.filter((c) => c.income).map((c) => `<tr class="tr-sub"><td>${ic('arrow-down-left')} ${esc(c.name ?? t('noCategory'))}</td><td class="n">${money(c.income)}</td><td class="n">${dash}</td><td class="n">${dash}</td></tr>`).join('')
      + r.items.map((i) => `<tr class="tr-sub"><td>${ic('arrow-up-right')} ${esc(i.name ?? t('noItem'))}</td><td class="n">${dash}</td><td class="n">${money(i.amount)}</td><td class="n">${dash}</td></tr>`).join('');
    const general = s.generalExpenses ? `<tr class="tr-type"><td><i class="dot" style="background:${GENERAL_COLOR}"></i>${t('generalExpenses')}</td><td class="n">${dash}</td><td class="n">${money(s.generalExpenses)}</td><td class="n b">${money(-s.generalExpenses)}</td></tr>`
      + s.generalItems.map((i) => `<tr class="tr-sub"><td>${ic('arrow-up-right')} ${esc(i.name ?? t('noItem'))}</td><td class="n">${dash}</td><td class="n">${money(i.amount)}</td><td class="n">${dash}</td></tr>`).join('') : '';
    if (rows.length || general) {
      out.push(`<section class="rpt-sec"><h2>${ic('category')} ${t('byType')}</h2>
      <table class="rpt-table rpt-tree"><thead><tr><th>${t('name')}</th><th class="n">${t('incomes')}</th><th class="n">${t('expenses')}</th><th class="n">${t('remaining')}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="tr-type"><td><i class="dot" style="background:${esc(r.color)}"></i>${esc(r.name)}</td><td class="n">${money(r.income)}</td><td class="n">${money(r.expense)}</td><td class="n b">${money(r.net)}</td></tr>${sub(r)}`).join('')}
      ${general}
      </tbody><tfoot><tr><td>${t('netProfit')}</td><td class="n">${money(s.totalIncome)}</td><td class="n">${money(s.totalExpenses)}</td><td class="n">${money(s.net)}</td></tr></tfoot></table></section>`);
    }
  }

  if (sec.byItem && s.byItem.length) {
    out.push(`<section class="rpt-sec"><h2 class="h-exp">${ic('list-details')} ${t('byItem')}</h2>
      <table class="rpt-table"><thead><tr><th>${t('item')}</th><th class="n">${t('forTypes')}</th><th class="n">${t('general')}</th><th class="n">${t('total')}</th></tr></thead><tbody>
      ${s.byItem.map((r) => `<tr><td>${esc(r.name ?? t('noItem'))}</td><td class="n">${money(r.type)}</td><td class="n">${money(r.general)}</td><td class="n b">${money(r.amount)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td>${t('total')}</td><td class="n">${money(s.typeExpenses)}</td><td class="n">${money(s.generalExpenses)}</td><td class="n">${money(s.totalExpenses)}</td></tr></tfoot></table></section>`);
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

  if (sec.incomes) {
    out.push(`<section class="rpt-sec"><h2 class="h-inc">${ic('arrow-down-left')} ${t('secIncomes')} <small>(${s.incomes.length})</small></h2>
      <table class="rpt-table"><thead><tr><th class="c">#</th><th>${t('date')}</th><th>${t('incomeType')}</th><th>${t('category')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th></tr></thead><tbody>
      ${s.incomes.map((x, i) => `<tr><td class="c">${i + 1}</td><td dir="ltr" class="d">${fmtDate(x.date)}</td><td><i class="dot" style="background:${esc(type(x.typeId)?.color || '#999')}"></i>${esc(type(x.typeId)?.name || '')}</td><td>${esc(cat(x.categoryId)?.name || '')}</td><td class="w">${esc(x.details)}</td><td>${esc(per(x.personId)?.name || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">${t('noData')}</td></tr>`}
      </tbody><tfoot><tr><td colspan="6">${t('total')}</td><td class="n">${money(s.totalIncome)}</td></tr></tfoot></table></section>`);
  }

  if (sec.expenses && !f.categoryId) {
    out.push(`<section class="rpt-sec"><h2 class="h-exp">${ic('arrow-up-right')} ${t('secExpenses')} <small>(${s.expenses.length})</small></h2>
      <table class="rpt-table"><thead><tr><th class="c">#</th><th>${t('date')}</th><th>${t('incomeType')}</th><th>${t('item')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th></tr></thead><tbody>
      ${s.expenses.map((x, i) => `<tr><td class="c">${i + 1}</td><td dir="ltr" class="d">${fmtDate(x.date)}</td><td>${x.kind === 'general' ? `<i class="dot" style="background:${GENERAL_COLOR}"></i>${t('kindGeneralShort')}` : `<i class="dot" style="background:${esc(type(x.typeId)?.color || '#999')}"></i>${esc(type(x.typeId)?.name || '')}`}</td><td>${esc(item(x.itemId)?.name || '')}</td><td class="w">${esc(x.details)}</td><td>${esc(per(x.personId)?.name || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('') || `<tr><td colspan="7" class="empty">${t('noData')}</td></tr>`}
      </tbody><tfoot><tr><td colspan="6">${t('total')}</td><td class="n">${money(s.totalExpenses)}</td></tr></tfoot></table></section>`);
  }

  out.push(`<footer class="rpt-foot"><span>${t('developedBy')}</span><img src="assets/tavrio-logo-horizontal.svg" alt="Tavrio Studio"><span dir="ltr">tavriostudio.com</span></footer>`);
  return { html: `<div class="rpt" lang="${lang()}">${out.join('')}</div>`, summary: s };
}

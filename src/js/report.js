import { t, monthName, lang } from './i18n.js';
import { fmt, fmtDate, periodRange, summarize, todayStr } from './core.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (name) => `<i class="ti ti-${name}" aria-hidden="true"></i>`;
export const money = (n) => `<span class="num" dir="ltr">${fmt(n)}</span><span class="cur">${t('cur')}</span>`;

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
      <div class="bal-track"><span class="bal-fill exp" style="width:${w(s.catExpenses)}%"></span><span class="bal-fill priv" style="width:${w(s.privExpenses)}%"></span></div>
      <div class="bal-val">${money(s.totalExpenses)}</div>
    </div>
    <div class="bal-key"><span><i class="sw exp"></i>${t('catExpenses')}</span><span><i class="sw priv"></i>${t('privExpenses')}</span></div>
  </div>`;
}

// Builds the printable report body. `opt` = {period, categoryId, personId, sec:{...}}
export function buildReport(data, opt) {
  const range = periodRange(opt.period);
  const f = { categoryId: opt.categoryId || '', personId: opt.personId || '' };
  const s = summarize(data, range, f);
  const cat = (id) => data.categories.find((c) => c.id === id);
  const per = (id) => data.people.find((p) => p.id === id);
  const catName = f.categoryId ? (cat(f.categoryId)?.name || '') : t('allCategories');
  const perName = f.personId ? (per(f.personId)?.name || '') : t('allPeople');
  const sec = opt.sec;
  const out = [];

  out.push(`<header class="rpt-head">
    <div class="rpt-brand"><img src="assets/icon.svg" alt=""><div><div class="rpt-app">${t('appName')}</div><div class="rpt-tag">${t('tagline')}</div></div></div>
    <div class="rpt-title"><h1>${t('reportTitle')}</h1><div class="rpt-period">${ic('calendar-event')} ${esc(periodLabel(opt.period))}</div></div>
  </header>
  <div class="rpt-chips">
    <span>${ic('category')} ${esc(catName)}</span>
    <span>${ic('user')} ${esc(perName)}</span>
    <span>${ic('clock')} ${t('issuedOn')}: <b dir="ltr">${fmtDate(todayStr())}</b></span>
  </div>`);

  if (sec.summary) {
    out.push(`<section class="rpt-sec">
      <div class="rpt-kpis">
        <div class="kpi k-inc"><div class="kpi-ic">${ic('arrow-down-left')}</div><div class="kpi-l">${t('totalIncome')}</div><div class="kpi-v">${money(s.totalIncome)}</div></div>
        <div class="kpi k-exp"><div class="kpi-ic">${ic('arrow-up-right')}</div><div class="kpi-l">${t('catExpenses')}</div><div class="kpi-v">${money(s.catExpenses)}</div></div>
        <div class="kpi k-priv"><div class="kpi-ic">${ic('wallet')}</div><div class="kpi-l">${t('privExpenses')}</div><div class="kpi-v">${money(s.privExpenses)}</div></div>
        <div class="kpi k-net"><div class="kpi-ic">${ic('scale')}</div><div class="kpi-l">${t('netProfit')}</div><div class="kpi-v">${money(s.net)}</div></div>
      </div>
      ${balanceBars(s)}
    </section>`);
  }

  if (sec.byCategory && s.byCategory.length) {
    const rows = s.byCategory.filter((r) => r.income || r.expense || f.categoryId);
    out.push(`<section class="rpt-sec"><h2>${ic('category')} ${t('byCategory')}</h2>
      <table class="rpt-table"><thead><tr><th>${t('category')}</th><th class="n">${t('incomes')}</th><th class="n">${t('expenses')}</th><th class="n">${t('net')}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><i class="dot" style="background:${esc(r.color)}"></i>${esc(r.name)}</td><td class="n">${money(r.income)}</td><td class="n">${money(r.expense)}</td><td class="n b">${money(r.net)}</td></tr>`).join('') || `<tr><td colspan="4" class="empty">${t('noData')}</td></tr>`}
      ${!f.categoryId && s.privExpenses ? `<tr><td><i class="dot" style="background:#8A93AE"></i>${t('privateRow')}</td><td class="n">${money(0)}</td><td class="n">${money(s.privExpenses)}</td><td class="n b">${money(-s.privExpenses)}</td></tr>` : ''}
      </tbody><tfoot><tr><td>${t('total')}</td><td class="n">${money(s.totalIncome)}</td><td class="n">${money(s.totalExpenses)}</td><td class="n">${money(s.net)}</td></tr></tfoot></table></section>`);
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
      <table class="rpt-table"><thead><tr><th class="c">#</th><th>${t('date')}</th><th>${t('category')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th></tr></thead><tbody>
      ${s.incomes.map((x, i) => `<tr><td class="c">${i + 1}</td><td dir="ltr" class="d">${fmtDate(x.date)}</td><td><i class="dot" style="background:${esc(cat(x.categoryId)?.color || '#999')}"></i>${esc(cat(x.categoryId)?.name || '')}</td><td class="w">${esc(x.details)}</td><td>${esc(per(x.personId)?.name || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">${t('noData')}</td></tr>`}
      </tbody><tfoot><tr><td colspan="5">${t('total')}</td><td class="n">${money(s.totalIncome)}</td></tr></tfoot></table></section>`);
  }

  if (sec.expenses) {
    out.push(`<section class="rpt-sec"><h2 class="h-exp">${ic('arrow-up-right')} ${t('secExpenses')} <small>(${s.expenses.length})</small></h2>
      <table class="rpt-table"><thead><tr><th class="c">#</th><th>${t('date')}</th><th>${t('type')}</th><th class="w">${t('details')}</th><th>${t('by')}</th><th class="n">${t('amount')}</th></tr></thead><tbody>
      ${s.expenses.map((x, i) => `<tr><td class="c">${i + 1}</td><td dir="ltr" class="d">${fmtDate(x.date)}</td><td>${x.kind === 'private' ? `<i class="dot" style="background:#8A93AE"></i>${t('kindPrivateShort')}` : `<i class="dot" style="background:${esc(cat(x.categoryId)?.color || '#999')}"></i>${esc(cat(x.categoryId)?.name || '')}`}</td><td class="w">${esc(x.details)}</td><td>${esc(per(x.personId)?.name || '')}</td><td class="n">${money(x.amount)}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">${t('noData')}</td></tr>`}
      </tbody><tfoot><tr><td colspan="5">${t('total')}</td><td class="n">${money(s.totalExpenses)}</td></tr></tfoot></table></section>`);
  }

  out.push(`<footer class="rpt-foot"><span>${t('developedBy')}</span><img src="assets/tavrio-logo-horizontal.svg" alt="Tavrio Studio"><span dir="ltr">tavriostudio.com</span></footer>`);
  return { html: `<div class="rpt" lang="${lang()}">${out.join('')}</div>`, summary: s };
}

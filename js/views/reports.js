// Reportes: periodo (día, semana, mes, trimestre, año o rango) y, para más de un día, cinco pestañas:
// Resumen (balance, salud financiera, indicadores, insights, flujo, 12 meses, acumulado), Gastos (categorías con
// subcategorías, presupuestos, cambios, medio de pago, compras más grandes, calendario), Ingresos (categorías,
// fuentes, cambios, cuentas, tendencia), Hábitos (hormiga, tamaño de compras, días, horas, frecuentes) y
// Compromisos (tarjetas, créditos, suscripciones). Un solo día tiene su propia vista: límite diario,
// movimientos del día y los últimos 7 días. El análisis vive en utils/report-analytics.js (puro, probado en Node).
import { html, on } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { money, moneyShort, percent, number } from '../utils/format.js';
import { todayISO, addDays, addMonths, startOfWeek, startOfMonth, endOfMonth, daysBetween, monthLabel, monthShort, dateShort, dayLabel, bogota, weekdayLong, weekdayShort, timeLabel } from '../utils/dates.js';
import { haptic } from '../utils/haptics.js';
import { state, onChanged } from '../state.js';
import { reportData } from '../api/reports.js';
import { listTransactions, listFlows, REPORT_COLUMNS } from '../api/transactions.js';
import { projectMonth } from '../utils/projection.js';
import { buildReport, groupByCategory, foldTail, flowBuckets, topDescriptions, prevRange, ANT_MAX } from '../utils/report-analytics.js';
import { topbar, bindTopbar, segmented, selectSegment, txRow, animateCounts, ring } from '../ui/common.js';
import { loaderHtml, settle, orbError, loadErrorText, online } from '../ui/orb-loader.js';
import { emptyState } from '../ui/empty.js';
import { openSheet } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { loadChart, axisMoney, theme, wash, alpha } from '../ui/charts.js';
import { donut, drawDonut, hbar, columns, diverging, splitBar, gauge, animateIn, bindTips } from '../ui/viz.js';
import { downloadCSV } from '../utils/export.js';
import { openTransactionDetail } from './transaction-form.js';

export const title = 'Reportes';
const PERIODS = ['day', 'week', 'month', 'quarter', 'year', 'custom'];
export const TABS = [
  { key: 'summary', label: 'Resumen', icon: 'chart' },
  { key: 'expense', label: 'Gastos', icon: 'arrow-out' },
  { key: 'income', label: 'Ingresos', icon: 'arrow-in' },
  { key: 'habits', label: 'Hábitos', icon: 'coffee' },
  { key: 'commitments', label: 'Compromisos', icon: 'card' },
];
const TAB_KEYS = TABS.map((t) => t.key);
const UI_KEY = 'lukas-reports-ui';
const readUI = () => {
  try {
    const u = JSON.parse(localStorage.getItem(UI_KEY) ?? '{}');
    return { period: PERIODS.includes(u.period) ? u.period : 'month', tab: TAB_KEYS.includes(u.tab) ? u.tab : 'summary' };
  } catch { return { period: 'month', tab: 'summary' }; }
};
const saveUI = () => { try { localStorage.setItem(UI_KEY, JSON.stringify({ period: sel.period, tab: sel.tab })); } catch { /* modo privado */ } };
const sel = { period: null, tab: null, anchor: null, from: null, to: null };

let cssReady = null;
function ensureCss() {
  cssReady ??= new Promise((resolve) => {
    if ([...document.styleSheets].some((s) => s.href?.endsWith('/css/reports.css'))) { resolve(); return; }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('../../css/reports.css', import.meta.url).href;
    link.onload = resolve; link.onerror = resolve;
    document.head.appendChild(link);
    setTimeout(resolve, 1500);
  });
  return cssReady;
}

function rangeFor(period, anchor) {
  const t = anchor ?? todayISO();
  if (period === 'day') return [t, t];
  if (period === 'week') { const f = startOfWeek(t); return [f, addDays(f, 6)]; }
  if (period === 'month') return [startOfMonth(t), endOfMonth(t)];
  if (period === 'quarter') {
    const m = Number(t.slice(5, 7));
    const qStart = `${t.slice(0, 4)}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
    return [qStart, endOfMonth(addMonths(qStart, 2))];
  }
  if (period === 'year') return [`${t.slice(0, 4)}-01-01`, `${t.slice(0, 4)}-12-31`];
  return [sel.from ?? startOfMonth(t), sel.to ?? t];
}

function periodLabel(period, from, to) {
  if (from === to) {
    const today = todayISO();
    const rel = from === today ? 'Hoy' : from === addDays(today, -1) ? 'Ayer' : weekdayLong(from);
    return `${rel} · ${dateShort(from)}`;
  }
  if (period === 'month') return monthLabel(from);
  if (period === 'year') return from.slice(0, 4);
  if (period === 'quarter') return `T${Math.floor((Number(from.slice(5, 7)) - 1) / 3) + 1} · ${from.slice(0, 4)}`;
  return `${dateShort(from)} – ${dateShort(to)}`;
}

function delta(cur, prev, { invert = false, vs = '' } = {}) {
  if (!prev) return '';
  const d = Math.round(((cur - prev) / prev) * 100);
  const tail = vs ? ` ${vs}` : '';
  if (!Number.isFinite(d) || d === 0) return html`<span class="delta">= igual${tail}</span>`;
  const good = invert ? d < 0 : d > 0;
  return html`<span class="delta ${good ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%${tail}</span>`;
}

/** Chip de cambio compacto para listas (▲ 12%) */
function deltaChip(cur, prev, { upIsGood = false } = {}) {
  if (prev == null) return '';
  if (!prev) return cur > 0 ? html`<span class="d-chip new">nuevo</span>` : '';
  const d = Math.round(((cur - prev) / prev) * 100);
  if (!d) return html`<span class="d-chip">=</span>`;
  return html`<span class="d-chip ${(d > 0) === upIsGood ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%</span>`;
}

/** Ingresos y gastos por día (Bogotá) de los 7 días que terminan en `day`, desde la lista de movimientos */
export function lastDays(txs, day, n = 7) {
  const out = Array.from({ length: n }, (_, i) => ({ d: addDays(day, i - (n - 1)), income: 0, expense: 0 }));
  const idx = new Map(out.map((x, i) => [x.d, i]));
  for (const t of txs) {
    if (t.type !== 'income' && t.type !== 'expense') continue;
    const i = idx.get(bogota(t.occurred_at).date);
    if (i != null) out[i][t.type] += Number(t.amount);
  }
  return out;
}

function dayInsights(r, day, series) {
  const out = [];
  const isToday = day === todayISO();
  const label = isToday ? 'hoy' : 'ese día';
  const Label = isToday ? 'Hoy' : 'Ese día';
  const prevLabel = isToday ? 'ayer' : 'el día anterior';
  const before = series.slice(0, -1);
  const avg = before.reduce((s, x) => s + x.expense, 0) / Math.max(1, before.length);
  if (r.expense > 0 && avg > 0) {
    const d = Math.round(((r.expense - avg) / avg) * 100);
    if (Math.abs(d) >= 10) out.push({ icon: d > 0 ? 'arrow-up' : 'arrow-down', tone: d > 0 ? 'bad' : 'good', text: `${Label} gastaste ${Math.abs(d)}% ${d > 0 ? 'más' : 'menos'} que tu promedio de los 6 días anteriores (${money(avg)}).` });
  }
  if (!r.expense && r.income) out.push({ icon: 'check', tone: 'good', text: `No registraste gastos ${label}.` });
  const top = r.by_category?.[0];
  if (top && r.expense > 0 && (r.by_category.length > 1 || top.count > 1)) {
    out.push({ icon: 'pie', tone: '', text: `Lo que más se llevó tu plata ${label}: ${top.name ?? 'Sin categoría'} (${money(top.total)}, ${percent((top.total / r.expense) * 100)}).` });
  }
  const changes = (r.by_category ?? []).filter((c) => c.prev_total > 0 && c.total > 20000)
    .map((c) => ({ ...c, d: Math.round(((c.total - c.prev_total) / c.prev_total) * 100) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  if (changes[0] && Math.abs(changes[0].d) >= 25) {
    const c = changes[0];
    out.push({ icon: c.d > 0 ? 'arrow-up' : 'arrow-down', tone: c.d > 0 ? 'bad' : 'good', text: `En ${c.name} gastaste ${Math.abs(c.d)}% ${c.d > 0 ? 'más' : 'menos'} que ${prevLabel}.` });
  }
  if (r.income > 0 && r.expense > 0) {
    const bal = r.income - r.expense;
    out.push({ icon: 'target', tone: bal >= 0 ? 'good' : 'bad', text: bal >= 0 ? `${Label} te entró más de lo que gastaste: te quedaron ${money(bal)}.` : `${Label} gastaste ${money(-bal)} más de lo que te entró.` });
  }
  if (r.ant?.count >= 3) out.push({ icon: 'coffee', tone: '', text: `${r.ant.count} compras pequeñas ${label} suman ${money(r.ant.total)}.` });
  return out;
}

/** Tarjeta del límite diario del perfil para un día */
function limitCard(r, day) {
  const lim = Number(r.daily_limit) || 0;
  if (!lim) return '';
  const spent = Number(r.expense) || 0;
  const pct = Math.round((spent / lim) * 100);
  const over = spent > lim;
  const isToday = day === todayISO();
  const tone = over ? 'bad' : pct >= 80 ? 'warn' : 'good';
  const msg = over ? `Te pasaste por ${money(spent - lim)}` : spent === lim ? 'Llegaste justo al límite' : isToday ? `Te quedan ${money(lim - spent)}` : `Te sobraron ${money(lim - spent)}`;
  return html`<section class="chart-card day-limit ${tone}"><div class="cc-head"><h3>${icon('target', { size: 18 })}Límite diario</h3><span class="muted small">${percent(pct)}</span></div>
    <div class="dl-line"><b class="num">${money(spent)}</b><span class="muted">de ${money(lim)}</span></div>
    <div class="bar"><span style="width:${Math.max(2, Math.min(100, pct))}%"></span></div>
    <p class="dl-msg">${msg}</p></section>`;
}

const insightList = (list, { jump = false } = {}) => (list.length ? html`<section class="section insights">${list.map((x, i) => (jump && x.tab && x.tab !== sel.tab
  ? html`<button class="insight tappable ${x.tone}" style="--i:${i}" data-go-tab="${x.tab}">${icon(x.icon, { size: 18 })}<span class="grow">${x.text}</span>${icon('chevron-right', { size: 16, stroke: 2.2 })}</button>`
  : html`<div class="insight ${x.tone}" style="--i:${i}">${icon(x.icon, { size: 18 })}<span>${x.text}</span></div>`))}</section>` : '');

const cardHead = (title, sub = '', ic = null) => html`<div class="cc-head"><h3>${ic ? icon(ic, { size: 18 }) : ''}${title}</h3>${sub ? html`<span class="muted small">${sub}</span>` : ''}</div>`;

/**
 * Tarjeta de categorías (gastos o ingresos): dona interactiva + lista con participación, cambio y subcategorías.
 * type: 'expense' | 'income'. Tocar una fila abre el detalle; tocar una porción la resalta en el centro.
 */
function categoryCard({ type, items, total, sub = '' }) {
  if (!items.length) return '';
  const id = `cat-${type}`;
  const folded = foldTail(items);
  const many = items.length > 6;
  const upIsGood = type === 'income';
  return html`<section class="chart-card cat-card" data-cat-card="${type}">
    ${cardHead(type === 'income' ? 'Ingresos por categoría' : 'Gastos por categoría', sub || 'Toca para ver detalle')}
    <div class="donut-wrap">${donut({ id, items: folded, total, count: items.length, label: type === 'income' ? 'Ingresos' : 'Gastos' })}
      <div class="legend ${many ? 'collapsed' : ''}">${items.map((c, i) => html`<button class="legend-row" data-cat="${c.id ?? ''}" data-cat-type="${type}" data-i="${i}" style="--i:${i}">
        <span class="dot-lg" style="--c:${c.color}"></span>
        <span class="grow lg-main"><span class="ellipsis lg-name">${c.name}</span>
          <span class="lg-meta"><span class="lg-share"><i style="width:${Math.max(2, c.share)}%;--c:${c.color}"></i></span><span class="muted xsmall">${percent(Math.round(c.share))}${c.count ? ` · ${c.count} mov.` : ''}</span></span></span>
        <span class="lg-right"><b class="num">${money(c.total)}</b>${deltaChip(c.total, c.prev_total, { upIsGood })}</span></button>`)}
        ${many ? html`<button class="lg-more" data-lg-more>${icon('chevron-down', { size: 16, stroke: 2.4 })}<span>Ver las ${items.length} categorías</span></button>` : ''}
      </div></div></section>`;
}

const bindCategoryDonut = (root, type, items, total, vsWord) => {
  const folded = foldTail(items);
  return drawDonut(root, `cat-${type}`, {
    items: folded, total, count: items.length, label: type === 'income' ? 'Ingresos' : 'Gastos',
    deltaText: (it) => {
      if (it.prev_total == null || !it.prev_total) return '';
      const d = Math.round(((it.total - it.prev_total) / it.prev_total) * 100);
      return d ? `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}% ${vsWord}` : `= ${vsWord}`;
    },
    onSelect: (it, i) => {
      haptic.select();
      const card = root.querySelector(`[data-cat-card="${type}"]`);
      card?.querySelectorAll('.legend-row').forEach((row) => {
        const idx = Number(row.dataset.i);
        const inOther = folded[i]?.other && idx >= folded.length - 1;
        row.classList.toggle('dim', !!it && idx !== i && !inOther);
      });
    },
  });
};

function heatmap(byDay, from, { tappable = true } = {}) {
  const max = Math.max(1, ...byDay.map((d) => Number(d.expense)));
  const lead = (new Date(`${from}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes primero
  const many = byDay.length > 62;
  const today = todayISO();
  return html`<div class="heat ${many ? 'dense' : ''}">
    ${many ? '' : html`<div class="heat-wd">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => html`<span>${d}</span>`)}</div>`}
    <div class="heat-grid">${byDay.map((d, i) => {
        const v = Number(d.expense);
        const lvl = v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));
        const future = d.d > today;
        const lab = `${dayLabel(d.d)}: ${money(v)}`;
        const col = !many && i === 0 && lead ? `grid-column-start:${lead + 1};` : ''; // lunes primero
        return tappable && !many && !future
          ? html`<span class="hc tap l${lvl}" role="button" tabindex="0" style="${col}--i:${i}" data-day="${d.d}" title="${lab}" aria-label="${lab}">${Number(d.d.slice(8))}</span>`
          : html`<span class="hc l${lvl} ${future ? 'future' : ''}" style="${col}--i:${i}" title="${lab}" aria-label="${lab}" ${many ? html`data-tip="${money(v)}" data-tip-title="${dayLabel(d.d)}"` : ''}>${many ? '' : Number(d.d.slice(8))}</span>`;
      })}</div>
    <div class="heat-legend"><span class="muted xsmall">Menos</span>${[0, 1, 2, 3, 4].map((l) => html`<span class="hc l${l}"></span>`)}<span class="muted xsmall">Más</span></div>
  </div>`;
}

const txList = (rows) => html`<div class="list stagger">${rows.map((t, i) => html`<div style="--i:${Math.min(i, 10)}">${txRow(t)}</div>`)}</div>`;

export function mount(screen) {
  if (!sel.period || !sel.tab) Object.assign(sel, readUI());
  if (!sel.anchor) sel.anchor = todayISO();
  const charts = [];
  const unbinds = [];
  let data = null;

  screen.innerHTML = String(html`
    ${topbar({ title: 'Reportes', large: true, right: html`<button class="icon-btn filled" data-export aria-label="Exportar CSV">${icon('download')}</button>` })}
    <div class="scroller"><div class="content reports">
      ${segmented('period', [{ value: 'day', label: 'Día' }, { value: 'week', label: 'Semana' }, { value: 'month', label: 'Mes' }, { value: 'quarter', label: 'Trim.' }, { value: 'year', label: 'Año' }, { value: 'custom', label: 'Rango' }], sel.period)}
      <div class="period-nav">
        <button class="icon-btn" data-nav="-1" aria-label="Periodo anterior">${icon('chevron-left', { stroke: 2.2 })}</button>
        <div class="period-mid">
          <div class="period-label"></div>
          <input class="day-pick" type="date" data-day-pick aria-label="Elegir día" hidden>
        </div>
        <button class="icon-btn" data-nav="1" aria-label="Periodo siguiente">${icon('chevron-right', { stroke: 2.2 })}</button>
      </div>
      <div class="period-today" hidden><button class="chip-link" data-go-today>${icon('calendar', { size: 14 })}Volver a hoy</button></div>
      <div class="custom-range" hidden><input class="input" type="date" data-from aria-label="Desde"><input class="input" type="date" data-to aria-label="Hasta"></div>
      <nav class="rep-tabs" aria-label="Secciones del reporte" hidden><div class="rep-tabs-in" role="tablist">
        <span class="rep-tab-pill" aria-hidden="true"></span>
        ${TABS.map((t) => html`<button type="button" role="tab" class="rep-tab ${t.key === sel.tab ? 'active' : ''}" aria-selected="${t.key === sel.tab}" data-tab="${t.key}">${icon(t.icon, { size: 16, stroke: 2.2 })}<span>${t.label}</span></button>`)}
      </div></nav>
      <div class="rep-body">${loaderHtml()}</div>
    </div></div>`);

  const body = screen.querySelector('.rep-body');
  const scroller = screen.querySelector('.scroller');
  const tabsEl = screen.querySelector('.rep-tabs');
  const destroyCharts = () => { charts.splice(0).forEach((c) => c.destroy()); unbinds.splice(0).forEach((f) => { try { f(); } catch { /* ya desmontado */ } }); };
  const chartMaker = async () => {
    const Chart = await loadChart();
    if (!body.isConnected) return null;
    return (name, cfg) => {
      const cv = body.querySelector(`[data-chart="${name}"]`);
      if (!cv) return null;
      const ch = new Chart(cv, cfg);
      charts.push(ch);
      return ch;
    };
  };
  const remake = async (name, cfg) => {
    const i = charts.findIndex((c) => c.canvas?.dataset.chart === name);
    if (i >= 0) charts.splice(i, 1)[0].destroy();
    const mk = await chartMaker();
    return mk?.(name, cfg);
  };

  const tabStrip = tabsEl.querySelector('.rep-tabs-in');
  const placeTabPill = (instant = false) => {
    const a = tabsEl.querySelector('.rep-tab.active');
    const pill = tabsEl.querySelector('.rep-tab-pill');
    if (!a || !pill) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = `${a.offsetWidth}px`;
    pill.style.transform = `translateX(${a.offsetLeft}px)`;
    if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
    // Que la pestaña activa quede a la vista en pantallas angostas
    const l = a.offsetLeft - 16; const rgt = a.offsetLeft + a.offsetWidth + 16;
    if (l < tabStrip.scrollLeft) tabStrip.scrollTo({ left: l, behavior: instant ? 'auto' : 'smooth' });
    else if (rgt > tabStrip.scrollLeft + tabStrip.clientWidth) tabStrip.scrollTo({ left: rgt - tabStrip.clientWidth, behavior: instant ? 'auto' : 'smooth' });
  };

  // ── Un solo día ──
  const renderDay = async (r, day, txs) => {
    destroyCharts();
    const today = todayISO();
    const isToday = day === today;
    const dayTx = txs.filter((t) => bogota(t.occurred_at).date === day);
    const prevTx = txs.filter((t) => bogota(t.occurred_at).date === addDays(day, -1));
    const series = lastDays(txs, day);
    const balance = r.income - r.expense;
    const nIn = dayTx.filter((t) => t.type === 'income').length;
    const nOut = dayTx.filter((t) => t.type === 'expense').length;
    const vs = isToday ? 'vs ayer' : 'vs día anterior';
    const cats = new Map(state.categories.map((c) => [c.id, c]));
    const ofType = (list, type) => list.filter((t) => t.type === type);
    const eCats = groupByCategory(ofType(dayTx, 'expense'), ofType(prevTx, 'expense'), cats).items;
    const iCats = groupByCategory(ofType(dayTx, 'income'), ofType(prevTx, 'income'), cats).items;
    data.day = { eCats, iCats };

    if (!dayTx.length && !r.expense && !r.income) {
      body.innerHTML = String(html`${emptyState({ illus: 'chart', title: isToday ? 'Hoy aún no hay movimientos' : 'Sin movimientos ese día',
        text: isToday ? 'Cuando registres un gasto o un ingreso, aquí verás cómo va tu día.' : 'Usa las flechas o toca la fecha para ver otro día.' })}
        ${series.some((s) => s.income || s.expense) ? weekCard() : ''}`);
      await drawWeek(series, day);
      return;
    }

    body.innerHTML = String(html`<div class="rep-panel">
      <div class="kpis day-kpis stagger">
        <div class="kpi" style="--i:0"><span class="eyebrow">Ingresos</span><b class="num income" data-count="${r.income}">$0</b>${delta(r.income, r.prev_income, { vs })}</div>
        <div class="kpi" style="--i:1"><span class="eyebrow">Gastos</span><b class="num" data-count="${r.expense}">$0</b>${delta(r.expense, r.prev_expense, { invert: true, vs })}</div>
        <div class="kpi" style="--i:2"><span class="eyebrow">Balance del día</span><b class="num ${balance < 0 ? 'expense-txt' : balance > 0 ? 'income' : ''}" data-balance>${balance > 0 ? '+' : ''}${money(balance)}</b></div>
        <div class="kpi" style="--i:3"><span class="eyebrow">Movimientos</span><b class="num">${number(nIn + nOut)}</b><span class="delta">${nOut} ${nOut === 1 ? 'gasto' : 'gastos'} · ${nIn} ${nIn === 1 ? 'ingreso' : 'ingresos'}</span></div>
      </div>

      ${limitCard(r, day)}

      ${insightList(dayInsights(r, day, series))}

      <section class="section day-moves"><div class="section-head"><h2 class="section-title">${isToday ? 'Movimientos de hoy' : 'Movimientos del día'}</h2><span class="muted small">${dayTx.length}</span></div>
        ${dayTx.length ? txList(dayTx) : html`<p class="muted small">Sin movimientos registrados.</p>`}</section>

      ${categoryCard({ type: 'expense', items: eCats, total: r.expense })}
      ${categoryCard({ type: 'income', items: iCats, total: r.income })}
      ${weekCard()}
      ${antCard({ ant: r.ant, expense: r.expense, len: 1, compact: true })}
    </div>`);
    animateCounts(body);
    animateIn(body);
    unbinds.push(bindTips(body));
    if (eCats.length) unbinds.push(bindCategoryDonut(body, 'expense', eCats, r.expense, vs));
    if (iCats.length) unbinds.push(bindCategoryDonut(body, 'income', iCats, r.income, vs));
    const mk = await chartMaker();
    if (!mk) return;
    drawWeek(series, day, mk);
  };

  const weekCard = () => html`<section class="chart-card">${cardHead('Últimos 7 días', 'Toca un día para verlo')}
    <div class="chart-box"><canvas data-chart="week" aria-label="Ingresos y gastos de los últimos 7 días"></canvas></div></section>`;

  const legendOpts = () => ({ display: true, position: 'bottom', labels: { boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: 'circle', padding: 14 } });

  const drawWeek = async (series, day, mk) => {
    mk ??= await chartMaker();
    if (!mk) return;
    const t = theme();
    const today = todayISO();
    const fade = (c, a) => (/^#[0-9a-f]{6}$/i.test(c) ? `${c}${a}` : c);
    mk('week', {
      type: 'bar',
      data: {
        labels: series.map((s) => (s.d === today ? ['Hoy', String(Number(s.d.slice(8)))] : [weekdayShort(s.d), String(Number(s.d.slice(8)))])),
        datasets: [
          { label: 'Ingresos', data: series.map((s) => s.income), backgroundColor: series.map((s) => (s.d === day ? t.income : fade(t.income, '55'))), borderRadius: 4, maxBarThickness: 16, barPercentage: 0.9, categoryPercentage: 0.7 },
          { label: 'Gastos', data: series.map((s) => s.expense), backgroundColor: series.map((s) => (s.d === day ? t.ink : fade(t.ink, '38'))), borderRadius: 4, maxBarThickness: 16, barPercentage: 0.9, categoryPercentage: 0.7 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { ...legendOpts(), labels: { ...legendOpts().labels,
            // Colores llenos en la leyenda (las barras de otros días van atenuadas)
            generateLabels: (ch) => ch.data.datasets.map((ds, i) => ({ text: ds.label, fillStyle: [t.income, t.ink][i], strokeStyle: [t.income, t.ink][i], lineWidth: 0,
              pointStyle: 'circle', fontColor: t.ink3, hidden: !ch.isDatasetVisible(i), datasetIndex: i })) } },
          tooltip: { callbacks: { title: (c) => dayLabel(series[c[0].dataIndex].d), label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}` } } },
        scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: false } }, y: { ticks: axisMoney, border: { display: false } } },
        onHover: (evt, els) => { if (evt.native?.target) evt.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
        onClick: (evt, els) => { const i = els[0]?.index; if (i != null && series[i].d !== day) goDay(series[i].d); },
      },
    });
  };

  // ── Varias fechas: pestañas ──
  const renderPanel = async (dir = 0) => {
    destroyCharts();
    const { m, proj } = data;
    const panel = PANELS[sel.tab] ?? PANELS.summary;
    const empty = !m.expense && !m.income;
    body.innerHTML = String(html`<div class="rep-panel ${dir > 0 ? 'from-right' : dir < 0 ? 'from-left' : ''}" data-panel="${sel.tab}">${
      empty && sel.tab !== 'commitments'
        ? emptyState({ illus: 'chart', title: 'Sin movimientos en este periodo', text: 'Cuando registres gastos e ingresos, aquí verás tus gráficas.' })
        : panel.html(m, proj)}</div>`);
    animateCounts(body);
    animateIn(body);
    unbinds.push(bindTips(body));
    if (empty && sel.tab !== 'commitments') return;
    panel.bind?.(m, proj);
    const mk = await chartMaker();
    if (!mk || !body.isConnected) return;
    panel.draw?.(m, proj, mk);
  };

  // Resumen
  const heroCard = (m, proj) => {
    const max = Math.max(m.income, m.expense, 1);
    const balTone = m.balance < 0 ? 'bad' : m.balance > 0 ? 'good' : '';
    const diff = m.prevIncome || m.prevExpense ? m.balance - m.prevBalance : null;
    return html`<section class="rep-hero">
      <div class="rh-top">
        <div class="rh-main">
          <span class="eyebrow">Balance ${m.words.cur}</span>
          <b class="rh-amount ${balTone}" data-countup="${m.balance}" data-fmt="signed">${money(m.balance, { sign: true })}</b>
          ${diff != null && diff !== 0 ? html`<span class="rh-vs ${diff > 0 ? 'good' : 'bad'}">${diff > 0 ? '▲' : '▼'} ${money(Math.abs(diff))} ${m.words.vs}</span>` : diff === 0 ? html`<span class="rh-vs">= igual ${m.words.vs}</span>` : ''}
        </div>
        ${m.rate != null ? html`<div class="rh-rate" aria-label="Tasa de ahorro ${percent(m.rate)}">${ring(Math.max(0, m.rate) / 100, { size: 76, stroke: 8, color: m.rate >= 20 ? 'var(--income)' : m.rate < 0 ? 'var(--expense)' : 'var(--accent)',
          children: html`<b>${percent(m.rate)}</b><span>ahorro</span>` })}${proj?.savingsRate != null && proj.income.pending.length ? html`<span class="rh-close" data-proj-rate>Al cierre ~${percent(proj.savingsRate)}</span>` : ''}</div>` : ''}
      </div>
      <div class="rh-flows">
        <button class="rh-flow in" data-go-tab="income" aria-label="Ver ingresos">
          <span class="rh-flow-top"><span class="rh-k"><i></i>Entró</span>${delta(m.income, m.prevIncome)}</span>
          <b data-countup="${m.income}">${money(m.income)}</b>
          <span class="rh-track"><span style="width:${Math.max(m.income ? 2 : 0, (m.income / max) * 100)}%"></span></span>
        </button>
        <button class="rh-flow out" data-go-tab="expense" aria-label="Ver gastos">
          <span class="rh-flow-top"><span class="rh-k"><i></i>Salió</span>${delta(m.expense, m.prevExpense, { invert: true })}</span>
          <b data-countup="${m.expense}">${money(m.expense)}</b>
          <span class="rh-track"><span style="width:${Math.max(m.expense ? 2 : 0, (m.expense / max) * 100)}%"></span></span>
        </button>
      </div>
    </section>`;
  };

  const scoreCard = (m) => {
    const s = m.score;
    if (!s) return '';
    return html`<section class="chart-card score-card ${s.key}">
      ${cardHead('Salud financiera', m.words.cur, 'pulse')}
      <div class="sc-wrap">
        ${gauge(s.score, { tone: s.key, label: 'de 100' })}
        <div class="sc-level"><b>${s.label}</b><span class="muted small">${s.factors.length} ${s.factors.length === 1 ? 'factor' : 'factores'} evaluados</span></div>
      </div>
      <div class="sc-factors">${s.factors.map((f, i) => html`<div class="sc-f ${f.tone}" style="--i:${i}">
        <div class="sc-f-top"><span>${f.label}</span><b>${f.pts}<small>/${f.max}</small></b></div>
        <div class="vz-track sm"><i style="width:${Math.max(2, f.ratio * 100)}%"></i></div>
        <span class="muted xsmall">${f.detail}</span></div>`)}</div>
      <details class="pj-how"><summary>¿Cómo se calcula?</summary>
        <p>Sumo puntos por cuánto ahorras de lo que te entra (35), cómo va tu gasto frente a tu presupuesto o al periodo anterior (25), qué tanto pesan los gastos hormiga (15) y cuánto cupo usas de tus tarjetas (25). Lo que no aplica no cuenta, y el resultado se lleva a una escala de 0 a 100.</p>
      </details>
    </section>`;
  };

  const summaryKpis = (m, proj) => {
    const today = todayISO();
    const isCurrentMonth = m.period === 'month' && m.from === startOfMonth(today);
    const projection = proj ? proj.total : isCurrentMonth ? Math.round(m.avgDaily * m.len) : null;
    const overBudget = proj && data.r.monthly_budget ? proj.total - data.r.monthly_budget : null;
    return html`<div class="kpis stagger">
      <div class="kpi" style="--i:0"><span class="eyebrow">Promedio diario</span><b class="num">${money(m.avgDaily)}</b><span class="delta">en ${m.elapsed} ${m.elapsed === 1 ? 'día' : 'días'}</span></div>
      ${proj ? html`<button class="kpi kpi-btn" style="--i:1" data-projection aria-label="Ver cómo se calcula la proyección">
          <span class="eyebrow">Proyección ${icon('chevron-right', { size: 14, stroke: 2.4 })}</span><b class="num" data-proj-total>${money(projection)}</b>
          <span class="delta ${overBudget > 0 ? 'bad' : overBudget != null ? 'good' : ''}" data-proj-sub>${overBudget != null ? (overBudget > 0 ? `${moneyShort(overBudget)} sobre el presupuesto` : 'Dentro del presupuesto') : `${moneyShort(proj.low)} – ${moneyShort(proj.high)}`}</span></button>`
        : projection != null ? html`<div class="kpi" style="--i:1"><span class="eyebrow">Proyección del mes</span><b class="num">${money(projection)}</b></div>`
        : m.expenseCats[0] ? html`<button class="kpi kpi-btn" style="--i:1" data-go-tab="expense" aria-label="Ver gastos por categoría"><span class="eyebrow">Mayor gasto ${icon('chevron-right', { size: 14, stroke: 2.4 })}</span>
            <b class="num">${money(m.expenseCats[0].total)}</b><span class="delta ellipsis">${m.expenseCats[0].name} · ${percent(Math.round(m.expenseCats[0].share))}</span></button>`
        : html`<div class="kpi" style="--i:1"><span class="eyebrow">Tasa de ahorro</span><b class="num">${m.rate == null ? '—' : percent(m.rate)}</b></div>`}
      <div class="kpi" style="--i:2"><span class="eyebrow">Gasto por compra</span><b class="num">${money(m.ticket)}</b><span class="delta">${number(m.expenseCount)} ${m.expenseCount === 1 ? 'compra' : 'compras'}</span></div>
      ${m.priciest ? html`<button class="kpi kpi-btn" style="--i:3" data-day="${m.priciest.d}" aria-label="Ver el día de más gasto">
          <span class="eyebrow">Día más caro ${icon('chevron-right', { size: 14, stroke: 2.4 })}</span><b class="num">${money(m.priciest.amount)}</b><span class="delta">${dayLabel(m.priciest.d)}</span></button>`
        : html`<div class="kpi" style="--i:3"><span class="eyebrow">Día más caro</span><b class="num">—</b></div>`}
      <div class="kpi" style="--i:4"><span class="eyebrow">Días sin gastos</span><b class="num">${number(m.zeroDays)}<small class="kpi-of"> de ${m.elapsed}</small></b><span class="delta ${m.streak >= 3 ? 'good' : ''}">${m.streak >= 2 ? `Mejor racha: ${m.streak} días` : 'Cada día cuenta'}</span></div>
      ${m.budget ? html`<div class="kpi" style="--i:5"><span class="eyebrow">Presupuesto</span><b class="num">${percent(Math.round(m.budget.pct))}</b><span class="delta ${m.expense > m.budget.toDate ? 'bad' : 'good'}">${money(m.expense)} de ${moneyShort(m.budget.amount)}</span></div>`
        : html`<div class="kpi" style="--i:5"><span class="eyebrow">Movimientos</span><b class="num">${number(m.expenseCount + (m.incomeCount ?? 0))}</b><span class="delta">${m.incomeCount != null ? `${m.expenseCount} gastos · ${m.incomeCount} ingresos` : `${m.expenseCount} gastos`}</span></div>`}
    </div>`;
  };

  const flowSub = { day: 'Por día', week: 'Por semana', month: 'Por mes' };
  const PANELS = {
    summary: {
      html: (m, proj) => html`
        ${heroCard(m, proj)}
        ${insightList(m.insights, { jump: true })}
        ${summaryKpis(m, proj)}
        ${scoreCard(m)}
        <section class="chart-card">${cardHead('Flujo de caja', `${flowSub[m.flow.unit]} · toca una barra`)}
          <div class="chart-box"><canvas data-chart="flow" aria-label="Ingresos y gastos ${flowSub[m.flow.unit].toLowerCase()}"></canvas></div></section>
        <section class="chart-card">${cardHead('Gasto acumulado', proj ? (data.r.monthly_budget || data.r.daily_limit ? 'proyección y presupuesto' : 'con proyección') : data.r.monthly_budget || data.r.daily_limit ? 'vs presupuesto' : 'en el periodo')}
          <div class="chart-box"><canvas data-chart="cumulative" aria-label="Gasto acumulado"></canvas></div></section>
        <section class="chart-card" data-trend>
          <div class="cc-head"><h3>Últimos 12 meses</h3>
            <div class="mini-seg" role="tablist"><button class="active" data-trend-mode="flow" role="tab" aria-selected="true">Flujo</button><button data-trend-mode="net" role="tab" aria-selected="false">Balance</button></div></div>
          <div class="chart-box"><canvas data-chart="monthly" aria-label="Gráfica de ingresos y gastos por mes"></canvas></div>
          <p class="muted xsmall trend-note" data-trend-note></p></section>`,
      draw: (m, proj, mk) => {
        const t = theme();
        const b = m.flow.buckets;
        mk('flow', {
          type: 'bar',
          data: { labels: b.map((x) => x.label), datasets: [
            { label: 'Ingresos', data: b.map((x) => x.income), backgroundColor: t.income, borderRadius: 4, maxBarThickness: 14, barPercentage: 0.9, categoryPercentage: 0.72 },
            { label: 'Gastos', data: b.map((x) => x.expense), backgroundColor: t.ink, borderRadius: 4, maxBarThickness: 14, barPercentage: 0.9, categoryPercentage: 0.72 },
          ] },
          options: {
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: legendOpts(), lkCrosshair: { enabled: true },
              tooltip: { callbacks: {
                title: (c) => { const x = b[c[0].dataIndex]; return m.flow.unit === 'day' ? dayLabel(x.from) : m.flow.unit === 'week' ? `Semana del ${dateShort(x.from)}` : monthLabel(x.from); },
                label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}`,
                footer: (c) => { const x = b[c[0].dataIndex]; return `Balance: ${money(x.income - x.expense, { sign: true })}`; } } } },
            scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 8 } }, y: { ticks: axisMoney, border: { display: false } } },
            onClick: (evt, els) => { const i = els[0]?.index; if (i != null && m.flow.unit === 'day' && b[i].from <= todayISO()) goDay(b[i].from); },
          },
        });

        const today = todayISO();
        let acc = 0;
        const byDay = data.r.by_day ?? [];
        const cumulative = byDay.map((d) => (acc += Number(d.expense)));
        const lastIdx = Math.min(byDay.length, Math.max(0, daysBetween(m.from, today) + 1));
        const budgetTotal = data.r.monthly_budget && m.period === 'month' ? data.r.monthly_budget : data.r.daily_limit ? data.r.daily_limit * m.len : null;
        mk('cumulative', {
          type: 'line',
          data: {
            labels: byDay.map((d) => (m.len > 31 ? dateShort(d.d) : Number(d.d.slice(8)))),
            datasets: [
              { label: 'Gastado', data: cumulative.map((v, i) => (i < lastIdx ? v : null)), borderColor: t.accent, backgroundColor: wash(t.accent, 0.22, 0.01), fill: true, tension: 0.35, pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: '#fff', borderWidth: 2.5 },
              ...(budgetTotal ? [{ label: 'Presupuesto', data: byDay.map((_, i) => Math.round((budgetTotal / m.len) * (i + 1))), borderColor: t.ink3, borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5, fill: false }] : []),
              // Proyección: arranca en lo gastado hoy y sigue la curva del modelo hasta fin de mes
              ...(proj && lastIdx > 0 ? [{ label: 'Proyección', borderColor: t.accent, borderDash: [3, 4], pointRadius: 0, borderWidth: 2, fill: false, tension: 0.25,
                data: byDay.map((_, i) => (i < lastIdx - 1 ? null : i === lastIdx - 1 ? cumulative[i] : proj.curve[i - lastIdx + 1]?.value ?? null)) }] : []),
            ],
          },
          options: {
            interaction: { mode: 'index', intersect: false },
            plugins: { lkCrosshair: { enabled: true }, legend: budgetTotal || proj ? legendOpts() : { display: false },
              tooltip: { callbacks: { title: (c) => dayLabel(byDay[c[0].dataIndex].d), label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}` } } },
            scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 7, maxRotation: 0 } }, y: { ticks: axisMoney, border: { display: false } } },
          },
        });
        drawTrend(m, 'flow', mk);
      },
    },

    expense: {
      html: (m) => html`
        ${statStrip([
          { label: 'Gastaste', value: money(m.expense), sub: delta(m.expense, m.prevExpense, { invert: true }) },
          { label: 'Compras', value: number(m.expenseCount), sub: html`<span class="delta">~${money(m.ticket)} c/u</span>` },
          { label: 'Por día', value: money(m.avgDaily), sub: html`<span class="delta">en ${m.elapsed} días</span>` },
        ])}
        ${categoryCard({ type: 'expense', items: m.expenseCats, total: m.expense })}
        ${budgetCard(m)}
        ${m.expenseChanges.length ? html`<section class="chart-card">${cardHead('Qué cambió', m.words.against)}
          ${diverging(m.expenseChanges, { upIsGood: false })}
          <div class="div-legend muted xsmall"><span><i class="bad"></i>Gastaste más</span><span><i class="good"></i>Gastaste menos</span></div></section>` : ''}
        ${m.payment.length ? html`<section class="chart-card">${cardHead('¿Con qué pagaste?', 'Cuentas y tarjetas', 'wallet')}${splitBar(m.payment)}</section>` : ''}
        ${m.topExpenses.length ? html`<section class="chart-card list-card">${cardHead('Tus compras más grandes', `Top ${m.topExpenses.length}`, 'flame')}${txList(m.topExpenses)}</section>` : ''}
        <section class="chart-card">${cardHead('Calendario de gasto', m.len > 62 ? 'Más oscuro = más gasto' : 'Toca un día para verlo')}${heatmap(data.r.by_day ?? [], m.from)}</section>`,
      bind: (m) => { if (m.expenseCats.length) unbinds.push(bindCategoryDonut(body, 'expense', m.expenseCats, m.expense, m.words.vs)); },
    },

    income: {
      html: (m) => {
        const top = m.incomeCats[0];
        if (!m.income) {
          return html`${emptyState({ illus: 'wallet', title: 'Sin ingresos en este periodo', text: 'Registra tu sueldo, ventas o cualquier plata que te entre (por voz o con el +) y aquí verás de dónde viene.' })}
            ${incomeTrendCard(m)}`;
        }
        return html`
          ${statStrip([
            { label: 'Te entró', value: money(m.income), sub: delta(m.income, m.prevIncome) },
            { label: 'Ingresos', value: m.incomeCount != null ? number(m.incomeCount) : '—', sub: m.incomeCount ? html`<span class="delta">~${money(m.income / m.incomeCount)} c/u</span>` : '' },
            { label: 'Principal', value: top ? percent(Math.round(top.share)) : '—', sub: top ? html`<span class="delta ellipsis">${top.name}</span>` : '' },
          ])}
          ${categoryCard({ type: 'income', items: m.incomeCats, total: m.income })}
          ${m.incomeCats.length > 1 ? html`<section class="chart-card">${cardHead('Diversificación', 'Peso de cada fuente', 'layers')}
            ${splitBar(m.incomeCats.slice(0, 6).map((c) => ({ name: c.name, color: c.color, total: c.total, share: c.share })), { legend: false })}
            <p class="muted small mt-3">${diversityText(m)}</p></section>` : ''}
          ${m.incomeChanges.length ? html`<section class="chart-card">${cardHead('Qué cambió', m.words.against)}${diverging(m.incomeChanges, { upIsGood: true })}
            <div class="div-legend muted xsmall"><span><i class="good"></i>Te entró más</span><span><i class="bad"></i>Te entró menos</span></div></section>` : ''}
          ${m.incomeAccounts.length ? html`<section class="chart-card">${cardHead('¿A dónde te entró?', 'Cuentas', 'bank')}${splitBar(m.incomeAccounts)}</section>` : ''}
          ${m.topIncomes.length ? html`<section class="chart-card list-card">${cardHead('Tus ingresos más grandes', `Top ${m.topIncomes.length}`, 'arrow-in')}${txList(m.topIncomes)}</section>` : ''}
          ${incomeTrendCard(m)}`;
      },
      bind: (m) => { if (m.incomeCats.length) unbinds.push(bindCategoryDonut(body, 'income', m.incomeCats, m.income, m.words.vs)); },
      draw: (m, proj, mk) => {
        if (!m.monthly.some((x) => Number(x.income))) return;
        const t = theme();
        const vals = m.monthly.map((x) => Number(x.income));
        const withData = vals.filter((v) => v > 0);
        const avg = withData.length ? Math.round(withData.reduce((s, v) => s + v, 0) / withData.length) : 0;
        mk('income-trend', {
          type: 'line',
          data: { labels: m.monthly.map((x) => monthShort(x.m)), datasets: [
            { label: 'Ingresos', data: vals, borderColor: t.income, backgroundColor: wash(t.income, 0.2, 0.01), fill: true, tension: 0.35, borderWidth: 2.5,
              pointRadius: 3.5, pointBackgroundColor: t.income, pointBorderColor: '#fff', pointBorderWidth: 2, pointHoverRadius: 6 },
            { label: 'Promedio', data: vals.map(() => avg), borderColor: t.ink3, borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0, fill: false },
          ] },
          options: { interaction: { mode: 'index', intersect: false },
            plugins: { lkCrosshair: { enabled: true }, legend: legendOpts(), tooltip: { callbacks: { title: (c) => monthLabel(m.monthly[c[0].dataIndex].m), label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}` } } },
            scales: { x: { grid: { display: false } }, y: { ticks: axisMoney, border: { display: false } } } },
        });
      },
    },

    habits: {
      html: (m) => {
        const sizes = m.sizes.filter((s) => s.count);
        const smallShare = m.sizes.slice(0, 2).reduce((s, b) => s + b.countShare, 0);
        const smallMoney = m.sizes.slice(0, 2).reduce((s, b) => s + b.totalShare, 0);
        const wd = m.weekdays;
        const bestWd = wd.reduce((a, b) => (b.avg > a.avg ? b : a), wd[0]);
        const dp = m.dayparts;
        return html`
          ${antCard({ ant: m.ant, expense: m.expense, len: m.len })}
          ${sizes.length ? html`<section class="chart-card">${cardHead('Tamaño de tus compras', 'De la más pequeña a la más grande', 'layers')}
            <div class="sizes">${m.sizes.map((s, i) => html`<div class="size-row ${s.count ? '' : 'none'}" style="--i:${i}" data-tip="${money(s.total)}" data-tip-title="${s.label}" data-tip-sub="${s.count} ${s.count === 1 ? 'compra' : 'compras'} · ${percent(Math.round(s.totalShare))} del gasto" tabindex="0">
              <span class="size-l">${s.label}</span>
              <span class="size-bars"><span class="vz-track sm count"><i style="width:${s.count ? Math.max(2, s.countShare) : 0}%"></i></span><span class="vz-track sm money"><i style="width:${s.total ? Math.max(2, s.totalShare) : 0}%"></i></span></span>
              <span class="size-v"><b>${s.count}</b><small>${percent(Math.round(s.totalShare))}</small></span></div>`)}</div>
            <div class="div-legend muted xsmall"><span><i class="count"></i>Cuántas compras</span><span><i class="money"></i>Cuánta plata</span></div>
            ${m.expenseCount >= 5 && smallShare >= 40 ? html`<p class="hab-note">${icon('sparkles', { size: 16 })}<span>El ${percent(Math.round(smallShare))} de tus compras son de ${moneyShort(ANT_MAX)} o menos, pero suman el ${percent(Math.round(smallMoney))} de lo que gastas.</span></p>` : ''}
          </section>` : ''}
          ${m.elapsed >= 7 ? html`<section class="chart-card">${cardHead('Por día de la semana', 'Gasto promedio por día', 'calendar')}
            ${columns(wd.map((w) => ({ label: w.short, value: w.avg, hi: w === bestWd && w.avg > 0, tipTitle: `Los ${w.plural}`, tip: money(w.avg), tipSub: `Promedio en ${w.days} ${w.days === 1 ? 'día' : 'días'}` })))}
            ${bestWd.avg > 0 ? html`<p class="hab-note">${icon('calendar', { size: 16 })}<span>Los ${bestWd.plural} gastas más: ~${money(bestWd.avg)} en promedio.</span></p>` : ''}</section>` : ''}
          ${dp.reliable ? html`<section class="chart-card">${cardHead('Momento del día', 'Cuándo sale tu plata', 'clock')}
            <div class="dayparts">${dp.items.map((p, i) => html`<div class="dp-tile ${p.share === Math.max(...dp.items.map((x) => x.share)) && p.total ? 'hi' : ''}" style="--i:${i}">
              <span class="dp-ic dp-${p.key}" aria-hidden="true"></span><span class="dp-name">${p.label}</span><span class="muted xsmall">${p.hint}</span>
              <b>${moneyShort(p.total)}</b><span class="vz-track sm"><i style="width:${p.total ? Math.max(3, p.share) : 0}%"></i></span><span class="muted xsmall">${p.count} ${p.count === 1 ? 'compra' : 'compras'} · ${percent(Math.round(p.share))}</span></div>`)}</div></section>` : ''}
          ${m.frequent.length ? html`<section class="chart-card">${cardHead('Lo más frecuente', 'Comercios y descripciones', 'repeat')}
            <div class="bars">${m.frequent.map((x, i) => hbar({ label: x.name, value: x.total, max: Math.max(...m.frequent.map((y) => y.total)), extra: `${x.count}×`, i }))}</div></section>` : ''}
          ${!sizes.length && !m.frequent.length && !m.ant.count ? emptyState({ illus: 'chart', title: 'Aún no hay hábitos que mostrar', text: 'Con más gastos registrados verás tus patrones: tamaños, días y horarios.' }) : ''}`;
      },
    },

    commitments: {
      html: (m) => {
        const cardDebt = m.cards.reduce((s, c) => s + Math.max(0, Number(c.debt)), 0);
        const credit = m.debts.reduce((s, d) => s + Number(d.balance), 0);
        const subs = m.subscriptions;
        if (!m.cards.length && !m.debts.length && !subs.items.length) {
          return emptyState({ illus: 'cards', title: 'Sin compromisos registrados', text: 'Cuando agregues tarjetas, créditos o suscripciones, aquí verás cuánto debes y cuánto te cuestan al mes.' });
        }
        const monthlyIncome = m.income > 0 ? m.income / Math.max(1, m.len / 30.4) : 0;
        const fixed = subs.monthly + m.debts.reduce((s, d) => s + (Number(d.monthly_payment) || 0), 0);
        const fixedShare = monthlyIncome ? (fixed / monthlyIncome) * 100 : null;
        return html`
          ${statStrip([
            ...(m.cards.length ? [{ label: 'Tarjetas', value: money(cardDebt), sub: html`<span class="delta">deuda total</span>` }] : []),
            ...(m.debts.length ? [{ label: 'Créditos', value: money(credit), sub: html`<span class="delta">por pagar</span>` }] : []),
            ...(subs.items.length ? [{ label: 'Suscripciones', value: money(subs.monthly), sub: html`<span class="delta">al mes</span>` }] : []),
          ])}
          ${fixedShare != null && fixed > 0 ? html`<section class="chart-card">${cardHead('Tus pagos fijos', 'Frente a lo que te entra al mes', 'repeat')}
            <div class="fixed-line"><b>${percent(Math.round(fixedShare))}</b><span class="muted small">${money(fixed)} de ~${moneyShort(monthlyIncome)} al mes</span></div>
            <div class="vz-track meter ${fixedShare >= 50 ? 'bad' : fixedShare >= 30 ? 'warn' : 'good'}"><i style="width:${Math.min(100, Math.max(2, fixedShare))}%"></i></div>
            <p class="muted xsmall mt-2">${fixedShare >= 50 ? 'Más de la mitad de tus ingresos ya tiene dueño antes de empezar el mes.' : fixedShare >= 30 ? 'Una parte importante de tus ingresos se va en pagos fijos.' : 'Tus pagos fijos están en un nivel sano.'}</p></section>` : ''}
          ${m.cards.length ? html`<section class="chart-card">${cardHead('Tarjetas de crédito', 'Uso de cupo y deuda', 'card')}
            <div class="meters">${m.cards.map((c, i) => {
              const use = Number(c.usage_pct) || 0;
              return html`<div class="meter-row" style="--i:${i}"><div class="vz-hbar-top"><span class="ellipsis"><span class="dot-lg" style="--c:${c.color ?? '#4B3BF5'}"></span>${c.name}</span><span class="vz-hbar-val"><b>${money(Math.max(0, c.debt))}</b> <span class="muted xsmall">${c.limit ? `de ${moneyShort(c.limit)}` : ''}</span></span></div>
                <div class="vz-track meter ${use >= 70 ? 'bad' : use >= 30 ? 'warn' : 'good'}"><i style="width:${Math.min(100, Math.max(1.5, use))}%"></i></div>
                <span class="muted xsmall">${percent(Math.round(use))} del cupo${use >= 70 ? ' · muy alto' : use >= 30 ? ' · ideal por debajo de 30%' : ' · saludable'}</span></div>`;
            })}</div>
            <div class="chart-box mt-4"><canvas data-chart="cards" aria-label="Evolución de la deuda de tarjetas"></canvas></div></section>` : ''}
          ${m.debts.length ? html`<section class="chart-card">${cardHead('Créditos', 'Saldo pendiente', 'bank')}
            <div class="bars">${m.debts.map((d, i) => hbar({ label: d.name, value: Number(d.balance), max: Math.max(...m.debts.map((x) => Number(x.balance)), 1), i }))}</div>
            <div class="chart-box mt-4"><canvas data-chart="debts" aria-label="Evolución de créditos"></canvas></div></section>` : ''}
          ${subs.items.length ? html`<section class="chart-card">${cardHead('Suscripciones', `${subs.items.length} activas`, 'repeat')}
            <div class="totals-strip inner"><div><span class="eyebrow">Al mes</span><b class="num">${money(subs.monthly)}</b></div>
              <div><span class="eyebrow">Al año</span><b class="num">${money(subs.yearly)}</b></div></div>
            <div class="bars">${subs.items.map((s, i) => hbar({ label: s.name, value: s.monthly, max: subs.items[0].monthly, extra: '/mes', color: s.color, i }))}</div></section>` : ''}`;
      },
      draw: (m, proj, mk) => {
        const lineSet = (items, key) => items.map((it, i) => ({
          label: it.name, data: (it.history ?? []).map((h) => h[key]), borderColor: it.color ?? ['#4B3BF5', '#F08A4B', '#2FB3A6', '#E5527A'][i % 4],
          tension: 0.35, pointRadius: 3.5, pointBackgroundColor: it.color ?? '#4B3BF5', pointBorderColor: '#fff', pointBorderWidth: 2, borderWidth: 2.5,
        }));
        const lineOpts = { interaction: { mode: 'index', intersect: false },
          plugins: { lkCrosshair: { enabled: true }, legend: legendOpts(), tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${money(c.parsed.y)}` } } },
          scales: { x: { grid: { display: false } }, y: { ticks: axisMoney, border: { display: false } } } };
        if (m.cards.length) mk('cards', { type: 'line', data: { labels: (m.cards[0].history ?? []).map((h) => monthShort(h.m)), datasets: lineSet(m.cards, 'debt') }, options: lineOpts });
        if (m.debts.length) mk('debts', { type: 'line', data: { labels: (m.debts[0].history ?? []).map((h) => monthShort(h.m)), datasets: lineSet(m.debts, 'balance') }, options: lineOpts });
      },
    },
  };

  const statStrip = (items) => (items.length ? html`<div class="stat-strip n${items.length} stagger">${items.map((x, i) => html`<div class="stat" style="--i:${i}"><span class="eyebrow">${x.label}</span><b>${x.value}</b>${x.sub ?? ''}</div>`)}</div>` : '');

  const diversityText = (m) => {
    const top = m.incomeCats[0];
    if (!top) return '';
    if (top.share >= 85) return `Casi todo depende de ${top.name}. Tener una segunda fuente, aunque sea pequeña, te da más tranquilidad.`;
    if (top.share >= 50) return `${top.name} es tu fuente principal, pero no la única: tienes ${m.incomeCats.length} fuentes de ingreso.`;
    return `Tus ingresos están bien repartidos entre ${m.incomeCats.length} fuentes.`;
  };

  const incomeTrendCard = (m) => (m.monthly.some((x) => Number(x.income)) ? html`<section class="chart-card">${cardHead('Tendencia de ingresos', 'Últimos 12 meses')}
    <div class="chart-box"><canvas data-chart="income-trend" aria-label="Ingresos de los últimos 12 meses"></canvas></div></section>` : '');

  const budgetCard = (m) => {
    if (!m.budget && !m.catBudgets.length) return '';
    const word = m.period === 'week' ? 'de la semana' : 'del mes';
    return html`<section class="chart-card">${cardHead(`Presupuestos ${word}`, m.words.live ? 'Lo que llevas' : 'Cómo cerraste', 'target')}
      <div class="meters">
        ${m.budget ? html`<div class="meter-row total"><div class="vz-hbar-top"><span><b>Total</b></span><span class="vz-hbar-val"><b>${money(m.expense)}</b> <span class="muted xsmall">de ${moneyShort(m.budget.amount)}</span></span></div>
          <div class="vz-track meter ${m.budget.pct >= 100 ? 'bad' : m.budget.pct >= 80 ? 'warn' : 'good'}"><i style="width:${Math.min(100, Math.max(1.5, m.budget.pct))}%"></i>${m.words.live ? html`<em class="meter-mark" style="left:${Math.min(100, (m.budget.toDate / m.budget.amount) * 100)}%" title="Lo esperado a hoy"></em>` : ''}</div>
          <span class="muted xsmall">${m.budget.pct >= 100 ? `Te pasaste por ${money(m.expense - m.budget.amount)}` : `Te quedan ${money(m.budget.amount - m.expense)}`}${m.words.live ? ` · a hoy lo esperado era ${moneyShort(m.budget.toDate)}` : ''}</span></div>` : ''}
        ${m.catBudgets.map((b, i) => html`<div class="meter-row" style="--i:${i + 1}"><div class="vz-hbar-top"><span class="ellipsis"><span class="dot-lg" style="--c:${b.color}"></span>${b.name}</span><span class="vz-hbar-val"><b>${money(b.spent)}</b> <span class="muted xsmall">de ${moneyShort(b.amount)}</span></span></div>
          <div class="vz-track meter ${b.pct >= 100 ? 'bad' : b.pct >= 80 ? 'warn' : 'good'}"><i style="width:${Math.min(100, Math.max(1.5, b.pct))}%"></i></div>
          <span class="muted xsmall">${percent(Math.round(b.pct))}${b.pct >= 100 ? ` · te pasaste por ${money(b.spent - b.amount)}` : ` · te quedan ${money(b.amount - b.spent)}`}</span></div>`)}
      </div></section>`;
  };

  const drawTrend = async (m, mode, mk) => {
    const t = theme();
    const mm = m.monthly;
    const inPeriod = (x) => x.m >= startOfMonth(m.from) && x.m <= m.to;
    const note = body.querySelector('[data-trend-note]');
    const cfg = mode === 'flow' ? {
      type: 'bar',
      data: { labels: mm.map((x) => monthShort(x.m)), datasets: [
        { label: 'Ingresos', data: mm.map((x) => x.income), backgroundColor: mm.map((x) => (inPeriod(x) ? t.income : alpha(t.income, 0.55))), borderRadius: 4, maxBarThickness: 12, barPercentage: 0.9, categoryPercentage: 0.7 },
        { label: 'Gastos', data: mm.map((x) => x.expense), backgroundColor: mm.map((x) => (inPeriod(x) ? t.ink : alpha(t.ink, 0.4))), borderRadius: 4, maxBarThickness: 12, barPercentage: 0.9, categoryPercentage: 0.7 },
      ] },
    } : {
      type: 'bar',
      data: { labels: mm.map((x) => monthShort(x.m)), datasets: [
        { label: 'Balance', data: mm.map((x) => x.income - x.expense), backgroundColor: mm.map((x) => { const c = x.income - x.expense >= 0 ? t.income : t.expense; return inPeriod(x) ? c : alpha(c, 0.55); }), borderRadius: 4, maxBarThickness: 16 },
      ] },
    };
    cfg.options = { interaction: { mode: 'index', intersect: false },
      plugins: { lkCrosshair: { enabled: true }, legend: mode === 'flow' ? { ...legendOpts(), labels: { ...legendOpts().labels,
          generateLabels: (ch) => ch.data.datasets.map((ds, i) => ({ text: ds.label, fillStyle: [t.income, t.ink][i], strokeStyle: [t.income, t.ink][i], lineWidth: 0, pointStyle: 'circle', fontColor: t.ink3, hidden: !ch.isDatasetVisible(i), datasetIndex: i })) } } : { display: false },
        tooltip: { callbacks: { title: (c) => monthLabel(mm[c[0].dataIndex].m), label: (c) => `${c.dataset.label}: ${money(c.parsed.y, { sign: mode === 'net' })}`,
          footer: mode === 'flow' ? (c) => { const x = mm[c[0].dataIndex]; return `Balance: ${money(x.income - x.expense, { sign: true })}`; } : undefined } } },
      scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 6 } }, y: { ticks: axisMoney, border: { display: false } } } };
    if (mk) mk('monthly', cfg); else await remake('monthly', cfg);
    if (note) {
      const withData = mm.filter((x) => x.income || x.expense);
      const pos = withData.filter((x) => x.income - x.expense > 0).length;
      const avgNet = withData.length ? withData.reduce((s, x) => s + x.income - x.expense, 0) / withData.length : 0;
      note.textContent = withData.length >= 2 ? (mode === 'flow'
        ? `En ${pos} de ${withData.length} meses te entró más de lo que gastaste.`
        : `En promedio te ${avgNet >= 0 ? 'quedan' : 'faltan'} ${money(Math.abs(avgNet))} al mes.`) : '';
    }
  };

  let seq = 0;
  const load = async () => {
    const [from, to] = rangeFor(sel.period, sel.anchor);
    const today = todayISO();
    const isDay = from === to;
    const my = ++seq;
    screen.querySelector('.period-label').textContent = periodLabel(sel.period, from, to);
    screen.querySelector('[data-nav="1"]').disabled = sel.period === 'custom' || to >= today;
    screen.querySelector('[data-nav="-1"]').disabled = sel.period === 'custom';
    const pick = screen.querySelector('[data-day-pick]');
    pick.hidden = sel.period !== 'day';
    pick.max = today;
    pick.value = from;
    screen.querySelector('.period-mid').classList.toggle('pickable', sel.period === 'day');
    screen.querySelector('.period-today').hidden = sel.period !== 'day' || from === today;
    const cr = screen.querySelector('.custom-range');
    cr.hidden = sel.period !== 'custom';
    cr.querySelector('[data-from]').value = from;
    cr.querySelector('[data-to]').value = to;
    tabsEl.hidden = isDay;
    if (!isDay) requestAnimationFrame(() => placeTabPill(true));
    try {
      // Un día: además de los totales, los movimientos de los últimos 7 días (lista del día + gráfica semanal).
      // Varios días: los movimientos desde el periodo anterior (desglose y cambios); en el mes en curso, desde
      // 3 meses antes para la proyección (historial, pagos mensuales).
      const isCurrentMonth = sel.period === 'month' && from <= today && today <= to;
      const [pf] = prevRange(from, to);
      const rowsFrom = isCurrentMonth && addMonths(from, -3) < pf ? addMonths(from, -3) : pf;
      const [r, txs, rows] = await online(() => Promise.all([
        reportData(from, to),
        isDay ? listTransactions({ from: addDays(from, -6), to, limit: 1000 }) : null,
        isDay ? null : listFlows(rowsFrom, to, { columns: REPORT_COLUMNS }).catch((err) => { console.error('[reportes]', err); return null; }),
        ensureCss(),
      ]));
      if (my !== seq) return;
      const flows = isCurrentMonth && rows ? rows.filter((t) => bogota(t.occurred_at).date <= today) : null;
      const proj = flows ? projectMonth({ today, from, to, txs: flows, subscriptions: state.subscriptions ?? [] }) : null;
      const m = isDay ? null : buildReport({ r, rows, from, to, today, period: sel.period, categories: state.categories, accounts: state.accounts, cards: state.cards, budgets: state.budgets });
      data = { r, from, to, txs, proj, m };
      await settle(body);
      if (my !== seq) return;
      if (isDay) await renderDay(r, from, txs ?? []);
      else await renderPanel();
    } catch (err) {
      if (my !== seq) return;
      console.error(err);
      await settle(body);
      body.innerHTML = String(orbError({ title: 'No pudimos cargar tus reportes', text: loadErrorText(err) }));
    }
  };

  const showLoader = () => { destroyCharts(); body.innerHTML = String(loaderHtml()); };

  const shift = (dir) => {
    const a = sel.anchor;
    sel.anchor = sel.period === 'day' ? addDays(a, dir) : sel.period === 'week' ? addDays(a, 7 * dir) : sel.period === 'month' ? addMonths(a, dir) : sel.period === 'quarter' ? addMonths(a, 3 * dir) : addMonths(a, 12 * dir);
    if (sel.anchor > todayISO()) sel.anchor = todayISO();
    haptic.select();
    showLoader();
    load();
  };

  function goDay(d) {
    const today = todayISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d ?? '')) return;
    if (sel.period !== 'day') { sel.period = selectSegment(screen.querySelector('[data-seg="period"]'), 'day'); saveUI(); }
    sel.anchor = d > today ? today : d;
    haptic.select();
    scroller.scrollTo({ top: 0 });
    showLoader();
    load();
  }

  const goTab = (key, { scroll = true } = {}) => {
    if (!TAB_KEYS.includes(key) || key === sel.tab || !data?.m) return;
    const dir = TAB_KEYS.indexOf(key) - TAB_KEYS.indexOf(sel.tab);
    sel.tab = key;
    saveUI();
    tabsEl.querySelectorAll('.rep-tab').forEach((b) => { const on = b.dataset.tab === key; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
    placeTabPill();
    haptic.select();
    // Si ya se bajó más allá de las pestañas, la nueva sección arranca justo debajo de ellas
    const top = body.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - tabsEl.offsetHeight - 8;
    if (scroll && scroller.scrollTop > top) scroller.scrollTo({ top });
    renderPanel(dir);
  };

  // Deslizar a los lados cambia de pestaña (fuera de gráficas y listas horizontales)
  let touch = null;
  const onTouchStart = (e) => {
    if (e.touches.length !== 1 || tabsEl.hidden || e.target.closest('canvas, .rep-tabs, input, .vz-cols, .heat, .sheet')) { touch = null; return; }
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  };
  const onTouchEnd = (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    const fast = Date.now() - touch.t < 600;
    touch = null;
    if (!fast || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
    const i = TAB_KEYS.indexOf(sel.tab) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < TAB_KEYS.length) goTab(TAB_KEYS[i]);
  };
  body.addEventListener('touchstart', onTouchStart, { passive: true });
  body.addEventListener('touchend', onTouchEnd, { passive: true });
  const onResize = () => { if (!tabsEl.hidden) placeTabPill(true); };
  window.addEventListener('resize', onResize);

  const offs = [
    bindTopbar(screen),
    on(screen, 'click', '[data-seg="period"] button', (e, b) => {
      sel.period = selectSegment(b.parentElement, b.dataset.value);
      sel.anchor = todayISO();
      saveUI();
      if (sel.period === 'custom') { sel.from = startOfMonth(todayISO()); sel.to = todayISO(); }
      haptic.select();
      showLoader();
      load();
    }),
    on(screen, 'click', '[data-tab]', (e, b) => goTab(b.dataset.tab, { scroll: true })),
    on(screen, 'click', '[data-go-tab]', (e, b) => { goTab(b.dataset.goTab); }),
    on(screen, 'click', '[data-nav]', (e, b) => shift(Number(b.dataset.nav))),
    on(screen, 'click', '[data-day-pick]', (e, b) => { try { b.showPicker?.(); } catch { /* sin gesto o no soportado */ } }),
    on(screen, 'change', '[data-day-pick]', (e, b) => { if (b.value && b.value !== sel.anchor) goDay(b.value); }),
    on(screen, 'click', '[data-go-today]', () => goDay(todayISO())),
    on(screen, 'click', '[data-day]', (e, b) => goDay(b.dataset.day)),
    on(screen, 'keydown', '.hc[data-day]', (e, b) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goDay(b.dataset.day); } }),
    on(screen, 'click', '[data-projection]', () => { if (data?.proj) { haptic.select(); openProjection(data.proj, data.r); } }),
    on(screen, 'click', '.rep-body [data-tx]', (e, b) => openTransactionDetail(b.dataset.tx)),
    on(screen, 'click', '[data-lg-more]', (e, b) => { b.closest('.legend').classList.remove('collapsed'); b.remove(); }),
    on(screen, 'click', '[data-trend-mode]', (e, b) => {
      if (b.classList.contains('active') || !data?.m) return;
      b.parentElement.querySelectorAll('button').forEach((x) => { const a = x === b; x.classList.toggle('active', a); x.setAttribute('aria-selected', String(a)); });
      haptic.select();
      drawTrend(data.m, b.dataset.trendMode);
    }),
    on(screen, 'change', '.custom-range input', () => {
      const f = screen.querySelector('[data-from]').value;
      const t = screen.querySelector('[data-to]').value;
      if (f && t && f <= t) { sel.from = f; sel.to = t; showLoader(); load(); } else toast('Revisa el rango de fechas', { type: 'err' });
    }),
    on(screen, 'click', '[data-cat]', (e, b) => {
      if (!data) return;
      const type = b.dataset.catType ?? 'expense';
      const list = data.m ? (type === 'income' ? data.m.incomeCats : data.m.expenseCats) : type === 'income' ? data.day?.iCats : data.day?.eCats;
      const cat = list?.[Number(b.dataset.i)];
      if (!cat) return;
      haptic.select();
      openCategoryDetail(cat, { type, from: data.from, to: data.to, m: data.m, dayRows: data.m ? null : (data.txs ?? []).filter((t) => bogota(t.occurred_at).date === data.from) });
    }),
    on(screen, 'click', '[data-retry]', () => { showLoader(); load(); }),
    on(screen, 'click', '[data-export]', () => {
      if (!data) return;
      exportReport(data);
      toast('Reporte exportado');
    }),
    onChanged((ents) => { if (ents.includes('transactions')) load(); }),
  ];
  load();
  return () => {
    offs.forEach((f) => f());
    body.removeEventListener('touchstart', onTouchStart);
    body.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('resize', onResize);
    destroyCharts();
  };
}

/** Gastos hormiga: total, participación, ritmo mensual y lo que más se repite */
function antCard({ ant, expense, len, compact = false }) {
  if (!ant?.count) return '';
  const share = expense ? (Number(ant.total) / expense) * 100 : 0;
  const top = ant.top ?? [];
  return html`<section class="chart-card ant">${cardHead('Gastos hormiga', `Compras de ${moneyShort(ant.threshold ?? ANT_MAX)} o menos`, 'coffee')}
    <div class="ant-big"><b class="num" data-countup="${ant.total}">${money(ant.total)}</b><span class="muted">en ${ant.count} ${ant.count === 1 ? 'compra pequeña' : 'compras pequeñas'}</span></div>
    ${compact ? '' : html`<div class="ant-share"><div class="vz-track"><i style="width:${Math.max(2, Math.min(100, share))}%"></i></div>
      <span class="muted xsmall">${percent(Math.round(share))} de lo que gastaste${len >= 20 && ant.perMonth ? ` · ~${moneyShort(ant.perMonth)} al mes, ~${moneyShort(ant.perMonth * 12)} al año` : ''}</span></div>`}
    ${top.length ? html`<div class="bars">${top.map((t, i) => hbar({ label: t.name, value: t.total, max: top[0].total, extra: `${t.count}×`, i }))}</div>` : ''}</section>`;
}

function exportReport({ r, from, to, txs, m }) {
  const sign = { income: 1, expense: -1 };
  const rows = [['Resumen', 'Ingresos', r.income], ['Resumen', 'Gastos', r.expense], ['Resumen', 'Balance', r.income - r.expense]];
  if (m) {
    if (m.rate != null) rows.push(['Resumen', 'Tasa de ahorro (%)', m.rate]);
    rows.push(['Resumen', 'Promedio diario', Math.round(m.avgDaily)], ['Resumen', 'Gasto por compra', m.ticket]);
    if (m.score) rows.push(['Resumen', 'Salud financiera (0-100)', m.score.score]);
    m.expenseCats.forEach((c) => { rows.push(['Gastos por categoría', c.name, c.total]); c.subs.filter((s) => c.subs.length > 1).forEach((s) => rows.push(['Gastos por subcategoría', `${c.name} › ${s.name}`, s.total])); });
    m.incomeCats.forEach((c) => rows.push(['Ingresos por categoría', c.name, c.total]));
    m.payment.forEach((p) => rows.push(['Gastos por medio de pago', p.name, p.total]));
    m.incomeAccounts.forEach((p) => rows.push(['Ingresos por cuenta', p.name, p.total]));
    m.sizes.filter((s) => s.count).forEach((s) => rows.push(['Tamaño de compras', `${s.label} (${s.count})`, s.total]));
    m.weekdays.forEach((w) => rows.push(['Promedio por día de la semana', w.plural, w.avg]));
    (r.by_day ?? []).forEach((d) => rows.push(['Gasto diario', d.d, d.expense]));
  } else {
    (r.by_category ?? []).forEach((c) => rows.push(['Gastos por categoría', c.name ?? 'Sin categoría', c.total]));
    (txs ?? []).filter((t) => sign[t.type] && bogota(t.occurred_at).date === from)
      .forEach((t) => rows.push(['Movimientos del día', `${timeLabel(t.occurred_at)} · ${t.description || (t.type === 'income' ? 'Ingreso' : 'Gasto')}`, sign[t.type] * Number(t.amount)]));
  }
  (r.top_descriptions ?? []).forEach((t) => rows.push(['Frecuentes', `${t.name} (${t.count})`, t.total]));
  downloadCSV(from === to ? `lukas-reporte-${from}.csv` : `lukas-reporte-${from}_${to}.csv`, ['Sección', 'Concepto', 'Valor'], rows);
}

const CONF_TEXT = {
  alta: (p) => `Confianza alta · ${Math.round(p.histDays / 7)} semanas de historial`,
  media: () => 'Confianza media · aún hay poco historial',
  baja: () => 'Confianza baja · mejora a medida que registres',
};

/** Detalle de la proyección del mes: de dónde sale cada peso */
export function openProjection(p, r) {
  const shortDate = (d) => dateShort(d);
  const items = (list, sub) => list.map((x) => html`<div class="pj-item"><span class="ellipsis">${x.name}</span><span class="muted xsmall">${sub(x)}</span><b class="num">${money(x.amount)}</b></div>`);
  const budget = Number(r.monthly_budget) || 0;
  const saved = p.income.total - p.total;
  openSheet({
    title: 'Proyección del mes',
    className: 'pj-sheet',
    body: html`
      <div class="pj-hero">
        <b class="num pj-total">${money(p.total)}</b>
        <div class="muted small">Lo más probable: entre ${money(p.low)} y ${money(p.high)}</div>
        <span class="pj-conf ${p.confidence}">${CONF_TEXT[p.confidence](p)}</span>
      </div>
      <div class="pj-rows">
        <div class="pj-row"><div><b>Ya gastaste</b><span class="muted xsmall">Hasta hoy, real</span></div><b class="num">${money(p.spent)}</b></div>
        <div class="pj-row"><div><b>Día a día que falta</b><span class="muted xsmall">${p.restDays} ${p.restDays === 1 ? 'día' : 'días'} · ~${money(p.perDay)} al día, según el día de la semana</span></div><b class="num">${money(p.variableRemaining)}</b></div>
        ${p.scheduled.length ? html`<div class="pj-row"><div><b>Suscripciones por cobrar</b></div><b class="num">${money(p.scheduledTotal)}</b></div>
          <div class="pj-items">${items(p.scheduled, (x) => shortDate(x.date))}</div>` : ''}
        ${p.pending.length ? html`<div class="pj-row"><div><b>Pagos de cada mes que faltan</b><span class="muted xsmall">Los haces todos los meses y aún no aparecen</span></div><b class="num">${money(p.pendingTotal)}</b></div>
          <div class="pj-items">${items(p.pending, (x) => (x.late ? `suele ser el día ${x.day}` : `~${shortDate(x.date)}`))}</div>` : ''}
        <div class="pj-row total"><b>Proyección</b><b class="num">${money(p.total)}</b></div>
      </div>
      ${budget ? html`<div class="pj-note ${p.total > budget ? 'bad' : 'good'}">${icon('target', { size: 18 })}<span>Tu presupuesto del mes es ${money(budget)}: ${p.total > budget ? `te pasarías por ${money(p.total - budget)}.` : `te sobrarían ${money(budget - p.total)}.`}
        ${p.restDays > 0 && p.total > budget ? (budget - p.spent - p.scheduledTotal - p.pendingTotal > 0
          ? ` Para cumplirlo, gasta máximo ${money((budget - p.spent - p.scheduledTotal - p.pendingTotal) / p.restDays)} al día en el día a día.`
          : ' Con los pagos que faltan ya no alcanza, aunque no gastes nada más.') : ''}</span></div>` : ''}
      ${p.income.total > 0 ? html`<div class="pj-note ${saved >= 0 ? 'good' : 'bad'}">${icon('arrow-in', { size: 18 })}<span>Te han entrado ${money(p.income.soFar)} este mes${p.income.pending.length ? html` y esperamos ${money(p.income.total - p.income.soFar)} más (${p.income.pending.map((x) => `${x.name}, ~${shortDate(x.date)}`).join(' · ')})` : ''}.
        ${saved >= 0 ? `Cerrarías el mes ahorrando ~${money(saved)} (${percent(p.savingsRate)}).` : `Gastarías ~${money(-saved)} más de lo que te entra.`}</span></div>` : ''}
      <details class="pj-how"><summary>¿Cómo lo calculo?</summary>
        <p>Sumo lo que ya gastaste, lo que sueles gastar cada día de la semana (mezclo tus últimas 8 semanas con el ritmo de este mes: al principio pesa más tu historial y a medida que avanza el mes pesa más este mes), las suscripciones que se cobran antes de fin de mes y los pagos que haces cada mes y todavía no aparecen.</p>
        <p>Las compras muy grandes y poco comunes ya están en "Ya gastaste", pero no se repiten hacia adelante. El rango muestra cuánto suele variar tu gasto diario.</p>
      </details>`,
  });
}

/**
 * Detalle de una categoría (gasto o ingreso): total, cambio, promedio, subcategorías, dónde, cómo se repartió en
 * el tiempo y la lista de movimientos.
 */
async function openCategoryDetail(cat, { type = 'expense', from, to, m = null, dayRows = null }) {
  if (!cat) return;
  const upIsGood = type === 'income';
  const pd = cat.prev_total ? Math.round(((cat.total - cat.prev_total) / cat.prev_total) * 100) : null;
  const s = openSheet({
    title: cat.name ?? 'Sin categoría',
    className: 'cat-sheet',
    body: html`<div class="cd-hero" style="--c:${cat.color}">
        <span class="cd-ic">${icon(cat.icon ?? 'tag', { size: 22 })}</span>
        <b class="num cat-detail-total">${money(cat.total)}</b>
        <div class="muted small">${cat.count} ${cat.count === 1 ? 'movimiento' : 'movimientos'} · ${from === to ? dateShort(from) : `${dateShort(from)} – ${dateShort(to)}`}</div>
      </div>
      <div class="cd-stats">
        <div><span class="eyebrow">Del total</span><b>${percent(Math.round(cat.share ?? 0))}</b></div>
        <div><span class="eyebrow">Promedio</span><b>${moneyShort(cat.avg ?? (cat.count ? cat.total / cat.count : 0))}</b></div>
        <div><span class="eyebrow">Anterior</span><b class="${pd == null ? '' : (pd > 0) === upIsGood ? 'good' : pd ? 'bad' : ''}">${pd == null ? (cat.prev_total === 0 ? 'Nuevo' : '—') : `${pd > 0 ? '▲' : pd < 0 ? '▼' : '='} ${Math.abs(pd)}%`}</b></div>
      </div>
      <div class="cd-extra"></div>
      <div class="cd-list">${loaderHtml()}</div>`,
  });
  const unTips = bindTips(s.body);
  const obs = new MutationObserver(() => { if (!s.body.isConnected) { unTips(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
  try {
    const ids = cat.id ? [cat.id, ...state.categories.filter((c) => c.parent_id === cat.id).map((c) => c.id)] : [];
    const own = (t) => (cat.id ? ids.includes(t.category_id) : !t.category_id || !state.categories.some((c) => c.id === t.category_id));
    let rows = (m?.hasRows ? m.rows : dayRows)?.filter((t) => t.type === type && own(t)) ?? null;
    if (!rows) {
      rows = (await listTransactions({ from, to, type, categoryIds: ids.length ? ids : undefined, limit: 300 })).filter((t) => (cat.id ? true : !t.category_id));
    }
    rows = [...rows].sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));
    const extra = s.body.querySelector('.cd-extra');
    const subs = (cat.subs ?? []).filter((x) => x.total > 0);
    const places = topDescriptions(rows, 5);
    const flow = from !== to ? flowBuckets(rows, from, to) : null;
    const total = cat.total || 1;
    extra.innerHTML = String(html`
      ${subs.length > 1 ? html`<section class="cd-sec"><h4>Subcategorías</h4>${splitBar(subs.map((x) => ({ ...x, share: (x.total / total) * 100 })))}</section>` : ''}
      ${flow && flow.buckets.length > 1 && rows.length > 1 ? html`<section class="cd-sec"><h4>${flow.unit === 'day' ? 'Día a día' : flow.unit === 'week' ? 'Semana a semana' : 'Mes a mes'}</h4>
        ${columns(flow.buckets.map((b) => ({ label: flow.unit === 'day' && flow.buckets.length > 16 ? (Number(b.label) % 5 === 1 ? b.label : '') : b.label, value: b[type],
          tipTitle: flow.unit === 'day' ? dayLabel(b.from) : flow.unit === 'week' ? `Semana del ${dateShort(b.from)}` : monthLabel(b.from), tip: money(b[type]) })), { height: 96, color: cat.color, cls: flow.buckets.length > 16 ? 'dense' : '' })}</section>` : ''}
      ${places.length > 1 ? html`<section class="cd-sec"><h4>${type === 'income' ? 'De dónde' : 'Dónde'}</h4><div class="bars">${places.map((x, i) => hbar({ label: x.name, value: x.total, max: Math.max(...places.map((y) => y.total)), extra: `${x.count}×`, color: cat.color, i }))}</div></section>` : ''}`);
    animateIn(extra);
    const list = s.body.querySelector('.cd-list');
    await settle(list);
    list.innerHTML = String(html`<h4 class="cd-h">Movimientos</h4>${rows.length ? html`<div class="list stagger">${rows.slice(0, 200).map((t, i) => html`<div style="--i:${Math.min(i, 10)}">${txRow(t)}</div>`)}</div>` : html`<p class="muted small">Sin movimientos.</p>`}`);
    on(s.body, 'click', '[data-tx]', (e, b) => openTransactionDetail(b.dataset.tx));
  } catch (err) {
    s.body.querySelector('.cd-list').innerHTML = String(html`<p class="muted">${err.message}</p>`);
  }
}

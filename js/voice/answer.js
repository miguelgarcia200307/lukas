// Tarjetas de respuesta del asistente: los datos de la consulta (evento "answer" de la función, ya calculados en SQL)
// pintados como cifras grandes, barras, listas y progreso, más acciones sugeridas. Cero tokens: nada de esto llama al modelo.
import { html, raw } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { money, moneyShort } from '../utils/format.js';
import { bogota, addMonths, startOfMonth, endOfMonth, dayLabel, dateShort } from '../utils/dates.js';
import { state, categoryById } from '../state.js';
import { catIcon } from '../ui/common.js';

const cap = (s) => String(s ?? '').charAt(0).toUpperCase() + String(s ?? '').slice(1);
const pct = (v, total) => (total > 0 ? Math.max(0, Math.min(100, Math.round((v / total) * 100))) : 0);

/** ▲ 12% / ▼ 8% frente al periodo anterior (en gastos subir es malo; en ingresos, bueno) */
function delta(now, prev, { goodWhenUp = false } = {}) {
  if (!(prev > 0)) return '';
  const d = Math.round(((now - prev) / prev) * 100);
  if (Math.abs(d) < 1) return html`<span class="ans-delta flat">= igual</span>`;
  const up = d > 0;
  const good = goodWhenUp ? up : !up;
  return html`<span class="ans-delta ${good ? 'good' : 'bad'}" title="Frente al periodo anterior">${icon(up ? 'arrow-up' : 'arrow-down', { size: 12, stroke: 2.6 })}${Math.abs(d)}%</span>`;
}
const head = ({ ico = 'chart', eyebrow, big, sub = '', side = '' }) => html`<header class="ans-head">
    <span class="ans-ico">${icon(ico, { size: 18 })}</span>
    <div class="ans-main"><div class="ans-eyebrow">${eyebrow}</div>${big != null ? html`<div class="ans-big num">${big}</div>` : ''}${sub ? html`<div class="ans-sub">${sub}</div>` : ''}</div>
    ${side}</header>`;
/** Barra horizontal con su color; prev: marca del periodo anterior */
const bar = ({ label, value, max, color = 'var(--accent)', lead = '', right = null, prev = null, k = 0 }) => html`<li class="ans-row" style="--k:${k};--c:${color}">
    ${lead}<div class="ans-row-main"><div class="ans-row-top"><span class="ellipsis">${label}</span><b class="num">${right ?? money(value)}</b></div>
    <div class="ans-bar"><span style="--w:${pct(value, max)}%"></span>${prev != null && prev > 0 ? html`<i style="left:${pct(prev, max)}%" title="Periodo anterior"></i>` : ''}</div></div></li>`;
const txLine = (r, k) => {
  const [, at, desc, amount, type, cat, color, ico] = r;
  const sign = type === 'income' ? '+' : type === 'transfer' ? '' : '−';
  return html`<li class="ans-tx" style="--k:${k}">${catIcon({ icon: type === 'transfer' ? 'swap' : ico || 'tag', color: color || '#8A8A84' })}
    <div class="grow"><div class="ellipsis ans-tx-t">${desc || cat || 'Movimiento'}</div><div class="ans-tx-s">${[cat, dayLabel(at)].filter(Boolean).join(' · ')}</div></div>
    <b class="num ${type === 'income' ? 'in' : ''}">${sign}${money(amount)}</b></li>`;
};
const chip = (label, attrs) => html`<button class="chip ans-chip" ${raw(attrs)}>${label}</button>`;
const say = (t) => chip(t, `data-say="${t.replace(/"/g, '&quot;')}"`);
const go = (label, route) => chip(html`${label}${icon('chevron-right', { size: 14 })}`, `data-go="${route}"`);

const RENDER = {
  spending(a, d) {
    const total = Number(d.total) || 0, top = Array.isArray(d.top) ? d.top : [];
    const cat = a.category_id ? categoryById(a.category_id) : null;
    return {
      body: html`${head({ ico: 'arrow-out', eyebrow: `${cap(a.label)} · Gastos${cat ? ` en ${cat.name}` : ''}`, big: money(total), sub: `${d.count ?? 0} ${Number(d.count) === 1 ? 'movimiento' : 'movimientos'}`, side: delta(total, Number(d.prev_total)) })}
        ${top.length > 1 && !cat ? html`<ul class="ans-list">${top.map((t, k) => bar({ label: t[0], value: Number(t[1]), max: Number(top[0][1]), k }))}</ul>` : ''}`,
      chips: [say('¿En qué gasto más?'), say('Compárame con el mes pasado'), go('Reportes', 'reportes')],
    };
  },
  income(a, d) {
    const total = Number(d.total) || 0;
    return { body: head({ ico: 'arrow-in', eyebrow: `${cap(a.label)} · Ingresos`, big: money(total), side: delta(total, Number(d.prev_total), { goodWhenUp: true }) }),
      chips: [say('¿Cómo voy?'), go('Movimientos', 'movimientos')] };
  },
  search(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    const total = Number(d.total) || 0, count = Number(d.count) || 0;
    return {
      body: html`${head({ ico: 'search', eyebrow: `${cap(a.label)} · «${a.search ?? ''}»`, big: money(total), sub: count ? `${count} ${count === 1 ? 'movimiento' : 'movimientos'}` : 'Sin movimientos', side: delta(total, Number(d.prev_total), { goodWhenUp: a.txType === 'income' }) })}
        ${rows.length ? html`<ul class="ans-list">${rows.map(txLine)}</ul>` : ''}`,
      chips: [say('¿En qué gasto más?'), go('Movimientos', 'movimientos')],
    };
  },
  recent(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'clock', eyebrow: 'Tus últimos movimientos', big: null })}${rows.length ? html`<ul class="ans-list">${rows.map(txLine)}</ul>` : html`<p class="ans-empty">Aún no hay movimientos.</p>`}`,
      chips: [say('Borra el último gasto'), go('Movimientos', 'movimientos')] };
  },
  breakdown(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    const total = Number(d.total) || 0;
    const max = Math.max(1, ...rows.map((r) => Math.max(Number(r[4]), Number(r[5]))));
    const income = a.txType === 'income';
    return {
      body: html`${head({ ico: 'pie', eyebrow: `${cap(a.label)} · ${income ? 'Ingresos' : 'Gastos'} por categoría`, big: money(total), side: delta(total, Number(d.prev_total), { goodWhenUp: income }) })}
        ${rows.length ? html`<ul class="ans-list">${rows.map((r, k) => bar({ label: r[1], value: Number(r[4]), max, color: r[2], lead: catIcon({ icon: r[3], color: r[2] }), prev: Number(r[5]),
          right: html`${money(r[4])} <small>${pct(Number(r[4]), total)}%</small>`, k }))}</ul>
          ${rows.some((r) => Number(r[5]) > 0) ? html`<p class="ans-legend"><i></i>Periodo anterior</p>` : ''}` : ''}`,
      chips: [say('¿Cómo voy a cerrar el mes?'), rows[0] && !income ? say(`¿Cuánto gasté en ${rows[0][1]}?`) : '', go('Reportes', 'reportes')].filter(Boolean),
    };
  },
  daily(a, d) {
    const today = Number(d.today_expense) || 0, limit = Number(d.daily_limit) || 0;
    const avg = Math.round((Number(d.month_expense) || 0) / Math.max(1, Number(d.day) || 1));
    const over = limit && today > limit;
    return {
      body: html`${head({ ico: 'clock', eyebrow: 'Hoy', big: limit ? (over ? `−${money(today - limit)}` : money(limit - today)) : money(today),
          sub: limit ? (over ? 'Te pasaste de tu límite' : `te quedan de ${money(limit)}`) : 'en gastos hoy' })}
        ${limit ? html`<div class="ans-meter ${over ? 'over' : today / limit > 0.8 ? 'warm' : ''}"><span style="--w:${pct(today, limit)}%"></span></div>
          <div class="ans-meter-labels"><span>Llevas ${money(today)}</span><span>Promedio del mes ${money(avg)}/día</span></div>` : html`<p class="ans-empty">Promedio del mes: ${money(avg)} por día</p>`}`,
      chips: [say('¿Cómo voy?'), say('¿Cómo voy a cerrar el mes?')],
    };
  },
  overview(a, d) {
    const exp = Number(d.month_expense) || 0, inc = Number(d.month_income) || 0;
    const tile = (label, value, extra = '', cls = '') => html`<div class="ans-tile ${cls}"><span>${label}</span><b class="num">${value}</b>${extra}</div>`;
    const limit = Number(d.daily_limit) || 0, today = Number(d.today_expense) || 0;
    return {
      body: html`${head({ ico: 'sparkles', eyebrow: 'Tu mes hasta hoy', big: null })}
        <div class="ans-tiles">
          ${tile('Gastos', moneyShort(exp), delta(exp, Number(d.prev_expense)))}
          ${tile('Ingresos', moneyShort(inc), '', 'in')}
          ${tile('En tus cuentas', moneyShort(Number(d.balance) || 0))}
          ${tile('Deuda en tarjetas', moneyShort(Number(d.card_debt) || 0), '', Number(d.card_debt) > 0 ? 'warn' : '')}
        </div>
        ${Array.isArray(d.top) && d.top[0] ? html`<p class="ans-foot">${icon('flame', { size: 14 })}<span>Lo que más pesa: <b>${d.top[0]}</b> · ${money(d.top[1])}</span></p>` : ''}
        ${limit ? html`<p class="ans-foot">${icon('clock', { size: 14 })}<span>Hoy: ${today <= limit ? html`te quedan <b>${money(limit - today)}</b>` : html`te pasaste <b>${money(today - limit)}</b>`}</span></p>` : ''}`,
      chips: [say('¿En qué gasto más?'), say('¿Cómo voy a cerrar el mes?'), go('Reportes', 'reportes')],
    };
  },
  balance(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    const total = rows.reduce((s, r) => s + Number(r[1]), 0);
    const max = Math.max(1, ...rows.map((r) => Math.abs(Number(r[1]))));
    return { body: html`${head({ ico: 'wallet', eyebrow: rows.length === 1 ? rows[0][0] : 'Saldo en tus cuentas', big: money(total) })}
        ${rows.length > 1 ? html`<ul class="ans-list">${rows.map((r, k) => bar({ label: r[0], value: Math.abs(Number(r[1])), right: money(r[1]), max, k }))}</ul>` : ''}`,
      chips: [say('¿Cómo voy?'), go('Cuentas', 'cuentas')] };
  },
  card_debt(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    const total = rows.reduce((s, r) => s + Number(r[2]), 0);
    return { body: html`${head({ ico: 'card', eyebrow: rows.length === 1 ? `Deuda · ${rows[0][0]}` : 'Deuda en tarjetas', big: money(total) })}
        <ul class="ans-list">${rows.map((r, k) => bar({ label: r[0], value: Number(r[2]), max: Number(r[4]) || Number(r[2]) || 1, color: Number(r[10]) > 80 ? 'var(--danger)' : 'var(--accent)',
          right: html`${money(r[2])} <small>de ${moneyShort(r[4])}</small>`, k }))}</ul>`,
      chips: [say('¿Con cuál tarjeta pago hoy?'), go('Tarjetas', 'tarjetas')] };
  },
  card_dates(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'calendar', eyebrow: 'Cortes y pagos', big: null })}
        <ul class="ans-list">${rows.map((r, k) => html`<li class="ans-tx" style="--k:${k}">${catIcon({ icon: 'card', color: 'var(--accent)' })}<div class="grow"><div class="ans-tx-t">${r[0]}</div>
          <div class="ans-tx-s">Corta el ${dateShort(r[5])} · Paga el ${dateShort(r[6])}</div></div></li>`)}</ul>`,
      chips: [say('¿Con cuál tarjeta pago hoy?'), go('Tarjetas', 'tarjetas')] };
  },
  card_best(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'card', eyebrow: 'Cupo disponible', big: null })}
        <ul class="ans-list">${rows.map((r, k) => bar({ label: r[7] ? `${r[0]} · ${r[7]}` : r[0], value: Math.max(0, Number(r[3])), max: Number(r[4]) || 1, color: 'var(--income)',
          right: html`${moneyShort(Math.max(0, Number(r[3])))} <small>libre</small>`, k }))}</ul>`,
      chips: [go('Tarjetas', 'tarjetas')] };
  },
  debts(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'bank', eyebrow: 'Créditos', big: money(rows.reduce((s, r) => s + Number(r[1]), 0)) })}
        <ul class="ans-list">${rows.map((r, k) => html`<li class="ans-tx" style="--k:${k}">${catIcon({ icon: 'bank', color: '#6F6F69' })}<div class="grow"><div class="ans-tx-t">${r[0]}</div>
          <div class="ans-tx-s">Cuota ${money(r[2])}${r[3] ? ` · ${dateShort(r[3])}` : ''}</div></div><b class="num">${money(r[1])}</b></li>`)}</ul>`,
      chips: [go('Créditos', 'creditos')] };
  },
  subscriptions(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'repeat', eyebrow: 'Suscripciones · al mes', big: money(rows.reduce((s, r) => s + Number(r[4]), 0)) })}
        <ul class="ans-list">${rows.map((r, k) => html`<li class="ans-tx" style="--k:${k}">${catIcon({ icon: 'repeat', color: 'var(--accent)' })}<div class="grow"><div class="ans-tx-t">${r[0]}</div>
          <div class="ans-tx-s">Próximo cobro: ${dateShort(r[3])}</div></div><b class="num">${money(r[1])}</b></li>`)}</ul>`,
      chips: [go('Suscripciones', 'suscripciones')] };
  },
  budget(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'target', eyebrow: 'Presupuestos', big: null })}
        <ul class="ans-list">${rows.map((r, k) => bar({ label: r[0], value: Number(r[2]), max: Number(r[3]) || 1, color: Number(r[4]) >= 100 ? 'var(--danger)' : Number(r[4]) >= 80 ? 'var(--warn)' : 'var(--income)',
          right: html`${money(r[2])} <small>de ${moneyShort(r[3])}</small>`, k }))}</ul>`,
      chips: [go('Presupuestos', 'presupuestos')] };
  },
  goals(a, d) {
    const rows = Array.isArray(d.rows) ? d.rows : [];
    return { body: html`${head({ ico: 'target', eyebrow: 'Metas de ahorro', big: null })}
        <ul class="ans-list">${rows.map((r, k) => bar({ label: r[0], value: Number(r[1]), max: Number(r[2]) || 1, color: 'var(--income)',
          right: html`${pct(Number(r[1]), Number(r[2]))}% <small>de ${moneyShort(r[2])}</small>`, k }))}</ul>`,
      chips: [go('Metas', 'metas')] };
  },
};

/** Tarjeta de respuesta (HTML) para el evento "answer"; '' si la métrica no tiene una */
export function renderAnswer(a) {
  const r = RENDER[a?.metric]?.(a, a.data ?? {});
  if (!r) return '';
  return String(html`<section class="answer" data-metric="${a.metric}">${r.body}</section>
    ${r.chips?.length ? html`<div class="chips ans-chips">${r.chips}</div>` : ''}`);
}

/**
 * Proyección del mes calculada en el teléfono (el mismo modelo de Reportes): ingresos y gastos desde 3 meses
 * antes del mes. Devuelve el texto que dice Lukas y la tarjeta.
 */
export async function projectionAnswer() {
  const [{ listFlows }, { projectMonth }] = await Promise.all([import('../api/transactions.js'), import('../utils/projection.js')]);
  const today = bogota().date, from = startOfMonth(today), to = endOfMonth(today);
  const flows = await listFlows(addMonths(from, -3), today);
  const p = projectMonth({ today, from, to, txs: flows, subscriptions: state.subscriptions ?? [] });
  const inc = p.income?.total ?? 0;
  const left = inc - p.total;
  const text = `A este ritmo cierras el mes con unos ${money(p.total)} en gastos${p.low && p.high ? `, entre ${money(p.low)} y ${money(p.high)}` : ''}. Llevas ${money(p.spent)}${p.pendingTotal ? ` y faltan ${money(p.pendingTotal)} en pagos del mes` : ''}.${inc ? ` ${left >= 0 ? `Te sobrarían unos ${money(left)}` : `Gastarías ${money(-left)} más de lo que te entra`}.` : ''}`;
  const card = String(html`<section class="answer" data-metric="projection">
      ${head({ ico: 'chart', eyebrow: 'Proyección del mes', big: `~${money(p.total)}`, sub: p.low && p.high ? `entre ${moneyShort(p.low)} y ${moneyShort(p.high)}` : '' })}
      <div class="ans-meter proj"><span style="--w:${pct(p.spent, Math.max(p.total, p.high || 0))}%"></span></div>
      <div class="ans-meter-labels"><span>Llevas ${money(p.spent)}</span><span>${p.restDays} ${p.restDays === 1 ? 'día' : 'días'} restantes</span></div>
      ${inc ? html`<div class="ans-tiles two">
          <div class="ans-tile in"><span>Ingresos del mes</span><b class="num">${moneyShort(inc)}</b></div>
          <div class="ans-tile ${left >= 0 ? 'in' : 'warn'}"><span>${left >= 0 ? 'Te sobraría' : 'Te faltaría'}</span><b class="num">${moneyShort(Math.abs(left))}</b></div></div>` : ''}
    </section>
    <div class="chips ans-chips">${say('¿En qué gasto más?')}${go('Reportes', 'reportes')}</div>`);
  return { text, card };
}

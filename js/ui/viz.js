// Visualizaciones propias en SVG/HTML para Reportes: dona interactiva, barras horizontales, columnas, barras
// divergentes (cambios), barra segmentada, medidor semicircular, cifras que cuentan y tooltips táctiles.
// Todo se anima al aparecer (respeta "reducir movimiento") y los textos de datos entran con textContent o escapados.
import { html, raw } from '../utils/dom.js';
import { money, moneyShort, percent } from '../utils/format.js';
import { reducedMotion } from '../utils/motion.js';

const TAU = Math.PI * 2;
const easeOut = (p) => 1 - Math.pow(1 - p, 4);

/** Anima de 0 a 1 en `ms` llamando a step(progreso). Devuelve una función para cancelarlo. */
function tween(ms, step) {
  if (reducedMotion()) { step(1); return () => {}; }
  let stop = false;
  const t0 = performance.now();
  const tick = (now) => {
    if (stop) return;
    const p = Math.min(1, (now - t0) / ms);
    step(easeOut(p));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => { stop = true; step(1); };
}

// ───────────────────────── cifras ─────────────────────────
const FMT = {
  money: (v) => money(v),
  signed: (v) => money(v, { sign: true }),
  short: (v) => moneyShort(v),
  pct: (v) => percent(Math.round(v)),
  plain: (v) => Math.round(v).toLocaleString('es-CO'),
};
/** <b data-countup="1250000" data-fmt="signed"> cuenta desde 0 */
export function countUp(root, ms = 900) {
  root.querySelectorAll('[data-countup]').forEach((node) => {
    const target = Number(node.dataset.countup) || 0;
    const f = FMT[node.dataset.fmt] ?? FMT.money;
    if (!target) { node.textContent = f(0); return; }
    tween(ms, (p) => { node.textContent = f(target * p); });
  });
}

// ───────────────────────── tooltips ─────────────────────────
/**
 * Marcas con data-tip-title / data-tip muestran una burbuja al tocarlas (o con foco). La burbuja vive dentro de la
 * tarjeta más cercana (.chart-card) y se oculta al tocar fuera o hacer scroll.
 */
export function bindTips(root) {
  let tip = null; let owner = null;
  const hide = () => { tip?.remove(); tip = null; owner?.classList.remove('tip-on'); owner = null; };
  const show = (mark) => {
    hide();
    const card = mark.closest('.chart-card, .sheet-body') ?? root;
    tip = document.createElement('div');
    tip.className = 'vz-tip';
    tip.setAttribute('role', 'status');
    const v = document.createElement('b'); v.textContent = mark.dataset.tip ?? '';
    const t = document.createElement('span'); t.textContent = mark.dataset.tipTitle ?? '';
    tip.append(v, t);
    if (mark.dataset.tipSub) { const s = document.createElement('small'); s.textContent = mark.dataset.tipSub; tip.append(s); }
    card.append(tip);
    const cr = card.getBoundingClientRect();
    const mr = (mark.querySelector('.vz-col-bar i') ?? mark).getBoundingClientRect(); // en columnas, sobre la barra
    const w = tip.offsetWidth;
    const x = Math.max(6, Math.min(cr.width - w - 6, mr.left - cr.left + mr.width / 2 - w / 2));
    const above = mr.top - cr.top - tip.offsetHeight - 8;
    tip.style.left = `${x}px`;
    tip.style.top = `${above >= 4 ? above : mr.bottom - cr.top + 8}px`;
    owner = mark; mark.classList.add('tip-on');
  };
  const onTap = (e) => {
    const mark = e.target.closest?.('[data-tip]');
    if (mark && root.contains(mark)) { if (mark === owner) hide(); else show(mark); return; }
    if (!e.target.closest?.('.vz-tip')) hide();
  };
  const onFocus = (e) => { const mark = e.target.closest?.('[data-tip]'); if (mark && root.contains(mark) && e.target.matches(':focus-visible')) show(mark); };
  const sc = root.closest('.scroller');
  root.addEventListener('click', onTap);
  root.addEventListener('focusin', onFocus);
  sc?.addEventListener('scroll', hide, { passive: true });
  return () => { hide(); root.removeEventListener('click', onTap); root.removeEventListener('focusin', onFocus); sc?.removeEventListener('scroll', hide); };
}

// ───────────────────────── dona ─────────────────────────
const DN = { size: 220, r: 86, sw: 24, gap: 2 };
/**
 * donut({ id, items:[{ name, color, total }], total, label }) → HTML. Luego drawDonut(root, id, { onSelect }).
 * Tocar una porción la resalta y muestra su detalle en el centro; tocarla otra vez quita la selección.
 */
export function donut({ id, items, total, count = items.length, label = 'Total' }) {
  const { size, r, sw } = DN;
  const c = size / 2;
  return html`<div class="vz-donut" data-donut="${id}" data-total="${total}">
    <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}: ${money(total)}">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${sw}"/>
      ${items.map((it, i) => html`<circle class="dn-seg" data-i="${i}" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${it.color}" stroke-width="${sw}"
        stroke-dasharray="0 ${TAU * r}" transform="rotate(-90 ${c} ${c})" tabindex="0" role="button"
        aria-label="${it.name}: ${money(it.total)} (${percent(total ? (it.total / total) * 100 : 0)})"/>`)}
    </svg>
    <div class="dn-center" aria-live="polite">
      <span class="eyebrow dn-label">${label}</span>
      <b class="dn-value" data-countup="${total}" data-fmt="short">${moneyShort(total)}</b>
      <span class="dn-sub muted xsmall">${count} ${count === 1 ? 'categoría' : 'categorías'}</span>
    </div>
  </div>`;
}

export function drawDonut(root, id, { items, total, count = items.length, label = 'Total', onSelect, deltaText } = {}) {
  const host = root.querySelector(`[data-donut="${id}"]`);
  if (!host) return () => {};
  const { r, gap } = DN;
  const C = TAU * r;
  const segs = [...host.querySelectorAll('.dn-seg')];
  const lens = items.map((it) => (total ? (it.total / total) * C : 0));
  const offs = lens.map((_, i) => lens.slice(0, i).reduce((s, x) => s + x, 0));
  const g = items.length > 1 ? gap : 0;
  const stop = tween(1000, (p) => {
    const sweep = p * C;
    segs.forEach((s, i) => {
      const vis = Math.max(0, Math.min(lens[i] - g, sweep - offs[i]));
      s.setAttribute('stroke-dasharray', `${vis} ${C}`);
      s.setAttribute('stroke-dashoffset', String(-offs[i]));
    });
  });
  const lab = host.querySelector('.dn-label');
  const val = host.querySelector('.dn-value');
  const sub = host.querySelector('.dn-sub');
  let sel = -1;
  const select = (i) => {
    sel = i === sel ? -1 : i;
    host.classList.toggle('has-sel', sel >= 0);
    segs.forEach((s, j) => s.classList.toggle('on', j === sel));
    if (sel < 0) {
      lab.textContent = label; val.textContent = moneyShort(total);
      sub.textContent = `${count} ${count === 1 ? 'categoría' : 'categorías'}`;
    } else {
      const it = items[sel];
      lab.textContent = it.name; val.textContent = moneyShort(it.total);
      sub.textContent = [percent(total ? Math.round((it.total / total) * 100) : 0), deltaText?.(it)].filter(Boolean).join(' · ');
    }
    onSelect?.(sel >= 0 ? items[sel] : null, sel);
  };
  const onClick = (e) => { const s = e.target.closest('.dn-seg'); if (s) select(Number(s.dataset.i)); else if (e.target.closest('.dn-center') && sel >= 0) select(sel); };
  const onKey = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('dn-seg')) { e.preventDefault(); select(Number(e.target.dataset.i)); } };
  host.addEventListener('click', onClick);
  host.addEventListener('keydown', onKey);
  host.selectIndex = (i) => { if (i !== sel) select(i); };
  return () => { stop(); host.removeEventListener('click', onClick); host.removeEventListener('keydown', onKey); };
}

// ───────────────────────── barras ─────────────────────────
/** Barra horizontal con etiqueta, valor y extra. Se dibuja creciendo desde la izquierda. */
export function hbar({ label, value, max, extra = '', color, i = 0, tip = null, attrs = '' }) {
  const pct = Math.max(1.5, Math.min(100, (value / (max || 1)) * 100));
  return html`<div class="vz-hbar" style="--i:${i}" ${raw(attrs)}>
    <div class="vz-hbar-top"><span class="ellipsis">${label}</span><span class="vz-hbar-val"><b>${money(value)}</b>${extra ? html` <span class="muted xsmall">${extra}</span>` : ''}</span></div>
    <div class="vz-track"><i style="width:${pct}%;${color ? `--c:${color}` : ''}"${tip ? html` data-tip="${tip.value}" data-tip-title="${tip.title}"` : ''}></i></div>
  </div>`;
}

/**
 * Columnas verticales: items [{ label, value, tip, tipTitle, hi }]. La más alta lleva su valor encima; el resto
 * se lee tocando (tooltip). `hi` resalta una columna (p. ej. el día con más gasto).
 */
export function columns(items, { height = 132, fmt = moneyShort, color = 'var(--accent)', dim = false, cls = '' } = {}) {
  const max = Math.max(1, ...items.map((x) => x.value));
  const top = items.findIndex((x) => x.value === max && max > 0);
  return html`<div class="vz-cols ${cls} ${dim ? 'dim' : ''}" style="--h:${height}px;--c:${color}">
    ${items.map((x, i) => html`<button type="button" class="vz-col ${x.hi ? 'hi' : ''}" style="--i:${i}" data-tip="${x.tip ?? money(x.value)}" data-tip-title="${x.tipTitle ?? x.label}" ${x.tipSub ? html`data-tip-sub="${x.tipSub}"` : ''} aria-label="${x.tipTitle ?? x.label}: ${x.tip ?? money(x.value)}">
      <span class="vz-col-v">${i === top ? fmt(x.value) : ''}</span>
      <span class="vz-col-bar"><i style="height:${x.value > 0 ? Math.max(3, (x.value / max) * 100) : 0}%"></i></span>
      <span class="vz-col-l">${x.label}</span>
    </button>`)}
  </div>`;
}

/**
 * Cambios contra el periodo anterior: barras que salen de un eje central (derecha = subió, izquierda = bajó).
 * upIsGood=false para gastos (subir es malo), true para ingresos.
 */
export function diverging(items, { upIsGood = false } = {}) {
  const max = Math.max(1, ...items.map((x) => Math.abs(x.diff)));
  return html`<div class="vz-div">
    ${items.map((x, i) => {
      const up = x.diff > 0;
      const good = up === upIsGood;
      const w = Math.max(3, (Math.abs(x.diff) / max) * 100);
      const pct = x.pct == null ? (x.prev ? '' : 'nuevo') : `${up ? '+' : '−'}${percent(Math.abs(x.pct))}`;
      return html`<div class="vz-div-row ${good ? 'good' : 'bad'}" style="--i:${i}" data-tip="${up ? '+' : '−'}${money(Math.abs(x.diff))}" data-tip-title="${x.name}" data-tip-sub="${money(x.prev)} → ${money(x.cur)}" tabindex="0">
        <span class="vz-div-name"><span class="dot-lg" style="--c:${x.color}"></span><span class="ellipsis">${x.name}</span></span>
        <span class="vz-div-plot">
          <span class="vz-div-half neg">${!up ? html`<i style="width:${w}%"></i>` : ''}</span>
          <span class="vz-div-axis"></span>
          <span class="vz-div-half pos">${up ? html`<i style="width:${w}%"></i>` : ''}</span>
        </span>
        <span class="vz-div-val"><b>${up ? '+' : '−'}${moneyShort(Math.abs(x.diff))}</b><small>${pct}</small></span>
      </div>`;
    })}
  </div>`;
}

/** Barra segmentada alta (un todo en partes) + leyenda. parts [{ name, color, total, share }] */
export function splitBar(parts, { legend = true } = {}) {
  const live = parts.filter((p) => p.total > 0);
  return html`<div class="vz-split" role="img" aria-label="${live.map((p) => `${p.name} ${percent(Math.round(p.share))}`).join(', ')}">
      ${live.map((p, i) => html`<span class="vz-split-part" style="--c:${p.color};flex-grow:${p.share};--i:${i}" data-tip="${money(p.total)}" data-tip-title="${p.name}" data-tip-sub="${percent(Math.round(p.share))}">${p.share >= 14 ? html`<em>${percent(Math.round(p.share))}</em>` : ''}</span>`)}
    </div>
    ${legend ? html`<div class="vz-legend">${live.map((p) => html`<div class="vz-legend-row"><span class="dot-lg" style="--c:${p.color}"></span><span class="grow ellipsis">${p.name}</span>
      <b class="num">${money(p.total)}</b><span class="muted xsmall vz-share">${percent(Math.round(p.share))}</span></div>`)}</div>` : ''}`;
}

/** Medidor semicircular 0–100 */
export function gauge(value, { size = 168, stroke = 14, tone = 'good', label = '' } = {}) {
  const r = (size - stroke) / 2;
  const len = Math.PI * r;
  const p = Math.max(0, Math.min(100, value)) / 100;
  const h = size / 2 + stroke / 2;
  return html`<div class="vz-gauge ${tone}" style="width:${size}px;height:${h}px">
    <svg width="${size}" height="${h}" viewBox="0 0 ${size} ${h}" aria-hidden="true">
      <path d="M ${stroke / 2} ${size / 2} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${size / 2}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}" stroke-linecap="round"/>
      <path class="vz-gauge-val" d="M ${stroke / 2} ${size / 2} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${size / 2}" fill="none" stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${len}" stroke-dashoffset="${len}" data-target="${len * (1 - p)}"/>
    </svg>
    <div class="vz-gauge-center"><b data-countup="${Math.round(value)}" data-fmt="plain">${Math.round(value)}</b>${label ? html`<span>${label}</span>` : ''}</div>
  </div>`;
}

/** Arranca las animaciones de entrada de un bloque recién pintado: cifras, medidores y anillos */
export function animateIn(root) {
  countUp(root);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.querySelectorAll('.vz-gauge-val, .ring-val').forEach((c) => { c.style.strokeDashoffset = c.dataset.target; });
    root.querySelectorAll('.vz-anim').forEach((x) => x.classList.add('go'));
  }));
}

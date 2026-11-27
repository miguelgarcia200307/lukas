// Chart.js cargado bajo demanda y estilizado con los tokens del diseño
import { moneyShort, money } from '../utils/format.js';

let chartPromise = null;

export function loadChart() {
  chartPromise ??= import('https://cdn.jsdelivr.net/npm/chart.js@4.4.7/+esm').then(({ Chart, registerables }) => {
    Chart.register(...registerables, crosshair);
    const css = getComputedStyle(document.documentElement);
    const v = (n) => css.getPropertyValue(n).trim();
    Chart.defaults.font.family = v('--font');
    Chart.defaults.font.size = 11;
    Chart.defaults.font.weight = '600';
    Chart.defaults.color = v('--ink-3');
    Chart.defaults.borderColor = 'rgba(20,20,19,0.06)';
    Chart.defaults.animation.duration = 900;
    Chart.defaults.animation.easing = 'easeOutQuart';
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.plugins.legend.display = false;
    Object.assign(Chart.defaults.plugins.tooltip, {
      backgroundColor: 'rgba(20,20,19,0.94)',
      titleColor: '#fff',
      bodyColor: '#fff',
      padding: 10,
      cornerRadius: 12,
      displayColors: false,
      titleFont: { weight: '700', size: 12 },
      bodyFont: { weight: '600', size: 12 },
      callbacks: { label: (ctx) => money(ctx.parsed?.y ?? ctx.parsed) },
    });
    return Chart;
  });
  return chartPromise;
}

/** Línea vertical que sigue al dedo en las gráficas con options.plugins.lkCrosshair (lee todas las series en esa X) */
const crosshair = {
  id: 'lkCrosshair',
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts?.enabled) return;
    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (!active.length) return;
    const x = active[0].element.x;
    const { top, bottom } = chart.chartArea;
    const c = chart.ctx;
    c.save();
    c.strokeStyle = 'rgba(20,20,19,0.16)';
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(x + 0.5, top); c.lineTo(x + 0.5, bottom); c.stroke();
    c.restore();
  },
};

/** Color con alfa a partir de #rrggbb */
export const alpha = (hex, a) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}` : hex);

/** Relleno degradado vertical (lavado suave bajo una línea) */
export const wash = (hex, top = 0.16, bottom = 0) => (ctx) => {
  const { chart } = ctx;
  const area = chart.chartArea;
  if (!area) return alpha(hex, top);
  const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
  g.addColorStop(0, alpha(hex, top));
  g.addColorStop(1, alpha(hex, bottom));
  return g;
};

export const axisMoney = { maxTicksLimit: 5, callback: (v) => moneyShort(v).replace('$', '') };

export const theme = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim();
  return { accent: v('--accent'), income: v('--income'), expense: v('--expense'), ink: v('--ink'), ink3: v('--ink-3'), line: v('--surface-3') };
};

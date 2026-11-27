// Reportes: desglose por categoría y subcategoría (gastos e ingresos), medio de pago, tamaños, días, horas, flujo,
// cambios contra el periodo anterior, presupuestos, puntaje de salud e insights. Uso: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, groupByCategory, categoryChanges, groupBySource, sizeBuckets, weekdayPattern, dayparts, flowBuckets,
  healthScore, foldTail, prevRange, periodWords, elapsedDays, topDescriptions } from '../../js/utils/report-analytics.js';
import { addDays, daysBetween } from '../../js/utils/dates.js';

const at = (d, h = 12) => `${d}T${String(h).padStart(2, '0')}:00:00-05:00`;
const CATS = [
  { id: 'comida', name: 'Comida', kind: 'expense', color: '#E5527A', icon: 'utensils' },
  { id: 'rest', name: 'Restaurantes', kind: 'expense', color: '#F08A4B', icon: 'utensils', parent_id: 'comida' },
  { id: 'mercado', name: 'Mercado', kind: 'expense', color: '#3FA672', icon: 'cart' },
  { id: 'transporte', name: 'Transporte', kind: 'expense', color: '#3D8BE0', icon: 'bus' },
  { id: 'sueldo', name: 'Sueldo', kind: 'income', color: '#12875A', icon: 'briefcase' },
  { id: 'ventas', name: 'Ventas', kind: 'income', color: '#2FB3A6', icon: 'tag' },
];
const ACCOUNTS = [{ id: 'nequi', name: 'Nequi', color: '#A65BE0' }, { id: 'banco', name: 'Bancolombia', color: '#E6B422' }];
const CARDS = [{ id: 'visa', name: 'Visa', color: '#1D1D1B' }];

// Noviembre (1–30) contra octubre (1–31 → periodo anterior de 30 días: 2 oct – 31 oct)
const FROM = '2026-11-01'; const TO = '2026-11-30'; const TODAY = '2026-11-20';
let id = 0;
const tx = (type, amount, d, extra = {}) => ({ id: `t${++id}`, type, amount, occurred_at: at(d, extra.h ?? 12), description: '', account_id: 'nequi', ...extra });
const ROWS = [
  // noviembre
  tx('income', 3000000, '2026-11-01', { category_id: 'sueldo', description: 'Sueldo', account_id: 'banco' }),
  tx('income', 500000, '2026-11-10', { category_id: 'ventas', description: 'Venta bici' }),
  tx('expense', 8000, '2026-11-02', { category_id: 'comida', description: 'Tinto', h: 8 }),
  tx('expense', 9000, '2026-11-03', { category_id: 'comida', description: 'tinto', h: 8 }),
  tx('expense', 15000, '2026-11-04', { category_id: 'rest', description: 'Almuerzo', h: 13 }),
  tx('expense', 60000, '2026-11-06', { category_id: 'rest', description: 'Cena', h: 20, card_id: 'visa', account_id: null }),
  tx('expense', 250000, '2026-11-07', { category_id: 'mercado', description: 'D1', h: 18 }),
  tx('expense', 700000, '2026-11-14', { category_id: 'mercado', description: 'Mercado del mes', h: 11, card_id: 'visa', account_id: null }),
  tx('expense', 45000, '2026-11-15', { category_id: null, description: 'Regalo', h: 16 }),
  // octubre (periodo anterior)
  tx('income', 3000000, '2026-10-02', { category_id: 'sueldo', description: 'Sueldo', account_id: 'banco' }),
  tx('expense', 100000, '2026-10-10', { category_id: 'comida', description: 'Restaurante' }),
  tx('expense', 300000, '2026-10-12', { category_id: 'mercado', description: 'Mercado' }),
  tx('expense', 80000, '2026-10-20', { category_id: 'transporte', description: 'Taxi' }),
  // transferencia: no cuenta
  { id: 'tr', type: 'transfer', amount: 999999, occurred_at: at('2026-11-05'), account_id: 'nequi', to_account_id: 'banco' },
];
const cur = (type) => ROWS.filter((t) => t.type === type && t.occurred_at >= FROM && t.occurred_at.slice(0, 10) <= TO);
const sum = (l) => l.reduce((s, t) => s + t.amount, 0);
const byDay = Array.from({ length: 30 }, (_, i) => {
  const d = addDays(FROM, i);
  const r = ROWS.filter((t) => t.occurred_at.slice(0, 10) === d);
  return { d, expense: sum(r.filter((t) => t.type === 'expense')), income: sum(r.filter((t) => t.type === 'income')) };
});
const R = {
  income: sum(cur('income')), expense: sum(cur('expense')), expense_count: cur('expense').length,
  prev_income: 3000000, prev_expense: 480000, by_day: byDay, by_category: [], income_by_category: [],
  monthly: [], top_descriptions: [{ name: 'Tinto', count: 2, total: 17000 }],
  ant: { count: 3, total: 32000, threshold: 20000, top: [] },
  cards: [{ id: 'visa', name: 'Visa', debt: 760000, limit: 1000000, usage_pct: 76, history: [] }], debts: [],
  subscriptions: { monthly: 0, yearly: 0, items: [] }, daily_limit: 0, monthly_budget: null,
};

test('periodo anterior de igual duración y textos del periodo', () => {
  assert.deepEqual(prevRange('2026-11-01', '2026-11-30'), ['2026-10-02', '2026-10-31']);
  assert.deepEqual(prevRange('2026-11-16', '2026-11-22'), ['2026-11-09', '2026-11-15']);
  assert.equal(periodWords('month', FROM, TO, TODAY).cur, 'este mes');
  assert.equal(periodWords('month', '2026-10-01', '2026-10-31', TODAY).cur, 'en octubre');
  assert.equal(periodWords('week', '2026-11-16', '2026-11-22', TODAY).against, 'Frente a la semana anterior');
  assert.equal(elapsedDays(FROM, TO, TODAY), 20);
  assert.equal(elapsedDays('2026-10-01', '2026-10-31', TODAY), 31);
});

test('gastos por categoría principal con subcategorías y periodo anterior', () => {
  const cats = new Map(CATS.map((c) => [c.id, c]));
  const prev = ROWS.filter((t) => t.type === 'expense' && t.occurred_at.slice(0, 10) < FROM);
  const { items, gone } = groupByCategory(cur('expense'), prev, cats);
  assert.deepEqual(items.map((c) => c.name), ['Mercado', 'Comida', 'Sin categoría']);
  const comida = items.find((c) => c.id === 'comida');
  assert.equal(comida.total, 92000, 'Restaurantes (hija) suma en Comida');
  assert.equal(comida.count, 4);
  assert.equal(comida.prev_total, 100000);
  assert.deepEqual(comida.subs.map((s) => [s.name, s.total]), [['Restaurantes', 75000], ['Comida (general)', 17000]]);
  assert.equal(Math.round(items.reduce((s, c) => s + c.share, 0)), 100);
  assert.deepEqual(gone.map((c) => [c.name, c.prev_total]), [['Transporte', 80000]], 'lo que solo estuvo en el periodo anterior');
  const ch = categoryChanges(items, gone);
  assert.equal(ch[0].name, 'Mercado'); assert.equal(ch[0].diff, 650000); assert.equal(ch[0].pct, 217);
  assert.ok(ch.some((c) => c.name === 'Transporte' && c.diff === -80000 && c.pct === -100));
  assert.ok(ch.some((c) => c.name === 'Sin categoría' && c.pct === null), 'nuevo: sin porcentaje');
});

test('ingresos por categoría: de dónde viene la plata', () => {
  const m = buildReport({ r: R, rows: ROWS, from: FROM, to: TO, today: TODAY, period: 'month', categories: CATS, accounts: ACCOUNTS, cards: CARDS });
  assert.deepEqual(m.incomeCats.map((c) => [c.name, c.total]), [['Sueldo', 3000000], ['Ventas', 500000]]);
  assert.equal(Math.round(m.incomeCats[0].share), 86);
  assert.equal(m.incomeCats[0].prev_total, 3000000);
  assert.equal(m.incomeCats[1].prev_total, 0);
  assert.equal(m.incomeCount, 2);
  assert.deepEqual(m.incomeAccounts.map((a) => [a.name, a.total]), [['Bancolombia', 3000000], ['Nequi', 500000]]);
  assert.equal(m.topIncomes[0].description, 'Sueldo');
  assert.ok(m.insights.some((x) => /86% de tus ingresos viene de Sueldo/.test(x.text)), m.insights.map((x) => x.text).join(' | '));
});

test('sin movimientos detallados usa lo de la RPC (incluye ingresos por categoría)', () => {
  const r = { ...R, by_category: [{ id: 'mercado', name: 'Mercado', color: '#3FA672', total: 950000, count: 2, prev_total: 300000 }],
    income_by_category: [{ id: 'sueldo', name: 'Sueldo', color: '#12875A', total: 3500000 }] };
  const m = buildReport({ r, rows: null, from: FROM, to: TO, today: TODAY, categories: CATS });
  assert.equal(m.hasRows, false);
  assert.equal(m.expenseCats[0].name, 'Mercado');
  assert.equal(m.incomeCats[0].name, 'Sueldo');
  assert.equal(m.incomeCats[0].prev_total, null, 'la RPC no trae el anterior de ingresos');
  assert.equal(m.expenseChanges[0].diff, 650000);
  assert.deepEqual(m.payment, []);
  assert.equal(m.flow.unit, 'day');
  assert.equal(m.flow.buckets.reduce((s, b) => s + b.expense, 0), R.expense);
});

test('medio de pago, tamaños de compra (de la más pequeña a la más grande) y frecuentes', () => {
  const pay = groupBySource(cur('expense'), { accounts: ACCOUNTS, cards: CARDS });
  assert.deepEqual(pay.map((p) => [p.name, p.kind, p.total]), [['Visa', 'card', 760000], ['Nequi', 'account', 327000]]);
  const sz = sizeBuckets(cur('expense'));
  assert.deepEqual(sz.map((b) => b.count), [2, 1, 1, 1, 1, 1]);
  assert.equal(sz[0].total, 17000);
  assert.equal(Math.round(sz.reduce((s, b) => s + b.countShare, 0)), 100);
  assert.equal(sizeBuckets([{ amount: 10000 }, { amount: 20000 }, { amount: 20001 }]).map((b) => b.count).join(','), '1,1,1,0,0,0', 'los límites caen en el tramo menor');
  assert.deepEqual(topDescriptions(cur('expense'), 2).map((x) => [x.name, x.count]), [['Tinto', 2], ['Mercado del mes', 1]], 'agrupa sin importar mayúsculas');
});

test('día de la semana, momentos del día y flujo por tramos', () => {
  const wd = weekdayPattern(byDay, FROM, TO, TODAY);
  assert.equal(wd.reduce((s, w) => s + w.days, 0), 20, 'solo los días transcurridos');
  const sat = wd[5]; // 7 y 14 de noviembre son sábados
  assert.equal(sat.total, 950000); assert.equal(sat.days, 2); assert.equal(sat.avg, 475000);
  const dp = dayparts(cur('expense'));
  assert.equal(dp.reliable, true);
  assert.deepEqual(dp.items.map((p) => p.count), [0, 3, 2, 2]);
  assert.equal(dayparts(Array.from({ length: 6 }, () => ({ amount: 1, occurred_at: at('2026-11-02', 12) }))).reliable, false, 'todas a la misma hora: no se muestra');
  assert.equal(flowBuckets(ROWS, FROM, TO).unit, 'day');
  const q = flowBuckets(ROWS, '2026-10-01', '2026-12-31');
  assert.equal(q.unit, 'week');
  assert.equal(q.buckets[0].from, '2026-10-01');
  assert.equal(q.buckets.reduce((s, b) => s + b.income, 0), 6500000);
  const y = flowBuckets(ROWS, '2026-01-01', '2026-12-31');
  assert.equal(y.unit, 'month'); assert.equal(y.buckets.length, 12);
  assert.equal(y.buckets[10].expense, sum(cur('expense')));
  assert.ok(!q.buckets.some((b) => b.expense > 2000000), 'las transferencias no cuentan');
});

test('puntaje de salud financiera: factores, niveles y casos sin datos', () => {
  const s = healthScore({ income: 3500000, expense: 1087000, prevExpense: 480000, antTotal: 32000, cards: R.cards });
  assert.deepEqual(s.factors.map((f) => f.key), ['ahorro', 'control', 'hormiga', 'tarjetas']);
  assert.equal(s.factors[0].pts, 35, 'ahorra 69%: puntaje completo');
  assert.equal(s.factors[1].pts, 0, 'gastó 126% más que el periodo anterior');
  assert.equal(s.factors[2].pts, 15);
  assert.equal(s.factors[3].tone, 'bad');
  assert.ok(s.score > 40 && s.score < 80, String(s.score));
  const great = healthScore({ income: 1000, expense: 700, prevExpense: 800, antTotal: 10, cards: [] });
  assert.equal(great.key, 'great');
  const bad = healthScore({ income: 1000, expense: 1300, prevExpense: 800, antTotal: 400, cards: [{ debt: 950, limit: 1000 }] });
  assert.equal(bad.key, 'low');
  assert.equal(healthScore({ income: 0, expense: 0, prevExpense: 0 }), null);
  const budget = healthScore({ income: 1000, expense: 500, prevExpense: 0, budget: 400, budgetSpent: 500 });
  assert.equal(budget.factors.find((f) => f.key === 'control').label, 'Presupuesto');
});

test('reporte completo: presupuestos, días sin gasto, insights priorizados y cola de la dona', () => {
  const budgets = [{ id: 'b1', category_id: null, period: 'monthly', amount: 1500000 }, { id: 'b2', category_id: 'mercado', period: 'monthly', amount: 800000 }];
  const m = buildReport({ r: R, rows: ROWS, from: FROM, to: TO, today: TODAY, period: 'month', categories: CATS, accounts: ACCOUNTS, cards: CARDS, budgets });
  assert.equal(m.balance, 3500000 - 1087000);
  assert.equal(m.rate, 69);
  assert.equal(m.expenseCount, 7);
  assert.equal(m.ticket, Math.round(1087000 / 7));
  assert.deepEqual(m.priciest, { d: '2026-11-14', amount: 700000 });
  assert.equal(m.zeroDays, 20 - 7);
  assert.equal(m.budget.toDate, 1000000, 'presupuesto prorrateado a 20 de 30 días');
  assert.equal(m.catBudgets[0].name, 'Mercado'); assert.equal(m.catBudgets[0].spent, 950000);
  assert.ok(m.insights.length <= 6);
  assert.ok(m.insights.every((x, i, a) => !i || a[i - 1].p >= x.p), 'ordenados por prioridad');
  const texts = m.insights.map((x) => x.text).join(' | ');
  assert.match(texts, /presupuesto de Mercado/);
  assert.match(texts, /Visa va en el 76% del cupo/);
  assert.ok(m.insights.every((x) => ['summary', 'expense', 'income', 'habits', 'commitments', null].includes(x.tab)));
  assert.equal(daysBetween(m.prevFrom, m.prevTo) + 1, 30);
  const many = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, name: `C${i}`, color: '#000', total: 100 - i, count: 1, prev_total: 0 }));
  const f = foldTail(many);
  assert.equal(f.length, 7); assert.equal(f[6].name, 'Otras (4)'); assert.equal(f[6].total, 94 + 93 + 92 + 91);
  assert.equal(foldTail(many.slice(0, 7)).length, 7);
});

test('insight de déficit cuando se gasta más de lo que entra', () => {
  const r = { ...R, income: 500000, prev_income: 0 };
  const m = buildReport({ r, rows: null, from: FROM, to: TO, today: TODAY, categories: CATS });
  assert.equal(m.insights[0].tone, 'bad');
  assert.match(m.insights[0].text, /^Este mes gastaste \$587\.000 más de lo que te entró/);
});

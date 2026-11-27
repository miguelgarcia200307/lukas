// Análisis de reportes (puro, sin DOM; se prueba en Node): desglose de gastos e ingresos por categoría y
// subcategoría, medio de pago, cuentas, tamaño de las compras, días de la semana, momentos del día, flujo por
// tramos, cambios contra el periodo anterior, puntaje de salud financiera e insights priorizados.
// Entrada: el resultado de la RPC report_data (r) y, si se pudieron traer, los movimientos (rows) desde el
// periodo anterior hasta el final del actual. Sin rows se usa solo lo que trae la RPC.
import { addDays, daysBetween, startOfWeek, bogota, monthShort, dateShort, monthLabel } from './dates.js';
import { money, moneyShort, percent } from './format.js';

export const ANT_MAX = 20000;
export const OTHER_COLOR = '#A3A39C';
const NONE_COLOR = '#9A9A92';

/** Tramos de tamaño de compra, de la más pequeña a la más grande */
export const SIZE_BUCKETS = [
  { max: 10000, label: 'Hasta $10 mil', short: '≤10 mil' },
  { max: 20000, label: '$10 a $20 mil', short: '10–20 mil' },
  { max: 50000, label: '$20 a $50 mil', short: '20–50 mil' },
  { max: 100000, label: '$50 a $100 mil', short: '50–100 mil' },
  { max: 500000, label: '$100 a $500 mil', short: '100–500 mil' },
  { max: Infinity, label: 'Más de $500 mil', short: '+500 mil' },
];

/** Momentos del día (hora de Bogotá) */
export const DAYPARTS = [
  { key: 'madrugada', label: 'Madrugada', hint: '12 a. m. – 6 a. m.', from: 0, to: 6 },
  { key: 'manana', label: 'Mañana', hint: '6 a. m. – 12 m.', from: 6, to: 12 },
  { key: 'tarde', label: 'Tarde', hint: '12 m. – 6 p. m.', from: 12, to: 18 },
  { key: 'noche', label: 'Noche', hint: '6 p. m. – 12 a. m.', from: 18, to: 24 },
];

/** Lunes primero */
export const WEEKDAYS = [
  { short: 'Lun', plural: 'lunes' }, { short: 'Mar', plural: 'martes' }, { short: 'Mié', plural: 'miércoles' },
  { short: 'Jue', plural: 'jueves' }, { short: 'Vie', plural: 'viernes' }, { short: 'Sáb', plural: 'sábados' }, { short: 'Dom', plural: 'domingos' },
];

const n = (v) => Number(v) || 0;
const sumOf = (list, key = 'amount') => list.reduce((s, x) => s + n(x[key]), 0);
const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

/** Periodo anterior de la misma duración */
export function prevRange(from, to) {
  const len = daysBetween(from, to) + 1;
  return [addDays(from, -len), addDays(from, -1)];
}

/** Textos del periodo: "este mes" / "en octubre", "el mes pasado" / "el mes anterior" */
export function periodWords(period, from, to, today) {
  const live = from <= today && today <= to;
  const W = {
    day: live ? ['hoy', 'ayer'] : ['ese día', 'el día anterior'],
    week: live ? ['esta semana', 'la semana pasada'] : ['esa semana', 'la semana anterior'],
    month: live ? ['este mes', 'el mes pasado'] : [`en ${monthLabel(from).split(' ')[0].toLowerCase()}`, 'el mes anterior'],
    quarter: live ? ['este trimestre', 'el trimestre pasado'] : ['ese trimestre', 'el trimestre anterior'],
    year: live ? ['este año', 'el año pasado'] : [`en ${from.slice(0, 4)}`, 'el año anterior'],
  }[period] ?? ['en este periodo', 'el periodo anterior'];
  const vs = { day: live ? 'vs ayer' : 'vs día anterior', week: 'vs semana anterior', month: live ? 'vs mes pasado' : 'vs mes anterior', quarter: 'vs trimestre anterior', year: 'vs año anterior' }[period] ?? 'vs periodo anterior';
  const against = { day: live ? 'Frente a ayer' : 'Frente al día anterior', week: 'Frente a la semana anterior', month: live ? 'Frente al mes pasado' : 'Frente al mes anterior', quarter: 'Frente al trimestre anterior', year: 'Frente al año anterior' }[period] ?? 'Frente al periodo anterior';
  return { cur: W[0], prev: W[1], vs, against, live };
}

const catIndex = (categories = []) => new Map(categories.map((c) => [c.id, c]));
function topCategory(id, cats) {
  const c = cats.get(id);
  if (!c) return null;
  return c.parent_id && cats.has(c.parent_id) ? cats.get(c.parent_id) : c;
}

/** Agrupa por categoría principal (con subcategorías) y compara con el periodo anterior */
export function groupByCategory(cur, prev, cats) {
  const groups = new Map();
  const keyOf = (t) => topCategory(t.category_id, cats)?.id ?? '';
  for (const t of cur) {
    const top = topCategory(t.category_id, cats);
    const key = top?.id ?? '';
    let g = groups.get(key);
    if (!g) {
      g = { id: top?.id ?? null, name: top?.name ?? 'Sin categoría', color: top?.color ?? NONE_COLOR, icon: top?.icon ?? 'dots', total: 0, count: 0, prev_total: 0, subs: new Map(), max: 0 };
      groups.set(key, g);
    }
    g.total += n(t.amount); g.count++; g.max = Math.max(g.max, n(t.amount));
    const own = cats.get(t.category_id);
    const sk = own?.id ?? '';
    const s = g.subs.get(sk) ?? { id: own?.id ?? null, name: own && own.id !== top?.id ? own.name : top ? `${top.name} (general)` : 'Sin categoría', color: own?.color ?? g.color, total: 0, count: 0 };
    s.total += n(t.amount); s.count++;
    g.subs.set(sk, s);
  }
  const prevBy = new Map();
  for (const t of prev) prevBy.set(keyOf(t), (prevBy.get(keyOf(t)) ?? 0) + n(t.amount));
  const out = [...groups.entries()].map(([key, g]) => ({
    ...g, prev_total: prevBy.get(key) ?? 0, avg: g.count ? Math.round(g.total / g.count) : 0,
    subs: [...g.subs.values()].sort((a, b) => b.total - a.total),
  }));
  // Categorías que solo tuvieron movimientos en el periodo anterior (para "cambios")
  const gone = [...prevBy.entries()].filter(([k]) => !groups.has(k)).map(([k, v]) => {
    const c = cats.get(k);
    return { id: c?.id ?? null, name: c?.name ?? 'Sin categoría', color: c?.color ?? NONE_COLOR, icon: c?.icon ?? 'dots', total: 0, count: 0, prev_total: v, avg: 0, subs: [], max: 0 };
  });
  const total = sumOf(out, 'total');
  return {
    items: out.sort((a, b) => b.total - a.total).map((c) => ({ ...c, share: total ? (c.total / total) * 100 : 0 })),
    gone,
  };
}

/** Diferencias por categoría contra el periodo anterior, de la más grande a la más pequeña */
export function categoryChanges(items, gone = [], { limit = 6, min = 1000 } = {}) {
  return [...items, ...gone]
    .map((c) => ({ id: c.id, name: c.name, color: c.color, cur: c.total, prev: c.prev_total, diff: c.total - c.prev_total, pct: pctChange(c.total, c.prev_total) }))
    .filter((c) => Math.abs(c.diff) >= min && (c.prev > 0 || c.cur > 0))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, limit);
}

/** Por dónde salió (gastos) o entró (ingresos) la plata: cuentas y tarjetas */
export function groupBySource(rows, { accounts = [], cards = [] } = {}) {
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const crd = new Map(cards.map((c) => [c.id, c]));
  const m = new Map();
  for (const t of rows) {
    const key = t.card_id ? `card:${t.card_id}` : t.account_id ? `acc:${t.account_id}` : 'none';
    let g = m.get(key);
    if (!g) {
      const c = t.card_id ? crd.get(t.card_id) : null;
      const a = !t.card_id && t.account_id ? acc.get(t.account_id) : null;
      g = { key, kind: t.card_id ? 'card' : t.account_id ? 'account' : 'none',
        name: c?.name ?? a?.name ?? (t.card_id ? 'Tarjeta' : t.account_id ? 'Cuenta' : 'Sin cuenta'),
        color: c?.color ?? a?.color ?? NONE_COLOR, total: 0, count: 0 };
      m.set(key, g);
    }
    g.total += n(t.amount); g.count++;
  }
  const total = sumOf([...m.values()], 'total');
  return [...m.values()].sort((a, b) => b.total - a.total).map((g) => ({ ...g, share: total ? (g.total / total) * 100 : 0 }));
}

/** Tamaño de las compras: cuántas y cuánto suman en cada tramo */
export function sizeBuckets(rows) {
  const out = SIZE_BUCKETS.map((b, i) => ({ ...b, i, count: 0, total: 0 }));
  for (const t of rows) {
    const v = n(t.amount);
    const b = out.find((x) => v <= x.max);
    b.count++; b.total += v;
  }
  const count = rows.length;
  const total = sumOf(rows);
  return out.map((b) => ({ ...b, countShare: count ? (b.count / count) * 100 : 0, totalShare: total ? (b.total / total) * 100 : 0 }));
}

/** Días que cuentan para promedios: del inicio del periodo hasta hoy (o el final, si ya pasó) */
export function elapsedDays(from, to, today) {
  const len = daysBetween(from, to) + 1;
  return Math.max(1, Math.min(len, daysBetween(from, today) + 1));
}

/** Gasto promedio por día de la semana (lunes primero) en los días transcurridos */
export function weekdayPattern(byDay, from, to, today) {
  const last = to < today ? to : today;
  const out = WEEKDAYS.map((w, i) => ({ ...w, i, total: 0, days: 0, avg: 0 }));
  for (const d of byDay ?? []) {
    if (d.d > last) continue;
    const i = (new Date(`${d.d}T12:00:00Z`).getUTCDay() + 6) % 7;
    out[i].total += n(d.expense); out[i].days++;
  }
  return out.map((w) => ({ ...w, avg: w.days ? Math.round(w.total / w.days) : 0 }));
}

/** Gastos por momento del día. reliable=false si casi todo tiene la misma hora (registros sin hora real) */
export function dayparts(rows) {
  const out = DAYPARTS.map((p) => ({ ...p, count: 0, total: 0 }));
  const hours = new Map();
  for (const t of rows) {
    const b = bogota(t.occurred_at);
    const p = out.find((x) => b.hour >= x.from && b.hour < x.to);
    p.count++; p.total += n(t.amount);
    hours.set(b.time, (hours.get(b.time) ?? 0) + 1);
  }
  const top = Math.max(0, ...hours.values());
  const total = sumOf(out, 'total');
  return { items: out.map((p) => ({ ...p, share: total ? (p.total / total) * 100 : 0 })), reliable: rows.length >= 5 && top / rows.length < 0.6 };
}

/** Tramos del flujo de caja según la duración: días (≤ 31), semanas (≤ 120) o meses */
export function flowBuckets(rows, from, to) {
  const len = daysBetween(from, to) + 1;
  const unit = len <= 31 ? 'day' : len <= 120 ? 'week' : 'month';
  const buckets = [];
  const keyOf = (d) => (unit === 'day' ? d : unit === 'week' ? startOfWeek(d) : `${d.slice(0, 7)}-01`);
  for (let d = from; d <= to;) {
    const k = keyOf(d);
    if (!buckets.length || buckets.at(-1).key !== k) {
      buckets.push({ key: k, from: d, to: d, income: 0, expense: 0,
        label: unit === 'day' ? String(Number(d.slice(8))) : unit === 'week' ? dateShort(d) : monthShort(k) });
    }
    buckets.at(-1).to = d;
    d = addDays(d, 1);
  }
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const t of rows) {
    if (t.type !== 'income' && t.type !== 'expense') continue;
    const d = bogota(t.occurred_at).date;
    if (d < from || d > to) continue;
    const i = idx.get(keyOf(d));
    if (i != null) buckets[i][t.type] += n(t.amount);
  }
  return { unit, buckets };
}

/** Lo que más se repite (comercios o descripciones) dentro de una lista */
export function topDescriptions(rows, limit = 5) {
  const m = new Map();
  for (const t of rows) {
    const raw = String(t.description ?? '').trim();
    if (!raw) continue;
    const k = raw.toLowerCase();
    const g = m.get(k) ?? { name: raw.charAt(0).toUpperCase() + raw.slice(1), count: 0, total: 0 };
    g.count++; g.total += n(t.amount);
    m.set(k, g);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || b.total - a.total).slice(0, limit);
}

/**
 * Puntaje de salud financiera (0–100) con sus factores. Cada factor da puntos sobre su máximo y los que no
 * aplican (sin ingresos, sin tarjetas…) no cuentan. Devuelve null si no hay con qué calcular.
 */
export function healthScore({ income, expense, prevExpense, budget = null, budgetSpent = null, antTotal = 0, cards = [] }) {
  const f = [];
  const lerp = (v, bad, good) => Math.max(0, Math.min(1, (v - bad) / (good - bad)));
  if (income > 0) {
    const rate = ((income - expense) / income) * 100;
    f.push({ key: 'ahorro', label: 'Ahorro', max: 35, pts: 35 * lerp(rate, -10, 20),
      detail: rate >= 0 ? `Guardas el ${percent(Math.round(rate))} de lo que te entra` : `Gastas ${percent(Math.round(-rate))} más de lo que te entra`, value: rate });
  }
  if (budget > 0 && budgetSpent != null) {
    const use = (budgetSpent / budget) * 100;
    f.push({ key: 'control', label: 'Presupuesto', max: 25, pts: 25 * lerp(use, 120, 85), detail: `Vas en el ${percent(Math.round(use))} de lo previsto a la fecha`, value: use });
  } else if (prevExpense > 0 && expense > 0) {
    const ch = ((expense - prevExpense) / prevExpense) * 100;
    f.push({ key: 'control', label: 'Control del gasto', max: 25, pts: 25 * lerp(ch, 35, 0),
      detail: ch <= 0 ? `Gastaste ${percent(Math.round(-ch))} menos que el periodo anterior` : `Gastaste ${percent(Math.round(ch))} más que el periodo anterior`, value: ch });
  }
  if (expense > 0) {
    const share = (antTotal / expense) * 100;
    f.push({ key: 'hormiga', label: 'Gastos hormiga', max: 15, pts: 15 * lerp(share, 25, 5), detail: `Son el ${percent(Math.round(share))} de tu gasto`, value: share });
  }
  const live = cards.filter((c) => n(c.limit) > 0);
  if (live.length) {
    const use = (live.reduce((s, c) => s + Math.max(0, n(c.debt)), 0) / live.reduce((s, c) => s + n(c.limit), 0)) * 100;
    f.push({ key: 'tarjetas', label: 'Uso de tarjetas', max: 25, pts: 25 * lerp(use, 90, 30), detail: `Usas el ${percent(Math.round(use))} de tu cupo total`, value: use });
  }
  if (!f.length || f.reduce((s, x) => s + x.max, 0) < 40) return null;
  const score = Math.round((f.reduce((s, x) => s + x.pts, 0) / f.reduce((s, x) => s + x.max, 0)) * 100);
  const level = score >= 80 ? { key: 'great', label: 'Excelente' } : score >= 60 ? { key: 'good', label: 'Bien' } : score >= 40 ? { key: 'fair', label: 'Regular' } : { key: 'low', label: 'Necesita atención' };
  return { score, ...level, factors: f.map((x) => ({ ...x, pts: Math.round(x.pts), ratio: x.pts / x.max, tone: x.pts / x.max >= 0.7 ? 'good' : x.pts / x.max >= 0.4 ? 'warn' : 'bad' })) };
}

/** Fusiona la cola en "Otras" para que la dona no pase de `max` porciones */
export function foldTail(items, max = 7) {
  if (items.length <= max) return items;
  const head = items.slice(0, max - 1);
  const tail = items.slice(max - 1);
  return [...head, { id: '__other', name: `Otras (${tail.length})`, color: OTHER_COLOR, total: sumOf(tail, 'total'), count: sumOf(tail, 'count'), prev_total: sumOf(tail, 'prev_total'), other: tail }];
}

/** Modelo completo del reporte de un periodo (más de un día) */
export function buildReport({ r, rows = null, from, to, today, period = 'month', categories = [], accounts = [], cards = [], budgets = [] }) {
  const cats = catIndex(categories);
  const [pf, pt] = prevRange(from, to);
  const words = periodWords(period, from, to, today);
  const elapsed = elapsedDays(from, to, today);
  const income = n(r.income);
  const expense = n(r.expense);
  const day = (t) => bogota(t.occurred_at).date;
  const inCur = (t) => { const d = day(t); return d >= from && d <= to; };
  const inPrev = (t) => { const d = day(t); return d >= pf && d <= pt; };
  const has = Array.isArray(rows);
  const cur = has ? rows.filter((t) => (t.type === 'income' || t.type === 'expense') && inCur(t)) : [];
  const prev = has ? rows.filter((t) => (t.type === 'income' || t.type === 'expense') && inPrev(t)) : [];
  const curE = cur.filter((t) => t.type === 'expense');
  const curI = cur.filter((t) => t.type === 'income');

  // Categorías: con los movimientos hay subcategorías y cambios; sin ellos, lo de la RPC
  const fromRpc = (list) => {
    const total = sumOf(list ?? [], 'total');
    return { items: (list ?? []).map((c) => ({ id: c.id ?? null, name: c.name ?? 'Sin categoría', color: c.color ?? NONE_COLOR, icon: c.icon ?? 'dots', total: n(c.total), count: n(c.count),
      prev_total: c.prev_total == null ? null : n(c.prev_total), avg: c.count ? Math.round(n(c.total) / n(c.count)) : 0, subs: [], share: total ? (n(c.total) / total) * 100 : 0 })), gone: [] };
  };
  const eCats = has ? groupByCategory(curE, prev.filter((t) => t.type === 'expense'), cats) : fromRpc(r.by_category);
  const iCats = has ? groupByCategory(curI, prev.filter((t) => t.type === 'income'), cats) : fromRpc(r.income_by_category);
  const prevIncome = n(r.prev_income);
  const prevExpense = n(r.prev_expense);

  // Días: el más caro y los días sin gastos (solo los transcurridos)
  const lastDay = to < today ? to : today;
  const days = (r.by_day ?? []).filter((d) => d.d <= lastDay);
  const priciest = days.reduce((best, d) => (n(d.expense) > n(best?.expense) ? d : best), null);
  const zeroDays = days.filter((d) => !n(d.expense)).length;
  let streak = 0; let run = 0;
  for (const d of days) { run = n(d.expense) ? 0 : run + 1; streak = Math.max(streak, run); }

  // Presupuesto total del periodo (mensual en "Mes", semanal en "Semana") prorrateado a la fecha
  const budgetPeriod = period === 'month' ? 'monthly' : period === 'week' ? 'weekly' : null;
  const totalBudget = budgetPeriod ? n((budgets ?? []).find((b) => !b.category_id && b.period === budgetPeriod)?.amount) || (period === 'month' ? n(r.monthly_budget) : 0) : 0;
  const len = daysBetween(from, to) + 1;
  const budgetToDate = totalBudget ? Math.round((totalBudget * elapsed) / len) : 0;
  const catBudgets = budgetPeriod ? (budgets ?? []).filter((b) => b.category_id && b.period === budgetPeriod).map((b) => {
    const c = cats.get(b.category_id) ?? { id: b.category_id, name: b.categories?.name ?? 'Categoría', color: b.categories?.color ?? NONE_COLOR, icon: b.categories?.icon ?? 'tag' };
    const top = eCats.items.find((x) => x.id === b.category_id);
    const sub = !top && has ? curE.filter((t) => t.category_id === b.category_id).reduce((s, t) => s + n(t.amount), 0) : 0;
    const spent = top ? top.total : sub;
    return { id: b.id, category_id: b.category_id, name: c.name, color: c.color, icon: c.icon, amount: n(b.amount), spent, pct: n(b.amount) ? (spent / n(b.amount)) * 100 : 0 };
  }).sort((a, b) => b.pct - a.pct) : [];

  const ant = r.ant ?? { count: 0, total: 0, threshold: ANT_MAX, top: [] };
  const subsMonthly = n(r.subscriptions?.monthly);
  const model = {
    from, to, prevFrom: pf, prevTo: pt, period, words, elapsed, len, hasRows: has,
    income, expense, prevIncome, prevExpense, balance: income - expense, prevBalance: prevIncome - prevExpense,
    rate: income > 0 ? Math.round(((income - expense) / income) * 100) : null,
    avgDaily: expense / elapsed,
    expenseCount: has ? curE.length : n(r.expense_count),
    incomeCount: has ? curI.length : null,
    ticket: (has ? curE.length : n(r.expense_count)) ? Math.round(expense / (has ? curE.length : n(r.expense_count))) : 0,
    priciest: priciest && n(priciest.expense) ? { d: priciest.d, amount: n(priciest.expense) } : null,
    zeroDays, streak,
    expenseCats: eCats.items, expenseGone: eCats.gone,
    incomeCats: iCats.items, incomeGone: iCats.gone,
    expenseChanges: has ? categoryChanges(eCats.items, eCats.gone) : categoryChanges(eCats.items.filter((c) => c.prev_total != null)),
    incomeChanges: has ? categoryChanges(iCats.items, iCats.gone) : [],
    payment: has ? groupBySource(curE, { accounts, cards }) : [],
    incomeAccounts: has ? groupBySource(curI, { accounts, cards }) : [],
    topExpenses: [...curE].sort((a, b) => n(b.amount) - n(a.amount)).slice(0, 5),
    topIncomes: [...curI].sort((a, b) => n(b.amount) - n(a.amount)).slice(0, 5),
    incomeSources: has ? topDescriptions(curI, 5) : [],
    sizes: has ? sizeBuckets(curE) : [],
    weekdays: weekdayPattern(r.by_day, from, to, today),
    dayparts: has ? dayparts(curE) : { items: [], reliable: false },
    flow: has ? flowBuckets(cur, from, to) : flowBuckets((r.by_day ?? []).flatMap((d) => [
      { type: 'income', amount: d.income, occurred_at: `${d.d}T12:00:00-05:00` }, { type: 'expense', amount: d.expense, occurred_at: `${d.d}T12:00:00-05:00` }]), from, to),
    ant: { ...ant, share: expense ? (n(ant.total) / expense) * 100 : 0, perMonth: Math.round((n(ant.total) / Math.max(elapsed, 1)) * 30.4) },
    frequent: r.top_descriptions ?? [],
    cards: r.cards ?? [], debts: r.debts ?? [], subscriptions: r.subscriptions ?? { monthly: 0, yearly: 0, items: [] },
    subsMonthly,
    budget: totalBudget ? { amount: totalBudget, toDate: budgetToDate, spent: expense, pct: (expense / totalBudget) * 100 } : null,
    catBudgets,
    monthly: r.monthly ?? [],
    rows: cur,
  };
  model.score = healthScore({ income, expense, prevExpense, budget: budgetToDate || null, budgetSpent: totalBudget ? expense : null, antTotal: n(ant.total), cards: model.cards });
  model.insights = buildInsights(model);
  return model;
}

/** Insights del periodo, de lo más importante a lo menos (máx. 6) */
export function buildInsights(m, { max = 6 } = {}) {
  const out = [];
  const W = m.words;
  const Cur = W.cur.charAt(0).toUpperCase() + W.cur.slice(1);
  const add = (p, icon, tone, text, tab = null) => out.push({ p, icon, tone, text, tab });

  if (m.income > 0) {
    if (m.balance < 0) add(100, 'alert', 'bad', `${Cur} gastaste ${money(-m.balance)} más de lo que te entró.`, 'summary');
    else add(60 + Math.min(30, m.rate), 'target', m.rate >= 20 ? 'good' : '', `${Cur} guardaste el ${percent(m.rate)} de lo que te entró (${money(m.balance)}).`, 'summary');
  } else if (m.expense > 0) add(75, 'info', '', `${Cur} no registraste ingresos: tus reportes de ahorro se completan cuando los registres.`, 'income');

  const ch = m.expenseChanges.find((c) => c.prev > 0 && c.cur > 20000 && Math.abs(c.pct) >= 15);
  if (ch) add(80 + Math.min(15, Math.abs(ch.pct) / 10), ch.diff > 0 ? 'arrow-up' : 'arrow-down', ch.diff > 0 ? 'bad' : 'good',
    `En ${ch.name} gastaste ${percent(Math.abs(ch.pct))} ${ch.diff > 0 ? 'más' : 'menos'} que ${W.prev} (${ch.diff > 0 ? '+' : '−'}${money(Math.abs(ch.diff))}).`, 'expense');

  const top = m.expenseCats[0];
  if (top && m.expenseCats.length > 1 && top.share >= 30) add(70, 'pie', '', `${top.name} se lleva el ${percent(Math.round(top.share))} de tus gastos ${W.cur}.`, 'expense');

  const it = m.incomeCats[0];
  if (it && m.income > 0) {
    if (m.incomeCats.length === 1 || it.share >= 80) add(65, 'briefcase', '', `El ${percent(Math.round(it.share))} de tus ingresos viene de ${it.name}${it.share >= 95 ? ': depender de una sola fuente te deja más expuesto' : ''}.`, 'income');
    else add(55, 'briefcase', '', `Tu mayor fuente de ingresos ${W.cur} fue ${it.name} (${percent(Math.round(it.share))}).`, 'income');
  }
  const di = pctChange(m.income, m.prevIncome);
  if (di != null && Math.abs(di) >= 10 && m.income > 0) add(68, di > 0 ? 'arrow-up' : 'arrow-down', di > 0 ? 'good' : 'bad', `Te entró ${percent(Math.abs(di))} ${di > 0 ? 'más' : 'menos'} que ${W.prev}.`, 'income');

  const big = m.topExpenses[0];
  if (big && m.expense > 0 && n(big.amount) / m.expense >= 0.2 && m.expenseCount > 2) {
    add(62, 'flame', '', `Tu gasto más grande fue ${big.description || 'un movimiento'} por ${money(big.amount)}: el ${percent(Math.round((n(big.amount) / m.expense) * 100))} del total.`, 'expense');
  }
  if (m.ant.count >= 5) add(58 + Math.min(20, m.ant.share), 'coffee', m.ant.share >= 15 ? 'bad' : '', `${m.ant.count} compras pequeñas suman ${money(m.ant.total)}${m.len >= 20 ? `: a este ritmo son ~${moneyShort(m.ant.perMonth * 12)} al año` : ''}.`, 'habits');

  if (m.budget) {
    const over = m.expense - m.budget.toDate;
    if (m.words.live && m.period === 'month') add(over > 0 ? 90 : 50, 'target', over > 0 ? 'bad' : 'good', over > 0
      ? `Vas ${money(over)} por encima de lo que tu presupuesto permite a la fecha.`
      : `Vas ${money(-over)} por debajo de lo que tu presupuesto permite a la fecha.`, 'expense');
  }
  const overCat = m.catBudgets.find((b) => b.pct >= 100);
  if (overCat) add(88, 'alert', 'bad', `Te pasaste del presupuesto de ${overCat.name}: ${money(overCat.spent)} de ${money(overCat.amount)}.`, 'expense');

  if (m.len >= 14) {
    const wd = m.weekdays;
    const best = wd.reduce((a, b) => (b.avg > a.avg ? b : a), wd[0]);
    const weekend = (wd[5].total + wd[6].total) / Math.max(1, wd[5].days + wd[6].days);
    const week = wd.slice(0, 5).reduce((s, x) => s + x.total, 0) / Math.max(1, wd.slice(0, 5).reduce((s, x) => s + x.days, 0));
    const wk = week > 0 ? Math.round(((weekend - week) / week) * 100) : null;
    if (wk != null && Math.abs(wk) >= 30) add(52, 'calendar', '', `Los fines de semana gastas ${percent(Math.abs(wk))} ${wk > 0 ? 'más' : 'menos'} por día que entre semana.`, 'habits');
    else if (best?.avg > 0) add(45, 'calendar', '', `Los ${best.plural} son tus días de más gasto (~${money(best.avg)} en promedio).`, 'habits');
  }
  if (m.zeroDays >= 3 && m.elapsed >= 7) add(44, 'check', 'good', `Tuviste ${m.zeroDays} días sin gastos${m.streak >= 3 ? `; tu mejor racha fue de ${m.streak} días seguidos` : ''}.`, 'habits');

  if (m.dayparts.reliable) {
    const dp = [...m.dayparts.items].sort((a, b) => b.total - a.total)[0];
    if (dp && dp.share >= 45) add(40, 'clock', '', `El ${percent(Math.round(dp.share))} de lo que gastas sale en la ${dp.label.toLowerCase()}.`, 'habits');
  }
  if (m.subsMonthly > 0 && m.income > 0) {
    const share = (m.subsMonthly / (m.income / Math.max(1, m.len / 30.4))) * 100;
    if (share >= 8) add(54, 'repeat', share >= 15 ? 'bad' : '', `Tus suscripciones se llevan el ${percent(Math.round(share))} de lo que te entra al mes (${money(m.subsMonthly)}).`, 'commitments');
  }
  const hot = m.cards.find((c) => n(c.usage_pct) >= 70);
  if (hot) add(86, 'card', 'bad', `Tu tarjeta ${hot.name} va en el ${percent(Math.round(n(hot.usage_pct)))} del cupo: por encima del 30% afecta tu historial.`, 'commitments');
  if (m.frequent?.[0]?.count >= 3) add(42, 'repeat', '', `Lo más frecuente: ${m.frequent[0].name} (${m.frequent[0].count} veces, ${money(m.frequent[0].total)}).`, 'habits');

  return out.sort((a, b) => b.p - a.p).slice(0, max);
}

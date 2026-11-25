// Asistente 2.0: navegación y "deshaz" sin modelo, corregir/borrar, crear y configurar, consultas nuevas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContext, futureDate, lookupProposal, navIntent, queryReply, recordReply, undoIntent, validateLine,
} from '../../supabase/functions/_shared/brain.ts';
import { runTurn } from '../../supabase/functions/_shared/pipeline.ts';

const raw = {
  name: 'Prueba', def: 'acc-efectivo',
  cats: [['cat-food', 'Comida y restaurantes', 'expense', null, 'food'], ['cat-transp', 'Transporte', 'expense', null, 'transport'],
    ['cat-taxi', 'Taxi', 'expense', 'cat-transp', null], ['cat-other', 'Otros gastos', 'expense', null, 'other_expense'],
    ['cat-sal', 'Salario', 'income', null, 'salary']],
  accs: [['acc-efectivo', 'Efectivo', 'cash'], ['acc-nequi', 'Nequi', 'wallet'], ['acc-bancol', 'Bancolombia', 'bank']],
  cards: [['card-visa', 'Visa', 'Bancolombia', 'visa', '4512', 'Mercado']],
  debts: [], subs: [['sub-net', 'Netflix', 38900, 'monthly'], ['sub-spo', 'Spotify', 16900, 'monthly']], goals: [], hints: [],
};
const b = buildContext(raw, 'v1');
const A = (id) => b.toAlias[id];
const now = new Date('2026-11-25T15:00:00Z'); // miércoles 25 de noviembre, 10:00 en Bogotá
const opts = { now, said: [20000, 18000, 600000, 3000000, 40000], strictAmounts: true };
const ok = (a) => opts.said.includes(a);
const line = (o) => validateLine(JSON.stringify(o), b, opts, ok);

test('navegación en código: pantallas, tarjetas y cuentas', () => {
  assert.deepEqual(navIntent('Abre reportes', b), { route: 'reportes', label: 'Reportes' });
  assert.deepEqual(navIntent('llévame a mis metas', b), { route: 'metas', label: 'Metas' });
  assert.deepEqual(navIntent('Muéstrame la Visa', b), { route: 'tarjetas/card-visa', label: 'Visa' });
  assert.deepEqual(navIntent('muéstrame la de Mercado', b)?.route ?? navIntent('muéstrame Mercado', b)?.route, 'tarjetas/card-visa');
  assert.deepEqual(navIntent('abre la cuenta de Nequi', b), { route: 'cuentas/acc-nequi', label: 'Nequi' });
  assert.equal(navIntent('muéstrame cuánto gasté en comida este mes', b), null);
  assert.equal(navIntent('Almorcé por 18 lucas', b), null);
});

test('"deshaz eso" en código; "borra" solo no', () => {
  assert.equal(undoIntent('Deshaz eso')?.last, true);
  assert.equal(undoIntent('borra el último gasto')?.txType, 'expense');
  assert.equal(undoIntent('elimina lo último')?.action, 'delete');
  assert.equal(undoIntent('cancela'), null);
  assert.equal(undoIntent('borra el Uber de ayer'), null, 'eso lo resuelve el modelo con "bo"');
});

test('corregir y borrar: la línea pide buscar el movimiento', () => {
  const ed = line({ k: 'ed', ref: 'almuerzo', rf: 'ayer', ra: 18000, a: 20000 });
  assert.equal(ed.type, 'lookup');
  assert.deepEqual(ed.spec, { action: 'edit', q: 'almuerzo', date: '2026-11-24', amount: 18000, txType: null, changes: { amount: 20000 }, last: false });
  const cat = line({ k: 'ed', ref: 'ultimo', c: A('cat-taxi') });
  assert.equal(cat.spec.last, true);
  assert.deepEqual(cat.spec.changes, { category_id: 'cat-taxi' });
  assert.equal(line({ k: 'ed', ref: 'almuerzo' }).type, 'question', 'sin cambios pregunta qué cambiar');
  assert.equal(line({ k: 'ed', ref: 'almuerzo', a: 99999 }).type, 'invalid', 'monto inventado');
  assert.equal(line({ k: 'bo', ref: 'uber', rf: 'hoy' }).spec.action, 'delete');
});

const tx = { id: 'tx1', type: 'expense', amount: 18000, occurred_at: '2026-11-24T18:00:00Z', description: 'Almuerzo', category_id: 'cat-food',
  account_id: 'acc-efectivo', card_id: null, to_account_id: null, to_card_id: null, debt_id: null, goal_id: null, source: 'voice', items: [] };

test('el movimiento encontrado se vuelve una tarjeta de cambio o de borrado', () => {
  const ed = lookupProposal({ action: 'edit', q: 'almuerzo', date: null, amount: null, txType: null, changes: { amount: 20000 }, last: false }, [tx, { ...tx, id: 'tx2' }], b, now);
  assert.equal(ed.kind, 'edit');
  assert.equal(ed.tx.id, 'tx1');
  assert.equal(ed.alternatives.length, 1);
  assert.equal(ed.say, 'cambio almuerzo de ayer de $18.000 a $20.000');
  assert.equal(recordReply([ed], b, 'x'), 'Listo: cambio almuerzo de ayer de $18.000 a $20.000. ¿Lo cambio?');
  const del = lookupProposal({ action: 'delete', q: '', date: null, amount: null, txType: null, changes: {}, last: true }, [tx], b, now);
  assert.equal(del.kind, 'delete');
  assert.equal(recordReply([del], b, 'x'), 'Listo: borro almuerzo de $18.000 de ayer. ¿Lo borro?');
  assert.match(lookupProposal({ action: 'delete', q: 'x', changes: {}, last: false }, [], b, now), /No encontré/);
  assert.match(lookupProposal({ action: 'delete', q: '', changes: {}, last: false }, [{ ...tx, debt_id: 'd1' }], b, now), /ligado/);
  // Categoría de otro tipo no se aplica a un gasto
  assert.match(lookupProposal({ action: 'edit', changes: { category_id: 'cat-sal' } }, [tx], b, now), /ya está así/);
});

test('crear y configurar', () => {
  const pr = line({ k: 'pr', c: A('cat-food'), a: 600000 });
  assert.deepEqual(pr.proposal, { kind: 'budget', category_id: 'cat-food', period: 'monthly', amount: 600000, say: 'presupuesto de $600.000 al mes para Comida y restaurantes' });
  assert.equal(line({ k: 'ld', a: 40000 }).proposal.kind, 'daily_limit');
  assert.equal(line({ k: 'pr', pe: 'd', a: 40000 }).proposal.kind, 'daily_limit', 'presupuesto diario general = límite diario');
  const nm = line({ k: 'nm', n: 'viaje a San Andrés', a: 3000000, fe: 'junio' });
  assert.equal(nm.proposal.name, 'Viaje a San Andrés');
  assert.equal(nm.proposal.target_date, '2027-06-30');
  assert.equal(line({ k: 'nm', n: 'Moto' }).type, 'question');
  assert.equal(line({ k: 'nc', n: 'Daviplata' }).proposal.type, 'wallet');
  assert.equal(line({ k: 'nc', n: 'nequi' }).type, 'question', 'ya existe');
  assert.equal(line({ k: 'nk', n: 'Gimnasio', pa: A('cat-transp') }).proposal.parent_id, 'cat-transp');
  assert.equal(line({ k: 'nk', n: 'Taxi' }).type, 'question', 'ya existe');
  assert.deepEqual(line({ k: 'nt', n: 'Falabella', cu: 3000000, co: 15, pg: 40 }).proposal,
    { kind: 'card', name: 'Falabella', bank: null, credit_limit: 3000000, cut_day: 15, due_day: null, say: 'tarjeta Falabella con cupo de $3.000.000' });
  assert.equal(line({ k: 'cs', n: 'netflix' }).proposal.subscription_id, 'sub-net');
  assert.equal(line({ k: 'cs', n: 'disney' }).type, 'question');
  assert.deepEqual(line({ k: 'ir', v: 'reportes' }), { type: 'navigate', route: 'reportes', label: 'Reportes' });
  assert.deepEqual(line({ k: 'ir', id: A('card-visa') }), { type: 'navigate', route: 'tarjetas/card-visa', label: 'Visa' });
});

test('fechas de metas siempre en el futuro', () => {
  assert.equal(futureDate('diciembre', now), '2026-12-31');
  assert.equal(futureDate('en 6 meses', now), '2027-05-25');
  assert.equal(futureDate('el 15 de marzo', now), '2027-03-15');
  assert.equal(futureDate('2020-01-01', now), null);
  assert.equal(futureDate('', now), null);
});

test('consultas nuevas: métricas y respuestas', () => {
  const q = (o) => line({ k: 'q', ...o }).query;
  assert.equal(q({ m: 'buscar', s: 'uber' }).metric, 'search');
  assert.equal(q({ m: 'buscar' }).metric, 'spending', 'buscar sin texto es gasto');
  assert.equal(q({ m: 'categorias', per: 'mes' }).metric, 'breakdown');
  assert.equal(q({ m: 'ultimos' }).explicit, false);
  const base = { from: '2026-11-01', to: '2026-11-25', label: 'este mes', category_id: null, card_id: null, account_id: null };
  assert.equal(queryReply({ ...base, metric: 'search', search: 'uber' }, { total: 84000, count: 6, prev_total: 60000 }, b),
    'Este mes llevas $84.000 en uber, en 6 movimientos. Es 40% más que el periodo anterior.');
  assert.equal(queryReply({ ...base, metric: 'search', search: 'uber' }, { total: 0, count: 0 }, b), 'Este mes no encuentro gastos en uber.');
  assert.equal(queryReply({ ...base, metric: 'breakdown' }, { total: 1000000, prev_total: 800000, rows: [
    ['c1', 'Comida', '#f00', 'food', 420000, 300000], ['c2', 'Transporte', '#0f0', 'car', 210000, 200000], ['c3', 'Mercado', '#00f', 'cart', 150000, 150000]] }, b),
    'Este mes en lo que más gastas es Comida: $420.000, el 42%. Le sigue Transporte y luego Mercado. En total vas 25% por encima del periodo anterior. Lo que más subió fue Comida.');
  assert.equal(queryReply({ ...base, metric: 'daily' }, { today_expense: 25000, daily_limit: 40000, month_expense: 500000, day: 25 }, b),
    'Hoy llevas $25.000 de $40.000: te quedan $15.000 para hoy.');
  assert.match(queryReply({ ...base, metric: 'overview' }, { month_expense: 900000, month_income: 2000000, prev_expense: 1000000, top: ['Comida', 400000], daily_limit: 0 }, b),
    /^Este mes llevas \$900\.000 en gastos y \$2\.000\.000 en ingresos, 10% menos que el mes pasado a esta altura\. Lo que más pesa es Comida\.$/);
  assert.match(queryReply({ ...base, metric: 'recent' }, { rows: [['tx1', '2026-11-24T18:00:00Z', 'Almuerzo', 18000, 'expense']] }, b), /^Lo último: Almuerzo, ayer, gastaste \$18\.000\.$/);
});

// Pipeline con modelo y base falsos
async function turn(text, modelLines, rpc, state = null) {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    const body = modelLines.map((l) => `data: ${JSON.stringify({ choices: [{ delta: { content: JSON.stringify(l) + '\n' } }] })}\n\n`).join('') + 'data: [DONE]\n\n';
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
  };
  try {
    const events = [];
    const out = await runTurn({ text, state, built: b, apiKey: 'x', models: ['m'], now, rpc, emit: (e, d) => events.push([e, d]) });
    return { out, events, llmCalls: calls };
  } finally { globalThis.fetch = real; }
}

test('pipeline: "abre reportes" y "deshaz eso" no llaman al modelo', async () => {
  const nav = await turn('Abre reportes', [], async () => { throw new Error('no debería consultar'); });
  assert.equal(nav.llmCalls, 0);
  assert.equal(nav.out.intent, 'navigate');
  assert.deepEqual(nav.out.nav, { route: 'reportes', label: 'Reportes' });
  assert.ok(nav.events.some(([e]) => e === 'navigate'));
  const rpcCalls = [];
  const undo = await turn('Deshaz eso', [], async (fn, args) => { rpcCalls.push([fn, args]); return { rows: [tx] }; });
  assert.equal(undo.llmCalls, 0);
  assert.equal(rpcCalls[0][0], 'ai_lookup');
  assert.equal(rpcCalls[0][1].p_kind, 'find');
  assert.equal(undo.out.proposals[0].kind, 'delete');
  assert.equal(undo.out.intent, 'delete_transaction');
});

test('pipeline: corregir busca el movimiento y propone el cambio', async () => {
  const r = await turn('El almuerzo de ayer fue 20 mil, no 18', [{ k: 'ed', ref: 'almuerzo', rf: 'ayer', ra: 18000, a: 20000 }],
    async (fn, args) => { assert.equal(args.p_args.q, 'almuerzo'); assert.equal(args.p_args.date, '2026-11-24'); return { rows: [tx] }; });
  assert.equal(r.out.proposals.length, 1);
  assert.equal(r.out.proposals[0].kind, 'edit');
  assert.deepEqual(r.out.proposals[0].changes, { amount: 20000 });
  assert.equal(r.out.question, null);
  const none = await turn('borra el uber de hoy', [{ k: 'bo', ref: 'uber', rf: 'hoy' }], async () => ({ rows: [] }));
  assert.match(none.out.question, /No encontré/);
});

test('pipeline: consulta nueva usa ai_lookup y manda los datos para la tarjeta', async () => {
  const r = await turn('¿En qué gasto más?', [{ k: 'q', m: 'categorias' }], async (fn, args) => {
    assert.equal(fn, 'ai_lookup');
    assert.equal(args.p_kind, 'breakdown');
    return { total: 100000, prev_total: 0, rows: [['c1', 'Comida', '#f00', 'food', 60000, 0]] };
  });
  const ans = r.events.find(([e]) => e === 'answer')?.[1];
  assert.equal(ans.metric, 'breakdown');
  assert.equal(ans.data.rows.length, 1);
  assert.match(r.out.reply, /Comida/);
});

test('preguntas frecuentes sin modelo (cero tokens)', async () => {
  const { quickQuery } = await import('../../supabase/functions/_shared/brain.ts');
  const m = (t) => quickQuery(t, now)?.metric ?? null;
  assert.equal(m('¿Cuánto puedo gastar hoy?'), 'daily');
  assert.equal(m('Lukas, ¿cómo voy?'), 'overview');
  assert.equal(m('¿En qué gasto más?'), 'breakdown');
  assert.equal(quickQuery('¿En qué gasté más el mes pasado?', now).from, '2026-10-01');
  assert.equal(m('¿Cuál fue mi último gasto?'), 'recent');
  assert.equal(quickQuery('¿Cuál fue mi último gasto?', now).txType, 'expense');
  assert.equal(m('¿Cómo voy a cerrar el mes?'), 'projection');
  assert.equal(quickQuery('¿Cuánto llevo esta semana?', now).label, 'esta semana');
  assert.equal(m('¿Cuánto tengo?'), 'balance');
  assert.equal(m('¿Cuánto gasté en Uber?'), null, 'con parámetros va al modelo');
  assert.equal(m('Almorcé por 18 lucas'), null);
  const r = await turn('¿Cómo voy?', [], async (fn, args) => { assert.equal(args.p_kind, 'overview'); return { month_expense: 1000, month_income: 0 }; });
  assert.equal(r.llmCalls, 0);
  assert.equal(r.out.intent, 'query');
});

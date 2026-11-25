// Transferencias entre cuentas propias: lectura en código de origen/destino y validación de la línea "tr".
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildContext, completeTransfer, recordReply, transferHint, validateLine } from '../../supabase/functions/_shared/brain.ts';

const raw = {
  name: 'Prueba', def: 'acc-efectivo',
  cats: [['cat-food', 'Comida y restaurantes', 'expense', null, 'food'], ['cat-other', 'Otros gastos', 'expense', null, 'other_expense'],
    ['cat-oi', 'Otros ingresos', 'income', null, 'other_income']],
  accs: [['acc-efectivo', 'Efectivo', 'cash'], ['acc-nequi', 'Nequi', 'wallet'], ['acc-bancol', 'Bancolombia', 'bank'], ['acc-davi', 'Ahorros Davivienda', 'savings']],
  cards: [['card-visa', 'Visa', 'Bancolombia', 'visa', '4512', null], ['card-master', 'Mastercard', 'Banco de Bogotá', 'mastercard', '8830', 'Mercado']],
  debts: [], subs: [], goals: [], hints: [],
};
const b = buildContext(raw, 'v1');
const name = (id) => b.accounts.find((a) => a.id === id)?.name ?? null;
const hint = (t) => { const h = transferHint(t, b); return h && { from: name(h.from), to: name(h.to) }; };

test('lee origen y destino de transferencias entre cuentas propias', () => {
  assert.deepEqual(hint('Hice una transferencia interna de $500000 de Bancolombia a Nequi'), { from: 'Bancolombia', to: 'Nequi' });
  assert.deepEqual(hint('pasé $200000 de mi cuenta de Bancolombia a la de Davivienda'), { from: 'Bancolombia', to: 'Ahorros Davivienda' });
  assert.deepEqual(hint('moví $1000000 desde Davivienda para Bancolombia'), { from: 'Ahorros Davivienda', to: 'Bancolombia' });
  assert.deepEqual(hint('transferí $300000 a Nequi desde Bancolombia'), { from: 'Bancolombia', to: 'Nequi' });
  assert.deepEqual(hint('recargué Nequi desde Bancolombia con $50000'), { from: 'Bancolombia', to: 'Nequi' });
  assert.deepEqual(hint('pasé $80000 a Nequi'), { from: null, to: 'Nequi' });
});

test('retiros y consignaciones usan la cuenta de efectivo', () => {
  assert.deepEqual(hint('saqué $200000 del cajero de Bancolombia'), { from: 'Bancolombia', to: 'Efectivo' });
  assert.deepEqual(hint('saqué $100000 de Nequi'), { from: 'Nequi', to: 'Efectivo' });
  assert.deepEqual(hint('consigné $50000 en Bancolombia'), { from: 'Efectivo', to: 'Bancolombia' });
});

test('no confunde gastos, ingresos ni pagos de tarjeta con transferencias', () => {
  assert.equal(transferHint('Pagué $500000 de la Visa desde Bancolombia', b), null);
  assert.equal(transferHint('Le pasé $300000 a la tarjeta desde Nequi', b), null);
  assert.equal(transferHint('Transferí $300000 a la Mastercard', b), null);
  assert.equal(transferHint('pasé $100000 a la de Mercado', b), null, 'apodo de tarjeta');
  assert.equal(transferHint('me transfirieron $200000 a Nequi', b), null);
  assert.equal(transferHint('me hicieron una transferencia de $90000 a Bancolombia', b), null);
  assert.equal(transferHint('le transferí $50000 a mi mamá por Nequi', b), null);
  assert.equal(transferHint('mandé $50000 al Nequi de mi hermano', b), null);
  assert.equal(transferHint('pasé a almorzar y pagué $20000 en efectivo', b), null);
  assert.equal(transferHint('almorcé por $18000 con Nequi', b), null);
});

const opts = { now: new Date('2026-11-25T15:00:00Z'), said: [500000], strictAmounts: true };
const ok = (a) => opts.said.includes(a);

test('la línea "tr" se vuelve una propuesta de transferencia', () => {
  const a = (id) => b.toAlias[id];
  const r = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('acc-nequi'), a: 500000 }), b, opts, ok);
  assert.equal(r.type, 'proposal');
  assert.equal(r.proposal.kind, 'transfer');
  assert.equal(r.proposal.account_id, 'acc-bancol');
  assert.equal(r.proposal.to_account_id, 'acc-nequi');
  assert.equal(r.proposal.description, 'Transferencia a Nequi');
  assert.match(recordReply([r.proposal], b, 'x'), /de Bancolombia a Nequi\. No cuenta como gasto ni ingreso/);

  // Sin destino, la pista leída en código lo completa
  const h = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), a: 500000 }), b, { ...opts, transfer: { from: 'acc-bancol', to: 'acc-davi' } }, ok);
  assert.equal(h.proposal.to_account_id, 'acc-davi');

  // Destino tarjeta → pago de tarjeta
  const tc = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('card-visa'), a: 500000 }), b, opts, ok);
  assert.equal(tc.proposal.kind, 'card_payment');

  // Retiro y consignación con descripción natural
  const ret = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('acc-efectivo'), a: 500000 }), b, opts, ok);
  assert.equal(ret.proposal.description, 'Retiro de efectivo');
  const con = validateLine(JSON.stringify({ k: 'tr', p: a('acc-efectivo'), to: a('acc-bancol'), a: 500000 }), b, opts, ok);
  assert.equal(con.proposal.description, 'Consignación en Bancolombia');
});

test('pregunta lo que falta en vez de inventarlo', () => {
  const a = (id) => b.toAlias[id];
  const noAmount = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('acc-nequi') }), b, opts, ok);
  assert.equal(noAmount.type, 'question');
  assert.equal(noAmount.text, '¿Cuánto pasaste de Bancolombia a Nequi?');
  const noTo = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), a: 500000 }), b, opts, ok);
  assert.equal(noTo.type, 'question');
  assert.match(noTo.text, /A cuál cuenta/);
  const same = validateLine(JSON.stringify({ k: 'tr', p: a('acc-nequi'), to: a('acc-nequi'), a: 500000 }), b, opts, ok);
  assert.equal(same.type, 'question');
  const invented = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('acc-nequi'), a: 700000 }), b, opts, ok);
  assert.equal(invented.type, 'invalid');
  // Solo el destino: sale de la cuenta por defecto
  assert.deepEqual(completeTransfer(b, null, 'acc-nequi'), { from: 'acc-efectivo', to: 'acc-nequi' });
  const one = buildContext({ ...raw, accs: [raw.accs[0]] }, 'v2');
  assert.match(completeTransfer(one, null, null), /al menos dos/);
});

test('con otros registros, la transferencia se lista aparte (no se suma a los gastos)', () => {
  const a = (id) => b.toAlias[id];
  const o = { ...opts, said: [500000, 18000] };
  const t = validateLine(JSON.stringify({ k: 'tr', p: a('acc-bancol'), to: a('acc-nequi'), a: 500000 }), b, o, (x) => o.said.includes(x)).proposal;
  const g = validateLine(JSON.stringify({ k: 'g', a: 18000, d: 'Almuerzo', c: a('cat-food') }), b, o, (x) => o.said.includes(x)).proposal;
  const reply = recordReply([t, g], b, 'x');
  assert.equal(reply, 'Son dos movimientos: 500 mil de Bancolombia a Nequi y 18 mil en comida y restaurantes. ¿Los guardo así?');
});

test('el pipeline corrige en código un pago de tarjeta que era una transferencia entre cuentas', async () => {
  const { runTurn } = await import('../../supabase/functions/_shared/pipeline.ts');
  const realFetch = globalThis.fetch;
  // Modelo falso que responde, como antes, con un pago de tarjeta
  const line = JSON.stringify({ k: 'tc', t: b.toAlias['card-visa'], p: b.toAlias['acc-bancol'], a: 500000 });
  globalThis.fetch = async () => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: line + '\n' } }] })}\n\ndata: [DONE]\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
  try {
    const events = [];
    const out = await runTurn({ text: 'Hice una transferencia interna de 500 mil de Bancolombia a Nequi', built: b, apiKey: 'x', models: ['m'], rpc: async () => null, emit: (e, d) => events.push([e, d]) });
    assert.equal(out.proposals.length, 1);
    assert.equal(out.proposals[0].kind, 'transfer');
    assert.equal(out.proposals[0].account_id, 'acc-bancol');
    assert.equal(out.proposals[0].to_account_id, 'acc-nequi');
    assert.ok(events.some(([e]) => e === 'replace'));
    const st = JSON.parse(out.state);
    assert.deepEqual(st.l, [JSON.stringify({ k: 'tr', p: b.toAlias['acc-bancol'], to: b.toAlias['acc-nequi'], a: 500000 })]);
  } finally { globalThis.fetch = realFetch; }
});

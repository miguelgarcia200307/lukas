// Tarjetas de acción del asistente 2.0: corregir y borrar movimientos, crear y configurar (presupuestos, metas, cuentas,
// categorías, tarjetas, límite diario) y cancelar suscripciones. Todas se confirman antes de tocar nada y se pueden deshacer.
import { html } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { money, number, PALETTE } from '../utils/format.js';
import { todayISO, dayLabel } from '../utils/dates.js';
import { state, categoryById, accountById, cardById } from '../state.js';
import { catIcon } from '../ui/common.js';
import { updateTransaction, deleteTransactions, restoreTransactions } from '../api/transactions.js';
import { saveBudget, deleteBudget } from '../api/budgets.js';
import { createGoal, deleteGoal } from '../api/goals.js';
import { createAccount, deleteAccount } from '../api/accounts.js';
import { createCategory, updateCategory } from '../api/categories.js';
import { createCard, deleteCard } from '../api/cards.js';
import { updateSubscription } from '../api/subscriptions.js';
import { updateProfile } from '../api/profile.js';
import { learnCategoryHints } from '../api/ai.js';

export const ACTION_KINDS = new Set(['edit', 'delete', 'budget', 'goal', 'account', 'category', 'card', 'cancel_subscription', 'daily_limit']);
/** Campos de plata que se escriben con separador de miles */
export const MONEY_FIELDS = new Set(['amount', 'interest', 'target_amount', 'initial_balance', 'credit_limit', 'ch.amount']);

const PERIODS = [['monthly', 'Al mes'], ['weekly', 'A la semana'], ['daily', 'Al día']];
const ACC_TYPES = [['bank', 'Banco'], ['wallet', 'Billetera (Nequi, Daviplata)'], ['savings', 'Ahorros'], ['cash', 'Efectivo'], ['other', 'Otra']];
const top = (p, label, ico, tone = 'accent') => html`<div class="p-top"><span class="tag ${tone}">${icon(ico, { size: 12, stroke: 2.4 })}${label}</span>
  <button class="icon-btn p-discard" data-act="discard" aria-label="Descartar">${icon('x', { size: 18 })}</button></div>`;
const moneyInput = (f, v, label) => html`<label class="p-amount"><span class="cur">$</span><input data-f="${f}" value="${number(v)}" style="width:${number(v).length + 0.6}ch" inputmode="numeric" aria-label="${label}" autocomplete="off"></label>`;
const options = (list, sel) => list.map(([v, l]) => html`<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`);
const payName = (t) => (t.card_id ? cardById(t.card_id)?.name : accountById(t.account_id)?.name) ?? '—';

/** El movimiento guardado que se va a cambiar o borrar */
function txBox(t, { strike = false } = {}) {
  const cat = categoryById(t.category_id);
  const visual = t.type === 'transfer' ? { icon: 'swap', color: '#6F6F69' } : cat;
  return html`<div class="p-tx ${strike ? 'strike' : ''}">${catIcon(visual)}
    <div class="grow"><div class="p-tx-t ellipsis">${t.description || cat?.name || 'Movimiento'}</div>
      <div class="p-tx-s ellipsis">${[dayLabel(t.occurred_at), cat?.name, payName(t)].filter(Boolean).join(' · ')}</div></div>
    <b class="num ${t.type === 'income' ? 'in' : ''}">${t.type === 'income' ? '+' : ''}${money(t.amount)}</b></div>`;
}
/** "¿Era otro?": los demás movimientos que coincidían */
const alts = (p) => (p.alternatives?.length ? html`<div class="p-alts"><span class="eyebrow">¿Era otro?</span>
  <div class="chips">${p.alternatives.map((t, k) => html`<button class="chip" data-act="alt" data-k="${k}">${t.description || 'Movimiento'} · ${money(t.amount)} · ${dayLabel(t.occurred_at)}</button>`)}</div></div>` : '');

function editCard(p, i) {
  const t = p.tx, ch = p.changes ?? {};
  const rows = [];
  if ('amount' in ch) rows.push(html`<li><span class="p-diff-k">Monto</span><s>${money(t.amount)}</s>${icon('arrow-right', { size: 14 })}
    <label class="p-diff-in"><span>$</span><input data-f="ch.amount" value="${number(ch.amount)}" inputmode="numeric" aria-label="Nuevo monto"></label></li>`);
  if ('category_id' in ch) rows.push(html`<li><span class="p-diff-k">Categoría</span><s>${categoryById(t.category_id)?.name ?? '—'}</s>${icon('arrow-right', { size: 14 })}
    <button class="chip selected" data-act="ch-cat">${categoryById(ch.category_id)?.name ?? 'Elegir'}${icon('chevron-down', { size: 14 })}</button></li>`);
  if ('description' in ch) rows.push(html`<li><span class="p-diff-k">Nombre</span><s>${t.description}</s>${icon('arrow-right', { size: 14 })}
    <input class="p-diff-text" data-f="ch.description" value="${ch.description}" maxlength="120" aria-label="Nuevo nombre"></li>`);
  if ('account_id' in ch || 'card_id' in ch) rows.push(html`<li><span class="p-diff-k">Pagado con</span><s>${payName(t)}</s>${icon('arrow-right', { size: 14 })}
    <b>${payName({ account_id: ch.account_id, card_id: ch.card_id })}</b></li>`);
  if ('occurred_at' in ch) rows.push(html`<li><span class="p-diff-k">Fecha</span><s>${dayLabel(t.occurred_at)}</s>${icon('arrow-right', { size: 14 })}<b>${dayLabel(ch.occurred_at)}</b></li>`);
  if ('type' in ch) rows.push(html`<li><span class="p-diff-k">Tipo</span><s>${t.type === 'income' ? 'Ingreso' : 'Gasto'}</s>${icon('arrow-right', { size: 14 })}<b>${ch.type === 'income' ? 'Ingreso' : 'Gasto'}</b></li>`);
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Corregir movimiento', 'edit')}${txBox(t)}<ul class="p-diff">${rows}</ul>${alts(p)}</article>`;
}
function deleteTxCard(p, i) {
  return html`<article class="proposal action danger" data-i="${i}" style="--i:${i}">
    ${top(p, 'Borrar movimiento', 'trash', 'danger')}${txBox(p.tx, { strike: true })}
    <p class="p-note">${icon('undo', { size: 14 })}Podrás deshacerlo justo después de borrarlo.</p>${alts(p)}</article>`;
}
function budgetCard(p, i) {
  const cats = state.categories.filter((c) => c.kind === 'expense' && !c.archived && !c.parent_id);
  const current = existingBudget(p);
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Presupuesto', 'target')}${moneyInput('amount', p.amount, 'Monto del presupuesto')}
    <div class="p-grid two">
      <label class="field"><span class="label">Para</span><select class="input" data-f="category_id">
        <option value="" ${!p.category_id ? 'selected' : ''}>Todos mis gastos</option>${options(cats.map((c) => [c.id, c.name]), p.category_id)}</select></label>
      <label class="field"><span class="label">Periodo</span><select class="input" data-f="period">${options(PERIODS, p.period)}</select></label>
    </div>
    ${current ? html`<p class="p-note">${icon('info', { size: 14 })}Reemplaza tu presupuesto actual de ${money(current.amount)}.</p>` : ''}</article>`;
}
function newGoalCard(p, i) {
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Nueva meta de ahorro', 'target', 'ok')}${moneyInput('target_amount', p.target_amount, 'Meta')}
    <input class="p-desc" data-f="name" value="${p.name}" aria-label="Nombre de la meta" maxlength="60">
    <div class="p-meta"><label class="chip p-date">${icon('calendar', { size: 15 })}<input type="date" data-f="target_date" value="${p.target_date ?? ''}" min="${todayISO()}" aria-label="Fecha límite (opcional)"></label></div></article>`;
}
function accountCard(p, i) {
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Nueva cuenta', 'wallet')}
    <input class="p-desc big" data-f="name" value="${p.name}" aria-label="Nombre de la cuenta" maxlength="60">
    <div class="p-grid two">
      <label class="field"><span class="label">Tipo</span><select class="input" data-f="type">${options(ACC_TYPES, p.type)}</select></label>
      <label class="field"><span class="label">Saldo actual</span><input class="input" data-f="initial_balance" inputmode="numeric" value="${p.initial_balance ? number(p.initial_balance) : ''}" placeholder="$ 0"></label>
    </div></article>`;
}
function categoryCard(p, i) {
  const parents = state.categories.filter((c) => c.kind === p.cat_kind && !c.archived && !c.parent_id);
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Nueva categoría', 'tag')}
    <input class="p-desc big" data-f="name" value="${p.name}" aria-label="Nombre de la categoría" maxlength="60">
    <div class="p-grid two">
      <label class="field"><span class="label">Tipo</span><select class="input" data-f="cat_kind">${options([['expense', 'Gasto'], ['income', 'Ingreso']], p.cat_kind)}</select></label>
      <label class="field"><span class="label">Dentro de</span><select class="input" data-f="parent_id"><option value="">Ninguna (principal)</option>${options(parents.map((c) => [c.id, c.name]), p.parent_id)}</select></label>
    </div></article>`;
}
function newCardCard(p, i) {
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Nueva tarjeta de crédito', 'card')}
    <input class="p-desc big" data-f="name" value="${p.name}" aria-label="Nombre de la tarjeta" maxlength="60">
    <div class="p-grid two">
      <label class="field"><span class="label">Banco</span><input class="input" data-f="bank" value="${p.bank ?? ''}" maxlength="40" placeholder="Opcional"></label>
      <label class="field"><span class="label">Cupo</span><input class="input" data-f="credit_limit" inputmode="numeric" value="${p.credit_limit ? number(p.credit_limit) : ''}" placeholder="$ 0"></label>
      <label class="field"><span class="label">Día de corte</span><input class="input" data-f="cut_day" inputmode="numeric" value="${p.cut_day ?? ''}" placeholder="1–31"></label>
      <label class="field"><span class="label">Día de pago</span><input class="input" data-f="due_day" inputmode="numeric" value="${p.due_day ?? ''}" placeholder="1–31"></label>
    </div></article>`;
}
function cancelSubCard(p, i) {
  return html`<article class="proposal action danger" data-i="${i}" style="--i:${i}">
    ${top(p, 'Cancelar suscripción', 'repeat', 'danger')}
    <div class="p-tx">${catIcon({ icon: 'repeat', color: '#6F6F69' })}<div class="grow"><div class="p-tx-t">${p.name}</div><div class="p-tx-s">Se cobra ${money(p.amount)}</div></div></div>
    <p class="p-note">${icon('info', { size: 14 })}Deja de cobrarse y de contarse en tus pagos del mes.</p></article>`;
}
function dailyLimitCard(p, i) {
  const prev = Number(state.profile?.daily_limit) || 0;
  return html`<article class="proposal action" data-i="${i}" style="--i:${i}">
    ${top(p, 'Límite diario', 'clock')}${moneyInput('amount', p.amount, 'Límite diario')}
    <p class="p-note">${icon('info', { size: 14 })}${prev ? `Antes era ${money(prev)}. ` : ''}Es lo que ves en el anillo de Inicio.</p></article>`;
}

export const ACTION_RENDER = {
  edit: editCard, delete: deleteTxCard, budget: budgetCard, goal: newGoalCard, account: accountCard, category: categoryCard,
  card: newCardCard, cancel_subscription: cancelSubCard, daily_limit: dailyLimitCard,
};

function existingBudget(p) {
  return (state.budgets ?? []).find((b) => (b.category_id ?? null) === (p.category_id || null) && b.period === p.period) ?? null;
}

/** Monto que muestra la tarjeta guardada y el resumen (solo las que mueven plata cuentan en el total) */
export const actionAmount = (p) => (p.kind === 'edit' ? (p.changes?.amount ?? p.tx?.amount) : p.kind === 'delete' ? p.tx?.amount
  : p.kind === 'goal' ? p.target_amount : p.kind === 'account' ? p.initial_balance : p.kind === 'card' ? p.credit_limit : p.amount) || 0;
export const actionLabel = (p) => ({
  edit: `Corregido · ${p.tx?.description ?? ''}`, delete: `Borrado · ${p.tx?.description ?? ''}`, budget: `Presupuesto · ${categoryById(p.category_id)?.name ?? 'Todos mis gastos'}`,
  goal: `Meta · ${p.name}`, account: `Cuenta · ${p.name}`, category: `Categoría · ${p.name}`, card: `Tarjeta · ${p.name}`,
  cancel_subscription: `Cancelada · ${p.name}`, daily_limit: 'Límite diario',
})[p.kind] ?? '';

/** Campo editado en una tarjeta de acción → valor (null si no es de estas tarjetas) */
export function actionInput(p, f, value, parseAmount) {
  if (f === 'ch.amount') { p.changes = { ...p.changes, amount: parseAmount(value) }; return true; }
  if (f === 'ch.description') { p.changes = { ...p.changes, description: value }; return true; }
  if (['cut_day', 'due_day'].includes(f)) { const n = Number(String(value).replace(/\D/g, '')); p[f] = n >= 1 && n <= 31 ? n : null; return true; }
  if (['target_amount', 'initial_balance', 'credit_limit'].includes(f)) { p[f] = parseAmount(value); return true; }
  return false;
}

export function validateAction(p) {
  switch (p.kind) {
    case 'edit': if (!p.tx?.id) return 'No encontré el movimiento'; if ('amount' in (p.changes ?? {}) && !(p.changes.amount > 0)) return 'Escribe el nuevo monto'; return null;
    case 'delete': return p.tx?.id ? null : 'No encontré el movimiento';
    case 'budget': case 'daily_limit': return p.amount > 0 ? null : 'Escribe el monto';
    case 'goal': return !p.name?.trim() ? 'Ponle nombre a la meta' : p.target_amount > 0 ? null : '¿Cuánto quieres ahorrar?';
    case 'account': return p.name?.trim() ? null : 'Ponle nombre a la cuenta';
    case 'category': return p.name?.trim() ? null : 'Ponle nombre a la categoría';
    case 'card': return !p.name?.trim() ? 'Ponle nombre a la tarjeta' : p.cut_day && p.due_day ? null : 'Escribe el día de corte y el de pago';
    case 'cancel_subscription': return p.subscription_id ? null : 'No encontré la suscripción';
    default: return null;
  }
}

const brandOf = (name) => (/master/i.test(name) ? 'mastercard' : /amex|american/i.test(name) ? 'amex' : /diners/i.test(name) ? 'diners' : /visa/i.test(name) ? 'visa' : 'other');

/** Ejecuta la acción y devuelve cómo deshacerla */
export async function saveAction(p) {
  switch (p.kind) {
    case 'edit': {
      const ch = { ...p.changes };
      const before = Object.fromEntries(Object.keys(ch).map((k) => [k, p.tx[k] ?? null]));
      if (ch.description != null) ch.description = String(ch.description).trim() || p.tx.description;
      await updateTransaction(p.tx.id, ch);
      // Corregir la categoría también le enseña a Lukas
      if (ch.category_id) learnCategoryHints([{ text: p.tx.description ?? '', category_id: ch.category_id }]);
      return () => updateTransaction(p.tx.id, before);
    }
    case 'delete': {
      await deleteTransactions([p.tx.id]);
      return () => restoreTransactions([{ ...p.tx, transaction_items: p.tx.items ?? [] }]);
    }
    case 'budget': {
      const prev = existingBudget(p);
      const row = await saveBudget({ id: prev?.id, category_id: p.category_id || null, period: p.period, amount: p.amount });
      return prev ? () => saveBudget({ id: prev.id, category_id: prev.category_id, period: prev.period, amount: prev.amount }) : row?.id ? () => deleteBudget(row.id) : null;
    }
    case 'goal': {
      const row = await createGoal({ name: p.name.trim(), target_amount: p.target_amount, target_date: p.target_date || null });
      return () => deleteGoal(row.id);
    }
    case 'account': {
      const row = await createAccount({ name: p.name.trim(), type: p.type || 'bank', initial_balance: p.initial_balance || 0, sort_order: state.accounts.length });
      return () => deleteAccount(row.id);
    }
    case 'category': {
      const parent = categoryById(p.parent_id);
      const row = await createCategory({ name: p.name.trim(), kind: p.cat_kind, parent_id: p.parent_id || null, icon: parent?.icon ?? 'tag',
        color: parent?.color ?? PALETTE[state.categories.length % PALETTE.length], sort_order: state.categories.length });
      return () => updateCategory(row.id, { archived: true });
    }
    case 'card': {
      const row = await createCard({ name: p.name.trim(), bank: p.bank?.trim() || null, brand: brandOf(`${p.name} ${p.bank ?? ''}`), credit_limit: p.credit_limit || 0,
        cut_day: p.cut_day, due_day: p.due_day });
      return () => deleteCard(row.id);
    }
    case 'cancel_subscription': {
      await updateSubscription(p.subscription_id, { active: false });
      return () => updateSubscription(p.subscription_id, { active: true });
    }
    case 'daily_limit': {
      const prev = Number(state.profile?.daily_limit) || 0;
      await updateProfile({ daily_limit: p.amount });
      return () => updateProfile({ daily_limit: prev });
    }
  }
  return null;
}

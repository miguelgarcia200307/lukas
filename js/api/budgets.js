import { from, rpc, unwrap } from './base.js';
import { refresh } from './catalog.js';

export const budgetStatus = () => rpc('budget_status');

export async function saveBudget({ id, category_id, period, amount, alert_thresholds = [80, 100] }) {
  const row = { category_id: category_id || null, period, amount, alert_thresholds };
  const saved = id ? unwrap(await from('budgets').update(row).eq('id', id).select().single())
    : unwrap(await from('budgets').insert(row).select().single());
  refresh('budgets'); // en segundo plano: actualiza la pantalla sin retener el botón
  return saved; // la fila guardada (el asistente la usa para poder deshacer)
}

export async function deleteBudget(id) {
  unwrap(await from('budgets').delete().eq('id', id));
  refresh('budgets'); // en segundo plano: actualiza la pantalla sin retener el botón
}

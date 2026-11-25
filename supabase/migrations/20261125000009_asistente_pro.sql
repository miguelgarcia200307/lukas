-- Lukas · asistente 2.0: consultas avanzadas y localizador de movimientos para editar/borrar por voz.
-- Solo lectura (security invoker: respeta RLS). Lo usa la función ai-assistant; los datos van a plantillas y tarjetas
-- en el cliente, sin segunda llamada al modelo.

-- Texto comparable: minúsculas y sin tildes
create or replace function public.ai_fold(p text) returns text
language sql immutable as $$
  select translate(lower(coalesce(p, '')), 'áéíóúüñ', 'aeiouun')
$$;

create or replace function public.ai_lookup(p_kind text, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security invoker set search_path = public as $$
declare
  a jsonb := coalesce(p_args, '{}'::jsonb);
  v_today date := public.bogota_today();
  v_month date := date_trunc('month', public.bogota_today())::date;
  v_from date := nullif(a->>'from', '')::date;
  v_to date := least(coalesce(nullif(a->>'to', '')::date, public.bogota_today()), public.bogota_today());
  v_len int;
  v_type text := nullif(a->>'type', '');
  v_cat uuid := nullif(a->>'category', '')::uuid;
  v_acc uuid := nullif(a->>'account', '')::uuid;
  v_card uuid := nullif(a->>'card', '')::uuid;
  v_amount bigint := nullif(a->>'amount', '')::bigint;
  v_date date := nullif(a->>'date', '')::date;
  v_limit int := least(greatest(coalesce(nullif(a->>'limit', '')::int, 6), 1), 20);
  v_tokens text[];
  v_res jsonb;
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  v_tokens := array(
    select distinct w from regexp_split_to_table(public.ai_fold(a->>'q'), '[^a-z0-9]+') w
    where length(w) >= 3 and w not in ('que', 'del', 'los', 'las', 'una', 'uno', 'con', 'por', 'para', 'gasto', 'gastos',
      'gaste', 'compra', 'compre', 'pague', 'pago', 'movimiento', 'registro', 'ultimo', 'ultima', 'este', 'esta', 'ese', 'esa', 'mes', 'hoy', 'ayer'));

  -- ── Buscar: "¿cuánto gasté en Uber?" (total del periodo, el anterior y los últimos movimientos que coinciden)
  if p_kind = 'search' then
    v_from := coalesce(v_from, v_month);
    if v_to < v_from then v_to := v_from; end if;
    v_len := v_to - v_from + 1;
    with base as (
      select t.id, t.type, t.amount, t.occurred_at, t.description, c.name as cat, coalesce(c.color, '#8A8A84') as color, coalesce(c.icon, 'tag') as icon,
        (t.occurred_at at time zone 'America/Bogota')::date as d,
        public.ai_fold(concat_ws(' ', t.description, c.name, pc.name, ac.name, cc.name,
          (select string_agg(i.name, ' ') from transaction_items i where i.transaction_id = t.id))) as hay
      from transactions t
      left join categories c on c.id = t.category_id left join categories pc on pc.id = c.parent_id
      left join accounts ac on ac.id = t.account_id left join credit_cards cc on cc.id = t.card_id
      where t.type = coalesce(v_type, 'expense')
        and t.occurred_at >= ((v_from - v_len)::timestamp at time zone 'America/Bogota')
        and t.occurred_at < ((v_to + 1)::timestamp at time zone 'America/Bogota')
        and (v_cat is null or t.category_id = v_cat or c.parent_id = v_cat)
        and (v_acc is null or t.account_id = v_acc) and (v_card is null or t.card_id = v_card)
    ), scored as (
      select b.*, (select count(*) from unnest(v_tokens) k where b.hay like '%' || k || '%') as score from base b
    ), best as (
      -- solo lo que coincide con más palabras de la búsqueda ("comida del perro" no trae toda la comida)
      select * from scored where cardinality(v_tokens) = 0
        or (score > 0 and score = (select max(score) from scored))
    )
    select jsonb_build_object(
      'total', coalesce(sum(amount) filter (where d >= v_from), 0),
      'count', count(*) filter (where d >= v_from),
      'prev_total', coalesce(sum(amount) filter (where d < v_from), 0),
      'rows', coalesce((select jsonb_agg(jsonb_build_array(x.id, x.occurred_at, x.description, x.amount, x.type, x.cat, x.color, x.icon) order by x.occurred_at desc)
        from (select * from best where d >= v_from order by occurred_at desc limit v_limit) x), '[]'::jsonb))
    into v_res from best;

  -- ── Últimos movimientos (con filtros opcionales)
  elsif p_kind = 'recent' then
    v_from := coalesce(v_from, v_today - 365);
    select jsonb_build_object('rows', coalesce(jsonb_agg(jsonb_build_array(x.id, x.occurred_at, x.description, x.amount, x.type, x.cat, x.color, x.icon) order by x.occurred_at desc), '[]'::jsonb))
    into v_res from (
      select t.id, t.occurred_at, t.description, t.amount, t.type, c.name as cat, coalesce(c.color, '#8A8A84') as color, coalesce(c.icon, 'tag') as icon
      from transactions t left join categories c on c.id = t.category_id
      where (v_type is null or t.type = v_type)
        and t.occurred_at >= (v_from::timestamp at time zone 'America/Bogota')
        and t.occurred_at < ((v_to + 1)::timestamp at time zone 'America/Bogota')
        and (v_cat is null or t.category_id = v_cat or c.parent_id = v_cat)
        and (v_acc is null or t.account_id = v_acc or t.to_account_id = v_acc) and (v_card is null or t.card_id = v_card or t.to_card_id = v_card)
      order by t.occurred_at desc, t.created_at desc limit v_limit) x;

  -- ── Desglose por categoría con el periodo anterior: "¿en qué gasto más?", "compara con el mes pasado"
  elsif p_kind = 'breakdown' then
    v_from := coalesce(v_from, v_month);
    if v_to < v_from then v_to := v_from; end if;
    v_len := v_to - v_from + 1;
    with tx as (
      select t.amount, coalesce(c.parent_id, c.id) as top_cat, (t.occurred_at at time zone 'America/Bogota')::date as d
      from transactions t left join categories c on c.id = t.category_id
      where t.type = coalesce(v_type, 'expense')
        and t.occurred_at >= ((v_from - v_len)::timestamp at time zone 'America/Bogota')
        and t.occurred_at < ((v_to + 1)::timestamp at time zone 'America/Bogota')
    )
    select jsonb_build_object(
      'total', coalesce(sum(amount) filter (where d >= v_from), 0),
      'prev_total', coalesce(sum(amount) filter (where d < v_from), 0),
      'count', count(*) filter (where d >= v_from),
      'rows', coalesce((select jsonb_agg(jsonb_build_array(x.id, x.name, x.color, x.icon, x.total, x.prev) order by x.total desc) from (
          select c.id, coalesce(c.name, 'Sin categoría') as name, coalesce(c.color, '#8A8A84') as color, coalesce(c.icon, 'tag') as icon,
            coalesce(sum(tx.amount) filter (where tx.d >= v_from), 0) as total, coalesce(sum(tx.amount) filter (where tx.d < v_from), 0) as prev
          from tx left join categories c on c.id = tx.top_cat group by c.id, c.name, c.color, c.icon
          having coalesce(sum(tx.amount) filter (where tx.d >= v_from), 0) > 0 order by 5 desc limit 8) x), '[]'::jsonb))
    into v_res from tx;

  -- ── Hoy: cuánto llevo, cuánto me queda y a qué ritmo voy en el mes
  elsif p_kind = 'daily' then
    select jsonb_build_object(
      'today_expense', coalesce(sum(t.amount) filter (where t.type = 'expense' and (t.occurred_at at time zone 'America/Bogota')::date = v_today), 0),
      'month_expense', coalesce(sum(t.amount) filter (where t.type = 'expense'), 0),
      'month_income', coalesce(sum(t.amount) filter (where t.type = 'income'), 0),
      'daily_limit', coalesce((select daily_limit from profiles where user_id = auth.uid()), 0),
      'day', extract(day from v_today)::int,
      'days_in_month', extract(day from (v_month + interval '1 month - 1 day'))::int)
    into v_res from transactions t
    where t.occurred_at >= (v_month::timestamp at time zone 'America/Bogota') and t.type in ('expense', 'income');

  -- ── Resumen: "¿cómo voy?"
  elsif p_kind = 'overview' then
    select jsonb_build_object(
      'month_expense', coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at >= (v_month::timestamp at time zone 'America/Bogota')), 0),
      'month_income', coalesce(sum(t.amount) filter (where t.type = 'income' and t.occurred_at >= (v_month::timestamp at time zone 'America/Bogota')), 0),
      -- el mes pasado hasta el mismo día (comparación justa)
      'prev_expense', coalesce(sum(t.amount) filter (where t.type = 'expense' and t.occurred_at < (v_month::timestamp at time zone 'America/Bogota')
        and (t.occurred_at at time zone 'America/Bogota')::date <= ((v_month - interval '1 month')::date + (v_today - v_month))), 0),
      'today_expense', coalesce(sum(t.amount) filter (where t.type = 'expense' and (t.occurred_at at time zone 'America/Bogota')::date = v_today), 0),
      'daily_limit', coalesce((select daily_limit from profiles where user_id = auth.uid()), 0),
      'balance', coalesce((select sum(balance) from account_balances where not archived), 0),
      'card_debt', coalesce((select sum(greatest(debt, 0)) from card_status where not archived), 0),
      'top', (select jsonb_build_array(c.name, sum(x.amount)) from transactions x join categories c0 on c0.id = x.category_id
              join categories c on c.id = coalesce(c0.parent_id, c0.id)
              where x.type = 'expense' and x.occurred_at >= (v_month::timestamp at time zone 'America/Bogota')
              group by c.name order by sum(x.amount) desc limit 1),
      'day', extract(day from v_today)::int,
      'days_in_month', extract(day from (v_month + interval '1 month - 1 day'))::int)
    into v_res from transactions t
    where t.occurred_at >= ((v_month - interval '1 month')::timestamp at time zone 'America/Bogota') and t.type in ('expense', 'income');

  -- ── Localizar el movimiento a corregir o borrar (los más probables primero)
  elsif p_kind = 'find' then
    with c as (
      select t.*, (t.occurred_at at time zone 'America/Bogota')::date as d,
        public.ai_fold(concat_ws(' ', t.description, cat.name, pc.name,
          (select string_agg(i.name, ' ') from transaction_items i where i.transaction_id = t.id))) as hay
      from transactions t left join categories cat on cat.id = t.category_id left join categories pc on pc.id = cat.parent_id
      where t.occurred_at >= ((v_today - 120)::timestamp at time zone 'America/Bogota')
        and (v_type is null or t.type = v_type)
    ), s as (
      select c.*, (select count(*) from unnest(v_tokens) k where c.hay like '%' || k || '%') * 3
        + case when v_date is not null and c.d = v_date then 2 else 0 end
        + case when v_amount is not null and c.amount = v_amount then 4 else 0 end as score
      from c
    )
    select jsonb_build_object('rows', coalesce(jsonb_agg(to_jsonb(x) - 'hay' - 'score' - 'd' - 'user_id' - 'updated_at' order by x.score desc, x.created_at desc), '[]'::jsonb))
    into v_res from (
      select s.*, (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty, 'unit_amount', i.unit_amount) order by i.sort_order), '[]'::jsonb)
                   from transaction_items i where i.transaction_id = s.id) as items
      from s
      where (cardinality(v_tokens) = 0 and v_amount is null and v_date is null) or s.score > 0
      order by s.score desc, s.created_at desc limit 5) x;
  else
    raise exception 'Consulta inválida: %', p_kind;
  end if;
  return coalesce(v_res, '{}'::jsonb) || jsonb_build_object('from', v_from, 'to', v_to);
end $$;
revoke all on function public.ai_lookup(text, jsonb) from public, anon;
grant execute on function public.ai_lookup(text, jsonb) to authenticated, service_role;

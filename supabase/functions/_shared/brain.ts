// Cerebro del asistente (sin APIs de Deno: también corre en Node para el banco de pruebas):
// contexto compacto con ids cortos, prompt en bloques cacheables, validación de líneas JSONL → propuestas,
// fechas y respuestas calculadas en código (plantillas), vocabulario para Whisper.
import { bestCardToday } from "./card-pick.ts";

// ───────────────────────── tipos ─────────────────────────
export type Kind = "expense" | "income";
/** Contexto crudo de la RPC ai_begin/ai_context (arreglos posicionales) */
export interface RawCtx {
  name: string | null;
  def: string | null;
  cats: [string, string, Kind, string | null, string | null][];
  accs: [string, string, string][];
  /** [id, nombre, banco, franquicia, últimos 4, apodo] (el apodo llega desde la migración de Tarjetas 2.0) */
  cards: [string, string, string | null, string, string | null, (string | null)?][];
  debts: [string, string, string | null, number][];
  subs: [string, string, number, string][];
  goals: [string, string, number][];
  hints: [string, string, number][];
}
export interface Cat { id: string; name: string; kind: Kind; parent: string | null; key: string | null }
export interface Built {
  v: string;
  userName: string | null;
  defAccount: string | null;
  toId: Record<string, string>;
  toAlias: Record<string, string>;
  cats: Map<string, Cat>;
  accounts: { id: string; name: string; type: string }[];
  cards: { id: string; name: string; bank: string | null; nickname: string | null }[];
  debts: { id: string; name: string; monthly: number }[];
  goals: { id: string; name: string }[];
  subs: { id: string; name: string; amount: number }[];
  block: string; // contexto del usuario para el prompt (estable → cacheable)
  whisper: string; // vocabulario para Whisper
  hints: { kw: string; alias: string; uses: number }[];
}

export interface Payment { kind: "account" | "card"; id: string | null; inferred: boolean }
export interface Item { name: string; qty: number; unit_amount: number }
export type Proposal =
  | { kind: "transaction"; type: Kind; amount: number; date: string; description: string; category_id: string | null;
      category_alternatives: string[]; payment: Payment; items: Item[]; group_id: string; confidence: number;
      /** Sin monto todavía: la tarjeta queda pendiente con su pregunta (nunca se fusiona ni se descarta) */
      pending?: boolean; question?: string;
      /** Lugar o evento ("supermercado", "ferretería"): solo se fusiona lo de la misma categoría y el mismo lugar */
      place?: string;
      /** Nada de lo dicho respalda la categoría elegida: Lukas lo dice y la tarjeta pide revisarla */
      category_unsure?: boolean }
  | { kind: "card_payment"; card_id: string | null; account_id: string | null; amount: number; interest: number | null; date: string }
  | { kind: "debt_payment"; debt_id: string | null; account_id: string | null; amount: number; mode: "expense" | "transfer"; date: string }
  | { kind: "subscription"; name: string; amount: number; frequency: "weekly" | "monthly" | "yearly"; next_charge_date: string;
      category_id: string | null; payment: Payment }
  | { kind: "goal_contribution"; goal_id: string | null; account_id: string | null; amount: number; date: string }
  /** Plata que pasa entre dos cuentas propias: no es gasto ni ingreso, solo mueve saldos */
  | { kind: "transfer"; account_id: string | null; to_account_id: string | null; amount: number; date: string; description: string }
  // ── Asistente 2.0: corregir, borrar, crear y configurar (say: lo que Lukas dice de esta tarjeta)
  | { kind: "edit"; tx: TxRow; changes: TxChanges; alternatives: TxRow[]; say: string }
  | { kind: "delete"; tx: TxRow; alternatives: TxRow[]; say: string }
  | { kind: "budget"; category_id: string | null; period: "daily" | "weekly" | "monthly"; amount: number; say: string }
  | { kind: "goal"; name: string; target_amount: number; target_date: string | null; say: string }
  | { kind: "account"; name: string; type: "cash" | "bank" | "wallet" | "savings" | "other"; initial_balance: number; say: string }
  | { kind: "category"; name: string; cat_kind: Kind; parent_id: string | null; say: string }
  | { kind: "card"; name: string; bank: string | null; credit_limit: number; cut_day: number | null; due_day: number | null; say: string }
  | { kind: "cancel_subscription"; subscription_id: string; name: string; amount: number; say: string }
  | { kind: "daily_limit"; amount: number; say: string };

/** Movimiento guardado (fila de transactions + ítems), tal como lo devuelve ai_lookup('find') */
export interface TxRow {
  id: string; type: "expense" | "income" | "transfer"; amount: number; occurred_at: string; description: string;
  category_id: string | null; account_id: string | null; card_id: string | null; to_account_id: string | null; to_card_id: string | null;
  debt_id: string | null; goal_id: string | null; source: string; items: Item[]; [k: string]: unknown;
}
export interface TxChanges { amount?: number; category_id?: string; description?: string; account_id?: string | null; card_id?: string | null; occurred_at?: string; type?: Kind }
/** Qué movimiento buscar para corregirlo o borrarlo (lo resuelve el pipeline con ai_lookup('find')) */
export interface LookupSpec { action: "edit" | "delete"; q: string; date: string | null; amount: number | null; txType: Kind | null; changes: TxChanges; last: boolean }

export interface QuerySpec {
  metric: string; from: string; to: string; label: string; category_id: string | null; card_id: string | null; account_id: string | null;
  /** búsqueda por texto ("uber") y tipo para search/recent/breakdown */
  search?: string | null; txType?: Kind | null; limit?: number | null; explicit?: boolean;
}

// ───────────────────────── fechas (Bogotá, UTC-5 fijo) ─────────────────────────
const WEEKDAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const WEEKDAYS_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function bogota(d: Date) {
  const b = new Date(d.getTime() - 5 * 3600 * 1000);
  const iso = b.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16), weekday: b.getUTCDay(), hour: b.getUTCHours() };
}
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
export function longDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${WEEKDAYS_ES[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

/** Expresión de tiempo dicha por el usuario ("ayer", "el sábado", "hace 3 días"…) → fecha y hora. Nunca en el futuro. */
export function resolveWhen(expr: string | null | undefined, now: Date): { date: string; time: string | null } {
  const t = bogota(now);
  const e = fold(String(expr ?? ""));
  if (!e || /^(hoy|ahora|ahorita|hace un rato|manana)$/.test(e)) return { date: t.date, time: null };
  if (/^\d{4}-\d{2}-\d{2}$/.test(e)) return { date: e <= t.date ? e : t.date, time: null };
  let date = t.date, time: string | null = null;
  const hm = /(\d{1,2}):(\d{2})/.exec(e);
  if (/antenoche|anteanoche/.test(e)) { date = addDays(t.date, -2); time = "21:00"; }
  else if (/antier|anteayer|antes de ayer/.test(e)) date = addDays(t.date, -2);
  else if (/anoche/.test(e)) { date = addDays(t.date, -1); time = "21:00"; }
  else if (/ayer/.test(e)) date = addDays(t.date, -1);
  else if (/semana pasada/.test(e)) date = addDays(t.date, -7);
  else if (/mes pasado/.test(e)) date = addDays(t.date, -30);
  else if (/hace (\d+) dias?/.test(e)) date = addDays(t.date, -Number(/hace (\d+) dias?/.exec(e)![1]));
  else if (/hace (una|1) semana/.test(e)) date = addDays(t.date, -7);
  else if (/fin de semana/.test(e)) date = addDays(t.date, -(((t.weekday - 6 + 7) % 7) || 7));
  else {
    const wd = WEEKDAYS.findIndex((w) => new RegExp(`\\b${w}\\b`).test(e));
    const dm = /\b(\d{1,2})(?: de ([a-z]+))?\b/.exec(e);
    if (wd >= 0) date = addDays(t.date, -(((t.weekday - wd + 7) % 7) || 7));
    else if (dm && !hm) {
      const day = Number(dm[1]);
      const mi = dm[2] ? MONTHS.indexOf(dm[2]) : -1;
      let y = Number(t.date.slice(0, 4)), m = mi >= 0 ? mi : Number(t.date.slice(5, 7)) - 1;
      let iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (iso > t.date) { if (mi >= 0) y--; else { m--; if (m < 0) { m = 11; y--; } } iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`; }
      if (day >= 1 && day <= 31 && !Number.isNaN(Date.parse(iso))) date = iso;
    }
  }
  if (/esta manana|en la manana|desayuno/.test(e)) time = "09:00";
  else if (/almuerzo|mediodia/.test(e)) time = "13:00";
  else if (/esta tarde|en la tarde/.test(e)) time = "15:00";
  else if (/esta noche|en la noche|cena/.test(e)) time = "20:00";
  if (hm) time = `${hm[1].padStart(2, "0")}:${hm[2]}`;
  if (date > t.date) date = t.date;
  return { date, time };
}
export function toTimestamp(date: string, time: string | null, now: Date): string {
  const t = bogota(now);
  const hm = time ?? (date === t.date ? t.time : "12:00");
  return `${date}T${hm}:00-05:00`;
}

/** Periodo de una consulta ("hoy", "semana", "mes_pasado", "7d"…) → rango y etiqueta */
export function resolvePeriod(per: string | null | undefined, now: Date, def = "mes"): { from: string; to: string; label: string } {
  const t = bogota(now);
  const p = fold(String(per || def)).replace(/\s+/g, "_");
  const monday = addDays(t.date, -((t.weekday + 6) % 7));
  const monthStart = `${t.date.slice(0, 8)}01`;
  const nd = /^(\d+)d$/.exec(p);
  if (nd) return { from: addDays(t.date, -(Number(nd[1]) - 1)), to: t.date, label: `en los últimos ${nd[1]} días` };
  switch (p) {
    case "hoy": return { from: t.date, to: t.date, label: "hoy" };
    case "ayer": return { from: addDays(t.date, -1), to: addDays(t.date, -1), label: "ayer" };
    case "semana": return { from: monday, to: t.date, label: "esta semana" };
    case "semana_pasada": return { from: addDays(monday, -7), to: addDays(monday, -1), label: "la semana pasada" };
    case "mes_pasado": {
      const prevEnd = addDays(monthStart, -1);
      return { from: `${prevEnd.slice(0, 8)}01`, to: prevEnd, label: "el mes pasado" };
    }
    case "ano": case "año": return { from: `${t.date.slice(0, 4)}-01-01`, to: t.date, label: "este año" };
    default: return { from: monthStart, to: t.date, label: "este mes" };
  }
}

// ───────────────────────── formato ─────────────────────────
export const money = (n: number) => "$" + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function pick<T>(list: T[], seed: string): T {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

// ───────────────────────── contexto ─────────────────────────
export function buildContext(raw: RawCtx, v: string): Built {
  const toId: Record<string, string> = {}, toAlias: Record<string, string> = {};
  const alias = (prefix: string, ids: string[]) => ids.forEach((id, i) => { const a = `${prefix}${i + 1}`; toId[a] = id; toAlias[id] = a; });
  const cats = new Map<string, Cat>(raw.cats.map(([id, name, kind, parent, key]) => [id, { id, name, kind, parent, key }]));
  alias("c", raw.cats.map((c) => c[0]));
  alias("a", raw.accs.map((a) => a[0]));
  alias("t", raw.cards.map((c) => c[0]));
  alias("d", raw.debts.map((d) => d[0]));
  alias("m", raw.goals.map((g) => g[0]));

  const catLine = (kind: Kind) => raw.cats.filter((c) => c[2] === kind)
    .map(([id, name, , parent]) => `${toAlias[id]}:${name}${parent && cats.get(parent) ? ` (${cats.get(parent)!.name})` : ""}`).join(", ");
  const list = (items: string[]) => items.join(", ") || "ninguna";
  const block = [
    `Categorías de gasto: ${catLine("expense")}`,
    `Categorías de ingreso: ${catLine("income")}`,
    `Cuentas: ${list(raw.accs.map(([id, name]) => `${toAlias[id]}:${name}${id === raw.def ? " (por defecto)" : ""}`))}`,
    `Tarjetas de crédito: ${list(raw.cards.map(([id, name, bank, brand, , nick]) => `${toAlias[id]}:${name}${bank && !fold(name).includes(fold(bank)) ? ` ${bank}` : ""}${brand && brand !== "other" && !fold(name).includes(brand) ? ` (${brand})` : ""}${nick ? ` apodo "${nick}"` : ""}`))}`,
    `Créditos: ${list(raw.debts.map(([id, name, lender, monthly]) => `${toAlias[id]}:${name}${lender ? ` ${lender}` : ""} cuota ${monthly}`))}`,
    `Metas de ahorro: ${list(raw.goals.map(([id, name]) => `${toAlias[id]}:${name}`))}`,
    `Suscripciones activas: ${list(raw.subs.map(([, name]) => name))}`,
  ].join("\n");

  // Vocabulario para Whisper: estilo + nombres propios del usuario (≤ ~224 tokens)
  const names = [...new Set([
    ...raw.accs.map((a) => a[1]), ...raw.cards.flatMap((c) => [c[1], c[2] ?? "", c[5] ?? ""]), ...raw.debts.map((d) => d[1]),
    ...raw.subs.map((s) => s[1]), ...raw.goals.map((g) => g[1]),
  ].filter(Boolean))];
  const catNames = raw.cats.filter((c) => c[3]).map((c) => c[1]); // subcategorías (Taxi, Gasolina…)
  // "Lukas, …": el nombre del asistente con K (no "Lucas", que se confunde con la jerga "lucas" = mil pesos)
  let whisper = "Gastos en pesos colombianos. Lukas, me gasté 30 lucas en el almuerzo, 5.000 de bus, medio palo de arriendo y 2 gaseosas de 3.500. " +
    "Pagué con la Visa, por Nequi, en efectivo. Uber, DiDi, D1, Ara, Éxito, Rappi, TransMilenio, tinto, empanada, arepa, salchicha. ";
  for (const n of [...names, ...catNames]) { if (whisper.length + n.length > 520) break; whisper += `${n}, `; }

  return {
    v, userName: raw.name, defAccount: raw.def, toId, toAlias, cats,
    accounts: raw.accs.map(([id, name, type]) => ({ id, name, type })),
    cards: raw.cards.map(([id, name, bank, , , nick]) => ({ id, name, bank, nickname: nick ?? null })),
    debts: raw.debts.map(([id, name, , monthly]) => ({ id, name, monthly: Number(monthly) })),
    goals: raw.goals.map(([id, name]) => ({ id, name })),
    subs: raw.subs.map(([id, name, amount]) => ({ id, name, amount: Number(amount) })),
    block, whisper: whisper.replace(/,\s*$/, "."),
    hints: raw.hints.filter((h) => toAlias[h[1]]).map(([kw, cat, uses]) => ({ kw, alias: toAlias[cat], uses })),
  };
}

/** Pistas aprendidas cuyas palabras aparecen en lo que dijo el usuario (máximo 8) */
export function hintsFor(b: Built, text: string): string {
  const words = new Set(fold(text).split(/[^a-z0-9]+/).filter(Boolean));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const h of b.hints) { // ya vienen ordenadas por uso
    if (!words.has(h.kw) || seen.has(h.kw)) continue;
    seen.add(h.kw);
    out.push(`${h.kw}→${h.alias}`);
    if (out.length >= 8) break;
  }
  return out.join(", ");
}

// ───────────────────────── prompt ─────────────────────────
export const STATIC_PROMPT = `Eres Lukas, asistente de finanzas personales en Colombia. Conviertes lo que el usuario dice (voz transcrita o texto) en registros que él confirmará después.
Responde SOLO líneas JSON (JSON Lines): un objeto por línea, sin markdown ni texto extra. Omite claves vacías o nulas.

FORMATOS
Gasto: {"k":"g","a":monto,"d":"descripción","c":"cat","alt":["cat","cat"],"l":"lugar","p":"cuenta o tarjeta","f":"cuándo","it":[["ítem",cant,precio_unitario]]}
Gasto sin monto (falta el precio): {"k":"g","d":"descripción","c":"cat","alt":["cat","cat"],"l":"lugar","q":"pregunta por el monto"}
Ingreso: {"k":"i","a":monto,"d":"descripción","c":"cat","alt":["cat","cat"],"p":"cuenta","f":"cuándo"}
Pago a tarjeta de crédito (no es gasto): {"k":"tc","t":"tarjeta","p":"cuenta de origen","a":monto,"in":intereses}
Transferencia entre SUS cuentas (no es gasto ni ingreso): {"k":"tr","p":"cuenta de origen","to":"cuenta de destino","a":monto,"f":"cuándo"}
Cuota de un crédito: {"k":"cr","cr":"crédito","p":"cuenta","a":monto} (sin "a" si no dice el monto)
Nueva suscripción: {"k":"su","n":"nombre","a":monto,"fr":"m|a|s","c":"cat","p":"cuenta o tarjeta"}
Aporte a meta de ahorro: {"k":"me","m":"meta","a":monto,"p":"cuenta"}
Consulta: {"k":"q","m":"gasto|ingreso|saldo|deuda|corte|mejor_tarjeta|creditos|suscripciones|presupuesto|metas|buscar|ultimos|categorias|hoy|resumen|proyeccion","per":"hoy|ayer|semana|semana_pasada|mes|mes_pasado|año|30d","c":"cat","t":"tarjeta","p":"cuenta","s":"texto (con buscar)","ti":"g|i"}
Corregir lo ya guardado: {"k":"ed","ref":"palabras o ultimo","rf":"cuándo fue","ra":monto viejo, + solo lo que cambia: "a","c","d","p","f"} · Borrar: {"k":"bo","ref":"…","rf":"…","ra":monto}
Presupuesto: {"k":"pr","c":"cat (sin c = total)","a":monto,"pe":"m|s|d"} · Límite diario: {"k":"ld","a":monto} · Cancelar suscripción: {"k":"cs","n":"nombre"}
Crear: meta {"k":"nm","n":"","a":objetivo,"fe":"fecha"} · cuenta {"k":"nc","n":"","ty":"efectivo|banco|billetera|ahorros","a":saldo} · categoría {"k":"nk","n":"","ti":"g|i","pa":"cat"} · tarjeta {"k":"nt","n":"","b":"banco","cu":cupo,"co":día corte,"pg":día pago}
Abrir pantalla: {"k":"ir","v":"reportes|movimientos|tarjetas|cuentas|metas|presupuestos|suscripciones|creditos|categorias|ajustes|inicio","id":"t…|a…"}
Pregunta para aclarar: {"k":"?","q":"pregunta"}
Fuera de tema o saludo: {"k":"x","r":"respuesta"}

REGLAS
1. Montos en pesos, enteros. Ya vienen en cifras ($30000 = treinta mil). Copia el monto exacto que dijo; nunca lo inventes. Si se corrige ("30, no, $35000"), usa el último.
2. Separa por categoría: cosas de categorías distintas SIEMPRE van en líneas distintas, aunque sean del mismo lugar (en el supermercado, comida → Mercado y jabón de ropa → Hogar). Lo de la misma categoría, mismo momento y lugar va en UNA línea con "it" y "a" = suma exacta de cant×precio. Un solo producto: sin "it". "l": el lugar o evento si lo dice ("supermercado", "ferretería", "D1").
3. "d": corta y natural, con mayúscula inicial ("Almuerzo", "Uber", "Comida con mi novia").
4. "c": solo ids de la lista; prefiere la subcategoría (Taxi para Uber/DiDi/taxi, Bus para TransMilenio/SITP/bus, Gasolina, Parqueadero). "alt": 2 ids distintos del mismo tipo. Si hay pistas del usuario para una palabra, úsalas.
   Guía: comida, almuerzo, tinto, domicilio, Rappi → Comida y restaurantes; D1, Ara, Éxito, Carulla, tienda, plaza → Mercado; ferretería, aseo, arreglos de la casa → Hogar; mecánico, taller, moto, carro, llantas, peaje, SOAT → Transporte; luz, agua, gas, internet, Claro → Servicios públicos; droguería, médico → Salud; cine, rumba, bar → Entretenimiento; sueldo, quincena, nómina → Salario; vendí, venta → Ventas; cliente, proyecto → Freelance; me devolvieron → Reembolsos.
5. "p": solo si dice cómo pagó o de dónde salió la plata ("con la Visa", "por Nequi", "en efectivo", "con la de Bancolombia" = su tarjeta de ese banco si tiene una; "con la de Mercado" = la tarjeta con ese apodo). Si no lo dice, omítelo. Ingresos: solo cuentas.
6. "f": solo si no fue hoy; copia la expresión de tiempo tal como la dijo ("ayer", "anoche", "antier", "el sábado", "la semana pasada", "hace 3 días", "el 5 de noviembre", "esta mañana").
7. Si a algo le falta el monto, emítelo igual en SU PROPIA línea, sin "a", con "d", "c" y "q" preguntando solo el monto (ej. {"k":"g","d":"Clavos","c":"…","l":"ferretería","q":"¿Y cuánto te costaron los clavos?"}). Nunca lo metas en "it" de otra línea ni lo omitas. Usa "?" solo si no se entiende en qué gastó o si entró o salió plata. No preguntes por pago, fecha ni categoría.
   Plata que le entró ("me entraron", "me cayeron", "me consignaron", "me pagaron", "recibí") con monto es un ingreso: regístralo sin preguntar (si no dice de qué, Otros ingresos).
8. Varias cosas en una frase → una línea por cada una (por categoría y lugar). Primero los registros; la "?" al final.
9. Preguntas como "¿cuánto llevo?" o "¿cuánto debo en la Visa?" son consultas "q": no calcules cifras. "¿Con cuál tarjeta pago hoy?", "¿cuál tarjeta me conviene usar?" → {"k":"q","m":"mejor_tarjeta"}.
10. Saludo o algo ajeno a finanzas → solo "x" diciendo, amable y breve, qué puedes hacer.
11. Preguntas y respuestas: cortas, cálidas y naturales, en español colombiano neutro, tuteando, sin emojis.
12. Mover plata entre SUS cuentas es "tr" (no gasto, ingreso ni "x"): "pasé 500 mil de Bancolombia a Nequi", "transferencia interna", "recargué Nequi", "saqué del cajero" (banco → efectivo), "consigné en Bancolombia" (efectivo → esa cuenta); "p" y "to" son ids "a…". "tc" solo si el destino es una tarjeta de crédito; plata a otra persona es gasto.
13. Puedes corregir, borrar, crear y configurar: "el almuerzo de ayer fue $20000, no $18000" → {"k":"ed","ref":"almuerzo","rf":"ayer","ra":18000,"a":20000}. "Cámbialo"/"ese" sobre registros pendientes del turno anterior: corrige esas líneas, no uses "ed".
14. "¿Cuánto gasté en Uber?" → buscar "s":"uber"; "¿en qué gasto más?"/comparar → categorias; "¿cuánto puedo gastar hoy?" → hoy; "¿cómo voy?" → resumen; "¿cómo cierro el mes?" → proyeccion.
15. Lo que dice por voz llega transcrito y a veces con palabras mal oídas: interprétalas por cómo suenan y por el contexto, sobre todo nombres de sus cuentas, tarjetas, metas, comercios y categorías ("neki" → Nequi, "de uno" → D1, "master card" → Mastercard, "pan de bono" → pandebono, "davi plata" → Daviplata). Escribe "d" bien escrita. Nunca cambies un monto por eso.`;

export const FEWSHOT = `
EJEMPLOS (ids ilustrativos)
Usuario: Almorcé por $18000 con la Master y pagué un Uber de $12000 por Nequi
{"k":"g","a":18000,"d":"Almuerzo","c":"c1","alt":["c7","c18"],"p":"t2"}
{"k":"g","a":12000,"d":"Uber","c":"c27","alt":["c3","c18"],"p":"a2"}
Usuario: Fui a la ferretería por unos clavos y ayer me comí una empanada de $5000
{"k":"g","d":"Clavos","c":"c4","alt":["c18","c5"],"l":"ferretería","q":"¿Y cuánto te costaron los clavos?"}
{"k":"g","a":5000,"d":"Empanada","c":"c1","alt":["c2","c18"],"f":"ayer"}`;

export interface PrevState { lines: string[]; q: string | null; said: number[] }

export function parseState(state: unknown): PrevState | null {
  if (typeof state !== "string" || !state) return null;
  try {
    const s = JSON.parse(state.slice(0, 4000));
    return {
      lines: Array.isArray(s.l) ? s.l.filter((x: unknown) => typeof x === "string").slice(0, 12) : [],
      q: typeof s.q === "string" ? s.q.slice(0, 200) : null,
      said: Array.isArray(s.s) ? s.s.filter((n: unknown) => typeof n === "number").slice(0, 20) : [],
    };
  } catch { return null; }
}

export interface Msg { role: "system" | "user" | "assistant"; content: string }

/** Mensajes en orden cacheable: [estático][contexto del usuario][turno] */
export function buildMessages(b: Built, text: string, prev: PrevState | null, opts: { fewshot?: boolean; singleUser?: boolean } = {}): Msg[] {
  const hints = hintsFor(b, text);
  const turn = [
    hints ? `Pistas del usuario (palabra→categoría): ${hints}` : "",
    prev?.lines.length || prev?.q ? `Turno anterior. Registros:\n${prev.lines.join("\n") || "(ninguno)"}${prev.q ? `\nTu pregunta: ${prev.q}` : ""}\nDevuelve la lista COMPLETA y actualizada de líneas (incluye las anteriores que sigan vigentes; si ya dijo el monto que faltaba, ponle "a" y quita "q").` : "",
    `Usuario: ${text}`,
  ].filter(Boolean).join("\n");
  const stat = STATIC_PROMPT + (opts.fewshot ? FEWSHOT : "");
  const ctx = `DATOS DEL USUARIO${b.userName ? ` (${b.userName})` : ""}\n${b.block}`;
  if (opts.singleUser) return [{ role: "user", content: `${stat}\n\n${ctx}\n\n${turn}` }];
  return [{ role: "system", content: stat }, { role: "system", content: ctx }, { role: "user", content: turn }];
}

// ───────────────────────── validación de líneas ─────────────────────────
export type LineResult =
  | { type: "proposal"; proposal: Proposal; line: string; extra?: Proposal[] }
  | { type: "question"; text: string; line: string }
  | { type: "query"; query: QuerySpec; line: string }
  | { type: "lookup"; spec: LookupSpec; line: string }
  | { type: "navigate"; route: string; label: string }
  | { type: "reply"; text: string }
  | { type: "invalid"; line: string; error: string }
  | { type: "skip" };

const toInt = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d.-]/g, "")) : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};
const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const METRICS: Record<string, string> = {
  gasto: "spending", gastos: "spending", ingreso: "income", ingresos: "income", saldo: "balance", saldos: "balance",
  deuda: "card_debt", corte: "card_dates", fechas: "card_dates", pago: "card_dates", creditos: "debts", credito: "debts",
  mejor_tarjeta: "card_best", mejor: "card_best", tarjeta_hoy: "card_best", cual_tarjeta: "card_best",
  suscripciones: "subscriptions", presupuesto: "budget", metas: "goals", meta: "goals",
  buscar: "search", busqueda: "search", ultimos: "recent", ultimo: "recent", movimientos: "recent",
  categorias: "breakdown", comparar: "breakdown", desglose: "breakdown", hoy: "daily", disponible: "daily",
  resumen: "overview", como_voy: "overview", proyeccion: "projection", cierre: "projection",
};
/** Métricas que se resuelven con ai_lookup (las demás con ai_query; la proyección la calcula el cliente) */
export const LOOKUP_METRICS: Record<string, string> = { search: "search", recent: "recent", breakdown: "breakdown", daily: "daily", overview: "overview" };

export interface ValidateOpts {
  now: Date; said: number[]; strictAmounts: boolean;
  /** Cuentas de origen/destino que se leyeron en código de la frase (respaldo si el modelo omite "p" o "to") */
  transfer?: TransferHint | null;
}

/** Una línea del modelo → propuesta validada con ids reales (o error para reintentar) */
export function validateLine(rawLine: string, b: Built, o: ValidateOpts, amountOk: (a: number, itemsTotal?: number) => boolean): LineResult {
  const line = rawLine.trim().replace(/^```(json)?|```$/g, "").replace(/,\s*$/, "").trim();
  if (!line || !line.startsWith("{")) return { type: "skip" };
  let x: any;
  try { x = JSON.parse(line); } catch { return { type: "invalid", line, error: "JSON inválido" }; }
  const res = (alias: unknown, prefix: string): string | null => {
    const a = str(alias, 12);
    return a.startsWith(prefix) && b.toId[a] ? b.toId[a] : null;
  };
  const today = bogota(o.now).date;
  const payment = (p: unknown, allowCard: boolean): Payment => {
    const card = allowCard ? res(p, "t") : null;
    if (card) return { kind: "card", id: card, inferred: false };
    const acc = res(p, "a");
    if (acc) return { kind: "account", id: acc, inferred: false };
    return { kind: "account", id: b.defAccount ?? b.accounts[0]?.id ?? null, inferred: true };
  };
  const fallbackCat = (kind: Kind) => [...b.cats.values()].find((c) => c.key === (kind === "expense" ? "other_expense" : "other_income"))?.id ?? null;

  switch (x.k) {
    case "g": case "i": {
      const type: Kind = x.k === "i" ? "income" : "expense";
      let items: Item[] = (Array.isArray(x.it) ? x.it : []).map((it: unknown) => {
        const arr = Array.isArray(it) ? it : [(it as any)?.name, (it as any)?.qty, (it as any)?.unit_amount];
        const qty = Number(arr[1]) > 0 ? Math.round(Number(arr[1]) * 100) / 100 : 1;
        return { name: cap(str(arr[0], 80)), qty, unit_amount: toInt(arr[2]) ?? 0 };
      }).filter((it: Item) => it.name);
      let amount = toInt(x.a);
      // Ítems sin precio dentro de una línea con precios: no se fusionan ni se pierden → propuestas pendientes aparte
      const priced = items.filter((it) => it.unit_amount > 0), unpriced = items.filter((it) => !(it.unit_amount > 0));
      const pricedTotal = priced.reduce((s, it) => s + Math.round(it.qty * it.unit_amount), 0);
      let split: Item[] = [];
      if (priced.length && unpriced.length && (!amount || amount === pricedTotal)) { split = unpriced; items = priced; amount = pricedTotal; }
      const itemsTotal = items.reduce((s, it) => s + Math.round(it.qty * it.unit_amount), 0);
      if (items.length > 1 && items.every((it) => it.unit_amount > 0)) amount = itemsTotal; // el detalle manda
      let category_id = res(x.c, "c");
      if (category_id && b.cats.get(category_id)?.kind !== type) category_id = null;
      const lowConfidence = !category_id;
      category_id ??= fallbackCat(type);
      let alts: string[] = (Array.isArray(x.alt) ? x.alt : []).map((a: unknown) => res(a, "c"))
        .filter((id: string | null): id is string => !!id && id !== category_id && b.cats.get(id)?.kind === type);
      const when = resolveWhen(str(x.f, 60), o.now);
      const place = str(x.l, 60);
      // Contraste determinístico de la categoría que eligió el modelo (cero tokens): si nada de lo dicho la respalda
      // y el léxico sugiere otra, se usa la del léxico; si no hay ninguna pista, queda marcada como dudosa para que
      // Lukas lo diga y la tarjeta pida revisarla (antes, "salicha" quedaba en Ropa con confianza 0.9).
      let unsure = false;
      if (type === "expense" && category_id && !lowConfidence && b.cats.get(category_id)?.key !== "other_expense") {
        const said = [str(x.d), ...items.map((it) => it.name), place].join(" ");
        if (!categoryEvidence(b, category_id, said)) {
          const lex = lexiconCategory(b, said);
          if (lex && lex !== category_id) { alts = [category_id, ...alts.filter((id) => id !== lex)]; category_id = lex; }
          else unsure = true;
        }
      }
      const base = {
        kind: "transaction" as const, type, date: toTimestamp(when.date, when.time, o.now), category_id,
        category_alternatives: [...new Set(alts)].slice(0, 2) as string[], payment: payment(x.p, type === "expense"),
        group_id: "temp-1", confidence: lowConfidence || unsure ? 0.5 : Math.max(0, Math.min(1, Number(x.cf) || 0.9)), ...(place ? { place } : {}),
        ...(unsure ? { category_unsure: true } : {}),
      };
      const pendingOf = (name: string, q?: string): Proposal => ({
        ...base, amount: 0, description: cap(name), items: [], pending: true, question: q || amountQuestion(name, type),
      });
      const extra = split.map((it) => pendingOf(it.name));
      if (!amount) {
        // Sin monto: si se sabe qué es, queda pendiente con su pregunta (no se descarta ni se fusiona)
        const name = str(x.d) || (items.length ? joinNames(items.map((it) => it.name)) : "");
        if (!name) return { type: "invalid", line, error: "sin monto ni descripción: pregunta con \"?\"" };
        return { type: "proposal", line, proposal: pendingOf(name, str(x.q, 200) || undefined), extra };
      }
      if (o.strictAmounts && !amountOk(amount, itemsTotal || undefined)) {
        return { type: "invalid", line, error: `el monto ${amount} no coincide con lo que dijo el usuario` };
      }
      const description = cap(str(x.d) || b.cats.get(category_id ?? "")?.name || "Movimiento");
      const single = items.length === 1 && items[0].qty === 1;
      return { type: "proposal", line, proposal: { ...base, amount, description, items: single ? [] : items }, extra };
    }
    case "tc": {
      const card_id = res(x.t, "t") ?? (b.cards.length === 1 ? b.cards[0].id : null);
      const amount = toInt(x.a);
      if (!amount) return { type: "question", text: "¿Cuánto le pagaste a la tarjeta?", line };
      if (!card_id) return { type: "question", text: b.cards.length ? "¿A cuál tarjeta le hiciste el pago?" : "Aún no tienes tarjetas registradas. Agrégala en Más → Tarjetas.", line };
      return { type: "proposal", line, proposal: { kind: "card_payment", card_id, account_id: res(x.p, "a") ?? b.defAccount, amount, interest: toInt(x.in), date: toTimestamp(today, null, o.now) } };
    }
    case "tr": {
      const amount = toInt(x.a);
      // Destino tarjeta de crédito: eso es un pago de tarjeta, no una transferencia entre cuentas
      const toCard = res(x.to, "t");
      if (toCard) {
        if (!amount) return { type: "question", text: "¿Cuánto le pagaste a la tarjeta?", line };
        return { type: "proposal", line, proposal: { kind: "card_payment", card_id: toCard, account_id: res(x.p, "a") ?? b.defAccount, amount, interest: null, date: toTimestamp(today, null, o.now) } };
      }
      const hint = o.transfer;
      // Lo leído en código completa el extremo que el modelo omitió, y manda si el modelo dejó ambos iguales
      let from = res(x.p, "a") ?? hint?.from ?? null, to = res(x.to, "a") ?? hint?.to ?? null;
      if (from && from === to && hint?.from && hint.to && hint.from !== hint.to) { from = hint.from; to = hint.to; }
      const ends = completeTransfer(b, from, to);
      if (typeof ends === "string") return { type: "question", text: ends, line };
      if (!amount) return { type: "question", text: `¿Cuánto pasaste de ${accName(b, ends.from)} a ${accName(b, ends.to)}?`, line };
      if (o.strictAmounts && !amountOk(amount)) return { type: "invalid", line, error: `el monto ${amount} no coincide con lo que dijo el usuario` };
      const when = resolveWhen(str(x.f, 60), o.now);
      return { type: "proposal", line, proposal: transferOf(b, ends.from, ends.to, amount, toTimestamp(when.date, when.time, o.now)) };
    }
    case "cr": {
      const debt_id = res(x.cr, "d") ?? (b.debts.length === 1 ? b.debts[0].id : null);
      if (!debt_id) return { type: "question", text: b.debts.length ? "¿De cuál crédito fue la cuota?" : "Aún no tienes créditos registrados. Agrégalo en Más → Créditos.", line };
      const amount = toInt(x.a) ?? (b.debts.find((d) => d.id === debt_id)?.monthly || null);
      if (!amount) return { type: "question", text: "¿Cuánto pagaste de la cuota?", line };
      return { type: "proposal", line, proposal: { kind: "debt_payment", debt_id, account_id: res(x.p, "a") ?? b.defAccount, amount, mode: "expense", date: toTimestamp(today, null, o.now) } };
    }
    case "su": {
      const amount = toInt(x.a);
      const name = cap(str(x.n, 60) || "Suscripción");
      if (!amount) return { type: "question", text: `¿Cuánto cuesta ${name}?`, line };
      const frequency = x.fr === "a" ? "yearly" : x.fr === "s" ? "weekly" : "monthly";
      let cat = res(x.c, "c");
      if (!cat || b.cats.get(cat)?.kind !== "expense") cat = [...b.cats.values()].find((c) => c.key === "subscriptions")?.id ?? null;
      return {
        type: "proposal", line,
        proposal: { kind: "subscription", name, amount, frequency, next_charge_date: addDays(today, frequency === "weekly" ? 7 : frequency === "yearly" ? 365 : 30), category_id: cat, payment: payment(x.p, true) },
      };
    }
    case "me": {
      const goal_id = res(x.m, "m") ?? (b.goals.length === 1 ? b.goals[0].id : null);
      const amount = toInt(x.a);
      if (!goal_id) return { type: "question", text: b.goals.length ? "¿Para cuál meta es ese ahorro?" : "Aún no tienes metas de ahorro. Créala en Más → Metas.", line };
      if (!amount) return { type: "question", text: "¿Cuánto ahorraste?", line };
      return { type: "proposal", line, proposal: { kind: "goal_contribution", goal_id, account_id: res(x.p, "a"), amount, date: toTimestamp(today, null, o.now) } };
    }
    case "ed": case "bo": {
      const action = x.k === "ed" ? "edit" : "delete";
      const changes: TxChanges = {};
      if (action === "edit") {
        const a = toInt(x.a);
        if (a) {
          if (o.strictAmounts && !amountOk(a)) return { type: "invalid", line, error: `el monto ${a} no coincide con lo que dijo el usuario` };
          changes.amount = a;
        }
        const c = res(x.c, "c");
        if (c) changes.category_id = c;
        const d = str(x.d, 120);
        if (d) changes.description = cap(d);
        if (x.p) {
          const card = res(x.p, "t"), acc = res(x.p, "a");
          if (card) { changes.card_id = card; changes.account_id = null; } else if (acc) { changes.account_id = acc; changes.card_id = null; }
        }
        if (x.f) { const w = resolveWhen(str(x.f, 60), o.now); changes.occurred_at = toTimestamp(w.date, w.time, o.now); }
        if (x.ti === "i" || x.ti === "g") changes.type = x.ti === "i" ? "income" : "expense";
        if (!Object.keys(changes).length) return { type: "question", text: "¿Qué quieres cambiarle a ese movimiento?", line };
      }
      const ref = str(x.ref, 80);
      const last = !ref || /^(el |la )?ultim[oa]s?( movimiento| gasto| ingreso| registro)?$|^(eso|ese|esa|lo ultimo)$/.test(fold(ref));
      return {
        type: "lookup", line,
        spec: {
          action, q: last ? "" : ref, date: x.rf ? resolveWhen(str(x.rf, 60), o.now).date : null, amount: toInt(x.ra),
          txType: x.ti === "i" && action === "delete" ? "income" : null, changes, last,
        },
      };
    }
    case "pr": case "ld": {
      const amount = toInt(x.a);
      const daily = x.k === "ld" || (x.pe === "d" && !x.c);
      if (!amount) return { type: "question", text: daily ? "¿De cuánto quieres tu límite diario?" : "¿De cuánto quieres el presupuesto?", line };
      if (daily) return { type: "proposal", line, proposal: { kind: "daily_limit", amount, say: `límite diario de ${money(amount)}` } };
      let cat = res(x.c, "c");
      if (cat && b.cats.get(cat)?.kind !== "expense") cat = null;
      const period = x.pe === "s" ? "weekly" : x.pe === "d" ? "daily" : "monthly";
      const per = period === "weekly" ? "a la semana" : period === "daily" ? "al día" : "al mes";
      return {
        type: "proposal", line,
        proposal: { kind: "budget", category_id: cat, period, amount, say: `presupuesto de ${money(amount)} ${per} ${cat ? `para ${b.cats.get(cat)!.name}` : "en total"}` },
      };
    }
    case "nm": {
      const name = cap(str(x.n, 60));
      const amount = toInt(x.a);
      if (!name) return { type: "question", text: "¿Cómo se llama la meta?", line };
      if (!amount) return { type: "question", text: `¿Cuánto quieres ahorrar para ${name}?`, line };
      const target_date = futureDate(str(x.fe, 40), o.now);
      return {
        type: "proposal", line,
        proposal: { kind: "goal", name, target_amount: amount, target_date, say: `meta ${name} de ${money(amount)}${target_date ? ` para el ${longDate(target_date)}` : ""}` },
      };
    }
    case "nc": {
      const name = cap(str(x.n, 60));
      if (!name) return { type: "question", text: "¿Cómo se llama la cuenta?", line };
      if (b.accounts.some((a) => fold(a.name) === fold(name))) return { type: "question", text: `Ya tienes una cuenta llamada ${name}. ¿Quieres otro nombre?`, line };
      const t = fold(str(x.ty, 20));
      const type = /efect|cash/.test(t) ? "cash" : /billet|wallet/.test(t) || /nequi|daviplata|movii|dale/.test(fold(name)) ? "wallet"
        : /ahorr/.test(t) ? "savings" : "bank";
      const initial = toInt(x.a) ?? 0;
      return { type: "proposal", line, proposal: { kind: "account", name, type, initial_balance: initial, say: `cuenta ${name}${initial ? ` con ${money(initial)}` : ""}` } };
    }
    case "nk": {
      const name = cap(str(x.n, 60));
      if (!name) return { type: "question", text: "¿Cómo se llama la categoría?", line };
      const cat_kind: Kind = x.ti === "i" ? "income" : "expense";
      if ([...b.cats.values()].some((c) => c.kind === cat_kind && fold(c.name) === fold(name))) return { type: "question", text: `Ya tienes la categoría ${name}.`, line };
      let parent = res(x.pa, "c");
      if (parent && (b.cats.get(parent)?.kind !== cat_kind || b.cats.get(parent)?.parent)) parent = null;
      return {
        type: "proposal", line,
        proposal: { kind: "category", name, cat_kind, parent_id: parent, say: `categoría ${name}${parent ? ` dentro de ${b.cats.get(parent)!.name}` : ""}` },
      };
    }
    case "nt": {
      const name = cap(str(x.n, 60));
      if (!name) return { type: "question", text: "¿Cómo se llama la tarjeta?", line };
      const day = (v: unknown) => { const n = toInt(v); return n && n >= 1 && n <= 31 ? n : null; };
      const limit = toInt(x.cu) ?? 0;
      return {
        type: "proposal", line,
        proposal: { kind: "card", name, bank: str(x.b, 40) || null, credit_limit: limit, cut_day: day(x.co), due_day: day(x.pg), say: `tarjeta ${name}${limit ? ` con cupo de ${money(limit)}` : ""}` },
      };
    }
    case "cs": {
      const sub = findByName(b.subs, str(x.n, 60));
      if (!sub) {
        const asked = cap(str(x.n, 60));
        const names = b.subs.slice(0, 4).map((x) => x.name).join(", ");
        return { type: "question", line, text: !b.subs.length ? "No tienes suscripciones activas."
          : `${asked ? `No encontré ${asked} entre tus suscripciones. ` : ""}Tienes ${names}. ¿Cuál cancelo?` };
      }
      return { type: "proposal", line, proposal: { kind: "cancel_subscription", subscription_id: sub.id, name: sub.name, amount: sub.amount, say: `cancelar ${sub.name}` } };
    }
    case "ir": {
      const id = res(x.id, "t") ?? res(x.id, "a");
      const v = fold(str(x.v, 20));
      const nav = id ? entityRoute(b, id) : SCREENS[v] ? { route: v, label: SCREENS[v] } : null;
      return nav ? { type: "navigate", ...nav } : { type: "skip" };
    }
    case "q": {
      const metric = METRICS[fold(str(x.m, 20))] ?? "spending";
      const per = resolvePeriod(str(x.per, 20), o.now, metric === "spending" || metric === "income" ? "mes" : "mes");
      const search = metric === "search" ? str(x.s, 60) || null : null;
      const txType: Kind | null = x.ti === "i" ? "income" : x.ti === "g" ? "expense" : null;
      // "buscar" sin texto ni categoría es una consulta de gasto normal
      const m2 = metric === "search" && !search && !x.c ? (txType === "income" ? "income" : "spending") : metric;
      return { type: "query", line, query: { metric: m2, ...per, category_id: res(x.c, "c"), card_id: res(x.t, "t"), account_id: res(x.p, "a"), search, txType, limit: toInt(x.n), explicit: !!x.per } };
    }
    case "?": {
      const q = str(x.q, 200);
      return q ? { type: "question", text: q, line } : { type: "skip" };
    }
    case "x": {
      const r = str(x.r, 300);
      return r ? { type: "reply", text: r } : { type: "skip" };
    }
  }
  return { type: "invalid", line, error: `tipo "k" desconocido: ${x.k}` };
}

// ───────────────────────── agrupación determinística ─────────────────────────
type Tx = Extract<Proposal, { kind: "transaction" }>;
/** Mismo evento = mismo tipo, categoría, día y medio de pago. Las pendientes (sin monto) nunca se fusionan. */
export function mergeKey(p: Proposal): string | null {
  if (p.kind !== "transaction" || p.pending || !(p.amount > 0)) return null;
  return [p.type, p.category_id, p.date.slice(0, 10), p.payment.kind, p.payment.id].join("|");
}
const placeKey = (p: Proposal) => (p.kind === "transaction" ? fold(p.place ?? "").replace(/^(el|la|los|las|un|una) /, "") : "");
/**
 * Regla estricta: solo se fusiona lo de la MISMA categoría y el MISMO lugar/evento; categorías distintas nunca.
 * adjacent: líneas seguidas del modelo; ahí un lugar omitido en una de las dos se toma como el mismo evento.
 */
export function canMerge(a: Proposal, b: Proposal, adjacent = false): boolean {
  const ka = mergeKey(a);
  if (!ka || ka !== mergeKey(b)) return false;
  const pa = placeKey(a), pb = placeKey(b);
  return pa === pb || (adjacent && (!pa || !pb));
}
const asItems = (p: Tx): Item[] => (p.items.length ? p.items : [{ name: p.description, qty: 1, unit_amount: p.amount }]);
function joinNames(names: string[]): string {
  const n = [...new Set(names.map((x) => x.trim()).filter(Boolean))];
  const s = n.length <= 1 ? n[0] ?? "" : n.length <= 3 ? `${n.slice(0, -1).join(", ")} y ${n[n.length - 1].toLowerCase()}` : `${n.slice(0, 2).join(", ")} y más`;
  return cap(s.length > 120 ? s.slice(0, 117) + "…" : s);
}
/** Fusiona dos transacciones del mismo evento: ítems de ambas y total sumado en código */
export function mergeTransactions(a: Proposal, b: Proposal): Proposal {
  const x = a as Tx, y = b as Tx;
  const items = [...asItems(x), ...asItems(y)];
  const amount = items.reduce((s, it) => s + Math.round(it.qty * it.unit_amount), 0);
  const alts = [...new Set([...x.category_alternatives, ...y.category_alternatives])].filter((id) => id !== x.category_id).slice(0, 2);
  return {
    ...x, amount, items, description: joinNames(items.map((it) => it.name)), category_alternatives: alts,
    confidence: Math.min(x.confidence, y.confidence), ...(x.place || y.place ? { place: x.place || y.place } : {}),
  };
}

// ───────────────────────── montos faltantes ─────────────────────────
const lowerFirst = (s: string) => s.replace(/^(¿?)(.)/, (_, q, c) => q + c.toLowerCase());
/** "Foco" → "¿Cuánto te costó el foco?" (artículo por género aproximado; plural → "costaron") */
export function amountQuestion(name: string, type: Kind = "expense"): string {
  const n = lowerFirst(name.trim());
  if (type === "income") return `¿Cuánto recibiste por ${n}?`;
  if (/^(el|la|los|las|un|una|unos|unas|mi|mis|tu|tus|lo) /.test(n)) return `¿Cuánto te costó ${n}?`;
  const head = fold(n.split(" ")[0]);
  const plural = head.length > 3 && /s$/.test(head);
  const fem = /(as?|cion|ciones|dad|dades)$/.test(head);
  const art = plural ? (fem ? "las" : "los") : fem ? "la" : "el";
  return `¿Cuánto te ${plural ? "costaron" : "costó"} ${art} ${n}?`;
}
const ASK_AMOUNT = /^¿?\s*(?:y\s+)?cu[aá]nto\s+(?:te\s+|le\s+|me\s+)?(?:cost[oó]|costaron|vali[oó]|valieron|pagaste|diste|fue|fueron|gastaste|sali[oó]|salieron)\s+(?:por\s+|en\s+|de\s+)?(.+?)\s*\??$/i;
/** "¿Cuánto te costó el foco?" → "foco" (null si la pregunta no es por un monto) */
export function askedItem(q: string): string | null {
  const m = ASK_AMOUNT.exec(q.trim());
  if (!m) return null;
  const name = m[1].replace(/^(el|la|los|las|un|una|unos|unas)\s+/i, "").replace(/[?¿.!]+$/g, "").trim();
  return name && name.length <= 60 ? name : null;
}

// Palabras → categoría (system_key), para ubicar un ítem sin monto cuando el modelo solo dejó la pregunta
const CAT_WORDS: [string, RegExp][] = [
  ["home", /ferreter|foco|bombill|clavo|tornill|pintura|aseo|escoba|trapeador|detergente|cortina|sabana|cuarto|hogar/],
  ["health", /droguer|farmac|pastilla|medicament|remedio|acetaminofen|ibuprofeno|medico|odontolog/],
  ["transport", /mecanic|taller|moto|carro|llanta|peaje|soat|gasolina|tanque|\buber\b|\bdidi\b|\btaxi|\bbus\b|buseta|transmilenio|\bsitp\b|parqueadero|pasaje/],
  ["groceries", /supermercado|mercado|\bd1\b|\bara\b|exito|carulla|olimpica|jumbo|tienda|plaza|leche|huevo|\bpan\b|arroz|cereal/],
  ["food", /restaurante|almuerzo|almorc|desayun|cena|comida|tinto|domicilio|rappi|empanada|hamburguesa|pizza|salchipapa|corrientazo|salchich|perro caliente|arepa|bunuelo|pandebono|gaseosa|\bjugo|helado|\bcafe\b|sandwich|\bpollo asado/],
  ["clothes", /\bropa|camisa|camiseta|pantalon|zapato|\btenis\b|vestido|chaqueta|\bmedias\b|\bjean|blusa|sudadera|\bgorra/],
  ["tech", /celular|computador|audifono|cargador|teclado|mouse/],
  ["pets", /\bperro\b(?! caliente)|\bgato|veterinari|concentrado|mascota/],
  ["entertainment", /\bcine\b|rumba|\bbar\b|concierto|discoteca|boleta/],
  ["gifts", /regalo|cumpleanos/],
  ["subscriptions", /netflix|spotify|disney|\bhbo\b|youtube premium|suscripcion/],
  ["rent", /arriendo|alquiler/],
  ["education", /colegio|universidad|matricula|\bcurso\b|cuaderno|semestre/],
  ["utilities", /servicios publicos|internet|factura de (la )?(luz|agua|gas)|recibo de (la )?(luz|agua|gas)|gas natural/],
  ["partner", /\bnovi[oa]\b|\bpareja\b|\bespos[oa]\b/],
  ["travel", /\bhotel|\bvuelo|tiquete aereo|airbnb|hostal/],
];
// Claves que se consideran parientes al contrastar (una salchicha puede ser Mercado o Comida: ambas son coherentes)
const RELATED: Record<string, string[]> = { food: ["groceries"], groceries: ["food"] };
/** Clave raíz de una categoría (las subcategorías como Taxi cuentan como su padre, Transporte) */
function catRootKey(b: Built, id: string | null): string | null {
  const c = id ? b.cats.get(id) : null;
  if (!c) return null;
  return (c.parent ? b.cats.get(c.parent)?.key : null) ?? c.key;
}
/** Claves del léxico que aparecen en el texto */
function lexiconKeys(text: string): string[] {
  const f = fold(text);
  return CAT_WORDS.filter(([, re]) => re.test(f)).map(([k]) => k);
}
/**
 * ¿Hay algo en lo que dijo el usuario que respalde esta categoría? (léxico, pistas aprendidas del usuario o una
 * palabra del nombre de la categoría). Determinístico: cero tokens.
 */
export function categoryEvidence(b: Built, catId: string | null, text: string): boolean {
  const key = catRootKey(b, catId);
  if (!catId || !key) return false;
  if (lexiconKeys(text).some((k) => k === key || RELATED[k]?.includes(key))) return true;
  const words = fold(text).split(/[^a-z0-9]+/).filter(Boolean);
  const set = new Set(words);
  if (b.hints.some((h) => set.has(h.kw) && catRootKey(b, b.toId[h.alias] ?? null) === key)) return true;
  const c = b.cats.get(catId)!;
  const names = [c.name, c.parent ? b.cats.get(c.parent)?.name ?? "" : ""].flatMap((n) => fold(n).split(/[^a-z0-9]+/)).filter((w) => w.length >= 4);
  return words.some((w) => w.length >= 4 && names.some((n) => n.slice(0, 4) === w.slice(0, 4)));
}
/** Categoría de gasto que sugiere el léxico (la primera coincidencia que exista para este usuario) */
export function lexiconCategory(b: Built, text: string): string | null {
  for (const key of lexiconKeys(text)) {
    const c = [...b.cats.values()].find((x) => x.key === key && x.kind === "expense");
    if (c) return c.id;
  }
  return null;
}
/** Categoría probable de un ítem según la parte de la frase donde aparece */
export function guessCategory(text: string, item: string, b: Built): string | null {
  const f = fold(text), it = fold(item);
  const clauses = f.split(/[.;!?]|\b(?:pero|luego|despues|de camino|de paso|tambien|aparte|ademas)\b/);
  const clause = clauses.find((c) => c.includes(it)) ?? clauses.find((c) => it.split(" ").some((w) => w.length > 3 && c.includes(w))) ?? it;
  for (const src of [it, clause]) {
    for (const [key, re] of CAT_WORDS) {
      if (!re.test(src)) continue;
      const c = [...b.cats.values()].find((x) => x.key === key && x.kind === "expense");
      if (c) return c.id;
    }
  }
  return null;
}
/** Pregunta suelta del modelo por un monto ("¿Cuánto te costó el foco?") → propuesta pendiente con esa pregunta */
export function pendingFromQuestion(q: string, text: string, b: Built, now: Date): Proposal | null {
  const name = askedItem(q);
  if (!name) return null;
  const guessed = guessCategory(text, name, b);
  const other = [...b.cats.values()].find((c) => c.key === "other_expense")?.id ?? null;
  return {
    kind: "transaction", type: "expense", amount: 0, date: toTimestamp(bogota(now).date, null, now), description: cap(name),
    category_id: guessed ?? other, category_alternatives: guessed && other ? [other] : [],
    payment: { kind: "account", id: b.defAccount ?? b.accounts[0]?.id ?? null, inferred: true },
    items: [], group_id: "temp-1", confidence: guessed ? 0.7 : 0.5, pending: true, question: q,
  };
}

// ───────────────────────── ingresos explícitos ─────────────────────────
const W = "[a-záéíóúüñ]";
const INCOME_RE = new RegExp(`(?<!${W})(me (entraron|entr[oó]|cayeron|cay[oó]|consignaron|transfirieron|depositaron|pagaron|giraron|llegaron|lleg[oó]|mandaron)|recib[ií]|me hicieron una (consignaci[oó]n|transferencia))(?!${W})`, "i");
const EXPENSE_RE = new RegExp(`(?<!${W})(gast[eé]|pagu[eé]|compr[eé]|me cobraron|le (pagu[eé]|di|mand[eé]|transfer[ií]))(?!${W})`, "i");
/** "Me entraron $50000" sin más: ingreso con la categoría más probable, sin preguntar */
export function incomeFallback(text: string, amounts: number[], b: Built, now: Date): Proposal | null {
  if (!INCOME_RE.test(text) || EXPENSE_RE.test(text) || amounts.length !== 1) return null;
  const f = fold(text);
  const key = /quincena|sueldo|nomina|salario/.test(f) ? "salary" : /vend|venta/.test(f) ? "sales"
    : /devolv|reembols/.test(f) ? "refunds" : /cliente|proyecto|trabajo/.test(f) ? "freelance"
    : /consign|transfir|transferencia|deposit|giraron|mandaron/.test(f) ? "transfers_in" : "other_income";
  const byKey = (k: string) => [...b.cats.values()].find((c) => c.key === k && c.kind === "income")?.id ?? null;
  const category_id = byKey(key) ?? byKey("other_income");
  const alts = ["other_income", "transfers_in", "salary"].map(byKey).filter((id): id is string => !!id && id !== category_id).slice(0, 2);
  return {
    kind: "transaction", type: "income", amount: amounts[0], date: toTimestamp(bogota(now).date, null, now), description: "Ingreso",
    category_id, category_alternatives: alts, payment: { kind: "account", id: b.defAccount ?? b.accounts[0]?.id ?? null, inferred: true },
    items: [], group_id: "temp-1", confidence: 0.8,
  };
}

// ───────────────────────── transferencias entre cuentas propias ─────────────────────────
export interface TransferHint { from: string | null; to: string | null }
type Acc = Built["accounts"][number];
export const accName = (b: Built, id: string | null) => b.accounts.find((a) => a.id === id)?.name ?? "tu cuenta";
const cashAccount = (b: Built): Acc | null => b.accounts.find((a) => a.type === "cash") ?? null;
/** La otra cuenta probable cuando solo se sabe un extremo: la única otra, o la cuenta por defecto */
function otherAccount(b: Built, id: string): string | null {
  if (b.accounts.length === 2) return b.accounts.find((a) => a.id !== id)!.id;
  return b.defAccount && b.defAccount !== id && b.accounts.some((a) => a.id === b.defAccount) ? b.defAccount : null;
}
/** Completa origen/destino; si no se puede, devuelve la pregunta que hay que hacer */
export function completeTransfer(b: Built, from: string | null, to: string | null): { from: string; to: string } | string {
  if (b.accounts.length < 2) return "Para mover plata entre cuentas necesitas al menos dos. Agrega la otra en Más → Cuentas.";
  if (to && !from) from = otherAccount(b, to);
  if (from && !to && b.accounts.length === 2) to = otherAccount(b, from);
  if (!to) return from ? `¿A cuál cuenta pasaste la plata desde ${accName(b, from)}?` : "¿De cuál cuenta a cuál pasaste la plata?";
  if (!from) return `¿De cuál cuenta salió la plata para ${accName(b, to)}?`;
  if (from === to) return "¿De cuál cuenta a cuál pasaste la plata?";
  return { from, to };
}
/** Descripción natural: retiro de efectivo, consignación o transferencia */
export function transferOf(b: Built, from: string, to: string, amount: number, date: string): Proposal {
  const src = b.accounts.find((a) => a.id === from), dst = b.accounts.find((a) => a.id === to);
  const description = dst?.type === "cash" && src?.type !== "cash" ? "Retiro de efectivo"
    : src?.type === "cash" && dst?.type !== "cash" ? `Consignación en ${dst?.name ?? "tu cuenta"}`
    : `Transferencia a ${dst?.name ?? "tu cuenta"}`;
  return { kind: "transfer", account_id: from, to_account_id: to, amount, date, description: description.slice(0, 120) };
}
/** Línea JSONL equivalente (para el estado de la conversación) */
export function transferLine(b: Built, from: string | null, to: string | null, amount?: number | null): string {
  return JSON.stringify({ k: "tr", ...(from && b.toAlias[from] ? { p: b.toAlias[from] } : {}), ...(to && b.toAlias[to] ? { to: b.toAlias[to] } : {}), ...(amount ? { a: amount } : {}) });
}

const TRANSFER_VERB = /(?<![a-z])(transferi|transfiero|transferencia|transferir|pase|paso|pasar|movi|muevo|mover|mande|envie|traslade|traspase|traspaso|recargue|saque|retire|consigne|deposite|meti)(?![a-z])/;
const TRANSFER_EXPLICIT = /interna|entre (mis |las |dos )?cuentas|de una cuenta a otra|a mi otra cuenta/;
const TO_SOMEONE = /(?<![a-z])le (transferi|pase|mande|envie|consigne|deposite|gire)(?![a-z])/;
const ACC_STOP = new Set(["cuenta", "cuentas", "ahorro", "ahorros", "corriente", "banco", "billetera", "mi", "mis", "de", "del", "la", "el", "los", "las", "y", "en", "tarjeta", "personal", "principal"]);
const FILLER = new Set(["mi", "mis", "la", "el", "lo", "los", "las", "tu", "su", "plata", "ahorros", "ahorro", "toda", "todo"]);
const NOUN = new Set(["cuenta", "billetera", "banco", "app", "bolsillo"]);
const FROM_WORDS = new Set(["de", "desde", "del"]);
const TO_WORDS = new Set(["a", "al", "para", "pa", "hacia", "en"]);
const wordRe = (k: string) => new RegExp(`(?<![a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`);

/** Primera mención de cada cuenta en el texto (nombre completo; o una palabra del nombre que no comparta con otra cuenta) */
function accountMentions(b: Built, f: string): { acc: Acc; at: number; len: number }[] {
  const toks = (a: Acc) => fold(a.name).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length >= 3 && !ACC_STOP.has(w));
  const count = new Map<string, number>();
  for (const a of b.accounts) for (const w of new Set(toks(a))) count.set(w, (count.get(w) ?? 0) + 1);
  const out: { acc: Acc; at: number; len: number }[] = [];
  for (const a of b.accounts) {
    const keys = [fold(a.name).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(), ...toks(a).filter((w) => count.get(w) === 1),
      ...(a.type === "cash" ? ["efectivo", "cash"] : [])].filter(Boolean);
    let best: { at: number; len: number } | null = null;
    for (const k of keys) {
      const m = wordRe(k).exec(f);
      if (m && (!best || m.index < best.at)) best = { at: m.index, len: k.length };
    }
    if (best) out.push({ acc: a, ...best });
  }
  return out.sort((x, y) => x.at - y.at);
}
/** ¿"de" (origen) o "a/en/para" (destino) antes de la mención? Salta "mi", "la", "cuenta de"… */
function roleBefore(f: string, at: number, acc: Acc): "from" | "to" | null {
  const words = f.slice(0, at).split(/[^a-z0-9]+/).filter(Boolean).slice(-6).reverse();
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (FILLER.has(w) || NOUN.has(w)) continue;
    // "cuenta de Bancolombia", "a la de Davivienda" (= a la cuenta de Davivienda)
    if (w === "de" && (NOUN.has(words[i + 1] ?? "") || /^(la|el)$/.test(words[i + 1] ?? ""))) { i++; continue; }
    if (FROM_WORDS.has(w)) return "from";
    // "pagué en efectivo" es el medio de pago, no el destino
    if (TO_WORDS.has(w)) return w === "en" && acc.type === "cash" ? null : "to";
    if (/^recargu?e$|^recargar$/.test(w)) return "to"; // "recargué Nequi desde Bancolombia"
    return null;
  }
  return null;
}

/**
 * Lee en código una transferencia entre cuentas propias ("pasé 500 mil de Bancolombia a Nequi", "saqué 100 del cajero",
 * "consigné 50 en Davivienda"). Devuelve null si no lo es: plata que entra de afuera, plata a otra persona o a una tarjeta.
 */
export function transferHint(text: string, b: Built): TransferHint | null {
  const f = fold(text);
  const explicit = TRANSFER_EXPLICIT.test(f);
  if (!explicit && !TRANSFER_VERB.test(f)) return null;
  if (!explicit && (INCOME_RE.test(text) || TO_SOMEONE.test(f))) return null;
  // A una tarjeta de crédito es pago de tarjeta (lo resuelve "tc")
  const cardWords = b.cards.flatMap((c) => [c.name, c.nickname ?? ""]).flatMap((n) => fold(n).replace(/[^a-z0-9 ]+/g, " ").split(/\s+/))
    .filter((w) => w.length >= 3 && !ACC_STOP.has(w) && !b.accounts.some((a) => fold(a.name).split(/\s+/).includes(w)));
  if (/(?<![a-z])tarjeta|credito(?![a-z])/.test(f) || cardWords.some((w) => wordRe(w).test(f))) return null;

  let from: string | null = null, to: string | null = null;
  for (const m of accountMentions(b, f)) {
    // "al Nequi de mi mamá": la cuenta es de otra persona
    if (/^\s+de\s+(mi|mis|un|una|su|la|el)\s+(?!cuenta|otra)/.test(f.slice(m.at + m.len))) continue;
    // "a la de Davivienda" con una tarjeta de ese banco: suena a tarjeta
    if (/(?:^|\s)la de\s*$/.test(f.slice(0, m.at)) && b.cards.some((c) => c.bank && fold(c.bank) === fold(m.acc.name))) return null;
    const role = roleBefore(f, m.at, m.acc);
    if (role === "from" && !from && m.acc.id !== to) from = m.acc.id;
    else if (role === "to" && !to && m.acc.id !== from) to = m.acc.id;
    else if (!role && !from && /(?<![a-z])(saque|retire)(?![a-z])/.test(f)) from = m.acc.id;
  }
  const cash = cashAccount(b);
  // Retiro: "saqué 200 mil del cajero" → del banco al efectivo
  if (cash && !to && /(?<![a-z])(cajero|retire|retiro|saque)(?![a-z])/.test(f) && from !== cash.id) to = cash.id;
  // Consignación: "consigné 50 mil en Bancolombia" → del efectivo a esa cuenta
  if (cash && !from && to && to !== cash.id && /(?<![a-z])(consigne|deposite|meti)(?![a-z])/.test(f)) from = cash.id;
  if (!to && !(explicit && from)) return null;
  return { from, to };
}

// ───────────────────────── asistente 2.0: navegación, deshacer, crear y corregir ─────────────────────────
/** Pantallas a las que Lukas puede llevar (ruta → nombre para decirlo) */
export const SCREENS: Record<string, string> = {
  inicio: "Inicio", movimientos: "Movimientos", reportes: "Reportes", tarjetas: "Tarjetas", cuentas: "Cuentas", metas: "Metas",
  presupuestos: "Presupuestos", suscripciones: "Suscripciones", creditos: "Créditos", categorias: "Categorías", ajustes: "Ajustes",
  notificaciones: "Notificaciones", lukas: "Personalizar a Lukas",
};
const SCREEN_WORDS: [string, RegExp][] = [
  ["inicio", /^(el )?(inicio|home|principal|pantalla principal)$/],
  ["movimientos", /^(mis |los )?(movimientos|historial|transacciones|gastos)$/],
  ["reportes", /^(los |mis )?(reportes?|estadisticas|graficas|informes?)$/],
  ["tarjetas", /^(mis |las )?tarjetas( de credito)?$/],
  ["cuentas", /^(mis |las )?(cuentas|saldos)$/],
  ["metas", /^(mis |las )?metas( de ahorro)?$|^(mis )?ahorros$/],
  ["presupuestos", /^(mis |los )?presupuestos?$/],
  ["suscripciones", /^(mis |las )?suscripciones$/],
  ["creditos", /^(mis |los )?(creditos|prestamos|deudas)$/],
  ["categorias", /^(mis |las )?categorias$/],
  ["ajustes", /^(los )?(ajustes|configuracion)$/],
  ["notificaciones", /^(las |mis )?(notificaciones|alertas)$/],
  ["lukas", /^(personalizar a lukas|el estudio de lukas|la ropa de lukas)$/],
];
const NAV_VERB = /^(?:lukas,? )?(?:abre(?:me)?|abrir|ll[eé]vame a|ve a|vamos a|ir a|entra a|mu[eé]strame|ens[eé][nñ]ame|quiero ver|ver)\s+(?:la pantalla de |la secci[oó]n de |la parte de )?(.+?)[.!?]*$/i;
export function entityRoute(b: Built, id: string): { route: string; label: string } | null {
  const card = b.cards.find((c) => c.id === id);
  if (card) return { route: `tarjetas/${id}`, label: card.name };
  const acc = b.accounts.find((a) => a.id === id);
  return acc ? { route: `cuentas/${id}`, label: acc.name } : null;
}
/** "Abre reportes", "muéstrame la Visa", "llévame a mis metas": se resuelve en código, sin llamar al modelo */
export function navIntent(text: string, b: Built): { route: string; label: string } | null {
  const m = NAV_VERB.exec(text.trim());
  if (!m) return null;
  const target = fold(m[1]).replace(/^(el|la|los|las|mi|mis)\s+/, "").trim();
  if (target.split(/\s+/).length > 5) return null;
  for (const [route, re] of SCREEN_WORDS) if (re.test(target) || re.test(fold(m[1]).trim())) return { route, label: SCREENS[route] };
  const bare = target.replace(/^(tarjeta|cuenta)\s+(de\s+)?/, "");
  const card = b.cards.find((c) => [c.name, c.nickname ?? ""].some((n) => n && fold(n) === bare));
  if (card) return { route: `tarjetas/${card.id}`, label: card.name };
  const acc = b.accounts.find((a) => fold(a.name) === bare);
  if (acc) return { route: `cuentas/${acc.id}`, label: acc.name };
  return null;
}
/** "Deshaz eso", "borra el último gasto": borrar lo último registrado, sin llamar al modelo */
const UNDO_RE = /^(?:lukas,? )?(?:deshaz(?:lo)?|deshacer|borra(?:lo)?|bórralo|elimina(?:lo)?|quita(?:lo)?|cancela)\s*(eso|lo [uú]ltimo|lo que (?:acabo de|acab[eé] de) (?:guardar|registrar|anotar)|(?:el|mi) [uú]ltimo(?: (movimiento|gasto|ingreso|registro))?)?[.!]*$/i;
export function undoIntent(text: string): LookupSpec | null {
  const m = UNDO_RE.exec(text.trim());
  if (!m) return null;
  // "borra" o "cancela" solos son ambiguos (también cancelan lo que está en pantalla): exigen un objeto
  if (!m[1] && !/^(lukas,? )?(deshaz|deshacer)/i.test(text.trim())) return null;
  const t = fold(m[2] ?? "");
  return { action: "delete", q: "", date: null, amount: null, txType: t === "gasto" ? "expense" : t === "ingreso" ? "income" : null, changes: {}, last: true };
}

const MONTH_RE = new RegExp(`\\b(${MONTHS.join("|")})\\b(?: (?:de|del) (\\d{4}))?`);
/** Fecha límite de una meta ("diciembre", "en 6 meses", "el 15 de marzo de 2027") → ISO en el futuro, o null */
export function futureDate(expr: string, now: Date): string | null {
  const e = fold(expr);
  if (!e) return null;
  const today = bogota(now).date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(e)) return e > today ? e : null;
  const n = /en (\d+|un|una|dos|tres|seis|doce) (mes|meses|ano|anos)/.exec(e);
  if (n) {
    const k = ({ un: 1, una: 1, dos: 2, tres: 3, seis: 6, doce: 12 } as Record<string, number>)[n[1]] ?? Number(n[1]);
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + (n[2].startsWith("a") ? 12 * k : k));
    return d.toISOString().slice(0, 10);
  }
  const m = MONTH_RE.exec(e);
  if (m) {
    const mi = MONTHS.indexOf(m[1]);
    let y = m[2] ? Number(m[2]) : Number(today.slice(0, 4));
    const day = Number(/(\d{1,2}) de /.exec(e)?.[1] ?? 0);
    const last = new Date(Date.UTC(y, mi + 1, 0)).getUTCDate();
    let iso = `${y}-${String(mi + 1).padStart(2, "0")}-${String(day >= 1 && day <= last ? day : last).padStart(2, "0")}`;
    if (iso <= today && !m[2]) { y++; iso = `${y}${iso.slice(4)}`; }
    return iso > today ? iso : null;
  }
  if (/fin de ano|diciembre|navidad/.test(e)) return `${today.slice(0, 4)}-12-31` > today ? `${today.slice(0, 4)}-12-31` : null;
  return null;
}
/** Suscripción, meta, etc. por nombre aproximado */
export function findByName<T extends { name: string }>(list: T[], name: string): T | null {
  const n = fold(name);
  if (!n) return list.length === 1 ? list[0] : null;
  return list.find((x) => fold(x.name) === n) ?? list.find((x) => fold(x.name).includes(n) || n.includes(fold(x.name))) ?? null;
}

/**
 * Preguntas frecuentes sin parámetros ("¿cómo voy?", "¿cuánto puedo gastar hoy?", "¿en qué gasto más?"): se reconocen
 * en código y van directo a SQL. Cero tokens y la respuesta llega antes. Solo frases completas, para no adivinar.
 */
const QUICK_QUERIES: [RegExp, (m: RegExpExecArray) => { metric: string; per?: string; txType?: Kind }][] = [
  [/^(?:cuanto (?:puedo|me queda para) gastar(?: hoy)?|cuanto me queda(?: para)? hoy|cuanto llevo hoy|como voy hoy)$/, () => ({ metric: "daily" })],
  [/^(?:como voy|como vamos|como van mis (?:finanzas|cuentas|gastos)|como estoy|dame un resumen|resumen(?: del mes)?|como va el mes)$/, () => ({ metric: "overview" })],
  [/^(?:en que (?:gasto|he gastado|gaste|me gasto) mas(?: plata)?(?: (este mes|el mes pasado|esta semana))?|en que se me va la plata|compara(?:me)? con el mes pasado)$/,
    (m) => ({ metric: "breakdown", per: m[1] === "el mes pasado" ? "mes_pasado" : m[1] === "esta semana" ? "semana" : "mes" })],
  [/^(?:cual fue mi ultimo (gasto|movimiento|ingreso)|(?:muestrame |dime )?mis ultimos (gastos|movimientos))$/,
    (m) => ({ metric: "recent", txType: /gasto/.test(m[1] ?? m[2] ?? "") ? "expense" : /ingreso/.test(m[1] ?? "") ? "income" : undefined })],
  [/^(?:como (?:voy a cerrar|cierro|voy a terminar|termino) el mes|proyeccion(?: del mes)?|cuanto voy a gastar este mes)$/, () => ({ metric: "projection" })],
  [/^cuanto (?:llevo|he gastado|llevo gastado|gaste)(?: (este mes|esta semana|hoy|ayer|el mes pasado|la semana pasada))?$/,
    (m) => ({ metric: "spending", per: ({ "este mes": "mes", "esta semana": "semana", hoy: "hoy", ayer: "ayer", "el mes pasado": "mes_pasado", "la semana pasada": "semana_pasada" } as Record<string, string>)[m[1] ?? "este mes"] })],
  [/^cuanto (?:tengo|plata tengo|dinero tengo)(?: en total| en mis cuentas)?$/, () => ({ metric: "balance" })],
];
export function quickQuery(text: string, now: Date): QuerySpec | null {
  const f = fold(text).replace(/^lukas,?\s*/, "").replace(/[¿?¡!.,]/g, "").replace(/\s+/g, " ").trim();
  for (const [re, make] of QUICK_QUERIES) {
    const m = re.exec(f);
    if (!m) continue;
    const q = make(m);
    const per = resolvePeriod(q.per ?? null, now, "mes");
    return { metric: q.metric, ...per, category_id: null, card_id: null, account_id: null, search: null, txType: q.txType ?? null, limit: null, explicit: !!q.per };
  }
  return null;
}

/** "hoy", "ayer", "el lunes", "el 5 de noviembre" (relativo a hoy en Bogotá) */
export function dayLabel(iso: string, now: Date): string {
  const d = bogota(new Date(iso)).date, t = bogota(now).date;
  if (d === t) return "hoy";
  if (d === addDays(t, -1)) return "ayer";
  const diff = (Date.parse(`${t}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 864e5;
  if (diff > 0 && diff < 7) return `el ${WEEKDAYS_ES[weekdayOf(d)]}`;
  const dt = new Date(`${d}T12:00:00Z`);
  return `el ${dt.getUTCDate()} de ${MONTHS[dt.getUTCMonth()]}`;
}
const txName = (t: TxRow, b: Built) => (t.description || b.cats.get(t.category_id ?? "")?.name || "el movimiento").toLowerCase();
/** Movimientos encontrados → tarjeta de corregir o borrar (el más probable; los demás quedan como alternativas) */
export function lookupProposal(spec: LookupSpec, rows: TxRow[], b: Built, now: Date): Proposal | string {
  const list = rows.filter((r) => r && r.id).map((r) => ({ ...r, amount: Number(r.amount), items: Array.isArray(r.items) ? r.items : [] }));
  if (!list.length) return spec.last ? "Todavía no tienes movimientos para deshacer." : "No encontré ese movimiento. ¿Me das otro detalle, como el monto o el día?";
  const [tx, ...alternatives] = list;
  const when = dayLabel(tx.occurred_at, now);
  if (spec.action === "delete") {
    if (tx.debt_id || tx.goal_id) return `${cap(txName(tx, b))} está ligado a un crédito o una meta: bórralo desde esa pantalla.`;
    return { kind: "delete", tx, alternatives: alternatives.slice(0, 3), say: `borro ${txName(tx, b)} de ${money(tx.amount)} de ${when}` };
  }
  const ch = { ...spec.changes };
  if (ch.category_id && tx.type !== "transfer") {
    const kind = b.cats.get(ch.category_id)?.kind;
    if (kind && kind !== (ch.type ?? tx.type)) delete ch.category_id;
  }
  if (tx.type === "transfer") { delete ch.category_id; delete ch.type; }
  if (ch.amount === tx.amount) delete ch.amount;
  if (ch.type === tx.type) delete ch.type;
  if (ch.category_id === tx.category_id) delete ch.category_id;
  const parts: string[] = [];
  if (ch.amount) parts.push(`de ${money(tx.amount)} a ${money(ch.amount)}`);
  if (ch.category_id) parts.push(`a ${b.cats.get(ch.category_id)?.name ?? "otra categoría"}`);
  if (ch.description) parts.push(`con el nombre ${ch.description}`);
  if (ch.card_id || ch.account_id) parts.push(`pagado con ${b.cards.find((c) => c.id === ch.card_id)?.name ?? accName(b, ch.account_id ?? null)}`);
  if (ch.occurred_at) parts.push(`al ${dayLabel(ch.occurred_at, now).replace(/^el /, "")}`);
  if (ch.type) parts.push(ch.type === "income" ? "como ingreso" : "como gasto");
  if (!parts.length) return `${cap(txName(tx, b))} de ${when} ya está así. ¿Qué le cambio?`;
  return { kind: "edit", tx, changes: ch, alternatives: alternatives.slice(0, 3), say: `cambio ${txName(tx, b)} de ${when} ${parts.join(", ")}` };
}

// ───────────────────────── respuestas con plantillas ─────────────────────────
/** Monto dicho en voz: 16000 → "16 mil", 1500000 → "1 millón 500 mil" */
export function spokenMoney(n: number): string {
  const v = Math.round(Number(n) || 0);
  if (v >= 1_000_000) {
    const m = Math.floor(v / 1_000_000), rest = v % 1_000_000;
    return `${m === 1 ? "1 millón" : `${m} millones`}${rest ? ` ${spokenMoney(rest)}` : ""}`;
  }
  if (v >= 1000 && v % 1000 === 0) return `${v / 1000} mil`;
  if (v >= 1000 && v % 100 === 0) return `${Math.floor(v / 1000)} mil ${v % 1000}`;
  return money(v);
}
const NUM_WORDS = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"];
const countWord = (n: number) => NUM_WORDS[n] ?? String(n);

export function recordReply(proposals: Proposal[], b: Built, seed: string): string {
  if (!proposals.length) return "";
  const txs = proposals.filter((p): p is Tx => p.kind === "transaction");
  const pend = txs.filter((p) => p.pending);
  // Varias categorías o algo pendiente: resumen hablado ("Son dos gastos: 16 mil en mercado, y ¿cuánto te costó el foco?")
  // (una transferencia junto a otros registros también se lista: sumarla con gastos confundiría)
  const said = (p: Proposal) => ("say" in p ? p.say : null);
  if (pend.length || (txs.length > 1 && txs.length === proposals.length) || (proposals.length > 1 && proposals.some((p) => p.kind === "transfer" || said(p)))) {
    if (proposals.length === 1 && pend.length === 1) return pend[0].question ?? amountQuestion(pend[0].description);
    const kinds = new Set(txs.map((p) => p.type));
    const noun = kinds.size === 1 && txs.length === proposals.length ? ([...kinds][0] === "income" ? "ingresos" : "gastos") : proposals.some(said) ? "cambios" : "movimientos";
    const done = proposals.filter((p) => !(p.kind === "transaction" && p.pending))
      .map((p) => said(p) ? said(p)! : p.kind === "transfer" ? `${spokenMoney(p.amount)} de ${accName(b, p.account_id)} a ${accName(b, p.to_account_id)}`
        : `${spokenMoney(p.amount)} en ${p.kind === "transaction" ? (b.cats.get(p.category_id ?? "")?.name ?? p.description).toLowerCase() : p.kind === "card_payment" ? "pago de tarjeta" : p.kind === "debt_payment" ? "la cuota" : p.kind === "subscription" ? p.name : "ahorro"}`);
    const asks = pend.map((p) => lowerFirst((p.question ?? amountQuestion(p.description)).replace(/^¿\s*y\s+/i, "¿")));
    const list = done.length > 1 ? `${done.slice(0, -1).join(", ")} y ${done[done.length - 1]}` : done[0] ?? "";
    if (!asks.length) return `Son ${countWord(proposals.length)} ${noun}: ${list}. ¿Los guardo así?`;
    const ask = [asks[0], ...asks.slice(1).map((q) => q.replace(/^¿/, "¿Y "))].join(" ");
    return `Son ${countWord(proposals.length)} ${noun}: ${list ? `${list}, y ` : ""}${ask}`;
  }
  if (proposals.length === 1) {
    const p = proposals[0];
    if (p.kind === "transaction") {
      const cat = b.cats.get(p.category_id ?? "")?.name ?? "";
      // Categoría sin respaldo en lo que dijo: se pregunta en vez de darla por hecha
      if (p.category_unsure) return `Anoté ${p.description.toLowerCase()} por ${money(p.amount)}, pero no estoy seguro de la categoría: la puse en ${cat}. ¿Lo guardo así?`;
      return pick(p.type === "income" ? [
        `Listo, entraron ${money(p.amount)} en ${cat}. ¿Lo guardo así?`,
        `Anotado: ingreso de ${money(p.amount)}. ¿Lo guardo?`,
        `Perfecto, ${money(p.amount)} de ${cat.toLowerCase()}. Revisa y confirma.`,
      ] : [
        `Listo, ${money(p.amount)} en ${cat}. ¿Lo guardo así?`,
        `Anotado: ${p.description.toLowerCase()} por ${money(p.amount)}. ¿Lo guardo?`,
        `Perfecto, ${money(p.amount)} en ${cat}. Revisa y confirma.`,
        `Listo, ¿guardo ${p.description.toLowerCase()} por ${money(p.amount)}?`,
      ], seed);
    }
    if (said(p)) {
      const ask = p.kind === "delete" ? "¿Lo borro?" : p.kind === "edit" ? "¿Lo cambio?" : p.kind === "cancel_subscription" ? "¿La cancelo?" : p.kind === "budget" || p.kind === "daily_limit" ? "¿Lo dejo así?" : "¿La creo?";
      return `Listo: ${said(p)}. ${p.kind === "account" ? "¿La creo?" : ask}`;
    }
    if (p.kind === "transfer") return `Listo, paso ${money(p.amount)} de ${accName(b, p.account_id)} a ${accName(b, p.to_account_id)}. No cuenta como gasto ni ingreso. ¿Lo guardo?`;
    if (p.kind === "card_payment") return `Listo, pago de ${money(p.amount)} a la ${b.cards.find((c) => c.id === p.card_id)?.name ?? "tarjeta"}. ¿Lo guardo?`;
    if (p.kind === "debt_payment") return `Cuota de ${money(p.amount)} de ${b.debts.find((d) => d.id === p.debt_id)?.name ?? "tu crédito"}. ¿La registro?`;
    if (p.kind === "subscription") return `Nueva suscripción: ${p.name} por ${money(p.amount)} ${p.frequency === "yearly" ? "al año" : p.frequency === "weekly" ? "a la semana" : "al mes"}. ¿La guardo?`;
    if (p.kind === "goal_contribution") return `Aporte de ${money(p.amount)} a ${b.goals.find((g) => g.id === p.goal_id)?.name ?? "tu meta"}. ¿Lo guardo?`;
  }
  const total = proposals.reduce((s, p) => s + (Number((p as { amount?: number }).amount) || 0), 0);
  return pick([
    `Listo, te separé ${proposals.length} movimientos por ${money(total)}. ¿Los guardo así?`,
    `Anotado: ${proposals.length} registros. Revísalos y confirma.`,
    `Perfecto, son ${proposals.length} movimientos. ¿Los guardo así?`,
  ], seed);
}

export const OUT_OF_SCOPE = "Puedo anotar gastos, ingresos y transferencias, corregir o borrar movimientos, crear presupuestos, metas y cuentas, llevarte a cualquier pantalla y contarte cómo vas. ¿Qué hacemos?";

type Row = (string | number | null)[];
/** Respuesta a una consulta con los datos calculados en SQL (sin segunda llamada al LLM) */
export function queryReply(q: QuerySpec, d: any, b: Built): string {
  const rows: Row[] = Array.isArray(d?.rows) ? d.rows : [];
  const label = q.label;
  const Label = cap(label);
  const catName = q.category_id ? b.cats.get(q.category_id)?.name : null;
  switch (q.metric) {
    case "spending": case "income": {
      const total = Number(d?.total ?? 0), count = Number(d?.count ?? 0), prev = Number(d?.prev_total ?? 0);
      const past = q.label === "ayer" || q.label.includes("pasad");
      if (q.metric === "income") {
        if (!total) return `${Label} no has registrado ingresos${catName ? ` en ${catName}` : ""}.`;
        return `${Label} ${past ? "te entraron" : "te han entrado"} ${money(total)}${catName ? ` en ${catName}` : ""}.`;
      }
      if (!total) return `${Label} no has registrado gastos${catName ? ` en ${catName}` : ""} todavía.`;
      let s = `${Label} ${past ? "gastaste" : "llevas"} ${money(total)}${catName ? ` en ${catName}` : ` en ${count} ${count === 1 ? "gasto" : "gastos"}`}`;
      const top = Array.isArray(d?.top) ? d.top : [];
      if (!catName && top.length > 1 && label !== "hoy") s += `, sobre todo en ${top[0][0]} (${money(top[0][1])})`;
      s += ".";
      if (prev > 0 && label !== "hoy" && label !== "ayer") {
        const diff = Math.round(((total - prev) / prev) * 100);
        if (Math.abs(diff) >= 5) s += ` Es ${Math.abs(diff)}% ${diff > 0 ? "más" : "menos"} que el periodo anterior.`;
      }
      return s;
    }
    case "balance": {
      if (!rows.length) return "Aún no tienes cuentas registradas.";
      if (q.account_id || rows.length === 1) return `En ${rows[0][0]} tienes ${money(Number(rows[0][1]))}.`;
      const total = rows.reduce((s, r) => s + Number(r[1]), 0);
      return `Tienes ${money(total)} en total: ${rows.slice(0, 4).map((r) => `${r[0]} ${money(Number(r[1]))}`).join(", ")}.`;
    }
    case "card_debt": {
      if (!rows.length) return "Aún no tienes tarjetas registradas.";
      if (q.card_id || rows.length === 1) {
        const [name, , debt, avail] = rows[0];
        return Number(debt) > 0 ? `En la ${name} debes ${money(Number(debt))} y te quedan ${money(Number(avail))} de cupo.` : `La ${name} está al día: no le debes nada.`;
      }
      const total = rows.reduce((s, r) => s + Number(r[2]), 0);
      return total > 0 ? `En tarjetas debes ${money(total)}: ${rows.map((r) => `${r[0]} ${money(Number(r[2]))}`).join(", ")}.` : "Tus tarjetas están al día: no debes nada.";
    }
    case "card_dates": {
      if (!rows.length) return "Aún no tienes tarjetas registradas.";
      return rows.slice(0, 3).map((r) => `La ${r[0]} corta el ${longDate(String(r[5]))} y se paga el ${longDate(String(r[6]))}.`).join(" ");
    }
    case "card_best": {
      if (!rows.length) return "Aún no tienes tarjetas registradas.";
      const today = String(d?.to ?? q.to).slice(0, 10);
      const cards = rows.map((r) => ({ name: r[0], debt: Number(r[2]), available: Number(r[3]), credit_limit: Number(r[4]),
        nickname: r[7], cut_day: Number(r[8]), due_day: Number(r[9]) }));
      const pick = bestCardToday(cards, today);
      if (!pick) return "Ahora ninguna tarjeta tiene cupo cómodo: todas están sin disponible o por encima del 90%.";
      const c = pick.card;
      const who = c.nickname ? `la ${c.name}, tu tarjeta ${c.nickname}` : `la ${c.name}`;
      const why = pick.daysSinceCut <= 7 ? `cortó hace ${pick.daysSinceCut} ${pick.daysSinceCut === 1 ? "día" : "días"}, así que ` : "";
      return `Usa ${who}: ${why}lo que compres hoy lo pagas el ${longDate(pick.payDate)}, en ${pick.daysToPay} días. Te quedan ${money(Math.max(0, c.available))} de cupo.`;
    }
    case "debts": {
      if (!rows.length) return "No tienes créditos registrados.";
      const total = rows.reduce((s, r) => s + Number(r[1]), 0);
      const first = rows[0];
      return `En créditos debes ${money(total)}.${first[3] ? ` La próxima cuota de ${first[0]} es de ${money(Number(first[2]))} el ${longDate(String(first[3]))}.` : ""}`;
    }
    case "subscriptions": {
      if (!rows.length) return "No tienes suscripciones activas.";
      const monthly = rows.reduce((s, r) => s + Number(r[4]), 0);
      return `Pagas ${money(monthly)} al mes en ${rows.length} ${rows.length === 1 ? "suscripción" : "suscripciones"}: ${rows.slice(0, 4).map((r) => r[0]).join(", ")}. La próxima es ${rows[0][0]} el ${longDate(String(rows[0][3]))}.`;
    }
    case "budget": {
      if (!rows.length) return "No tienes presupuestos configurados.";
      return rows.slice(0, 3).map((r) => `${r[0]}: llevas ${money(Number(r[2]))} de ${money(Number(r[3]))} (${Math.round(Number(r[4]))}%).`).join(" ");
    }
    case "goals": {
      if (!rows.length) return "Aún no tienes metas de ahorro.";
      return rows.slice(0, 3).map((r) => `${r[0]}: llevas ${money(Number(r[1]))} de ${money(Number(r[2]))}.`).join(" ");
    }
    case "search": {
      const total = Number(d?.total ?? 0), count = Number(d?.count ?? 0), prev = Number(d?.prev_total ?? 0);
      const what = q.search || catName || "eso";
      const income = q.txType === "income";
      if (!count) return `${Label} no encuentro ${income ? "ingresos" : "gastos"} en ${what}.`;
      let s = `${Label} ${income ? "te han entrado" : label.includes("pasad") || label === "ayer" ? "gastaste" : "llevas"} ${money(total)} en ${what}, ${count === 1 ? "en un solo movimiento" : `en ${count} movimientos`}.`;
      if (prev > 0) {
        const diff = Math.round(((total - prev) / prev) * 100);
        if (Math.abs(diff) >= 5) s += ` Es ${Math.abs(diff)}% ${diff > 0 ? "más" : "menos"} que el periodo anterior.`;
      } else if (!income && label !== "hoy") s += " En el periodo anterior no tuviste.";
      return s;
    }
    case "recent": {
      if (!rows.length) return "No encontré movimientos.";
      const [, at, desc, amount, type] = rows[0];
      const verb = type === "income" ? "te entraron" : type === "transfer" ? "moviste" : "gastaste";
      const now = q.to ? new Date(`${q.to}T23:00:00-05:00`) : new Date();
      return `Lo último: ${String(desc || "un movimiento")}, ${dayLabel(String(at), now)}, ${verb} ${money(Number(amount))}.${rows.length > 1 ? ` Aquí tienes tus últimos ${rows.length}.` : ""}`;
    }
    case "breakdown": {
      const total = Number(d?.total ?? 0), prev = Number(d?.prev_total ?? 0);
      const income = q.txType === "income";
      if (!total || !rows.length) return `${Label} no has registrado ${income ? "ingresos" : "gastos"}.`;
      const pct = (v: number) => Math.round((v / total) * 100);
      const [first, second, third] = rows;
      let s = `${Label} ${income ? "lo que más te entra es" : "en lo que más gastas es"} ${first[1]}: ${money(Number(first[4]))}, el ${pct(Number(first[4]))}%.`;
      if (second) s += ` Le sigue ${second[1]}${third ? ` y luego ${third[1]}` : ""}.`;
      if (prev > 0) {
        const diff = Math.round(((total - prev) / prev) * 100);
        if (Math.abs(diff) >= 3) s += ` En total vas ${Math.abs(diff)}% ${diff > 0 ? "por encima" : "por debajo"} del periodo anterior.`;
        // La categoría que más creció
        const up = rows.filter((r) => Number(r[5]) > 0).map((r) => ({ name: r[1], d: Number(r[4]) - Number(r[5]) })).sort((x, y) => y.d - x.d)[0];
        if (up && up.d > total * 0.05) s += ` Lo que más subió fue ${up.name}.`;
      }
      return s;
    }
    case "daily": {
      const today = Number(d?.today_expense ?? 0), limit = Number(d?.daily_limit ?? 0);
      const monthExp = Number(d?.month_expense ?? 0), day = Math.max(1, Number(d?.day ?? 1));
      if (limit > 0) {
        if (today <= limit) return `Hoy llevas ${money(today)} de ${money(limit)}: te quedan ${money(limit - today)} para hoy.`;
        return `Hoy llevas ${money(today)} y tu límite es ${money(limit)}: te pasaste ${money(today - limit)}.`;
      }
      return `Hoy llevas ${money(today)}. Este mes vas en promedio ${money(Math.round(monthExp / day))} por día.`;
    }
    case "overview": {
      const exp = Number(d?.month_expense ?? 0), inc = Number(d?.month_income ?? 0), prev = Number(d?.prev_expense ?? 0);
      let s = `Este mes llevas ${money(exp)} en gastos y ${money(inc)} en ingresos`;
      if (prev > 0) {
        const diff = Math.round(((exp - prev) / prev) * 100);
        s += Math.abs(diff) >= 5 ? `, ${Math.abs(diff)}% ${diff > 0 ? "más" : "menos"} que el mes pasado a esta altura.` : ", parecido al mes pasado.";
      } else s += ".";
      if (Array.isArray(d?.top) && d.top[0]) s += ` Lo que más pesa es ${d.top[0]}.`;
      const limit = Number(d?.daily_limit ?? 0), today = Number(d?.today_expense ?? 0);
      if (limit > 0) s += today <= limit ? ` Hoy te quedan ${money(limit - today)}.` : ` Hoy te pasaste ${money(today - limit)} de tu límite.`;
      return s;
    }
    case "projection": return "Calculo cómo cierras el mes…";
  }
  return "No encontré datos para esa pregunta.";
}

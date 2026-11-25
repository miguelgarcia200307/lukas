// Catálogo de accesorios de Lukas: datos + SVG internos y fijos (nunca markup del usuario ni de la base de datos).
// Unidades del personaje: cuerpo de radio 33 centrado en (60, 60), ojos en (50.5, 55) y (69.5, 55), boca en (60, 71).
// Cada pieza es una función (h) => SVG que recibe colores como variables CSS (--acc-1, --acc-2 y sus tonos) y la
// geometría de la silueta (P, along) para que todo se apoye en el contorno real, nunca en coordenadas sueltas.
// Carga diferida: solo se importa si la cuenta tiene accesorios o al abrir el editor.
import { SLOTS, isClassic } from './store.js';

export { SLOTS };
import { P, along, A, PALETTE, CREAM } from './items/kit.js';
import { HAIR } from './items/hair.js';
import { HEAD } from './items/head.js';
import { GLASSES, FACIAL, FACE } from './items/face.js';
import { NECK, EXTRAS, SUITS } from './items/body.js';

export { P, along, A, PALETTE };
const PAL = new Set(PALETTE.map((p) => p.hex));

/** Tonos derivados del color elegido: luz arriba a la izquierda (claro) y sombra abajo a la derecha (oscuro). */
export function shades(hex) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  const hsl = (hh, ss, ll) => {
    const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss, p = 2 * ll - q;
    const c = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return `#${[c(hh + 1 / 3), c(hh), c(hh - 1 / 3)].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
  };
  return {
    base: hex,
    light: hsl(h - 0.015, Math.min(1, s * 1.02), Math.min(0.94, l + (1 - l) * 0.42)),
    dark: hsl(h + 0.02, Math.min(1, s * 1.05), Math.max(0.07, l * 0.62)),
  };
}

// ── Catálogo ──────────────────────────────────────────────
const BY_SLOT = { cabello: HAIR, cabeza: HEAD, gafas: GLASSES, vello: FACIAL, cuello: NECK, cara: FACE, extras: EXTRAS, traje: SUITS };
const FRAME = { gafas: 'cara', vello: 'cara', cara: 'cara' };
const SKIN = new Set(['vello', 'cara', 'traje']);
export const ITEMS = [];
for (const slot of SLOTS) {
  for (const it of BY_SLOT[slot]) {
    ITEMS.push({
      slot, icono: '', anclaje: 'espalda', coloreable: false, color2: CREAM, clipAlCuerpo: SKIN.has(slot), animacion: null,
      ocultaSlots: [], ocultaCompleto: false, varianteCon: null, incompatibleCon: [], versionMini: true, ...it,
      marco: FRAME[slot] ?? 'cuerpo',
    });
  }
}
export const BY_ID = new Map(ITEMS.map((it) => [it.id, it]));
export const itemsOf = (slot) => ITEMS.filter((it) => it.slot === slot);

export const SLOT_INFO = {
  cabello: { nombre: 'Cabello', icono: 'M6 14c0-5 3-9 6-9s6 4 6 9M8 9c2 1 6 1 8 0' },
  cabeza: { nombre: 'Cabeza', icono: 'M4 15h16M7 15c0-5 2-8 5-8s5 3 5 8' },
  gafas: { nombre: 'Gafas', icono: 'M3 12h2m14 0h2M5 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M13 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0' },
  vello: { nombre: 'Vello', icono: 'M12 11c-2-1.6-5-1.6-7 1c2 1 4 1 7-.4c3 1.4 5 1.4 7 .4c-2-2.6-5-2.6-7-1Z' },
  cuello: { nombre: 'Cuello', icono: 'M5 9c4 3 10 3 14 0M7 10l-1 9M17 10l1 9M12 12v8' },
  cara: { nombre: 'Detalles', icono: 'M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6Z' },
  extras: { nombre: 'Extras', icono: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z' },
  traje: { nombre: 'Traje', icono: 'M9 4 4.5 6.5 3 11l3 1.2V20h12v-7.8L21 11l-1.5-4.5L15 4c-.6 1.4-1.6 2-3 2s-2.4-.6-3-2Z' },
};

/** Looks sugeridos: un conjunto completo con un toque. */
export const LOOKS = [
  // Héroes
  { id: 'superheroe', nombre: 'Súper Lukas', config: { cabello: 'rizo-heroe', traje: 'traje-super', cuello: 'capa', colores: { cuello: '#E5484D' } } },
  { id: 'murcielago', nombre: 'Murciélago', config: { cabeza: 'capucha-murcielago', traje: 'traje-murcielago', cuello: 'capa-murcielago' } },
  { id: 'aracnido', nombre: 'Arácnido', config: { cabeza: 'mascara-arana', traje: 'traje-arana' } },
  { id: 'rayo', nombre: 'Rayo veloz', config: { cabeza: 'capucha-rayo', traje: 'traje-rayo', extras: 'aura' } },
  { id: 'heroina', nombre: 'Heroína', config: { cabello: 'ondas', cabeza: 'tiara', cuello: 'capa', traje: 'traje-super', colores: { cabello: '#34343A', cuello: '#E5484D', traje: '#E5484D' } } },
  { id: 'ninja', nombre: 'Ninja', config: { cabeza: 'ninja', gafas: 'antifaz', traje: 'sudadera', colores: { traje: '#34343A', cabeza: '#E5484D' } } },
  { id: 'anime', nombre: 'Héroe anime', config: { cabello: 'anime', extras: 'aura', traje: 'sudadera', colores: { traje: '#F5A524', extras: '#4AA8FF' } } },
  // Estilos
  { id: 'ejecutivo', nombre: 'Ejecutivo', config: { cabello: 'raya', cuello: 'corbata', vello: 'lapiz', colores: { cuello: '#E5484D' } } },
  { id: 'costeno', nombre: 'Costeño', config: { cabeza: 'vueltiao', cuello: 'panoleta', vello: 'bigote', colores: { cuello: '#E5484D' } } },
  { id: 'rockero', nombre: 'Rockero', config: { cabello: 'tupe', gafas: 'aviador', cuello: 'cadena', vello: 'patillas' } },
  { id: 'punk', nombre: 'Punk', config: { cabello: 'mohicana', gafas: 'sol', cuello: 'picos', cara: 'cicatriz' } },
  { id: 'fiestero', nombre: 'Fiestero', config: { cabeza: 'fiesta', gafas: 'estrella', cuello: 'hawaiano', cara: 'brillitos' } },
  { id: 'intelectual', nombre: 'Intelectual', config: { cabeza: 'boina', gafas: 'redondas', vello: 'chivera', cuello: 'corbatin', colores: { cabeza: '#34343A', cuello: '#E5484D' } } },
  { id: 'hipster', nombre: 'Hipster', config: { cabello: 'mono', vello: 'barba', gafas: 'cuadradas', traje: 'rayas', extras: 'cafe', colores: { traje: '#34343A' } } },
  { id: 'graduado', nombre: 'Graduado', config: { cabeza: 'birrete', gafas: 'redondas', traje: 'esmoquin', cuello: 'corbatin', colores: { cuello: '#E5484D' } } },
  { id: 'doctor', nombre: 'Doctor', config: { cabello: 'raya', gafas: 'cuadradas', traje: 'bata', cuello: 'estetoscopio' } },
  { id: 'gamer', nombre: 'Gamer', config: { cabello: 'despeinado', gafas: 'visor', traje: 'sudadera', extras: 'audifonos', colores: { traje: '#34343A' } } },
  { id: 'futbolero', nombre: 'Futbolero', config: { cabello: 'degradado', traje: 'futbol', cara: 'pintura-guerra' } },
  { id: 'playero', nombre: 'Playero', config: { cabello: 'ondas', gafas: 'sol', cuello: 'hawaiano', colores: { gafas: '#E5484D' } } },
  { id: 'astronauta', nombre: 'Astronauta', config: { cabello: 'rizos', cabeza: 'espacial', traje: 'astronauta' } },
  { id: 'vikingo', nombre: 'Vikingo', config: { cabeza: 'vikingo', vello: 'vikinga', cuello: 'ruana' } },
  { id: 'realeza', nombre: 'Realeza', config: { cabeza: 'corona', cuello: 'capa-real', vello: 'imperial' } },
  { id: 'mago', nombre: 'Mago', config: { cabeza: 'mago', vello: 'barba', cuello: 'capa', extras: 'varita', colores: { cuello: '#4AA8FF' } } },
  { id: 'pirata', nombre: 'Pirata', config: { cabeza: 'pirata', vello: 'barba-corta', traje: 'rayas', colores: { traje: '#E5484D' } } },
  { id: 'chef', nombre: 'Chef', config: { cabeza: 'chef', vello: 'manubrio', cuello: 'panoleta', colores: { cuello: '#E5484D' } } },
  { id: 'invierno', nombre: 'Invierno', config: { cabeza: 'lana', cuello: 'bufanda', cara: 'rubor', colores: { cabeza: '#E5484D', cuello: '#2BB3C0' } } },
  { id: 'explorador', nombre: 'Explorador', config: { cabeza: 'pescador', cuello: 'panoleta', extras: 'mochila', vello: 'lenador', colores: { cabeza: '#8A5A3B', cuello: '#F5A524' } } },
  { id: 'angelito', nombre: 'Angelito', config: { cabello: 'rizos', cabeza: 'aureola', extras: 'alas-angel', cara: 'rubor', colores: { cabello: '#F5A524' } } },
  { id: 'diablito', nombre: 'Diablito', config: { cabeza: 'cuernos', extras: 'alas-murcielago', cara: 'mejillas-anime', cabello: 'punk', colores: { cabello: '#34343A' } } },
  { id: 'dinosaurio', nombre: 'Dinosaurio', config: { cabeza: 'dino', traje: 'sudadera', colores: { traje: '#3FC59B' } } },
  { id: 'gatito', nombre: 'Gatito', config: { cabeza: 'gato', cara: 'bigotes-gato', cuello: 'corbatin', colores: { cuello: '#FF7EB6' } } },
];

// ── Reglas ────────────────────────────────────────────────
const conflicts = (a, b) => a.incompatibleCon.some((x) => x === b.id || x === b.slot) || b.incompatibleCon.some((x) => x === a.id || x === a.slot);

/** Color vigente de un ítem en una apariencia (solo de la paleta si es coloreable). */
export function colorOf(cfg, item) {
  const c = cfg?.colores?.[item.slot];
  return item.coloreable && PAL.has(c) ? c : item.colorPorDefecto;
}

/**
 * Valida una apariencia (de la base de datos, la caché o el editor): descarta en silencio IDs desconocidos, ítems en
 * un slot que no es el suyo, colores fuera de la paleta y combinaciones incompatibles. Devuelve solo IDs y colores.
 */
export function validateLook(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const colores = {};
  for (const slot of SLOTS) {
    const id = raw[slot];
    const it = typeof id === 'string' ? BY_ID.get(id) : null;
    if (!it || it.slot !== slot) continue;
    if (Object.values(out).some((oid) => typeof oid === 'string' && conflicts(BY_ID.get(oid), it))) continue;
    out[slot] = id;
    const c = raw.colores?.[slot];
    if (it.coloreable && typeof c === 'string' && PAL.has(c.toUpperCase()) && c.toUpperCase() !== it.colorPorDefecto) colores[slot] = c.toUpperCase();
  }
  if (Object.keys(colores).length) out.colores = colores;
  return out;
}

/** Equipa `id` en su slot (o quita el slot con id = null). Resuelve conflictos quitando lo incompatible. */
export function equip(cfg, slot, id, color) {
  const next = { ...cfg, colores: { ...(cfg.colores ?? {}) } };
  const removed = [];
  if (!id) { delete next[slot]; delete next.colores[slot]; }
  else {
    const it = BY_ID.get(id);
    next[slot] = id;
    if (color !== undefined) { if (color && color !== it.colorPorDefecto) next.colores[slot] = color; else delete next.colores[slot]; }
    else if (cfg[slot] !== id) delete next.colores[slot];
    for (const s of SLOTS) {
      if (s === slot || !next[s]) continue;
      const other = BY_ID.get(next[s]);
      if (other && conflicts(it, other)) { removed.push(other); delete next[s]; delete next.colores[s]; }
    }
  }
  if (!Object.keys(next.colores).length) delete next.colores;
  return { config: next, removed };
}

/** Combinación aleatoria que respeta las reglas (nunca vacía ni igual a la actual). */
export function surprise(current = {}, rnd = Math.random) {
  const P_SLOT = { cabeza: 0.6, cabello: 0.6, gafas: 0.45, vello: 0.3, cuello: 0.5, cara: 0.3, extras: 0.3, traje: 0.35 };
  for (let tries = 0; tries < 20; tries++) {
    let cfg = {};
    for (const slot of SLOTS) {
      if (rnd() > P_SLOT[slot]) continue;
      const list = itemsOf(slot);
      const it = list[Math.floor(rnd() * list.length)];
      const color = it.coloreable && rnd() < 0.6 ? PALETTE[Math.floor(rnd() * PALETTE.length)].hex : undefined;
      cfg = equip(cfg, slot, it.id, color).config;
    }
    cfg = validateLook(cfg);
    if (!isClassic(cfg) && JSON.stringify(cfg) !== JSON.stringify(validateLook(current))) return cfg;
  }
  return validateLook({ cabeza: 'corona', gafas: 'corazon' });
}

const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const itemName = (it) => lc(it.nombre);
/** "Lukas con sombrero vueltiao y gafas redondas" */
export function describe(cfg) {
  const names = SLOTS.map((s) => BY_ID.get(cfg?.[s])).filter(Boolean).map(itemName);
  if (!names.length) return 'Lukas';
  return `Lukas con ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`}`;
}
/** "Lukas se quitó el bigote clásico para ponerse las gafas con nariz" */
export const conflictText = (removed, by) => `Lukas se quitó ${removed.art} ${itemName(removed)} para ponerse ${by.art} ${itemName(by)}`;

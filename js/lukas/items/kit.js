// Kit de dibujo de los accesorios de Lukas: geometría de la silueta, figuras y pinceles. Sin DOM (corre en Node).
// Unidades del personaje: cuerpo de radio 33 centrado en (60, 60), ojos en (50.5, 55) y (69.5, 55), boca en (60, 71).
// Cada pieza es una función (h) => SVG que recibe colores como variables CSS (--acc-1, --acc-2 y sus tonos) y usa la
// geometría real de la silueta (P, along) para apoyarse en el contorno, nunca en coordenadas sueltas.
export const TAU = Math.PI * 2;
const R0 = 33, CX = 60, CY = 60;
export const f = (v) => Math.round(v * 10) / 10;
export const pt = (p) => `${f(p[0])} ${f(p[1])}`;
export const rad = (d) => (d * Math.PI) / 180;
const sig = (t) => 1 + 0.035 * Math.sin(2 * t + 0.6) + 0.025 * Math.sin(3 * t + 2.1); // misma firma de lukas-orb.js

// ── Geometría de la silueta ───────────────────────────────
/** Punto de la silueta en `deg` (0 = derecha, −90 = arriba) con desplazamiento radial `off` (número o función). */
export function P(deg, off = 0) {
  const t = rad(deg);
  const r = R0 * sig(((t % TAU) + TAU) % TAU) + (typeof off === 'function' ? off(deg) : off);
  return [CX + r * Math.cos(t), CY + r * Math.sin(t)];
}
/** Recorre la silueta de d1 a d2 (grados) como " L x y …". */
export function along(d1, d2, off = 0, step = 4) {
  const n = Math.max(1, Math.ceil(Math.abs(d2 - d1) / step));
  let s = '';
  for (let i = 0; i <= n; i++) s += ` L${pt(P(d1 + ((d2 - d1) * i) / n, off))}`;
  return s;
}
/** Igual que along pero suavizado (curvas por los mismos puntos). */
export function alongSmooth(d1, d2, off = 0, step = 8) {
  const n = Math.max(2, Math.ceil(Math.abs(d2 - d1) / step));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(P(d1 + ((d2 - d1) * i) / n, off));
  return through(pts);
}
/** Grosor radial que crece hacia la coronilla: `side` en los lados y `top` arriba. */
export const crownOff = (top, side = 0.8, pw = 1.6, center = -90) => (a) => side + (top - side) * Math.pow(Math.max(0, Math.cos(rad(a - center))), pw);
/** Anclajes en el sistema de coordenadas de Lukas. */
export const A = {
  coronilla: P(-90), frente: [60, 38], ojos: [60, 55], entreOjos: [60, 55], ojoIzq: [50.5, 55], ojoDer: [69.5, 55],
  boca: [60, 71], menton: P(90), base: [60, 96], cuello: [60, 84], izq: P(180), der: P(0), espalda: [60, 60],
};

// ── Curvas ───────────────────────────────────────────────
/** Catmull-Rom → Bézier por `pts` (empieza en pts[0], que ya debe ser el punto actual). Devuelve " C… C…". */
export function through(pts, tension = 1) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const k = tension / 6;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${pt(p2)}`;
  }
  return d;
}
/** Curva suave abierta que empieza con M. */
export const curve = (pts, tension = 1) => `M${pt(pts[0])}${through(pts, tension)}`;
/** Curva suave cerrada. */
export function blob(pts) {
  const n = pts.length;
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${pt(p2)}`;
  }
  return d + 'Z';
}
/** Control de una Q entre a y b, desplazado `bend` (perpendicular, en unidades) y corrido `slide` (0…1 a lo largo). */
export function ctrl(a, b, bend = 0, slide = 0.5) {
  const mx = a[0] + (b[0] - a[0]) * slide, my = a[1] + (b[1] - a[1]) * slide;
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  return [mx - (dy / L) * bend, my + (dx / L) * bend];
}
/**
 * Borde de mechones: de raíz en raíz pasando por la punta de cada mechón (curvas con `bend`, negativo hacia el otro
 * lado). roots tiene un punto más que tips. Empieza en roots[0] (punto actual). Devuelve " Q… Q…".
 */
export function locks(roots, tips, bend = 2, bend2 = bend) {
  let d = '';
  for (let k = 0; k < tips.length; k++) {
    const a = roots[k], t = tips[k], b = roots[k + 1];
    d += ` Q${pt(ctrl(a, t, bend))} ${pt(t)} Q${pt(ctrl(t, b, bend2))} ${pt(b)}`;
  }
  return d;
}
/** Mechón suelto (hoja curva) de a a b con ancho `w` y curvatura `bend`. */
export function strand(a, b, w = 3, bend = 3) {
  const c1 = ctrl(a, b, bend + w / 2), c2 = ctrl(a, b, bend - w / 2);
  return `M${pt(a)} Q${pt(c1)} ${pt(b)} Q${pt(c2)} ${pt(a)}Z`;
}

// Espejo horizontal (x → 120 − x) de un path de un solo trazo con comandos absolutos M/L/C/Q/Z, recorrido al revés para
// conservar el sentido (con nonzero, la mitad y su espejo se suman en vez de cancelarse).
export function mirrorPath(d, axis = 60) {
  const tok = d.match(/[MLCQZ]|-?\d*\.?\d+/g);
  const segs = [];
  let i = 0, cmd = '', start = null, cur = null;
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[MLCQZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'Z') break;
    if (cmd === 'M') { start = cur = [num(), num()]; cmd = 'L'; continue; }
    if (cmd === 'L') { const e = [num(), num()]; segs.push({ t: 'L', s: cur, e }); cur = e; }
    else if (cmd === 'C') { const a = [num(), num()], b = [num(), num()], e = [num(), num()]; segs.push({ t: 'C', s: cur, a, b, e }); cur = e; }
    else if (cmd === 'Q') { const a = [num(), num()], e = [num(), num()]; segs.push({ t: 'Q', s: cur, a, e }); cur = e; }
  }
  const m = (p) => `${f(2 * axis - p[0])} ${f(p[1])}`;
  let out = `M${m(cur ?? start)}`;
  for (let k = segs.length - 1; k >= 0; k--) {
    const g = segs[k];
    if (g.t === 'L') out += `L${m(g.s)}`;
    else if (g.t === 'C') out += `C${m(g.b)} ${m(g.a)} ${m(g.s)}`;
    else out += `Q${m(g.a)} ${m(g.s)}`;
  }
  return out + (/Z\s*$/.test(d) ? 'Z' : '');
}
/** Figura simétrica: la mitad izquierda (del centro arriba al centro abajo) + su espejo. */
export const sym = (left) => `${left} ${mirrorPath(left)}`;
/**
 * Espejo directo (sin invertir el recorrido) para cualquier path: comandos absolutos y relativos, H/V y arcos (se
 * invierte el sentido del arco). Sirve para figuras sueltas (círculos, rectángulos); para mitades unidas, mirrorPath.
 */
export function mirrorAny(d, axis = 60) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const ARGS = { M: 2, L: 2, T: 2, C: 6, S: 4, Q: 4, H: 1, V: 1, A: 7, Z: 0 };
  let out = '', i = 0, cmd = '';
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) { cmd = tok[i++]; out += cmd; if (cmd.toUpperCase() === 'Z') continue; }
    const U = cmd.toUpperCase(), abs = cmd === U, n = ARGS[U];
    const a = tok.slice(i, i + n).map(Number);
    i += n;
    if (U === 'A') { a[2] = -a[2]; a[4] = a[4] ? 0 : 1; a[5] = abs ? 2 * axis - a[5] : -a[5]; }
    else if (U === 'H') a[0] = abs ? 2 * axis - a[0] : -a[0];
    else if (U !== 'V') for (let k = 0; k < n; k += 2) a[k] = abs ? 2 * axis - a[k] : -a[k];
    out += `${a.map(f).join(' ')} `;
  }
  return out.trim();
}
/** Una figura y su gemela del otro lado (subtrazos separados). */
export const twin = (d, axis = 60) => `${d} ${mirrorAny(d, axis)}`;
export const circ = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
export const ell = (cx, cy, rx, ry) => `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
/** Rectángulo redondeado. */
export const rrect = (x, y, w, h, r) => `M${f(x + r)} ${f(y)}H${f(x + w - r)}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + r)}V${f(y + h - r)}Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)}H${f(x + r)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - r)}V${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Z`;
/** Domo sobre la cabeza: sigue la silueta de d1 a d2 y cierra con el borde frontal curvo (control en y = ctrlY). */
export const dome = (off, ctrlY, d1 = -160, d2 = -20) => `M${pt(P(d1, off))}${along(d1, d2, off)} Q60 ${ctrlY} ${pt(P(d1, off))}Z`;
/** Banda curva entre dos bordes frontales (para sombras de contacto y puños). */
export const band = (d1, d2, off, c1, c2) => `M${pt(P(d1, off))} Q60 ${c1} ${pt(P(d2, off))} Q60 ${c2} ${pt(P(d1, off))}Z`;
/** Banda que abraza la silueta entre los radios off1 (adentro) y off2 (afuera), de d1 a d2. */
export const rim = (d1, d2, off1, off2) => `M${pt(P(d1, off2))}${along(d1, d2, off2)}${along(d2, d1, off1)}Z`;
/** Región del cuerpo bajo una línea (para trajes): sigue la silueta de d1 por abajo hasta d2 y cierra con `top`. */
export const below = (d1, d2, top, off = 1.5) => `M${pt(P(d1, off))}${along(d1, d2, off)}${top}Z`;
/** Estrella de 4 puntas (brillitos). */
export const spark = (x, y, r) => `M${f(x)} ${f(y - r)}Q${f(x + r * 0.18)} ${f(y - r * 0.18)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.18)} ${f(y + r * 0.18)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.18)} ${f(y + r * 0.18)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.18)} ${f(y - r * 0.18)} ${f(x)} ${f(y - r)}Z`;
export const star5 = (cx, cy, ro, ri, rot = -90) => {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? ri : ro, a = rad(rot + k * 36);
    d += `${k ? 'L' : 'M'}${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
  }
  return d + 'Z';
};
export const heart = (cx, cy, s) => `M${f(cx)} ${f(cy + 9 * s)}C${f(cx - 6.5 * s)} ${f(cy + 5 * s)} ${f(cx - 10 * s)} ${f(cy + 1 * s)} ${f(cx - 10 * s)} ${f(cy - 3.5 * s)}C${f(cx - 10 * s)} ${f(cy - 7 * s)} ${f(cx - 7.5 * s)} ${f(cy - 9 * s)} ${f(cx - 4.8 * s)} ${f(cy - 9 * s)}C${f(cx - 2.5 * s)} ${f(cy - 9 * s)} ${f(cx - 0.9 * s)} ${f(cy - 7.7 * s)} ${f(cx)} ${f(cy - 6 * s)}C${f(cx + 0.9 * s)} ${f(cy - 7.7 * s)} ${f(cx + 2.5 * s)} ${f(cy - 9 * s)} ${f(cx + 4.8 * s)} ${f(cy - 9 * s)}C${f(cx + 7.5 * s)} ${f(cy - 9 * s)} ${f(cx + 10 * s)} ${f(cy - 7 * s)} ${f(cx + 10 * s)} ${f(cy - 3.5 * s)}C${f(cx + 10 * s)} ${f(cy + 1 * s)} ${f(cx + 6.5 * s)} ${f(cy + 5 * s)} ${f(cx)} ${f(cy + 9 * s)}Z`;
/** Rayo (zigzag) dentro de una caja centrada en (cx, cy) de alto `h`. */
export const bolt = (cx, cy, h, w = h * 0.55) => {
  const p = [[0.18, -0.5], [-0.42, 0.06], [-0.02, 0.06], [-0.2, 0.5], [0.42, -0.1], [0.02, -0.1], [0.2, -0.5]];
  return `M${p.map(([x, y]) => `${f(cx + x * w * 1.6)} ${f(cy + y * h)}`).join('L')}Z`;
};
/** Murciélago estilizado (alas con tres puntas) centrado en (cx, cy) con ancho w. */
export const bat = (cx, cy, w) => {
  const s = w / 40;
  const half = [[0, -3.2], [1.6, -5.6], [2.4, -2.6], [6, -3.4], [12, -6.4], [18.6, -5.6], [20, -0.8], [16.6, 0.6], [14.6, 3.6], [11, 2.2], [8.2, 5.2], [5, 3.2], [2.2, 5], [0, 8]];
  const r = half.map(([x, y]) => `${f(cx + x * s)} ${f(cy + y * s)}`);
  const l = [...half].reverse().slice(1, -1).map(([x, y]) => `${f(cx - x * s)} ${f(cy + y * s)}`);
  return `M${r.join('L')}L${l.join('L')}Z`;
};
// Pseudoaleatorio determinista (texturas iguales en cada render)
export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ── Pinceles ──────────────────────────────────────────────
export const hl = (x, y, rx, ry, rot = -35, o = 0.38) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
// Sombra de contacto: índigo profundo con borde suave (degradado) en la zona de apoyo
let shId = 0;
export const sh = (d, o = 0.26, dir = 'down') => {
  const id = `lksh${++shId}`;
  const g = dir === 'radial'
    ? `<radialGradient id="${id}"><stop offset="0" stop-color="#1B1250" stop-opacity="${o}"/><stop offset="1" stop-color="#1B1250" stop-opacity="0"/></radialGradient>`
    : dir === 'flat' ? ''
      : `<linearGradient id="${id}" x1="0" y1="${dir === 'up' ? 1 : 0}" x2="0" y2="${dir === 'up' ? 0 : 1}"><stop offset="0" stop-color="#1B1250" stop-opacity="${o}"/><stop offset="1" stop-color="#1B1250" stop-opacity="0"/></linearGradient>`;
  return `${g}<path d="${d}" fill="${dir === 'flat' ? '#1B1250' : `url(#${id})`}"${dir === 'flat' ? ` opacity="${o}"` : ''}/>`;
};
// Penumbra: seis copias corridas cada vez más lejos y más tenues (borde suave sin filtros de desenfoque, que costarían
// un re-rasterizado por frame en los Lukas animados). Pegada al borde es casi la opacidad pedida; luego se desvanece.
const PENUMBRA = [[0.2, 0.5], [0.45, 0.35], [0.75, 0.28], [1.1, 0.2], [1.5, 0.14], [2, 0.08]];
/** Sombra proyectada: la misma figura corrida, con borde suave (queda debajo del ítem; solo asoma el borde). */
export const drop = (d, dx = 0.6, dy = 1.8, o = 0.2) => `<g opacity="${f(o * 1.2 * 100) / 100}">${PENUMBRA.map(([k, a]) => `<path d="${d}" fill="#1B1250" opacity="${a}" transform="translate(${f(dx * k)} ${f(dy * k)})"/>`).join('')}</g>`;
/**
 * Sombra que proyecta una pieza ya dibujada (su markup completo, con todo lo que tenga): la silueta exacta corrida hacia
 * abajo, con penumbra, como máscara alfa sobre un velo índigo. Va en la capa de sombras (recortada al cuerpo), así que
 * solo se ve justo bajo el borde real del ítem: el ala del sombrero, la banda de la gorra, la base de los cuernos.
 */
export function castShadow(markup, id, { dx = 0.25, dy = 2.2, o = 0.4 } = {}) {
  // La copia solo aporta forma: sin definiciones repetidas (usa los degradados y recortes del original) ni animación
  const copy = markup.replace(/<(linearGradient|radialGradient|clipPath|mask|filter)\b[\s\S]*?<\/\1>/g, '').replace(/\s(?:data-a|data-o|data-p|id)="[^"]*"/g, '');
  const layers = PENUMBRA.map(([k, a]) => `<g transform="translate(${f(dx * k)} ${f(dy * k)})" opacity="${a}">${copy}</g>`).join('');
  return `<mask id="${id}cs" maskUnits="userSpaceOnUse" x="-80" y="-80" width="280" height="280" style="mask-type:alpha">${layers}</mask><rect x="-40" y="-40" width="200" height="200" fill="#1B1250" opacity="${f(o * 1.2 * 100) / 100}" mask="url(#${id}cs)"/>`;
}
export const line = (d, color, w, o = 1, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"${extra}/>`;
export const fill = (d, paint, extra = '') => `<path d="${d}" fill="${paint}"${extra}/>`;
/** Contenido recortado por una figura. */
export const clip = (id, d, content) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${content}</g>`;
/** Degradado lineal vertical con los tonos del color (claro arriba, oscuro abajo). */
export const vgrad = (id, c = 1, stops = [[0, 'l'], [0.42, ''], [1, 'd']], x2 = 0.18) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="1">${stops.map(([o, t]) => `<stop offset="${o}" stop-color="var(--acc-${c}${t ? `-${t}` : ''})"/>`).join('')}</linearGradient>`;
/** Degradado lineal en unidades del personaje entre dos puntos. */
export const lgrad = (id, a, b, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}">${stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}"${op === 1 ? '' : ` stop-opacity="${op}"`}/>`).join('')}</linearGradient>`;

// ── Paleta curada (sin morados ni índigos que se confundan con el cuerpo) ──
export const PALETTE = [
  { hex: '#C8F35A', nombre: 'Lima' }, { hex: '#FFD23F', nombre: 'Amarillo' }, { hex: '#F5A524', nombre: 'Naranja' },
  { hex: '#F0997B', nombre: 'Coral' }, { hex: '#E5484D', nombre: 'Rojo' }, { hex: '#FF7EB6', nombre: 'Rosa' },
  { hex: '#3FC59B', nombre: 'Menta' }, { hex: '#2F8F5B', nombre: 'Verde' }, { hex: '#2BB3C0', nombre: 'Turquesa' },
  { hex: '#4AA8FF', nombre: 'Cielo' }, { hex: '#8A5A3B', nombre: 'Café' }, { hex: '#34343A', nombre: 'Carbón' },
];
export const GOLD = '#F2BE3C', CREAM = '#FAF5E8', INK = '#24242A', PINK = '#FF8FB8', DEEP = '#2A1C9C';

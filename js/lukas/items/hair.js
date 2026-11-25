// Cabello de Lukas. Cada corte se construye sobre la silueta real: volumen que abraza la cabeza (crownOff), línea de
// nacimiento con mechones (locks/through), patillas que bajan pegadas al borde, pelo trasero detrás del cuerpo para
// los largos, sombra de contacto sobre la piel y brillo/mechones recortados dentro de la masa (clip).
// Nunca baja de y ≈ 46 sobre los ojos (x 46…74) ni toca la boca. Variante 'bajo': lo que asoma bajo un sombrero.
import {
  P, along, crownOff, through, curve, blob, locks, strand, ctrl, mirrorPath, twin, circ, ell, rrect, rng, f, pt, rad,
  line, fill, clip, drop, hl,
} from './kit.js';

const SCALP = '#5848EE';
// Sienes (donde el nacimiento del pelo se encuentra con la patilla)
const TR = P(-28, -5.5), TL = P(-152, -5.5);

// ── Pinceles del pelo ─────────────────────────────────────
/** Degradado del pelo en unidades del personaje (todas las piezas comparten el mismo: sin costuras entre capas). */
const grad = (h, k = 'g', y1 = 2, y2 = 96) => `<linearGradient id="${h.id}${k}" gradientUnits="userSpaceOnUse" x1="52" y1="${y1}" x2="66" y2="${y2}"><stop offset="0" stop-color="${h.c1l}"/><stop offset=".26" stop-color="${h.c1}"/><stop offset=".62" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c1d}"/></linearGradient>`;
/**
 * Masa de pelo: relleno con el degradado, borde interior oscuro (definición), mechones y brillo recortados dentro.
 * o: { edge: paths a remarcar (por defecto el contorno), strands: paths oscuros, lights: paths claros, gloss: [[path, w]] }
 */
function mass(h, d, o = {}, k = 'm') {
  const id = `${h.id}${k}`;
  let s = `${grad(h, `${k}g`)}${fill(d, `url(#${h.id}${k}g)`)}`;
  if (h.mini) return s;
  const edge = (o.edge ?? [d]).map((e) => line(e, h.c1d, o.edgeW ?? 2.2, 0.6)).join('');
  const strands = (o.strands ?? []).map((e) => line(e, h.c1d, o.sw ?? 0.95, 0.5)).join('');
  const lights = (o.lights ?? []).map((e) => line(e, h.c1l, 0.8, 0.45)).join('');
  const gloss = (o.gloss ?? []).map(([e, w = 2.4, dash = '6 2 2.4 2']) => line(e, '#fff', w, 0.36, dash ? ` stroke-dasharray="${dash}"` : '')).join('');
  return s + clip(`${id}c`, d, `${edge}${strands}${lights}${gloss}${o.extra ?? ''}`);
}
/** Pelo de atrás (detrás del cuerpo): un tono más oscuro. */
function back(h, d, o = {}, k = 'b') {
  const id = `${h.id}${k}`;
  let s = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="52" y1="2" x2="66" y2="110"><stop offset="0" stop-color="${h.c1}"/><stop offset=".5" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c1d}"/></linearGradient>${fill(d, `url(#${id}g)`)}`;
  if (h.mini) return s;
  const strands = (o.strands ?? []).map((e) => line(e, h.c1d, 0.95, 0.55)).join('');
  const lights = (o.lights ?? []).map((e) => line(e, h.c1, 0.9, 0.5)).join('');
  return s + clip(`${id}c`, d, `${line(d, h.c1d, 2, 0.6)}${strands}${lights}`);
}
const shadowOf = (d, dy = 2.2) => drop(d, 0.4, dy, 0.24);
/** Brillo partido que sigue la cabeza entre dos ángulos, a `inset` del borde exterior. */
const glossArc = (a1, a2, off, inset = 3, n = 6) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = a1 + ((a2 - a1) * i) / n; pts.push(P(a, (typeof off === 'function' ? off(a) : off) - inset)); }
  return curve(pts);
};

// ── Casquete (masa delantera) ─────────────────────────────
/**
 * Casquete: borde exterior por la silueta (grosor `off`) de aL a aR, patillas pegadas al borde y la línea de
 * nacimiento `fringe` de la sien derecha (TR) a la izquierda (TL). aL/aR ≥ −160/−20 = sin patillas.
 */
function cap(off, fringe, { aL = -186, aR = 6, burnIn = 3.6 } = {}) {
  const burns = aL < -160;
  let d = `M${pt(P(aL, off))}${along(aL, aR, off)}`;
  // Patillas en punta: bajan pegadas al borde y suben por dentro hasta la sien
  d += burns ? ` Q${pt(P(aR + 3, 0))} ${pt(P(aR + 4, -burnIn * 0.45))} Q${pt(P((aR - 28) / 2, -burnIn - 1.8))} ${pt(TR)}` : ` L${pt(TR)}`;
  d += fringe;
  d += burns ? ` Q${pt(P((aL - 152) / 2, -burnIn - 1.8))} ${pt(P(aL - 4, -burnIn * 0.45))} Q${pt(P(aL - 3, 0))} ${pt(P(aL, off))}Z` : 'Z';
  return d;
}
/** Línea de nacimiento suave por puntos (de TR a TL). */
const hairline = (...pts) => through([TR, ...pts, TL]);
// Lados: s = −1 izquierda, 1 derecha. Ángulos de la silueta reflejados (la silueta no es simétrica) y x reflejada.
const pp = (s, a, off) => (s < 0 ? P(a, off) : P(-180 - a, off));
const px = (s, x, y) => (s < 0 ? [x, y] : [120 - x, y]);
/** Pelo trasero de un lado: borde exterior (puntos), punta y regreso por dentro (oculto tras el cuerpo). */
function backSide(s, outer, tips, inner) {
  const o = outer.map((q) => (q.length === 3 ? pp(s, q[0], q[1]) : px(s, q[0], q[1])));
  let d = `M${pt(px(s, 60, 26))} L${pt(o[0])}${through(o)}`;
  let cur = o[o.length - 1];
  for (const t of tips) { const q = px(s, t[0], t[1]); d += ` Q${pt(ctrl(cur, q, s * (t[2] ?? 0)))} ${pt(q)}`; cur = q; }
  for (const q of inner) d += ` L${pt(px(s, q[0], q[1]))}`;
  return `${d} L${pt(px(s, 60, 62))}Z`;
}

// ── Bajo un sombrero: patillas y mechones de las sienes ──
function burnsUnder(h, { len = 188, w = 4.2, tuft = true } = {}) {
  const side = (s) => {
    const a1 = s < 0 ? -150 : -30, a2 = s < 0 ? -len : len - 180;
    const outer = `M${pt(P(a1, 1.4))}${along(a1, a2, 1.4)}`;
    const tip = P(a2, -w * 0.6);
    const inner = ` Q${pt(P((a1 + a2) / 2, -w - 1.4))} ${pt(P(a1, -w - 1.6))}Z`;
    return `${outer} L${pt(tip)}${inner}`;
  };
  const d = `${side(-1)} ${side(1)}`;
  const t = tuft && !h.mini ? fill(`${strand(P(-148, -1), P(-176, 2.6), 3.4, -1.6)} ${strand(P(-32, -1), P(-4, 2.6), 3.4, 1.6)}`, `url(#${h.id}ug)`) : '';
  return `${grad(h, 'ug')}${fill(d, `url(#${h.id}ug)`)}${t}${h.mini ? '' : line(`${curve([P(-152, -2), P(-168, -2.6), P(-180, -2.4)])} ${curve([P(-28, -2), P(-12, -2.6), P(0, -2.4)])}`, h.c1d, 0.9, 0.5)}`;
}

// ── Piezas reutilizables ─────────────────────────────────
const partLine = (d) => line(d, SCALP, 1.1, 0.85);
/** Mechones largos que caen por los lados de la cara (pegados al borde, por fuera de los ojos). */
function sideCurtains(h, { bottom = 100, wave = 0, out = 7 } = {}) {
  const L = [TL, [33.2, 56], [32.4, 66], [33.6 + wave, 76], [36.4 - wave, 86], [38.6 + wave, bottom - 4], [36, bottom]];
  const outerL = [[21 - out * 0.2, bottom - 2], [20 - out * 0.1 - wave, 86], [21 + wave, 72], P(-172, out * 0.5), P(-150, 2)];
  const d = `M${pt(TL)}${through(L)}${through([[36, bottom], ...outerL])} L${pt(TL)}Z`;
  return twin(d);
}

// ── Estilos ──────────────────────────────────────────────
const HAIR = [];
const add = (it) => HAIR.push({ anclaje: 'frente', coloreable: true, versionMini: true, animacion: 'rebote', varianteCon: { cabeza: 'bajo' }, ...it });

// Raya al lado: peinado clásico, raya a la izquierda y todo hacia la derecha
{
  const off = crownOff(4.6, 1);
  const fr = hairline([78.4, 42.4], [68, 40.2], [57.6, 40.4], [48.6, 41.8], [44.4, 43.2], [42.6, 41.6], [39.4, 43.4], [36.4, 45]);
  const d = cap(off, fr);
  add({
    id: 'raya', nombre: 'Raya al lado', art: 'la', icono: '🪮', colorPorDefecto: '#34343A',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h) : `<g data-a="rebote" data-o="66 30">${mass(h, d, {
        strands: ['M46.6 32 C57 27.6 73 28 86.6 38.6', 'M46 37 C56 32.6 71 32.6 84.4 43', 'M47.6 41 C56 37.4 67 37 78 41.4', 'M43.6 33 C39.6 35 36 39 33.4 44.6'],
        lights: ['M50 30.4 C60 27 72 28 82 34'],
        gloss: [[glossArc(-150, -70, off, 3.4), 2.6]],
        extra: partLine('M44 41.4 Q43.8 35 46.8 28.6'),
      })}</g>`),
    },
  });
}

// Copete: lados cortos y un mechón delantero que sube y se riza
{
  const off = crownOff(3, 0.8);
  const fr = hairline([80, 42], [70, 39.6], [60, 39.2], [50, 39.8], [40.6, 42.4]);
  const base = cap(off, fr, { aL: -182, aR: 2 });
  const quiff = 'M39.6 41.6 C35 30 41 17.6 55.4 13.6 C68 10.2 81.6 13.6 85.6 22 C88 27.4 85 31.6 80.4 29.6 C77 28 72.6 25.6 65.6 26.6 C56 28 47.6 34 39.6 41.6Z';
  add({
    id: 'copete', nombre: 'Copete', art: 'el', icono: '💇', colorPorDefecto: '#8A5A3B',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(base)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 182 }) : `${mass(h, base, { strands: ['M44 40 C50 35 58 33 66 33', 'M76 40.4 C72 36 66 34 60 34'], gloss: [[glossArc(-160, -120, off, 2.4, 3), 2]] })}<g data-a="rebote" data-o="62 32">${mass(h, quiff, {
        strands: ['M44 34 C47 24 57 18 70 17.6', 'M50 32 C54 25 62 22 72 22.6', 'M80.6 29.4 C83.6 27.6 84.6 24 82.4 21.4'],
        lights: ['M42.6 30 C46 22 54 17 64 15.6'],
        gloss: [['M47 23 C52 17.4 60 15 68 15.2', 2.6]],
      }, 'q')}</g>`),
    },
  });
}

// Tupé rockero: pompadour alto y patillas largas
{
  const off = crownOff(2.6, 1);
  const fr = hairline([79, 41.6], [69, 39.6], [59, 39.6], [49, 40.6], [41, 43]);
  const base = cap(off, fr, { aL: -196, aR: 14, burnIn: 3.8 });
  const pomp = 'M34.4 43 C29.6 30.6 35.6 15.4 52 10.4 C66.6 6.4 85 9.6 90.6 22 C94 29.4 92.2 37 88 41.6 C84 33.4 74 27.6 62 28 C50 28.4 40 34.6 34.4 43Z';
  add({
    id: 'tupe', nombre: 'Tupé rockero', art: 'el', icono: '🎸', colorPorDefecto: '#34343A',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(base)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 196, w: 4.6 }) : `${mass(h, base, { strands: ['M30.6 50 Q30.4 58 31.6 66', 'M89.6 50 Q90.4 58 89.4 66'] })}<g data-a="rebote" data-o="62 30">${mass(h, pomp, {
        strands: ['M39.6 37 C43 25 55 17 70 16.6', 'M46.6 31.6 C51 24 61 20.6 74 21.6', 'M60.6 27.4 C69 23 80.6 24.6 86.6 32.6', 'M37 40 C36 32 39 24 45 18.6'],
        lights: ['M43 31 C47 22 57 16 68 14.6'],
        gloss: [['M42.6 25.6 C47 17.6 56 13.4 66 13', 3], ['M74 13.6 C80 14.6 85 18 87.6 22.6', 2]],
      }, 'p')}</g>`),
    },
  });
}

// Flequillo de lado: mechones que barren hacia la izquierda
{
  const off = crownOff(3.6, 1);
  const roots = [TR, [78, 40], [69, 37.4], [60, 37.4], [51, 39.2], [43, 42], TL];
  const tips = [[78.6, 47.4], [70.2, 45.4], [60.4, 45.6], [50.4, 45.8], [39.4, 49], [32.6, 54]];
  const d = cap(off, locks(roots, tips, -1.8, -1.2), { aL: -184, aR: 4 });
  add({
    id: 'flequillo', nombre: 'Flequillo de lado', art: 'el', icono: '💁', colorPorDefecto: '#F5A524',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 184 }) : `<g data-a="rebote" data-o="70 32">${mass(h, d, {
        strands: ['M84 34 C76 34 70 38 70.4 45', 'M74 31 C66 32 60 37 60.4 45', 'M64 30 C56 32 51 37 50.6 45', 'M54 30.4 C46 33 41 40 39.6 48.4'],
        lights: ['M80 30 C70 30 62 33 56 38'],
        gloss: [[glossArc(-145, -60, off, 3.6), 2.6]],
      })}</g>`),
    },
  });
}

// Moño alto: recogido limpio con mechones que suben al moño
{
  const off = crownOff(1.8, 0.6);
  const d = cap(off, hairline([77, 40.4], [68, 38.4], [60, 38], [52, 38.4], [43, 40.4]), { aL: -176, aR: -4, burnIn: 3 });
  add({
    id: 'mono', nombre: 'Moño alto', art: 'el', icono: '🍡', colorPorDefecto: '#8A5A3B', color2: '#FF7EB6', anclaje: 'coronilla',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d, 1.8)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 176 }) : `${mass(h, d, {
        strands: ['M38.6 44 C44 34 51 28 57.6 23.4', 'M48 39.6 C51.6 32 55 27 58.6 23.6', 'M72 39.6 C68.4 32 65 27 61.4 23.6', 'M81.4 44 C76 34 69 28 62.4 23.4'],
        gloss: [[glossArc(-150, -110, off, 2.4, 3), 2]],
      })}<g data-a="rebote" data-o="60 23">${mass(h, circ(60, 13.2, 9.4), {
        strands: ['M52.4 12 C54 6.6 62 5.4 66 9.6', 'M53 16 C56 19 64 19.4 67.4 14.6', 'M56 9.6 C59 8 63 9 63.6 12.4'],
        gloss: [['M53.6 10.4 C55 7 58.4 5.6 61.6 6', 2.2, '']],
      }, 'n')}${fill(rrect(52.6, 19.6, 14.8, 3.8, 1.9), h.f2)}${h.mini ? '' : hl(56, 20.6, 2.4, 0.7, 0, 0.5)}</g>`),
    },
  });
}

// Recién levantado: puntas en todas las direcciones
{
  const spikes = [[-176, 5, -2], [-160, 8, 2], [-144, 7, -2], [-128, 11, 3], [-112, 8, -3], [-97, 13, 3], [-82, 9, -2], [-66, 12, 3], [-50, 8, -2], [-34, 9, 2], [-16, 5, -2]];
  const outer = (() => {
    let d = `M${pt(P(-188, 1))}${along(-188, -184, 1)}`;
    for (let i = 0; i < spikes.length; i++) {
      const [a, len, bend] = spikes[i];
      const r0 = P(a - 7, 2), tip = P(a + bend, len), r1 = P(a + 8, 2);
      d += ` L${pt(r0)} Q${pt(ctrl(r0, tip, -bend * 0.7))} ${pt(tip)} Q${pt(ctrl(tip, r1, -bend * 0.7))} ${pt(r1)}`;
    }
    return d + along(-8, 4, 1);
  })();
  const roots = [TR, [78, 41], [70, 39.6], [61, 39], [52, 40], [44, 42], TL];
  const tips = [[80.6, 48], [72.4, 45.6], [64, 45], [55.4, 45.2], [45.2, 46.6], [36.6, 50.6]];
  const d = `${outer} L${pt(P(4, -3.6))} Q${pt(P(-10, -5.2))} ${pt(TR)}${locks(roots, tips, 1.4, -1.6)} Q${pt(P(-170, -5.2))} ${pt(P(-188, -3.6))}Z`;
  add({
    id: 'despeinado', nombre: 'Recién levantado', art: 'el', icono: '🛌', colorPorDefecto: '#F5A524', anclaje: 'coronilla', animacion: 'resorte',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 186, w: 4.6 }) : `${mass(h, d, {
        strands: ['M42 40 C44 33 46 28 45 22', 'M56 39 C57 31 58 26 57.4 18', 'M68 39 C69 32 72 27 76 22', 'M80 44 C83 38 86 34 90 31'],
        gloss: [['M40 33 C46 27 54 24 62 24.4', 2.4]],
      })}${h.mini ? '' : `<g data-a="resorte" data-o="62 25">${mass(h, 'M59 26 Q58.6 15 66.6 6.4 Q65.6 14 66 25.6Z', { edge: [] }, 'k')}</g>`}`),
    },
  });
}

// Rizos afro: nube grande detrás y borde rizado sobre la frente
{
  const cloudD = (cx, cy, rx, ry, n = 20, a1 = 146, a2 = 394) => {
    const at = (a) => [cx + rx * Math.cos(rad(a)), cy + ry * Math.sin(rad(a))];
    let d = `M${pt(at(a1))}`;
    for (let i = 1; i <= n; i++) {
      const p0 = at(a1 + ((a2 - a1) * (i - 1)) / n), p1 = at(a1 + ((a2 - a1) * i) / n);
      d += ` Q${pt(ctrl(p0, p1, -4.6))} ${pt(p1)}`;
    }
    return `${d} L84 70 L36 70Z`;
  };
  const cloud = cloudD(60, 38, 45, 36);
  const squashed = cloudD(60, 49, 42, 23, 18, 150, 390);
  const roots = [TR, [79, 43.6], [72, 40.6], [64.6, 39.6], [57, 39.6], [49.6, 40.6], [42.6, 43.4], TL];
  const scallop = (() => {
    let d = '';
    for (let k = 0; k < roots.length - 1; k++) d += ` Q${pt(ctrl(roots[k], roots[k + 1], 3.2))} ${pt(roots[k + 1])}`;
    return d;
  })();
  const frontD = `M${pt(P(-196, 2))}${along(-196, 16, 2)} L${pt(P(16, -3.6))} Q${pt(P(-6, -5.6))} ${pt(TR)}${scallop} Q${pt(P(-174, -5.6))} ${pt(P(-196, -3.6))}Z`;
  const curls = (seed, n, area) => {
    const r = rng(seed);
    let d = '';
    for (let i = 0; i < n; i++) {
      const [x0, y0, w, hh] = area;
      const x = x0 + r() * w, y = y0 + r() * hh, s = 1.6 + r() * 1.4, a = r() * 6;
      d += `M${f(x + s * Math.cos(a))} ${f(y + s * Math.sin(a))}A${f(s)} ${f(s)} 0 1 1 ${f(x + s * Math.cos(a + 2.6))} ${f(y + s * Math.sin(a + 2.6))}`;
    }
    return d;
  };
  add({
    id: 'afro', nombre: 'Rizos afro', art: 'los', icono: '🌀', colorPorDefecto: '#34343A', anclaje: 'coronilla',
    piezas: {
      atras: (h) => (h.v === 'bajo'
        ? mass(h, squashed, { edge: [squashed], strands: [curls(5, 26, [18, 28, 84, 32])], lights: [curls(6, 8, [20, 30, 20, 10])] }, 'c')
        : `<g data-a="rebote" data-o="60 30">${mass(h, cloud, { edge: [cloud], strands: [curls(3, 46, [16, 2, 88, 46])], lights: [curls(4, 18, [22, 4, 60, 22])], gloss: [['M30 20 C36 10 48 4 60 3.4', 3]] }, 'c')}</g>`),
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(frontD)),
      adelante: (h) => (h.v === 'bajo' ? '' : mass(h, frontD, { edge: [`M${pt(TR)}${scallop}`], strands: [curls(9, 16, [30, 28, 62, 12])] })),
    },
  });
}

// Cresta mohicana: lados rapados (en la piel) y cresta central
{
  const roots = [[52.4, 40.6], [53.6, 25], [56.4, 19.6], [63.6, 19.6], [66.4, 25], [67.6, 40.6]];
  const tips = [[44, 13.6], [51, 5], [60, 0.6], [69, 5], [76, 13.6]];
  const crest = `M${pt(roots[0])}${locks(roots, tips, 1.6, -1.6)} Q60 45 ${pt(roots[0])}Z`;
  const shaved = `M${pt(P(-196, 1))}${along(-196, 16, 1)} L${pt(P(16, -4))} Q${pt(P(-8, -6))} ${pt(TR)}${hairline([77, 41.6], [60, 40.4], [43, 41.6])} Q${pt(P(-172, -6))} ${pt(P(-196, -4))}Z`;
  const stubble = (() => {
    const r = rng(21);
    let d = '';
    for (let i = 0; i < 150; i++) {
      const a = rad(-200 + r() * 220), rr = 20 + r() * 13;
      const x = 60 + rr * Math.cos(a), y = 58 + rr * Math.sin(a);
      if (y > 56 || (x > 50 && x < 70)) continue;
      d += `M${f(x)} ${f(y)}h.01`;
    }
    return d;
  })();
  HAIR.push({
    id: 'mohicana', nombre: 'Cresta mohicana', art: 'la', icono: '🦔', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D', versionMini: true,
    animacion: 'rebote',
    piezas: {
      piel: (h) => `${fill(shaved, '#1B1250', ' opacity=".16"')}${h.mini ? '' : line(stubble, '#1B1250', 0.8, 0.4)}`,
      sombra: () => shadowOf('M50 30 L70 30 L68 41 Q60 44 52 41Z', 1.6),
      adelante: (h) => `<g data-a="rebote" data-o="60 32">${mass(h, crest, {
        strands: ['M56 38 C54 30 50 22 46 15.6', 'M58.6 38 C57.6 28 55 18 52.6 8', 'M61.4 38 C62.4 28 65 18 67.4 8', 'M64 38 C66 30 70 22 74 15.6'],
        gloss: [['M57.6 30 C57.4 20 58.6 10 60 3', 2, '']],
      })}</g>`,
    },
  });
}

// Puntas punk: picos que salen de toda la coronilla
{
  const spikesD = (angles, len, w = 6.6) => angles.map((a, i) => {
    const L = typeof len === 'function' ? len(i, a) : len;
    const b1 = P(a - w, -1), tip = P(a + 1.6, L), b2 = P(a + w, -1);
    return `M${pt(b1)} Q${pt(ctrl(b1, tip, -1))} ${pt(tip)} Q${pt(ctrl(tip, b2, -1))} ${pt(b2)}Z`;
  }).join('');
  const off = crownOff(2.4, 0.8);
  const roots = [TR, [76, 41.4], [66, 39.6], [56, 39.6], [46, 41], TL];
  const tips = [[78.6, 47], [69, 45.4], [59, 45.4], [49, 45.6], [38.4, 49]];
  const capD = cap(off, locks(roots, tips, 0.6, 0.6), { aL: -182, aR: 2 });
  const ang = [-166, -149, -132, -115, -98, -81, -64, -47, -30, -13];
  const sp = spikesD(ang, (i) => [9, 13, 15, 16, 17, 17, 16, 15, 13, 9][i]);
  add({
    id: 'punk', nombre: 'Puntas punk', art: 'las', icono: '⚡', colorPorDefecto: '#FF7EB6', anclaje: 'coronilla', animacion: 'resorte',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(capD)),
      adelante: (h) => {
        if (h.v === 'bajo') return mass(h, spikesD([-172, -158, -22, -8], 7, 5.4), { edge: [] });
        const rg = `<radialGradient id="${h.id}sr" gradientUnits="userSpaceOnUse" cx="60" cy="60" r="52"><stop offset=".55" stop-color="${h.c1d}"/><stop offset=".72" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c1l}"/></radialGradient>`;
        return `${rg}${fill(sp, `url(#${h.id}sr)`)}${h.mini ? '' : clip(`${h.id}spc`, sp, line(sp, h.c1d, 1.6, 0.5))}${mass(h, capD, { strands: ['M46 40 C48 34 52 31 57 30', 'M74 40 C72 34 68 31 63 30'], gloss: [[glossArc(-150, -80, off, 2, 4), 2]] })}${h.mini ? '' : `<g data-a="resorte" data-o="${pt(P(-90, 0))}">${fill(spikesD([-90], 21, 5), `url(#${h.id}sr)`)}</g>`}`;
      },
    },
  });
}

// Coletas: raya al medio y dos colitas que rebotan
{
  const off = crownOff(2.6, 1);
  const fr = hairline([77, 41.6], [67, 38.8], [61.2, 38.6], [60, 37], [58.8, 38.6], [53, 38.8], [43, 41.6]);
  const d = cap(off, fr, { aL: -178, aR: -2 });
  const tailL = `M31.6 40.4 C22 36.6 12.6 43 11.4 53.4 C10.6 60.4 12.6 67 16.4 72.4${locks([[16.4, 72.4], [19.4, 66], [22.6, 61]], [[16.6, 79.6], [21.4, 70]], -1.4)} C23 54 27 47 31.6 40.4Z`;
  const tailR = mirrorPath(tailL);
  add({
    id: 'coletas', nombre: 'Coletas', art: 'las', icono: '🎀', colorPorDefecto: '#F5A524', color2: '#3FC59B', anclaje: 'izq', animacion: 'resorte',
    piezas: {
      atras: (h) => `<g data-a="resorte" data-o="30 41">${back(h, tailL, { strands: ['M27 43 C19 46 15.6 54 16.6 64', 'M30 46 C24.6 52 21.4 60 21.4 68'], lights: ['M24 41.6 C17.6 44 14 50 13.6 57'] }, 'l')}</g><g data-a="resorte" data-o="90 41" data-p="1.7">${back(h, tailR, { strands: ['M93 43 C101 46 104.4 54 103.4 64', 'M90 46 C95.4 52 98.6 60 98.6 68'], lights: ['M96 41.6 C102.4 44 106 50 106.4 57'] }, 'r')}</g>`,
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => `${h.v === 'bajo' ? burnsUnder(h, { len: 178, tuft: false }) : mass(h, d, {
        strands: ['M58.6 30 C50 31 43 36 38.4 43', 'M61.4 30 C70 31 77 36 81.6 43', 'M55 34 C49 36 45 40 43.4 44'],
        gloss: [[glossArc(-150, -100, off, 3, 4), 2.4], [glossArc(-80, -40, off, 3, 4), 2.4]],
        extra: partLine('M60 37.6 L60 29.6'),
      })}${fill(`${rrect(26.4, 37.4, 7.2, 6.4, 2.6)} ${rrect(86.4, 37.4, 7.2, 6.4, 2.6)}`, h.f2)}${h.mini ? '' : `${hl(28.6, 39.2, 1.4, 0.8, -20, 0.55)}${hl(88.6, 39.2, 1.4, 0.8, -20, 0.55)}`}`,
    },
  });
}

// Rapado: pelo al ras, pintado en la piel con textura
{
  const d = `M${pt(P(-190, 1.2))}${along(-190, 10, 1.2)} L${pt(P(10, -3.4))} Q${pt(P(-8, -5.6))} ${pt(P(-28, -6))}${through([P(-28, -6), [77, 41.8], [68, 40.4], [60, 40.2], [52, 40.4], [43, 41.8], P(-152, -6)])} Q${pt(P(-172, -5.6))} ${pt(P(-190, -3.4))}Z`;
  const dots = (() => {
    const r = rng(33);
    let s = '';
    for (let i = 0; i < 260; i++) {
      const a = rad(-205 + r() * 230), rr = 18 + r() * 16;
      const x = 60 + rr * Math.cos(a), y = 60 + rr * Math.sin(a);
      if (y > 56 || (y > 41 && x > 40 && x < 80)) continue;
      s += `M${f(x)} ${f(y)}l${f(0.5 - r())} ${f(-0.6 - r() * 0.4)}`;
    }
    return s;
  })();
  add({
    id: 'rapado', nombre: 'Rapado', art: 'el', icono: '🪒', colorPorDefecto: '#34343A', animacion: null, varianteCon: { cabeza: 'bajo' },
    piezas: {
      piel: (h) => `${fill(d, h.c1, ` opacity="${h.v === 'bajo' ? 0.38 : 0.55}"`)}${h.mini ? '' : `${line(d, h.c1, 2.6, 0.25)}${line(dots, h.c1d, 0.75, 0.45)}`}`,
      adelante: (h) => (h.v === 'bajo' || h.mini ? '' : line(`M${pt(P(-170, 0.5))}${along(-170, -10, 0.5)}`, h.c1, 1.4, 0.4)),
    },
  });
}

// Degradado: arriba texturizado y lados que se desvanecen
{
  const off = crownOff(4, 0.4, 2.4);
  const roots = [P(-24, -4.6), [77, 40.4], [69, 38.6], [61, 38.2], [53, 38.6], [45, 40.6], P(-156, -4.6)];
  const tips = [[80, 44.4], [72.6, 43.6], [64.6, 43.6], [56.6, 43.4], [48, 44.2], [39.6, 45.4]];
  const top = `M${pt(P(-160, off))}${along(-160, -20, off)} L${pt(P(-24, -4.6))}${locks(roots, tips, -1, 1)} L${pt(P(-160, off))}Z`;
  const fade = `M${pt(P(-146, 1))}${along(-146, -200, 1)} L${pt(P(-200, -3.6))} Q${pt(P(-174, -5.6))} ${pt(P(-148, -7))}Z M${pt(P(-34, 1))}${along(-34, 20, 1)} L${pt(P(20, -3.6))} Q${pt(P(-6, -5.6))} ${pt(P(-32, -7))}Z`;
  add({
    id: 'degradado', nombre: 'Degradado', art: 'el', icono: '💈', colorPorDefecto: '#8A5A3B',
    piezas: {
      piel: (h) => `<linearGradient id="${h.id}fd" gradientUnits="userSpaceOnUse" x1="0" y1="34" x2="0" y2="66"><stop offset="0" stop-color="${h.c1}" stop-opacity=".85"/><stop offset=".5" stop-color="${h.c1d}" stop-opacity=".45"/><stop offset="1" stop-color="${h.c1d}" stop-opacity="0"/></linearGradient>${fill(fade, `url(#${h.id}fd)`)}`,
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(top, 1.8)),
      adelante: (h) => (h.v === 'bajo' ? '' : `<g data-a="rebote" data-o="60 30">${mass(h, top, {
        strands: ['M44 38 C46 32 50 27 56 24', 'M52 38 C54 31 58 27 63 25', 'M62 38 C64 32 68 28 74 27', 'M72 39 C74 34 78 31 82 31'],
        lights: ['M48 30 C52 26 58 24 64 24'],
        gloss: [[glossArc(-150, -70, off, 3, 5), 2.2]],
      })}</g>`),
    },
  });
}

// Melena (bob): puntas hacia adentro a la altura de la mandíbula
{
  const off = crownOff(4, 2.6);
  const backD = `M${pt(P(146, 5.6))}${along(146, 394, (a) => 3 + 2.6 * Math.max(0, Math.sin(rad(a))))} L84 78 L36 78Z`;
  const roots = [TR, [76.6, 39.6], [70, 37.2]];
  const fr = `${locks(roots, [[79, 46.6], [70.6, 44.6]], -1.4)}${through([[70, 37.2], [60, 39.6], [50, 42], [42.6, 44.6], TL])}`;
  const front = `M${pt(P(-206, 5.4))}${along(-206, 26, off)} L${pt([92.4, 82])} Q${pt([88, 76])} ${pt([88.4, 66])} Q${pt([89.4, 54])} ${pt(TR)}${fr} Q${pt([30.6, 54])} ${pt([31.4, 66])} Q${pt([31.6, 76])} ${pt([27.4, 81.6])} Q${pt([22, 78])} ${pt(P(-206, 5.4))}Z`;
  add({
    id: 'melena', nombre: 'Melena corta', art: 'la', icono: '💇‍♀️', colorPorDefecto: '#8A5A3B',
    piezas: {
      atras: (h) => back(h, backD, { strands: ['M24 50 Q22 64 26 76', 'M96 50 Q98 64 94 76'] }),
      sombra: (h) => (h.v === 'bajo' ? shadowOf(sideCurtains(h, { bottom: 80 })) : shadowOf(front)),
      adelante: (h) => mass(h, h.v === 'bajo' ? `M${pt(P(-150, 3))}${along(-150, -206, 3)} Q22 78 27.4 81.6 Q31.6 76 31.4 66 Q30.6 54 ${pt(P(-150, -5))}Z ${mirrorPath(`M${pt(P(-150, 3))}${along(-150, -206, 3)} Q22 78 27.4 81.6 Q31.6 76 31.4 66 Q30.6 54 ${pt(P(-150, -5))}Z`)}` : front, {
        strands: h.v === 'bajo' ? ['M26 52 Q25 64 28 76', 'M94 52 Q95 64 92 76'] : ['M70 32 C58 32 46 38 40 46 C37 54 36 66 34 76', 'M72 34 C80 40 86 48 87 60 C88 68 88 74 90 80', 'M60 30 C50 32 42 38 37 46', 'M26 54 Q25 66 28 78', 'M94 54 Q95 66 92 78'],
        gloss: [[glossArc(-160, -70, off, 3.6, 6), 2.6]],
      }),
    },
  });
}

// Pelo largo liso con raya al medio (pasa por delante, cae sobre los lados)
{
  const off = crownOff(3.2, 2);
  const backD = [-1, 1].map((sd) => backSide(sd, [[-92, 4.6, 0], [-128, 5.4, 0], [-166, 6.4, 0], [20.4, 72], [19.4, 88], [20.6, 103]], [[24.6, 99.4, 0], [28.6, 105, 0], [32.6, 98.6, 0], [36.4, 102, 0]], [[40, 88], [44, 76]])).join(' ');
  const fr = hairline([76, 40.6], [66, 38], [61, 37.8], [60, 36.4], [59, 37.8], [54, 38], [44, 40.6]);
  const capD = cap(off, fr, { aL: -160, aR: -20 });
  const curtains = (wave = 0) => sideCurtains(null, { bottom: 104, wave });
  add({
    id: 'largo', nombre: 'Largo liso', art: 'el', icono: '👱‍♀️', colorPorDefecto: '#8A5A3B',
    piezas: {
      atras: (h) => back(h, backD, { strands: ['M22 60 Q18 82 22 104', 'M98 60 Q102 82 98 104', 'M28 80 Q27 92 30 106', 'M92 80 Q93 92 90 106'], lights: ['M20 52 Q16 70 18 92'] }),
      sombra: (h) => shadowOf(h.v === 'bajo' ? curtains() : `${capD} ${curtains()}`),
      adelante: (h) => mass(h, h.v === 'bajo' ? curtains() : `${capD} ${curtains()}`, {
        edge: h.v === 'bajo' ? [curtains()] : [capD, curtains()],
        strands: ['M58.6 30 C48 32 39 40 35 50', 'M61.4 30 C72 32 81 40 85 50', 'M27 56 Q25 76 30 98', 'M93 56 Q95 76 90 98', 'M32 64 Q31 80 36 96', 'M88 64 Q89 80 84 96'],
        lights: ['M24 52 Q21 70 24 88'],
        gloss: h.v === 'bajo' ? [] : [[glossArc(-150, -100, off, 3, 4), 2.6], [glossArc(-80, -30, off, 3, 4), 2.6]],
        extra: h.v === 'bajo' ? '' : partLine('M60 37 L60 28.6'),
      }),
    },
  });
}

// Ondas largas: raya al lado y ondas que terminan en rizos
{
  const off = crownOff(4.4, 2.4);
  const backD = [-1, 1].map((sd) => backSide(sd, [[-92, 5.6, 0], [-124, 6.6, 0], [-160, 7.4, 0], [17.6, 66], [21.6, 76], [16.4, 86], [19.6, 97]], [[24.6, 101.6, 2.4], [27.6, 95, 2]], [[25.4, 88], [29.6, 80], [36, 80]])).join(' ');
  const fr = `${locks([TR, [77, 40], [70.6, 36.6]], [[80, 47], [72, 44]], -1.6)}${through([[70.6, 36.6], [60, 38.6], [50, 41], [42.6, 43.6], TL])}`;
  const capD = cap(off, fr, { aL: -160, aR: -20 });
  const curtains = sideCurtains(null, { bottom: 102, wave: 2.4 });
  add({
    id: 'ondas', nombre: 'Ondas largas', art: 'las', icono: '🌊', colorPorDefecto: '#F5A524',
    piezas: {
      atras: (h) => back(h, backD, { strands: ['M18 60 C12 70 20 80 16 92', 'M102 60 C108 70 100 80 104 92', 'M26 78 C22 86 28 94 24 102', 'M94 78 C98 86 92 94 96 102'] }),
      sombra: (h) => shadowOf(h.v === 'bajo' ? curtains : `${capD} ${curtains}`),
      adelante: (h) => mass(h, h.v === 'bajo' ? curtains : `${capD} ${curtains}`, {
        edge: h.v === 'bajo' ? [curtains] : [capD, curtains],
        strands: ['M70 32 C58 32 46 38 40 46', 'M72 33 C80 38 85 44 86 52', 'M27 56 C24 66 31 74 28 84 C26 92 33 96 32 100', 'M93 56 C96 66 89 74 92 84 C94 92 87 96 88 100'],
        lights: ['M24 54 C21 64 27 72 24 82'],
        gloss: h.v === 'bajo' ? [] : [[glossArc(-160, -64, off, 3.6, 6), 2.6]],
      }),
    },
  });
}

// Cola de caballo alta: recogido limpio y cola que se mece
{
  const off = crownOff(1.8, 0.6);
  const d = cap(off, hairline([77, 40.4], [68, 38.4], [60, 38], [52, 38.4], [43, 40.4]), { aL: -176, aR: -4, burnIn: 3 });
  const tail = `M58 22.6 C64 9.6 84 8.6 93 21 C100 31 102 46 100 60 C99 70 96 78 91.6 84${locks([[91.6, 84], [92.6, 74], [91, 64]], [[94.6, 90], [93, 80]], 1.6)} C89.6 52 84 36 68 27.6Z`;
  add({
    id: 'cola', nombre: 'Cola de caballo', art: 'la', icono: '🐴', colorPorDefecto: '#8A5A3B', color2: '#E5484D', anclaje: 'coronilla', animacion: 'resorte',
    piezas: {
      atras: (h) => `<g data-a="resorte" data-o="64 22">${back(h, tail, { strands: ['M70 16 C84 16 94 30 96 48', 'M66 22 C80 26 88 40 90 58'], lights: ['M74 13 C86 14 95 24 98 38'] })}</g>`,
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d, 1.8)),
      adelante: (h) => `${h.v === 'bajo' ? burnsUnder(h, { len: 176 }) : mass(h, d, {
        strands: ['M38.6 44 C44 34 54 27 62 23.6', 'M48 39.6 C53 31 58 26.6 63 24', 'M72 39.6 C70 32 67 27 64 24', 'M81.4 44 C78 34 72 28 65.6 24'],
        gloss: [[glossArc(-150, -100, off, 2.4, 4), 2.2]],
      })}${h.v === 'bajo' ? '' : `${fill(ell(63.6, 23.4, 4.2, 2.4), h.f2)}${h.mini ? '' : hl(62.2, 22.6, 1.4, 0.6, -10, 0.55)}`}`,
    },
  });
}

// Dos moños (space buns): raya al medio y dos moñitos arriba
{
  const off = crownOff(2.4, 1);
  const fr = hairline([77, 41.4], [67, 38.6], [61.2, 38.4], [60, 36.8], [58.8, 38.4], [53, 38.6], [43, 41.4]);
  const d = cap(off, fr, { aL: -178, aR: -2 });
  const bun = (h, a, k, p) => {
    const [x, y] = P(a, 5.4);
    return `<g data-a="resorte" data-o="${pt(P(a, 0))}" data-p="${p}">${mass(h, circ(x, y, 8.2), {
      strands: [`M${f(x - 6)} ${f(y - 1)} C${f(x - 4)} ${f(y - 7)} ${f(x + 4)} ${f(y - 7)} ${f(x + 6)} ${f(y - 1)}`, `M${f(x - 5)} ${f(y + 3)} C${f(x - 2)} ${f(y + 6)} ${f(x + 3)} ${f(y + 6)} ${f(x + 5.6)} ${f(y + 2)}`],
      gloss: [[`M${f(x - 5.4)} ${f(y - 2.6)} C${f(x - 4)} ${f(y - 6)} ${f(x - 1)} ${f(y - 7)} ${f(x + 1.6)} ${f(y - 7)}`, 2, '']],
    }, k)}</g>`;
  };
  add({
    id: 'dos-monos', nombre: 'Dos moñitos', art: 'los', icono: '🐼', colorPorDefecto: '#8A5A3B', color2: '#FF7EB6', anclaje: 'coronilla', animacion: 'resorte',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => {
        if (h.v === 'bajo') return burnsUnder(h, { len: 178 });
        return `${bun(h, -130, 'x', 0)}${bun(h, -50, 'y', 1.3)}${mass(h, d, {
          strands: ['M58.6 30 C50 31 43 36 38.4 43', 'M61.4 30 C70 31 77 36 81.6 43'],
          gloss: [[glossArc(-145, -105, off, 3, 4), 2.2], [glossArc(-78, -40, off, 3, 4), 2.2]],
          extra: partLine('M60 37.4 L60 29.4'),
        })}${h.mini ? '' : fill(`${ell(...P(-130, 0.4), 3.6, 1.6)} ${ell(...P(-50, 0.4), 3.6, 1.6)}`, h.f2)}`;
      },
    },
  });
}

// Trenzas: raya al medio y dos trenzas que caen por los lados
{
  const off = crownOff(2.4, 1);
  const fr = hairline([77, 41.4], [67, 38.6], [61.2, 38.4], [60, 36.8], [58.8, 38.4], [53, 38.6], [43, 41.4]);
  const d = cap(off, fr, { aL: -186, aR: 6, burnIn: 4 });
  // Trenza: eslabones en forma de hoja, alternando la inclinación (de arriba a abajo)
  const leaf = (cx, cy, L, W, ang) => {
    const c = Math.cos(rad(ang)), sn = Math.sin(rad(ang));
    const a = [cx - L * c, cy - L * sn], b = [cx + L * c, cy + L * sn];
    const u = [-sn * W * 2, c * W * 2];
    return `M${pt(a)} Q${pt([cx + u[0], cy + u[1]])} ${pt(b)} Q${pt([cx - u[0], cy - u[1]])} ${pt(a)}Z`;
  };
  const braid = (x0, y0, x1, y1, n) => {
    let s2 = '';
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), sc = 1 - 0.28 * t;
      s2 += leaf(x0 + (x1 - x0) * t + (i % 2 ? 1.2 : -1.2) * sc, y0 + (y1 - y0) * t, 5.6 * sc, 3.1 * sc, i % 2 ? 128 : 52);
    }
    return s2;
  };
  const L = braid(27.4, 52, 25, 96, 8), R = braid(92.6, 52, 95, 96, 8);
  add({
    id: 'trenzas', nombre: 'Trenzas', art: 'las', icono: '🪢', colorPorDefecto: '#F5A524', color2: '#E5484D', animacion: 'mecer',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => `${h.v === 'bajo' ? burnsUnder(h, { len: 186, tuft: false }) : mass(h, d, {
        strands: ['M58.6 30 C50 31 43 36 38.4 43', 'M61.4 30 C70 31 77 36 81.6 43', 'M30 50 Q29 56 29.6 62', 'M90 50 Q91 56 90.4 62'],
        gloss: [[glossArc(-150, -100, off, 3, 4), 2.4], [glossArc(-80, -30, off, 3, 4), 2.4]],
        extra: partLine('M60 37.4 L60 29.4'),
      })}<g data-a="mecer" data-o="28 52">${mass(h, L, { edge: [L] }, 'l')}${fill(rrect(21.6, 97.6, 6.8, 3.4, 1.6), h.f2)}${mass(h, strand([25, 100.6], [24, 108], 5, 0), { edge: [] }, 'e')}</g><g data-a="mecer" data-o="92 52" data-p="1.4">${mass(h, R, { edge: [R] }, 'r')}${fill(rrect(91.6, 97.6, 6.8, 3.4, 1.6), h.f2)}${mass(h, strand([95, 100.6], [96, 108], 5, 0), { edge: [] }, 'f')}</g>`,
    },
  });
}

// Rastas: mechones gruesos que caen alrededor
{
  const off = crownOff(3, 1.6);
  const roots = [TR, [78, 42], [70, 40], [62, 39.4], [54, 39.6], [46, 41], [40, 43.4], TL];
  const fr = Array.from({ length: roots.length - 1 }, (_, k) => ` Q${pt(ctrl(roots[k], roots[k + 1], 2.6))} ${pt(roots[k + 1])}`).join('');
  const capD = cap(off, fr, { aL: -160, aR: -20 });
  const dreads = (sd, front) => (front
    ? [[TL, [31.6, 58], [30.6, 70], [31.6, 82]], [P(-158, -1.2), [27.4, 60], [26, 72], [26.6, 86]]]
    : [0, 1, 2, 3, 4].map((k) => [P(-116 - k * 14, 2.4), P(-174 - k * 3, 4.2 + k * 0.8), [24.4 - k * 1.8 + (k % 2) * 1.6, 80 + k * 2], [23 - k * 1.4, 90 + ((k * 7) % 9)]]))
    .map((q) => curve(q.map((v) => (sd < 0 ? v : [120 - v[0], v[1]]))));
  const all = (front) => [...dreads(-1, front), ...dreads(1, front)];
  add({
    id: 'rastas', nombre: 'Rastas', art: 'las', icono: '🦁', colorPorDefecto: '#6B4226', color2: '#F2BE3C', animacion: 'mecer',
    piezas: {
      atras: (h) => `${grad(h, 'dg')}<g fill="none" stroke="url(#${h.id}dg)" stroke-width="4.6" stroke-linecap="round">${all(false).map((d) => `<path d="${d}"/>`).join('')}</g>${h.mini ? '' : `<g fill="none" stroke="${h.c1d}" stroke-width="4.6" stroke-linecap="round" stroke-dasharray="1 2.6" opacity=".45">${all(false).map((d) => `<path d="${d}"/>`).join('')}</g>`}`,
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(capD)),
      adelante: (h) => `${h.v === 'bajo' ? '' : mass(h, capD, { edge: [`M${pt(TR)}${fr}`], strands: ['M44 40 C46 32 50 28 56 26', 'M56 39 C57 31 60 27 64 25.6', 'M68 39.6 C69 33 72 29 76 28'], gloss: [[glossArc(-150, -70, off, 2.6, 5), 2.4]] })}<g data-a="mecer" data-o="32 46">${grad(h, 'fg')}<g fill="none" stroke="url(#${h.id}fg)" stroke-width="4.2" stroke-linecap="round">${all(true).map((d) => `<path d="${d}"/>`).join('')}</g>${h.mini ? '' : `<g fill="none" stroke="${h.c1d}" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="1 2.4" opacity=".45">${all(true).map((d) => `<path d="${d}"/>`).join('')}</g>${fill(`${rrect(26.6, 62, 5.6, 3, 1.2)} ${rrect(87.8, 62, 5.6, 3, 1.2)} ${rrect(31, 70, 5.6, 3, 1.2)} ${rrect(83.4, 70, 5.6, 3, 1.2)}`, h.c2)}`}</g>`,
    },
  });
}

// Rizos cortos: volumen medio con borde rizado
{
  const bumps = (a1, a2, n, offIn, offOut) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = a1 + ((a2 - a1) * (i + 1)) / n, am = a1 + ((a2 - a1) * (i + 0.5)) / n;
      d += ` Q${pt(P(am, offOut))} ${pt(P(a, offIn))}`;
    }
    return d;
  };
  const roots = [TR, [79, 43.4], [72, 40.6], [64.6, 39.6], [57, 39.6], [49.6, 40.6], [42.6, 43], TL];
  const scallop = Array.from({ length: roots.length - 1 }, (_, k) => ` Q${pt(ctrl(roots[k], roots[k + 1], 3))} ${pt(roots[k + 1])}`).join('');
  const d = `M${pt(P(-188, 1.4))}${bumps(-188, 8, 18, 1.4, 6.4)} L${pt(P(8, -3.6))} Q${pt(P(-10, -5.4))} ${pt(TR)}${scallop} Q${pt(P(-170, -5.4))} ${pt(P(-188, -3.6))}Z`;
  const curls = (() => {
    const r = rng(17);
    let s = '';
    for (let i = 0; i < 26; i++) {
      const a = rad(-170 + r() * 160), rr = 22 + r() * 12;
      const x = 60 + rr * Math.cos(a), y = 60 + rr * Math.sin(a), sz = 1.4 + r() * 1.2, ph = r() * 6;
      if (y > 44 && x > 38 && x < 82) continue;
      s += `M${f(x + sz * Math.cos(ph))} ${f(y + sz * Math.sin(ph))}A${f(sz)} ${f(sz)} 0 1 1 ${f(x + sz * Math.cos(ph + 2.8))} ${f(y + sz * Math.sin(ph + 2.8))}`;
    }
    return s;
  })();
  add({
    id: 'rizos', nombre: 'Rizos cortos', art: 'los', icono: '➰', colorPorDefecto: '#8A5A3B',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 186, w: 5 }) : `<g data-a="rebote" data-o="60 30">${mass(h, d, { edge: [d], strands: [curls], gloss: [['M38 30 C44 24 52 21 60 21', 2.6]] })}</g>`),
    },
  });
}

// Puntas de anime: picos enormes hacia arriba y mechones afilados sobre la frente
{
  const spikes = [[-196, 9, -10], [-176, 15, -10], [-156, 22, -8], [-134, 28, -5], [-112, 31, -2], [-90, 34, 0], [-68, 31, 2], [-46, 28, 5], [-24, 22, 8], [-4, 15, 10], [16, 9, 10]];
  let outer = `M${pt(P(-204, 0.6))}`;
  for (const [a, len, lean] of spikes) {
    const r0 = P(a - 9.6, 1.4), tip = P(a + lean, len), r1 = P(a + 9.6, 1.4);
    outer += ` L${pt(r0)} Q${pt(ctrl(r0, tip, 1.2, 0.6))} ${pt(tip)} Q${pt(ctrl(tip, r1, 1.2, 0.4))} ${pt(r1)}`;
  }
  const roots = [P(16, -4), P(-10, -6), TR, [76, 40], [66, 38], [58, 38.6], [50, 40], [42, 42.6], TL, P(-170, -6), P(-196, -4)];
  const tips = [[87.4, 66], [84, 58.6], [77.4, 47.4], [69.4, 46.2], [59.6, 46.4], [47.4, 46.4], [37.4, 52], [32.6, 60], [34, 68], [31, 75]];
  const d = `${outer} L${pt(roots[0])}${locks(roots, tips, 1, 1)} L${pt(P(-204, 0.6))}Z`;
  add({
    id: 'anime', nombre: 'Puntas de anime', art: 'las', icono: '💥', colorPorDefecto: '#FFD23F', anclaje: 'coronilla', animacion: 'resorte',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 194, w: 5.4 }) : `${mass(h, d, {
        strands: ['M60 40 C60 26 60 14 60 -4', 'M50 40 C47 26 43 14 37 4', 'M70 40 C73 26 77 14 83 4', 'M42 44 C36 34 30 26 22 20', 'M78 44 C84 34 90 26 98 20'],
        lights: ['M55 30 C54 20 53 10 52 2'],
        gloss: [['M40 22 C46 16 54 13 62 13', 2.8]],
      })}`),
    },
  });
}

// Rizo de héroe: peinado hacia atrás, brillante, con un rizo sobre la frente
{
  const off = crownOff(3.6, 0.9);
  const fr = hairline([79, 41.6], [70, 39.4], [61.6, 38.8], [54, 39.6], [46.6, 41.2], [43.6, 40.2], [39.6, 42.6]);
  const d = cap(off, fr, { aL: -182, aR: 2 });
  const curl = 'M62.4 38.6 C55.6 37.6 53.6 43.6 57.4 45.4 C60.2 46.6 62.2 44.2 60.4 42.4 C59.2 41.4 57.6 42.2 58.2 43.4';
  add({
    id: 'rizo-heroe', nombre: 'Rizo de héroe', art: 'el', icono: '🦸‍♂️', colorPorDefecto: '#34343A',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : `${shadowOf(d)}${drop(`M55 39 C52 44 56 47.6 60 46 L62 40Z`, 0.4, 1.4, 0.18)}`),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 182 }) : `${mass(h, d, {
        strands: ['M45 34 C56 28 72 28 86 38', 'M45.6 39 C56 34 70 33.6 82 41', 'M43 33 C39 35 36 39 34 44'],
        gloss: [[glossArc(-150, -50, off, 3.2, 7), 3, '9 2 3 2']],
        extra: partLine('M43.6 40.4 Q43.4 34 46.4 28.4'),
      })}${line(curl, h.c1, 2.6)}${h.mini ? '' : line(curl, h.c1l, 0.8, 0.6)}`),
    },
  });
}

// Corte de tazón: flequillo recto y lados parejos
{
  const off = crownOff(4.4, 2.2);
  const d = `M${pt(P(-196, 2.4))}${along(-196, 16, off)} L${pt(P(16, -3))} L${pt(P(-4, -3.4))} Q${pt([88, 47])} ${pt([84, 45])} L36 45 Q32 47 ${pt(P(-176, -3.4))} L${pt(P(-196, -3))}Z`;
  add({
    id: 'hongo', nombre: 'Corte de tazón', art: 'el', icono: '🍄', colorPorDefecto: '#8A5A3B',
    piezas: {
      sombra: (h) => (h.v === 'bajo' ? '' : shadowOf(d)),
      adelante: (h) => (h.v === 'bajo' ? burnsUnder(h, { len: 194, w: 5.4 }) : `<g data-a="rebote" data-o="60 30">${mass(h, d, {
        strands: [Array.from({ length: 13 }, (_, i) => { const x = 38 + i * 3.7; return `M${f(x)} 45 L${f(x + 0.4)} 38`; }).join(''), 'M30 52 L31 58', 'M90 52 L89 58'],
        gloss: [[glossArc(-160, -40, off, 3.6, 8), 3, '10 2.4 3 2.4']],
      })}</g>`),
    },
  });
}

export { HAIR };

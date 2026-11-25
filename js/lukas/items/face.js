// Cara de Lukas: gafas y antifaces (marco de la cara), vello facial y detalles (en la piel, bajo ojos y boca).
import {
  P, along, mirrorPath, sym, twin, circ, ell, spark, star5, heart, rng, f, pt, rad, through, curve, blob, ctrl, rrect, bolt,
  hl, sh, line, fill, clip, GOLD, CREAM, INK, PINK,
} from './kit.js';

// ── Gafas (marco de la cara) ──────────────────────────────
const L = [50.5, 55], RR = [69.5, 55];
const lensGlint = (h, d) => (h.mini ? '' : `<clipPath id="${h.id}gl"><path d="${d}"/></clipPath><g clip-path="url(#${h.id}gl)"><g data-a="destello" data-o="60 55"><path d="M36 70L42 40L46 40L40 70ZM44 70L50 40L51.6 40L45.6 70Z" fill="#fff" opacity=".6"/></g></g>`);
const temples = (color, w = 1.8, y = 53.4, x0 = 41.4) => line(`M${x0} ${y}L28.4 ${y - 1.6}M${120 - x0} ${y}L91.6 ${y - 1.6}`, color, w);
const glassShadow = (d) => `<g transform="translate(0.6 1.6)">${sh(d, 0.14, 'flat')}</g>`;
const roundLens = `${circ(L[0], L[1], 9.3)}${circ(RR[0], RR[1], 9.3)}`;

const GLASSES = [
  {
    id: 'redondas', nombre: 'Gafas redondas', art: 'las', icono: '👓', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(`${circ(L[0], L[1], 9.6)}${circ(RR[0], RR[1], 9.6)}`),
      adelante: (h) => `${fill(roundLens, '#fff', ' opacity=".13"')}${lensGlint(h, roundLens)}${`<path d="${roundLens}" fill="none" stroke="${h.c1}" stroke-width="2.1"/>`}${line('M58.6 52.4Q60 50.4 61.4 52.4', h.c1, 1.8)}${temples(h.c1)}`,
    },
    versionMini: true,
  },
  {
    id: 'cuadradas', nombre: 'Gafas cuadradas', art: 'las', icono: '🤓', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow('M41.6 45H59.4V65H41.6ZM60.6 45H78.4V65H60.6Z'),
      adelante: (h) => {
        const d = 'M45 45H56C58 45 59.4 46.4 59.4 48.4V61.6C59.4 63.6 58 65 56 65H45C43 65 41.6 63.6 41.6 61.6V48.4C41.6 46.4 43 45 45 45ZM64 45H75C77 45 78.4 46.4 78.4 48.4V61.6C78.4 63.6 77 65 75 65H64C62 65 60.6 63.6 60.6 61.6V48.4C60.6 46.4 62 45 64 45Z';
        return `${fill(d, '#fff', ' opacity=".13"')}${lensGlint(h, d)}<path d="${d}" fill="none" stroke="${h.c1}" stroke-width="2.8"/>${fill('M57.8 49.4H62.2V55.6H57.8Z', CREAM)}${h.mini ? '' : line('M58.6 51.2H61.4M58.6 53.8H61.4', '#C9C2B0', 0.7)}${temples(h.c1, 2.2, 52, 41.6)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'aviador', nombre: 'Gafas de aviador', art: 'las', icono: '🕶️', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#34343A', color2: '#D9B45A',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(twin('M41 49.5C41 46.5 44 46 50.5 46C57 46 60 46.5 59.5 49.5C59 56 56 64.5 50 64.5C45 64.5 41 57 41 49.5Z')),
      adelante: (h) => {
        const d = twin('M41 49.5C41 46.5 44 46 50.5 46C57 46 60 46.5 59.5 49.5C59 56 56 64.5 50 64.5C45 64.5 41 57 41 49.5Z');
        return `${fill(d, h.f1, ' opacity=".42"')}${lensGlint(h, d)}<path d="${d}" fill="none" stroke="${h.c2}" stroke-width="1.4"/>${line('M43.4 46.2Q60 44.4 76.6 46.2', h.c2, 1.2)}${line('M59.2 48.6Q60 47.8 60.8 48.6', h.c2, 1.2)}${temples(h.c2, 1.4, 50, 41.2)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'corazon', nombre: 'Gafas de corazón', art: 'las', icono: '💖', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#FF7EB6',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(`${heart(L[0], 55.4, 1.02)}${heart(RR[0], 55.4, 1.02)}`),
      adelante: (h) => {
        const d = `${heart(L[0], 55.4, 1)}${heart(RR[0], 55.4, 1)}`;
        return `${fill(d, h.f1, ' opacity=".3"')}${lensGlint(h, d)}<path d="${d}" fill="none" stroke="${h.c1}" stroke-width="2.2" stroke-linejoin="round"/>${line('M59.6 50.6Q60 49.6 60.4 50.6', h.c1, 1.6)}${temples(h.c1, 1.8, 51.6, 40.6)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'estrella', nombre: 'Gafas de estrella', art: 'las', icono: '⭐', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#FFD23F',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(`${star5(L[0], 55.6, 10.4, 5.8)}${star5(RR[0], 55.6, 10.4, 5.8)}`),
      adelante: (h) => {
        const d = `${star5(L[0], 55.6, 10.2, 5.8)}${star5(RR[0], 55.6, 10.2, 5.8)}`;
        return `${fill(d, h.f1, ' opacity=".28"')}${lensGlint(h, d)}<path d="${d}" fill="none" stroke="${h.c1}" stroke-width="2" stroke-linejoin="round"/>${temples(h.c1, 1.8, 52.4, 40.6)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'tresd', nombre: 'Gafas 3D', art: 'las', icono: '🎬', anclaje: 'ojos', coloreable: false, colorPorDefecto: '#FAF8F2',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow('M38 46H82V64H38Z'),
      adelante: (h) => `${fill('M40.4 47.4H58.8V62.6H40.4Z', '#E5484D', ' opacity=".45"')}${fill('M61.2 47.4H79.6V62.6H61.2Z', '#2BB3C0', ' opacity=".45"')}${lensGlint(h, 'M40.4 47.4H58.8V62.6H40.4ZM61.2 47.4H79.6V62.6H61.2Z')}<path d="M41 46H79C81 46 82 47 82 49V61C82 63 81 64 79 64H64C62 64 61.4 61 60 61C58.6 61 58 64 56 64H41C39 64 38 63 38 61V49C38 47 39 46 41 46ZM40.4 47.4V62.6H58.8V47.4ZM61.2 47.4V62.6H79.6V47.4Z" fill="${h.c1}" fill-rule="evenodd"/>${temples(h.c1, 2, 51, 38.4)}`,
    },
    versionMini: true,
  },
  {
    id: 'monoculo', nombre: 'Monóculo', art: 'el', icono: '🧐', anclaje: 'ojoDer', coloreable: false, colorPorDefecto: GOLD,
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(circ(RR[0], RR[1], 9.8)),
      adelante: (h) => `${fill(circ(RR[0], RR[1], 9.5), '#fff', ' opacity=".14"')}${lensGlint(h, circ(RR[0], RR[1], 9.5))}<circle cx="${RR[0]}" cy="${RR[1]}" r="9.5" fill="none" stroke="${h.c1}" stroke-width="2.2"/>${h.mini ? '' : line('M78.6 58.6C84 66 84.6 76 79 84.6', h.c1, 1, 1, ' stroke-dasharray="1.4 1.6"')}`,
    },
    versionMini: true,
  },
  {
    id: 'pixel', nombre: 'Gafas pixeladas', art: 'las', icono: '😎', anclaje: 'ojos', coloreable: false, colorPorDefecto: '#1E1E22',
    piezas: {
      sombra: () => glassShadow('M37 44H83V47H79V61H75V64H45V61H41V47H37Z'),
      adelante: (h) => {
        const lens = 'M41 46.4H59V60.4H57V62.6H54.6V64.6H45.4V62.6H43V60.4H41ZM61 46.4H79V60.4H77V62.6H74.6V64.6H65.4V62.6H63V60.4H61Z';
        return `${fill(lens, h.c1, ' opacity=".55"')}${fill('M37 44H83V46.6H37Z', h.c1)}${h.mini ? '' : fill('M43 48.6H46V51.6H43ZM46 51.6H49V54.6H46ZM63 48.6H66V51.6H63ZM66 51.6H69V54.6H66Z', '#fff', ' opacity=".75"')}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'esqui', nombre: 'Gafas de esquí', art: 'las', icono: '⛷️', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#4AA8FF', color2: '#34343A',
    animacion: 'destello',
    piezas: {
      atras: (h) => fill('M14 51.6H106V58.4H14Z', h.c2),
      sombra: () => glassShadow('M37 54C37 47 42 44.5 49 44.5L71 44.5C78 44.5 83 47 83 54L83 57C83 63 79 65.5 73 65.5C68 65.5 65 63 62.5 60.5C61 59 59 59 57.5 60.5C55 63 52 65.5 47 65.5C41 65.5 37 63 37 57Z'),
      adelante: (h) => {
        const d = 'M37 54C37 47 42 44.5 49 44.5L71 44.5C78 44.5 83 47 83 54L83 57C83 63 79 65.5 73 65.5C68 65.5 65 63 62.5 60.5C61 59 59 59 57.5 60.5C55 63 52 65.5 47 65.5C41 65.5 37 63 37 57Z';
        return `<linearGradient id="${h.id}sk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD23F"/><stop offset=".5" stop-color="#F5A524"/><stop offset="1" stop-color="#FF7EB6"/></linearGradient>${fill('M26 51.6H38V58.4H26ZM82 51.6H94V58.4H82Z', h.c2)}${fill(d, `url(#${h.id}sk)`, ' opacity=".42"')}${lensGlint(h, d)}<path d="${d}" fill="none" stroke="${h.c1}" stroke-width="3" stroke-linejoin="round"/>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'nariz', nombre: 'Gafas con nariz', art: 'las', icono: '🥸', anclaje: 'ojos', coloreable: false, colorPorDefecto: '#1E1E22', color2: '#F4A9A0',
    incompatibleCon: ['vello'],
    piezas: {
      sombra: () => glassShadow(`${roundLens}${ell(60, 60, 4.4, 4)}`),
      piel: (h) => fill(sym('M60 62.8C55 61.6 48 62.6 44.4 66.6C48.4 68.6 55 67.6 60 66'), h.c1),
      adelante: (h) => `${fill(roundLens, '#fff', ' opacity=".12"')}<path d="${circ(L[0], L[1], 8.8)}${circ(RR[0], RR[1], 8.8)}" fill="none" stroke="${h.c1}" stroke-width="2.8"/>${line('M41.6 44.2Q50.5 39.6 58.8 43.6M61.2 43.6Q69.5 39.6 78.4 44.2', h.c1, 3.2)}${fill(ell(60, 59.6, 4.2, 3.9), h.f2)}${h.mini ? '' : hl(58.6, 58, 1.4, 0.9, -20, 0.6)}${temples(h.c1, 2.2, 53.6, 41.8)}`,
    },
    versionMini: true,
  },
];

// ── Vello facial (cara, recortado al cuerpo, debajo de la boca y los ojos) ──
const MOUTH_HOLE = ell(60, 71.6, 10.4, 6.6);
const MOUTH_HOLE_S = ell(60, 71.8, 9.6, 5.8);
const fullBeard = (inner) => `M${pt(P(158, 3))}${along(158, 22, 3)}${inner}Z`;
// Barba que nace en las patillas, baja por la mandíbula y rodea la boca (bigote incluido)
const FULL_BEARD = `M${pt(P(194, 2))}${along(194, -14, 2)}${through([P(-14, 2), [89.4, 53], [85.6, 60.4], [79.4, 64.6], [71.6, 64.2], [65, 62.2], [60, 63], [55, 62.2], [48.4, 64.2], [40.6, 64.6], [34.4, 60.4], [30.6, 53], P(194, 2)])}Z`;
const BIG_BEARD = `M${pt(P(198, 2))}${along(198, -18, 2)}${through([P(-18, 2), [88.4, 50.6], [84, 57.6], [77.6, 61.8], [70.6, 62], [65, 60.6], [60, 61.6], [55, 60.6], [49.4, 62], [42.4, 61.8], [36, 57.6], [31.6, 50.6], P(198, 2)])}Z`;
const CHIN_TUFT = 'M41.6 84 C46 88 53 90.6 60 90.6 C67 90.6 74 88 78.4 84 C79 92 74 100 66 104.6 L63.4 102 L60.6 107.4 L57.6 102.2 L54.4 104.6 C46 100 41 92 41.6 84Z';
/** Masa de barba: degradado del color, textura de pelos (deterministas) y brillo suave; todo recortado a la figura. */
function beard(h, d, { seed = 1, n = 40, top = 62, curly = false, edge = false } = {}, k = 'v') {
  const id = `${h.id}${k}`;
  const g = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="${top - 4}" x2="0" y2="${top + 40}"><stop offset="0" stop-color="${h.c1}"/><stop offset=".55" stop-color="${h.c1}"/><stop offset="1" stop-color="${h.c1d}"/></linearGradient>`;
  let s = `${g}${fill(d, `url(#${id}g)`, ' fill-rule="evenodd"')}`;
  if (h.mini) return s;
  const r = rng(seed);
  let dk = '', lt = '';
  for (let i = 0; i < n; i++) {
    const x = 26 + r() * 68, y = top + r() * 42, len = 2.2 + r() * 2.2, lean = (x - 60) * 0.05;
    const seg = curly ? `M${f(x)} ${f(y)}q${f(1.6 + lean)} ${f(len * 0.5)} ${f(lean)} ${f(len)}` : `M${f(x)} ${f(y)}q${f(lean + 0.6)} ${f(len * 0.6)} ${f(lean * 1.6)} ${f(len)}`;
    if (i % 4 === 0) lt += seg; else dk += seg;
  }
  return s + clip(`${id}c`, d, `${edge ? line(d, h.c1d, 1.6, 0.5) : ''}${line(dk, h.c1d, 0.8, 0.5)}${line(lt, h.c1l, 0.7, 0.4)}<path d="M36 74 C40 82 48 88 56 90" fill="none" stroke="#fff" stroke-width="2" opacity=".12"/>`);
}
const FACIAL = [
  {
    id: 'bigote', nombre: 'Bigote clásico', art: 'el', icono: '👨', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => `${fill(sym('M60 63C55.6 60.8 47.4 60.4 41.4 65.8C40 67.4 41 69.8 43.2 69.6C49.2 69 55 68.2 60 66.8'), h.f1)}${h.mini ? '' : line('M46 66.6L48 68.6M50.4 65.4L52 67.8M74 66.6L72 68.6M69.6 65.4L68 67.8', h.c1d, 0.9, 0.5)}`,
    },
    versionMini: true,
  },
  {
    id: 'manubrio', nombre: 'Bigote de manubrio', art: 'el', icono: '🥨', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => fill(sym('M60 61.6C56.5 60.8 52 60.9 48 61.9C44.5 62.8 42.2 63.2 41.4 61.7C40.8 60.5 41.6 59.3 42.6 59.6C41.2 57.2 37.6 58.2 38 61.3C38.4 64.8 42.8 65.8 47 64.8C51.5 63.8 56 63.6 60 64.4'), h.f1),
    },
    versionMini: true,
  },
  {
    id: 'lapiz', nombre: 'Bigote lápiz', art: 'el', icono: '✏️', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => fill(sym('M60 65C54.6 64.6 49 64.8 43.6 66.6C43 67 43.4 67.6 44 67.5C49.4 66.8 54.8 66.6 60 66.8'), h.c1),
    },
    versionMini: false,
  },
  {
    id: 'barba', nombre: 'Barba completa', art: 'la', icono: '🧔', anclaje: 'menton', coloreable: true, colorPorDefecto: '#8A5A3B',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `${FULL_BEARD}${MOUTH_HOLE_S}`, { seed: 3, n: 46, top: 62 }),
    },
    versionMini: true,
  },
  {
    id: 'lenador', nombre: 'Barba de leñador', art: 'la', icono: '🪓', anclaje: 'menton', coloreable: true, colorPorDefecto: '#C0552F',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `${BIG_BEARD}${MOUTH_HOLE_S}`, { seed: 7, n: 60, top: 58, curly: true }),
      encima: (h) => beard(h, CHIN_TUFT, { seed: 8, n: 14, top: 86, curly: true, edge: true }, 't'),
    },
    versionMini: true,
  },
  {
    id: 'candado', nombre: 'Candado', art: 'el', icono: '🔒', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => fill(`M60 61.8C54 61.2 48 62.5 46.5 67C45 72 46 80 50 84C53 87 57 88 60 88C63 88 67 87 70 84C74 80 75 72 73.5 67C72 62.5 66 61.2 60 61.8Z${ell(60, 71.6, 9.8, 6.4)}`, h.f1, ' fill-rule="evenodd"'),
    },
    versionMini: true,
  },
  {
    id: 'chivera', nombre: 'Chivera', art: 'la', icono: '🐐', anclaje: 'menton', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => `${fill('M53.4 79.6C56 78.6 64 78.6 66.6 79.6C66 85 63 90.4 60 91.6C57 90.4 54 85 53.4 79.6Z', h.f1)}${h.mini ? '' : line('M58 82L59 88M62 82L61 88', h.c1d, 0.9, 0.45)}`,
    },
    versionMini: true,
  },
  {
    id: 'tres-dias', nombre: 'Barba de tres días', art: 'la', icono: '🌑', anclaje: 'menton', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => {
        const area = `${fullBeard('C86 66 78 63 70 65C66 63 63 62.8 60 63.6C57 62.8 54 63 50 65C42 63 34 66')}${MOUTH_HOLE}`;
        const r = rng(11);
        const dots = h.mini ? '' : Array.from({ length: 70 }, () => {
          const a = rad(20 + r() * 140), rr = 22 + r() * 13;
          const x = 60 + rr * Math.cos(a), y = 62 + rr * Math.sin(a) * 0.86;
          if (Math.hypot((x - 60) / 11.4, (y - 71.6) / 7.6) < 1 || y < 64) return '';
          return `M${f(x)} ${f(y)}h.01`;
        }).join('');
        return `${fill(area, h.c1, ' fill-rule="evenodd" opacity=".34"')}${dots ? line(dots, h.c1d, 1.3, 0.7) : ''}`;
      },
    },
    versionMini: true,
  },
];

// ── Detalles de cara (cara, recortados al cuerpo) ─────────
const FACE = [
  {
    id: 'rubor', nombre: 'Rubor', art: 'el', icono: '☺️', anclaje: 'boca', coloreable: false, colorPorDefecto: PINK,
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => `<radialGradient id="${h.id}rb"><stop offset="0" stop-color="${h.c1}" stop-opacity=".95"/><stop offset=".55" stop-color="${h.c1}" stop-opacity=".6"/><stop offset="1" stop-color="${h.c1}" stop-opacity="0"/></radialGradient>${fill(`${ell(41.2, 66.4, 7.2, 4.2)}${ell(78.8, 66.4, 7.2, 4.2)}`, `url(#${h.id}rb)`)}`,
    },
    versionMini: true,
  },
  {
    id: 'pecas', nombre: 'Pecas', art: 'las', icono: '🌟', anclaje: 'boca', coloreable: false, colorPorDefecto: '#FFC9A8',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => fill(`${[[38.6, 62.6, 0.95], [41.6, 61.4, 0.8], [44.2, 63.4, 0.9], [40, 65.6, 0.8], [43.2, 66.2, 0.7], [37.2, 65.2, 0.6]].map(([x, y, r]) => `${circ(x, y, r)}${circ(120 - x, y, r)}`).join('')}`, h.c1, ' opacity=".9"'),
    },
    versionMini: false,
  },
  {
    id: 'curita', nombre: 'Curita', art: 'la', icono: '🩹', anclaje: 'frente', coloreable: false, colorPorDefecto: '#F2C9A0',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => `<g transform="rotate(-35 81 44)">${fill('M75.4 41.6H86.6C87.9 41.6 88.9 42.6 88.9 43.9V44.1C88.9 45.4 87.9 46.4 86.6 46.4H75.4C74.1 46.4 73.1 45.4 73.1 44.1V43.9C73.1 42.6 74.1 41.6 75.4 41.6Z', h.c1)}${fill('M79.2 41.6H82.8V46.4H79.2Z', '#E3A97C')}${fill(`${circ(76, 43, 0.35)}${circ(76, 45, 0.35)}${circ(86, 43, 0.35)}${circ(86, 45, 0.35)}`, '#C98B63')}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'lunar', nombre: 'Lunar', art: 'el', icono: '⚫', anclaje: 'boca', coloreable: false, colorPorDefecto: '#1E1E22',
    clipAlCuerpo: true,
    piezas: { adelante: (h) => fill(circ(74.2, 75, 1.35), h.c1) },
    versionMini: false,
  },
  {
    id: 'brillitos', nombre: 'Brillitos', art: 'los', icono: '✨', anclaje: 'ojos', coloreable: false, colorPorDefecto: '#FFFFFF',
    animacion: 'brillitos', clipAlCuerpo: true,
    piezas: {
      adelante: (h) => [[36, 50, 3.4, 0], [84.6, 48, 2.6, 1.1], [81, 74, 2.8, 2.1], [38.6, 76.4, 2.2, 0.6]].map(([x, y, r, p]) => `<g data-a="brillitos" data-o="${x} ${y}" data-p="${p}">${fill(spark(x, y, r), h.c1)}</g>`).join(''),
    },
    versionMini: false,
  },
  {
    id: 'corazoncito', nombre: 'Corazoncito', art: 'el', icono: '💗', anclaje: 'boca', coloreable: false, colorPorDefecto: '#FF7EB6',
    clipAlCuerpo: true,
    piezas: { adelante: (h) => `${fill(heart(80.4, 66.6, 0.36), h.c1)}${fill(circ(79.4, 64.4, 0.5), '#fff', ' opacity=".7"')}` },
    versionMini: false,
  },
];

// ── Más gafas ─────────────────────────────────────────────
// Patillas que se curvan hacia atrás y se pierden tras el borde (con bisagra)
const arms = (color, y = 52.4, x0 = 40.6, w = 1.8) => `${line(`M${x0} ${y} Q33 ${f(y - 1.6)} 27.6 ${f(y - 0.6)}M${120 - x0} ${y} Q87 ${f(y - 1.6)} 92.4 ${f(y - 0.6)}`, color, w)}${fill(`${circ(x0 - 0.6, y, 1.1)}${circ(120 - x0 + 0.6, y, 1.1)}`, color)}`;
const SUN_LENS = twin('M42.6 47 H57 Q58.6 47 58.4 48.8 L57.4 57.4 Q56.6 63 50.8 63 H48.6 Q43.4 63 42.4 57.6 L41.2 48.8 Q41 47 42.6 47Z');
const CAT_LENS = twin('M40.6 50.4 Q39.6 45 35.6 43.4 Q44 44.6 52 46 Q57.6 47 57.6 52 Q57.4 60 50.6 61.4 Q44 62.4 41.6 56.6 Q40.6 54 40.6 50.4Z');
const HEX = (cx, cy, r) => `M${[0, 1, 2, 3, 4, 5].map((k) => `${f(cx + r * Math.cos(rad(60 * k)))} ${f(cy + r * Math.sin(rad(60 * k)))}`).join('L')}Z`;
const HEX_LENS = `${HEX(50.5, 55, 9.4)}${HEX(69.5, 55, 9.4)}`;
const VISOR = 'M37 49 Q60 43.6 83 49 L82 59 Q60 64.4 38 59Z';
const WRAP = 'M35.6 50.6 Q36 45.4 42 45.4 Q51 45 58 47.2 Q60 48 62 47.2 Q69 45 78 45.4 Q84 45.4 84.4 50.6 L83 56.6 Q81.6 62.6 74 62.4 Q66.6 62.2 62.6 56 Q60 53.6 57.4 56 Q53.4 62.2 46 62.4 Q38.4 62.6 37 56.6Z';
const DOMINO = sym('M60 48.8 C56 45.8 50 44.6 43.4 45.6 C38.6 46.4 34.4 49 32.4 52.6 C35.6 53.6 37 56.6 39.4 59.6 C42.6 63.6 49 64.4 53.6 62.4 C56.6 61 58 58.6 60 57.4');

GLASSES.push(
  {
    id: 'antifaz', nombre: 'Antifaz', art: 'el', icono: '🎭', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'ondear',
    piezas: {
      atras: (h) => `<g data-a="ondear" data-o="93 52">${fill('M93 50.6 C98 50 103 52 108 56.6 C103 56.4 99 55.4 94.4 54Z', h.c1d)}${fill('M93.4 53 C97 55.6 100 59.6 102 64.4 C98.6 62 95.6 59 93 55.6Z', h.f1)}</g>`,
      piel: (h) => `${line('M33.4 52.2 L26 51.4M86.6 52.2 L94 51.4', h.c1d, 2.2)}${fill(DOMINO, h.f1)}${h.mini ? '' : `${line(DOMINO, h.c1d, 1, 0.6)}${hl(44, 48.6, 3.4, 1, -8, 0.3)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'sol', nombre: 'Gafas de sol', art: 'las', icono: '🕶️', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(SUN_LENS),
      adelante: (h) => `<linearGradient id="${h.id}sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B1B24"/><stop offset="1" stop-color="#3A3A4C"/></linearGradient>${fill(SUN_LENS, `url(#${h.id}sl)`, ' opacity=".55"')}${lensGlint(h, SUN_LENS)}<path d="${SUN_LENS}" fill="none" stroke="${h.c1}" stroke-width="2"/>${fill(twin('M41.2 46.2 H57.8 Q59 46.2 58.8 47.8 L58.6 49 H41.2 Q40.4 49 40.6 47.6Z'), h.c1)}${line('M58.6 49.4 Q60 48 61.4 49.4', h.c1, 1.8)}${arms(h.c1, 48.4, 40.8, 2)}`,
    },
    versionMini: true,
  },
  {
    id: 'ojo-gato', nombre: 'Gafas ojo de gato', art: 'las', icono: '😼', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#E5484D',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(CAT_LENS),
      adelante: (h) => `${fill(CAT_LENS, '#fff', ' opacity=".14"')}${lensGlint(h, CAT_LENS)}<path d="${CAT_LENS}" fill="none" stroke="${h.c1}" stroke-width="2.4" stroke-linejoin="round"/>${line('M57.6 50.6 Q60 48.8 62.4 50.6', h.c1, 1.8)}${h.mini ? '' : fill(`${spark(37.4, 44.2, 1.8)}${spark(82.6, 44.2, 1.8)}`, '#fff')}${arms(h.c1, 49.6, 40.6)}`,
    },
    versionMini: true,
  },
  {
    id: 'visor', nombre: 'Visor futurista', art: 'el', icono: '🤖', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#C9CED6',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(VISOR),
      adelante: (h) => `<linearGradient id="${h.id}vg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--acc-1-l)"/><stop offset=".5" stop-color="var(--acc-1)"/><stop offset="1" stop-color="#FF7EB6"/></linearGradient>${fill(VISOR, `url(#${h.id}vg)`, ' opacity=".5"')}${lensGlint(h, VISOR)}<path d="${VISOR}" fill="none" stroke="${h.c2}" stroke-width="1.8" stroke-linejoin="round"/>${h.mini ? '' : line('M40 54 H48M72 54 H80', '#fff', 0.6, 0.5)}${fill(twin(`M37.4 49.6 L29 50.6 Q27.6 51 27.6 52.6 L27.8 55 Q28 56.4 29.4 56.4 L38 58.2Z`), h.c2)}${h.mini ? '' : fill(twin(circ(31.6, 53.6, 1.2)), h.c1)}`,
    },
    versionMini: true,
  },
  {
    id: 'deportivas', nombre: 'Gafas deportivas', art: 'las', icono: '🚴', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#F5A524', color2: '#34343A',
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(WRAP),
      adelante: (h) => `<linearGradient id="${h.id}wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--acc-1-l)"/><stop offset=".55" stop-color="var(--acc-1)"/><stop offset="1" stop-color="#4AA8FF"/></linearGradient>${fill(WRAP, `url(#${h.id}wg)`, ' opacity=".48"')}${lensGlint(h, WRAP)}${line('M35.6 50.6 Q36 45.4 42 45.4 Q51 45 58 47.2 Q60 48 62 47.2 Q69 45 78 45.4 Q84 45.4 84.4 50.6', h.c2, 2.6)}${arms(h.c2, 48.6, 36.4, 2.2)}`,
    },
    versionMini: true,
  },
  {
    id: 'hexagonales', nombre: 'Gafas hexagonales', art: 'las', icono: '⬡', anclaje: 'ojos', coloreable: false, colorPorDefecto: GOLD,
    animacion: 'destello',
    piezas: {
      sombra: () => glassShadow(HEX_LENS),
      adelante: (h) => `${fill(HEX_LENS, '#FFE9B0', ' opacity=".16"')}${lensGlint(h, HEX_LENS)}<path d="${HEX_LENS}" fill="none" stroke="${h.c1}" stroke-width="1.5" stroke-linejoin="round"/>${line('M59.4 52.6 Q60 51.4 60.6 52.6', h.c1, 1.4)}${arms(h.c1, 53.6, 41.2, 1.3)}`,
    },
    versionMini: true,
  },
);

// ── Más vello ─────────────────────────────────────────────
const braidDown = (h, x, k) => {
  let d = '';
  for (let i = 0; i < 4; i++) d += blob([[x - 2.6, 88 + i * 4.2], [x, 86.6 + i * 4.2], [x + 2.6, 88 + i * 4.2], [x + 1.6, 91.6 + i * 4.2], [x - 1.6, 91.6 + i * 4.2]]);
  return `${beard(h, d, { seed: 11 + k, n: 8, top: 86, edge: true }, `b${k}`)}${fill(rrect(x - 2.4, 103.4, 4.8, 2.6, 1.2), GOLD)}`;
};
FACIAL.push(
  {
    id: 'morsa', nombre: 'Bigote de morsa', art: 'el', icono: '🦭', anclaje: 'boca', coloreable: true, colorPorDefecto: '#8A5A3B',
    piezas: {
      adelante: (h) => beard(h, sym('M60 61.4 C55 59.4 47 59.6 41.6 63.4 C38.4 65.8 37.6 70.6 39.4 74.6 C42 72 44.6 71.4 47.4 72.4 C50 70.6 53 70 56 70.6 C57.6 69.6 59 69.4 60 69.6'), { seed: 21, n: 22, top: 59 }),
    },
    versionMini: true,
  },
  {
    id: 'herradura', nombre: 'Bigote herradura', art: 'el', icono: '🐎', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => beard(h, sym('M60 62.4 C55 61 48.6 61.4 46.4 64.4 C45.6 66 45.6 70 46 76 L46.4 83.6 Q48.4 84.6 50 83.4 L50.2 74 C50.4 70 51.4 66.8 54.6 66.2 C56.6 65.8 58.4 65.8 60 66'), { seed: 23, n: 18, top: 61 }),
    },
    versionMini: true,
  },
  {
    id: 'patillas', nombre: 'Patillas largas', art: 'las', icono: '🎸', anclaje: 'izq', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `M${pt(P(-150, 2))}${along(-150, -196, 2)}${through([P(-196, 2), [33.6, 73.4], [36.4, 66.6], [36.4, 56], [36.4, 47.6], P(-150, -6)])}Z M${pt(P(-30, 2))}${along(-30, 16, 2)}${through([P(16, 2), [86.4, 73.4], [83.6, 66.6], [83.6, 56], [83.6, 47.6], P(-30, -6)])}Z`, { seed: 25, n: 20, top: 44 }),
    },
    versionMini: true,
  },
  {
    id: 'barba-corta', nombre: 'Barba corta', art: 'la', icono: '🧔‍♂️', anclaje: 'menton', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `M${pt(P(196, 2))}${along(196, -16, 2)}${through([P(-16, 2), [88.4, 56], [84, 66], [78, 74], [72.4, 80], [66, 81.4], [60, 80.6], [54, 81.4], [47.6, 80], [42, 74], [36, 66], [31.6, 56], P(196, 2)])}Z ${sym('M60 63.4 C55 62 48.6 62.6 45.6 65.6 C48 66.6 54 66.2 60 65.6')}`, { seed: 27, n: 34, top: 56 }),
    },
    versionMini: true,
  },
  {
    id: 'imperial', nombre: 'Bigote imperial', art: 'el', icono: '🎩', anclaje: 'boca', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => `${beard(h, sym('M60 65.4 C56 63.4 50 63.6 46 64.8 C41.6 66 37.6 65.2 35.6 62.4 C34.6 61 34.4 59.2 35 58 C35.6 60.6 37.6 62.2 41 62.2 C47 62 55 62.4 60 63.2'), { seed: 29, n: 12, top: 57 })}${beard(h, 'M57.6 79.6 Q60 78.6 62.4 79.6 Q62 84 60 86.6 Q58 84 57.6 79.6Z', { seed: 30, n: 4, top: 78 }, 'w')}`,
    },
    versionMini: true,
  },
  {
    id: 'perilla', nombre: 'Perilla', art: 'la', icono: '🐐', anclaje: 'menton', coloreable: true, colorPorDefecto: '#34343A',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `${sym('M60 63.4 C56 62.4 51 62.8 48.6 65.4 C51 66.2 55.6 66 60 65.4')} M50.6 76.4 C53 80 56.4 81.6 60 81.6 C63.6 81.6 67 80 69.4 76.4 C70 83 66 90.4 60 92 C54 90.4 50 83 50.6 76.4Z ${ell(60, 71.8, 8.8, 5.4)}`, { seed: 31, n: 16, top: 62 }),
    },
    versionMini: true,
  },
  {
    id: 'vikinga', nombre: 'Barba vikinga', art: 'la', icono: '🛡️', anclaje: 'menton', coloreable: true, colorPorDefecto: '#C0552F',
    clipAlCuerpo: true,
    piezas: {
      adelante: (h) => beard(h, `${BIG_BEARD}${MOUTH_HOLE_S}`, { seed: 33, n: 56, top: 58 }),
      encima: (h) => `${beard(h, 'M44 84 C50 89 70 89 76 84 C74 90 69 94 64 95 L56 95 C51 94 46 90 44 84Z', { seed: 34, n: 8, top: 84, edge: true }, 't')}${braidDown(h, 53.4, 1)}${braidDown(h, 66.6, 2)}`,
    },
    versionMini: true,
  },
);

// ── Más detalles de cara ─────────────────────────────────
FACE.push(
  {
    id: 'pintura-guerra', nombre: 'Pintura de guerra', art: 'la', icono: '🏹', anclaje: 'boca', coloreable: true, colorPorDefecto: '#E5484D',
    piezas: { adelante: (h) => fill(twin('M33 62.6 Q39 61.2 45.6 62.4 L45 64.6 Q39 63.6 33.4 65Z M33.6 67.4 Q39 66 45 67.2 L44.4 69.4 Q39 68.4 34 69.8Z'), h.c1, ' opacity=".92"') },
    versionMini: true,
  },
  {
    id: 'bigotes-gato', nombre: 'Bigotes de gato', art: 'los', icono: '🐱', anclaje: 'boca', coloreable: false, colorPorDefecto: '#1E1E22',
    piezas: {
      adelante: (h) => `${fill('M57.4 62.4 Q60 61.4 62.6 62.4 Q61.6 65 60 65.6 Q58.4 65 57.4 62.4Z', '#FF8FB8')}${fill(twin(`${circ(41.6, 66.4, 0.7)}${circ(44.6, 68.4, 0.7)}${circ(41, 70, 0.7)}`), h.c1)}`,
      encima: (h) => line(twin('M38 65 Q30 63 21.4 63.6M38 68.2 Q30 68.6 22 70.6M38.6 71.4 Q31 73.4 24.6 77'), h.c1, 0.9, 0.85),
    },
    versionMini: false,
  },
  {
    id: 'rayo-mejilla', nombre: 'Rayo en la mejilla', art: 'el', icono: '⚡', anclaje: 'boca', coloreable: true, colorPorDefecto: '#FFD23F',
    piezas: { adelante: (h) => `${fill(bolt(39.4, 66.4, 11, 5.4), h.f1)}${h.mini ? '' : line(bolt(39.4, 66.4, 11, 5.4), h.c1d, 0.6, 0.6)}` },
    versionMini: false,
  },
  {
    id: 'cicatriz', nombre: 'Cicatriz', art: 'la', icono: '🗡️', anclaje: 'frente', coloreable: false, colorPorDefecto: '#F0997B',
    piezas: { adelante: (h) => `${line('M77.6 37.4 L86.6 49.6', h.c1, 1.6, 0.9)}${line('M78.6 41.6 L82 39.2M80.8 44.6 L84.2 42.2M83 47.6 L86.4 45.2', h.c1, 0.9, 0.85)}` },
    versionMini: false,
  },
  {
    id: 'mejillas-anime', nombre: 'Mejillas de anime', art: 'las', icono: '😳', anclaje: 'boca', coloreable: false, colorPorDefecto: '#FF7EB6',
    piezas: { adelante: (h) => `<radialGradient id="${h.id}mg"><stop offset="0" stop-color="${h.c1}" stop-opacity=".55"/><stop offset="1" stop-color="${h.c1}" stop-opacity="0"/></radialGradient>${fill(twin(ell(41, 66.6, 7, 4)), `url(#${h.id}mg)`)}${line(twin('M37.4 68.4 L39.4 64.6M40.6 68.4 L42.6 64.6M43.8 68.4 L45.8 64.6'), '#E5484D', 0.9, 0.85)}` },
    versionMini: true,
  },
  {
    id: 'estrella-pintada', nombre: 'Estrella pintada', art: 'la', icono: '🌟', anclaje: 'ojoDer', coloreable: true, colorPorDefecto: '#FFD23F',
    animacion: 'brillitos',
    piezas: { adelante: (h) => `<g data-a="brillitos" data-o="81 45">${fill(star5(81, 45, 4.4, 2), h.f1)}</g>${h.mini ? '' : fill(`${circ(85.4, 50.6, 0.8)}${circ(83.6, 53, 0.55)}`, h.c1)}` },
    versionMini: false,
  },
  {
    id: 'nariz-payaso', nombre: 'Nariz de payaso', art: 'la', icono: '🤡', anclaje: 'entreOjos', coloreable: true, colorPorDefecto: '#E5484D',
    piezas: {
      adelante: () => sh(ell(60.6, 65.2, 4.4, 1.8), 0.3, 'radial'),
      encima: (h) => `${fill(circ(60, 62, 3.4), h.f1)}${h.mini ? '' : hl(58.8, 60.8, 1.2, 0.8, -30, 0.7)}`,
    },
    versionMini: true,
  },
);

export { GLASSES, FACIAL, FACE };

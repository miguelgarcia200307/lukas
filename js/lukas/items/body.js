// Cuerpo de Lukas: cuello (bufandas, corbatas, capas), extras (alas, globos, mascotas…) y trajes (pintados en la piel).
import {
  P, along, mirrorPath, sym, twin, circ, ell, band, spark, star5, heart, f, pt, rad, through, curve, ctrl, rrect, bolt, bat,
  hl, sh, line, fill, clip, GOLD, CREAM, INK,
} from './kit.js';

// ── Cuello (cuerpo) ───────────────────────────────────────
const NECK = [
  {
    id: 'bufanda', nombre: 'Bufanda', art: 'la', icono: '🧣', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FAF5E8',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(band(152, 28, 0, 87, 79), 0.3, 'up'),
      adelante: (h) => {
        const b = `M${pt(P(154, 2.8))} Q60 85.6 ${pt(P(26, 2.8))} L${pt(P(38, 2.8))} Q60 101 ${pt(P(142, 2.8))}Z`;
        const stripes = h.mini ? '' : `${fill(`M44 84.6Q46 86.8 46.6 88.8L43 90.6Q42.2 88 40.6 85.8Z`, h.c2, ' opacity=".9"')}${fill(`M76 84.6Q74 86.8 73.4 88.8L77 90.6Q77.8 88 79.4 85.8Z`, h.c2, ' opacity=".9"')}`;
        const tails = `<g data-a="mecer" data-o="72 87">${fill('M67 86L70 106C70.4 108 72.6 108.6 74 107.6L77 105.4L74.6 85Z', h.f1)}${fill('M73 85.4L78.6 103.6C79.4 105.4 81.6 105.6 82.8 104.4L85 102L80 84Z', h.c1d)}${h.mini ? '' : `${line('M70.6 106.4L70.8 109.6M73.4 106.8L73.8 109.8M79.4 104.6L80.4 107.6M82.4 103.6L83.8 106.4', h.c1d, 1, 0.8)}${fill('M68.4 95L76 94L76.6 97.4L69 98.4Z', h.c2, ' opacity=".9"')}`}</g>`;
        return `${fill(b, h.f1)}${stripes}${tails}${h.mini ? '' : hl(42, 83.6, 3.4, 0.9, 12, 0.22)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'corbatin', nombre: 'Corbatín', art: 'el', icono: '🎀', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#E5484D',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(ell(60, 87.6, 14, 4), 0.3, 'radial'),
      adelante: (h) => `<g data-a="mecer" data-o="60 84">${fill(sym('M60 82.6C55 79.2 49.4 78.4 47.8 80.6C46.8 82.8 46.8 86 47.8 88.2C49.4 90.4 55 89.4 60 86.2'), h.f1)}${h.mini ? '' : line('M50.6 81.6Q52.6 84.4 50.6 87.2M69.4 81.6Q67.4 84.4 69.4 87.2', h.c1d, 1, 0.5)}${fill('M58.6 81.4H61.4C62.6 81.4 63.2 82.2 63.2 83.4V85.6C63.2 86.8 62.6 87.4 61.4 87.4H58.6C57.4 87.4 56.8 86.8 56.8 85.6V83.4C56.8 82.2 57.4 81.4 58.6 81.4Z', h.c1d)}</g>`,
    },
    versionMini: true,
  },
  {
    id: 'corbata', nombre: 'Corbata', art: 'la', icono: '👔', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#FAF5E8',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(ell(60, 86.6, 10, 3.4), 0.3, 'radial'),
      adelante: (h) => `${fill(twin('M58.6 80.8L50.6 78.6L53.6 85Z'), CREAM)}<g data-a="mecer" data-o="60 86">${fill('M57.6 86.6L62.4 86.6L65.4 101L60 106.4L54.6 101Z', h.f1)}${h.mini ? '' : line('M56.4 92L63.8 89.4M55.6 97.6L64.8 94.4M56.6 102.6L65 99.6', h.c2, 1.1, 0.7)}</g>${fill('M56.4 80.2H63.6L62.2 86.8H57.8Z', h.c1d)}`,
    },
    versionMini: true,
  },
  {
    id: 'panoleta', nombre: 'Pañoleta', art: 'la', icono: '🤠', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FAF5E8',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(band(150, 30, 0, 87, 80), 0.28, 'up'),
      adelante: (h) => `${fill(`M${pt(P(152, 2.2))} Q60 87 ${pt(P(28, 2.2))} L${pt(P(33, 2.2))} Q60 92 ${pt(P(147, 2.2))}Z`, h.f1)}<g data-a="mecer" data-o="60 87">${fill('M46 85.6Q60 90.6 74 85.6Q67 93 61.4 101.4Q60 102.8 58.6 101.4Q53 93 46 85.6Z', h.f1)}${h.mini ? '' : fill([circ(54, 89.6, 0.9), circ(60, 91, 0.9), circ(66, 89.6, 0.9), circ(57, 95, 0.8), circ(63, 95, 0.8), circ(60, 98.6, 0.7)].join(''), h.c2)}</g>${fill(`${circ(86.6, 82.4, 2.6)}`, h.c1d)}${h.mini ? '' : fill('M88 84.6L93.6 92.4L90.4 93.6L86.6 86Z', h.c1d)}`,
    },
    versionMini: true,
  },
  {
    id: 'hawaiano', nombre: 'Collar hawaiano', art: 'el', icono: '🌺', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#FF7EB6', color2: '#FFD23F',
    piezas: {
      sombra: () => sh(band(150, 30, 0, 91, 84), 0.22, 'up'),
      adelante: (h) => {
        const n = h.mini ? 6 : 9;
        let out = '';
        for (let k = 0; k < n; k++) {
          const t = k / (n - 1), x = (1 - t) ** 2 * 32 + 2 * t * (1 - t) * 60 + t * t * 88, y = (1 - t) ** 2 * 75 + 2 * t * (1 - t) * 95 + t * t * 75;
          const c = k % 2 ? h.f2 : h.f1, r = h.mini ? 3.6 : 2.5;
          const petals = [0, 72, 144, 216, 288].map((a) => circ(x + 2.6 * Math.cos(rad(a + k * 20)), y + 2.6 * Math.sin(rad(a + k * 20)), r)).join('');
          out += `${fill(petals, c)}${fill(circ(x, y, 1.3), k % 2 ? '#E5484D' : '#FFF4C2')}`;
        }
        return out;
      },
    },
    versionMini: true,
  },
  {
    id: 'cadena', nombre: 'Cadena dorada', art: 'la', icono: '⛓️', anclaje: 'cuello', coloreable: false, colorPorDefecto: GOLD,
    piezas: {
      adelante: (h) => {
        const n = h.mini ? 9 : 17;
        let d = '';
        for (let k = 0; k < n; k++) {
          const t = k / (n - 1), x = (1 - t) ** 2 * 34 + 2 * t * (1 - t) * 60 + t * t * 86, y = (1 - t) ** 2 * 76 + 2 * t * (1 - t) * 95 + t * t * 76;
          const dx = 2 * (1 - t) * (60 - 34) + 2 * t * (86 - 60), dy = 2 * (1 - t) * (95 - 76) + 2 * t * (76 - 95);
          const ang = (Math.atan2(dy, dx) * 180) / Math.PI + (k % 2 ? 90 : 0);
          d += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${k % 2 ? 1.2 : 2.3}" ry="${k % 2 ? 2 : 1.3}" transform="rotate(${f(ang)} ${f(x)} ${f(y)})"/>`;
        }
        return `<g fill="none" stroke="${h.c1}" stroke-width="${h.mini ? 1.8 : 1.2}">${d}</g>${h.mini ? '' : `<g fill="none" stroke="#FFF1C4" stroke-width=".5" opacity=".8" transform="translate(-.4 -.4)">${d}</g>`}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'medalla', nombre: 'Medalla', art: 'la', icono: '🏅', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#2BB3C0', color2: GOLD,
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(ell(60, 96, 8, 3), 0.26, 'radial'),
      adelante: (h) => `${fill('M38 76.6L57.6 89.8L62.4 89.8L82 76.6L78.4 75.2L60 86.6L41.6 75.2Z', h.f1)}<g data-a="mecer" data-o="60 89">${fill('M58 88.4H62V91.4H58Z', h.c2)}${fill(circ(60, 96, 6.4), h.f2)}${fill(star5(60, 96.2, 3.6, 1.6), h.c2, ' opacity=".9" stroke="#C99A1E" stroke-width=".6"')}${h.mini ? '' : hl(57.6, 93.6, 1.8, 1, -30, 0.6)}</g>`,
    },
    versionMini: true,
  },
  {
    id: 'ruana', nombre: 'Ruana', art: 'la', icono: '🧥', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#8A5A3B', color2: '#FAF5E8',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh('M26 68C34 76 47 80.6 60 80.6C73 80.6 86 76 94 68C85 73 72 76.4 60 76.4C48 76.4 35 73 26 68Z', 0.34, 'up'),
      adelante: (h) => {
        const L0 = P(162, 2.4), R0 = P(18, 2.4);
        const fringe = h.mini ? '' : line(Array.from({ length: 13 }, (_, k) => {
          const t = k / 12, x = 15 + t * 45, y = 101 + t * 12.4;
          return `M${f(x)} ${f(y)}l-.4 3M${f(120 - x)} ${f(y)}l.4 3`;
        }).join(''), h.c1d, 1, 0.85);
        return `<g data-a="mecer" data-o="60 80">${fill(`M${pt(L0)}C34 76 46 80.6 60 80.6C74 80.6 86 76 ${pt(R0)}C99 84 104 93 106 100.4Q84 104 60 113.4Q36 104 14 100.4C16 93 21 84 ${pt(L0)}Z`, h.f1)}${h.mini ? '' : `${line('M17.6 95.6Q38 99 60 107.4Q82 99 102.4 95.6', h.c2, 2.2, 0.9)}${line('M16 99Q37 102.6 60 111Q83 102.6 104 99', h.c1d, 1.2, 0.7)}${line('M60 81L60 106', h.c1d, 0.9, 0.35)}`}${fringe}${line('M36 74.6Q48 82 60 82.4Q72 82 84 74.6', h.c1l, 1.4, 0.55)}</g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'capa', nombre: 'Capa de héroe', art: 'la', icono: '🦸', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#E5484D', color2: GOLD,
    animacion: 'ondear',
    piezas: {
      atras: (h) => `<g data-a="ondear" data-o="60 70">${fill('M34 68C26 84 16 100 9 113C19 109 26 113 34 109C42 113 50 109 60 112C70 109 78 113 86 109C94 113 101 109 111 113C104 100 94 84 86 68Z', h.f1)}${h.mini ? '' : fill('M36 70C30 84 22 98 16 110C22 109 27 111 33 108C38 98 42 86 44 74Z', h.c1d, ' opacity=".5"')}</g>`,
      adelante: (h) => `${line('M38.6 80.6Q60 87.4 81.4 80.6', h.c1d, 1.4)}${fill(`${circ(38.4, 80, 2.8)}${circ(81.6, 80, 2.8)}`, h.c2)}${h.mini ? '' : fill(`${circ(37.6, 79.2, 0.9)}${circ(80.8, 79.2, 0.9)}`, '#fff', ' opacity=".7"')}`,
    },
    versionMini: true,
  },
];

// ── Extras (cuerpo) ───────────────────────────────────────
const EXTRAS = [
  {
    id: 'audifonos', nombre: 'Audífonos', art: 'los', icono: '🎧', anclaje: 'izq', coloreable: true, colorPorDefecto: '#34343A', color2: '#C8F35A',
    piezas: {
      atras: (h) => `<path d="M${pt(P(-172, 4))}${along(-172, -8, 4)}" fill="none" stroke="${h.c1}" stroke-width="4" stroke-linecap="round"/>`,
      adelante: (h) => `${fill('M25 48.6H29C31.4 48.6 33 50.2 33 52.6V63.4C33 65.8 31.4 67.4 29 67.4H25C22.6 67.4 21 65.8 21 63.4V52.6C21 50.2 22.6 48.6 25 48.6ZM91 48.6H95C97.4 48.6 99 50.2 99 52.6V63.4C99 65.8 97.4 67.4 95 67.4H91C88.6 67.4 87 65.8 87 63.4V52.6C87 50.2 88.6 48.6 91 48.6Z', h.f1)}${fill('M31.4 51.4H33.6V64.6H31.4ZM86.4 51.4H88.6V64.6H86.4Z', h.c2)}${hl(24.4, 52.6, 1.4, 2.6, 0, 0.35)}`,
    },
    versionMini: false,
  },
  {
    id: 'flor', nombre: 'Flor en la cabeza', art: 'la', icono: '🌸', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FF7EB6', color2: '#FFD23F',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => `<g data-a="resorte" data-o="40 37">${fill('M41 36C44 37 47 36 48.6 33.4C45.6 32.4 42.6 33.4 41 36Z', '#3FC59B')}${fill([0, 72, 144, 216, 288].map((a) => circ(36.4 + 4 * Math.cos(rad(a - 90)), 31.6 + 4 * Math.sin(rad(a - 90)), 3.4)).join(''), h.f1)}${fill(circ(36.4, 31.6, 2.2), h.c2)}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'lapiz-oreja', nombre: 'Lápiz de lado', art: 'el', icono: '✏️', anclaje: 'der', coloreable: false, colorPorDefecto: '#FFD23F',
    piezas: {
      atras: (h) => `<g transform="rotate(-32 92 40)">${fill('M78 37.6H102V42.4H78Z', h.f1)}${fill('M102 37.6H106.4C107.6 37.6 108.4 38.4 108.4 39.6V40.4C108.4 41.6 107.6 42.4 106.4 42.4H102Z', '#FF8FB8')}${fill('M101 37.4H103V42.6H101Z', '#C9CDD3')}${fill('M78 37.6L72 40L78 42.4Z', '#F2D3A8')}${fill('M74 39.2L72 40L74 40.8Z', INK)}${line('M80 40H100', '#E0A800', 0.8, 0.6)}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'mariposa', nombre: 'Mariposa posada', art: 'la', icono: '🦋', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#FFD23F',
    animacion: 'aletear',
    piezas: {
      adelante: (h) => `<g transform="rotate(14 82 26)"><g data-a="aletear" data-o="82 26">${fill(`${twin('M81.4 25.6C78 19 70.6 18.6 70.6 23.4C70.6 26 74 27.6 81.4 26.6Z', 82)}${twin('M81.4 26.6C76 27.6 72.6 30.6 74.4 33C76 35 80 32 81.4 27.4Z', 82)}`, h.f1)}${fill(`${circ(75, 22.6, 1.4)}${circ(89, 22.6, 1.4)}`, h.c2)}</g>${line('M82 22.4L82 31', INK, 1.6)}${line('M82 22.6Q80.6 19.4 79 18.6M82 22.6Q83.4 19.4 85 18.6', INK, 0.7)}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'globo', nombre: 'Globo atado', art: 'el', icono: '🎈', anclaje: 'der', coloreable: true, colorPorDefecto: '#E5484D',
    animacion: 'flotar',
    piezas: {
      atras: (h) => `<g data-a="flotar" data-o="92 66">${line('M92 66C98 52 96 36 104 16', '#6F6F69', 0.8)}${fill('M104 -7C109.6 -7 113.6 -2.4 113.6 3.6C113.6 10 108.6 15 104 15C99.4 15 94.4 10 94.4 3.6C94.4 -2.4 98.4 -7 104 -7Z', h.f1)}${fill('M102.6 15L105.4 15L106 17.4L102 17.4Z', h.c1d)}${hl(100, -1.4, 2.4, 4, 20, 0.5)}</g>`,
    },
    versionMini: false,
  },
];

// ── Más cuello ────────────────────────────────────────────
const CAPE = 'M34 68C26 84 16 100 9 113C19 109 26 113 34 109C42 113 50 109 60 112C70 109 78 113 86 109C94 113 101 109 111 113C104 100 94 84 86 68Z';
const BAT_CAPE = 'M34 68 C26 84 16 98 7 112 Q14 104 22 112 Q28 103 36 111 Q42 102 49 110 Q54 102 60 109 Q66 102 71 110 Q78 102 84 111 Q92 103 98 112 Q106 104 113 112 C104 98 94 84 86 68Z';
/** Puntos a lo largo de la curva del cuello (de un lado a otro, pasando bajo la boca). */
const neckPts = (n, y0 = 76, yMid = 95, x0 = 34, x1 = 86) => Array.from({ length: n }, (_, k) => {
  const t = k / (n - 1);
  return [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * 60 + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * yMid + t * t * y0];
});
NECK.push(
  {
    id: 'capa-murcielago', nombre: 'Capa de murciélago', art: 'la', icono: '🦇', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#34343A', color2: GOLD,
    animacion: 'ondear',
    piezas: {
      atras: (h) => `<g data-a="ondear" data-o="60 70">${fill(BAT_CAPE, h.f1)}${h.mini ? '' : `${fill('M36 70C30 84 22 98 14 108 Q20 104 24 109 C30 98 40 86 44 74Z', h.c1d, ' opacity=".55"')}${line('M60 74 L60 106M46 74 L38 104M74 74 L82 104', h.c1d, 0.8, 0.45)}`}</g>`,
      adelante: (h) => `${line('M38.6 80.6Q60 87.4 81.4 80.6', h.c1d, 1.4)}${fill(`${circ(38.4, 80, 2.6)}${circ(81.6, 80, 2.6)}`, h.c2)}`,
    },
    versionMini: true,
  },
  {
    id: 'capa-real', nombre: 'Capa real', art: 'la', icono: '🤴', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#E5484D', color2: GOLD,
    animacion: 'ondear',
    piezas: {
      atras: (h) => `<g data-a="ondear" data-o="60 70">${fill(CAPE, h.f1)}${h.mini ? '' : `${fill('M36 70C30 84 22 98 16 110C22 109 27 111 33 108C38 98 42 86 44 74Z', h.c1d, ' opacity=".5"')}${line('M10.6 111 C20 108 26 112 34 108.4 C42 112 50 108 60 111 C70 108 78 112 86 108.4 C94 112 100 108 109.4 111', h.c2, 1.6)}`}</g>`,
      sombra: () => sh(band(156, 24, 0, 86, 80), 0.3, 'up'),
      adelante: (h) => {
        const ermine = `M${pt(P(158, 3.4))} Q60 86.4 ${pt(P(22, 3.4))} L${pt(P(36, 3))} Q60 99 ${pt(P(144, 3))}Z`;
        const spots = h.mini ? '' : [[40, 86.6], [50, 90.4], [60, 91.6], [70, 90.4], [80, 86.6], [45, 83], [75, 83]].map(([x, y]) => `M${f(x)} ${f(y - 1.6)} L${f(x + 0.8)} ${f(y + 0.4)} L${f(x)} ${f(y + 1.2)} L${f(x - 0.8)} ${f(y + 0.4)}Z`).join('');
        return `${fill(ermine, '#FBF8F1')}${h.mini ? '' : line(ermine, '#D9D2C2', 1, 0.6)}${spots ? fill(spots, INK) : ''}${fill(circ(60, 92.6, 2.6), h.c2)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'perlas', nombre: 'Collar de perlas', art: 'el', icono: '🦪', anclaje: 'cuello', coloreable: false, colorPorDefecto: '#FBF6EC',
    piezas: {
      sombra: () => sh(band(150, 30, 0, 93, 86), 0.18, 'up'),
      adelante: (h) => `<radialGradient id="${h.id}pg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="${h.c1}"/><stop offset="1" stop-color="#D8CDB8"/></radialGradient>${fill(neckPts(h.mini ? 9 : 17, 76.4, 95.4).map(([x, y]) => circ(x, y, h.mini ? 2.4 : 1.75)).join(''), `url(#${h.id}pg)`)}${fill(circ(60, 89.6, 2.6), `url(#${h.id}pg)`)}`,
    },
    versionMini: true,
  },
  {
    id: 'estetoscopio', nombre: 'Estetoscopio', art: 'el', icono: '🩺', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(ell(64, 96, 6, 2), 0.24, 'radial'),
      adelante: (h) => `${line('M32.6 73 C36 86 48 93 60 94.4', h.c1, 2)}<g data-a="mecer" data-o="70 84">${line('M87.4 73 C85 82 78 88 68.6 92', h.c1, 2)}${fill(circ(65.4, 94.6, 3.8), '#C9CED6')}${fill(circ(65.4, 94.6, 2.4), '#A7AEB9')}${h.mini ? '' : hl(64.2, 93.4, 1.2, 0.7, -30, 0.7)}</g>`,
    },
    versionMini: true,
  },
  {
    id: 'camara', nombre: 'Cámara de fotos', art: 'la', icono: '📷', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#34343A', color2: '#E5484D',
    animacion: 'mecer',
    piezas: {
      sombra: () => sh(ell(60, 92, 13, 3), 0.28, 'radial'),
      adelante: (h) => `${line('M32 72 C38 84 46 88 50.6 90M88 72 C82 84 74 88 69.4 90', h.c2, 1.6)}<g data-a="mecer" data-o="60 86">${fill('M49 89.6 Q49 87.6 51 87.6 L55 87.6 L56.6 85.4 L63.4 85.4 L65 87.6 L69 87.6 Q71 87.6 71 89.6 L71 98.6 Q71 100.4 69 100.4 L51 100.4 Q49 100.4 49 98.6Z', h.f1)}${fill(circ(60, 93.8, 5), '#1E1E22')}<radialGradient id="${h.id}lz" cx=".35" cy=".3"><stop offset="0" stop-color="#9FD3FF"/><stop offset="1" stop-color="#1E2A4A"/></radialGradient>${fill(circ(60, 93.8, 3.4), `url(#${h.id}lz)`)}${h.mini ? '' : `${fill(rrect(65.6, 88.6, 3.4, 1.8, 0.6), '#FFF6D6')}${hl(58.8, 92.6, 1.2, 0.7, -30, 0.8)}`}</g>`,
    },
    versionMini: true,
  },
  {
    id: 'picos', nombre: 'Collar de picos', art: 'el', icono: '🤘', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      sombra: () => sh(band(150, 30, 0, 90, 82), 0.28, 'up'),
      adelante: (h) => {
        const b = `M${pt(P(152, 2.4))} Q60 87 ${pt(P(28, 2.4))} L${pt(P(33, 2.4))} Q60 92.6 ${pt(P(147, 2.4))}Z`;
        const studs = neckPts(9, 77, 92.6, 36, 84).map(([x, y]) => `M${f(x - 1.6)} ${f(y - 0.6)} L${f(x)} ${f(y + 3.4)} L${f(x + 1.6)} ${f(y - 0.6)}Z`).join('');
        return `${fill(b, h.f1)}${fill(studs, '#D6DBE2')}${h.mini ? '' : line(studs, '#8A919C', 0.5, 0.8)}`;
      },
    },
    versionMini: true,
  },
);

// ── Más extras ────────────────────────────────────────────
const WING = 'M33 52 C26 42 14 34 3 36 C8 40 9 44 6 48 C11 49 13 53 9.6 57.6 C15 58.6 17 62.6 13.4 67 C18.6 67.6 21.6 71 21.4 75.4 C27 73 31.6 68 34.4 62Z';
const BATWING = 'M33.4 50 L24 37 L4.6 31 Q11 39.6 6.4 47.6 Q14.6 47 14.8 55.6 Q22.6 53.4 24.6 61.6 Q30 57.4 34.4 61.4Z';
const coin = (h, x, y, r, p) => `<g data-a="levitar" data-o="${x} ${y}" data-p="${p}">${fill(circ(x, y, r), h.f1)}${fill(circ(x, y, r * 0.72), h.c1d, ' opacity=".35"')}${h.mini ? '' : `${line(`M${f(x + r * 0.32)} ${f(y - r * 0.34)} Q${f(x)} ${f(y - r * 0.56)} ${f(x - r * 0.28)} ${f(y - r * 0.28)} Q${f(x - r * 0.3)} ${f(y)} ${f(x)} ${f(y)} Q${f(x + r * 0.32)} ${f(y + r * 0.04)} ${f(x + r * 0.28)} ${f(y + r * 0.3)} Q${f(x)} ${f(y + r * 0.56)} ${f(x - r * 0.32)} ${f(y + r * 0.34)}M${f(x)} ${f(y - r * 0.66)} L${f(x)} ${f(y + r * 0.66)}`, h.c1d, r * 0.16)}${hl(x - r * 0.4, y - r * 0.4, r * 0.26, r * 0.14, -35, 0.8)}`}</g>`;
EXTRAS.push(
  {
    id: 'alas-angel', nombre: 'Alas de ángel', art: 'las', icono: '👼', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#F7F4EC',
    animacion: 'mecer',
    piezas: {
      atras: (h) => {
        const feathers = 'M30 50 C22 44 14 41 8 42M29 56 C22 52 16 51 11 53M29 62 C23 60 19 60 15 62';
        const one = (d, fe, o, p) => `<g data-a="mecer" data-o="${o}" data-p="${p}"><g transform="translate(${o}) scale(1.3) translate(${o.split(' ').map((v) => -v).join(' ')})">${fill(d, h.f1)}${h.mini ? '' : line(fe, '#B9B2A2', 0.9, 0.8)}</g></g>`;
        return `${one(WING, feathers, '33 56', 0)}${one(mirrorPath(WING), `${mirrorPath('M30 50 C22 44 14 41 8 42')} ${mirrorPath('M29 56 C22 52 16 51 11 53')} ${mirrorPath('M29 62 C23 60 19 60 15 62')}`, '87 56', 1.5)}`;
      },
    },
    versionMini: false,
  },
  {
    id: 'alas-murcielago', nombre: 'Alas de murciélago', art: 'las', icono: '🦇', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#34343A',
    animacion: 'mecer',
    piezas: {
      atras: (h) => {
        const bones = 'M33.4 50 L24 37 L4.6 31M24 37 L14.8 55.6M28 43 L24.6 61.6';
        const one = (d, b, o, p) => `<g data-a="mecer" data-o="${o}" data-p="${p}"><g transform="translate(${o}) scale(1.25) translate(${o.split(' ').map((v) => -v).join(' ')})">${fill(d, h.f1)}${h.mini ? '' : line(b, h.c1d, 0.9, 0.7)}</g></g>`;
        return `${one(BATWING, bones, '34 54', 0)}${one(mirrorPath(BATWING), `${mirrorPath('M33.4 50 L24 37 L4.6 31')} ${mirrorPath('M24 37 L14.8 55.6')} ${mirrorPath('M28 43 L24.6 61.6')}`, '86 54', 1.5)}`;
      },
    },
    versionMini: false,
  },
  {
    id: 'aura', nombre: 'Aura de poder', art: 'el', icono: '🔥', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#FFD23F',
    animacion: 'levitar',
    piezas: {
      atras: (h) => {
        const flames = (len, w) => [-170, -146, -122, -98, -74, -50, -26, -2, 22, 158].map((a, i) => { const b1 = P(a - w, 1), b2 = P(a + w, 1), t = P(a + (i % 2 ? 4 : -4), len + (i % 3) * 3); return `M${pt(b1)} Q${pt(ctrl(b1, t, -2))} ${pt(t)} Q${pt(ctrl(t, b2, -2))} ${pt(b2)}Z`; }).join('');
        return `<radialGradient id="${h.id}au" gradientUnits="userSpaceOnUse" cx="60" cy="60" r="54"><stop offset=".55" stop-color="${h.c1}" stop-opacity=".55"/><stop offset="1" stop-color="${h.c1}" stop-opacity="0"/></radialGradient>${fill(circ(60, 58, 54), `url(#${h.id}au)`)}<g data-a="levitar" data-o="60 60">${fill(flames(14, 10), h.c1, ' opacity=".5"')}${h.mini ? '' : fill(flames(8, 7), h.c1l, ' opacity=".75"')}</g>`;
      },
    },
    versionMini: false,
  },
  {
    id: 'monedas', nombre: 'Monedas en órbita', art: 'las', icono: '🪙', anclaje: 'der', coloreable: false, colorPorDefecto: GOLD,
    animacion: 'levitar',
    piezas: { adelante: (h) => `${coin(h, 14, 34, 7, 0)}${coin(h, 106, 24, 6, 1.2)}${coin(h, 105, 84, 6.6, 2.3)}` },
    versionMini: false,
  },
  {
    id: 'corazones', nombre: 'Corazones flotantes', art: 'los', icono: '💕', anclaje: 'der', coloreable: true, colorPorDefecto: '#FF7EB6',
    animacion: 'levitar',
    piezas: { adelante: (h) => [[15, 34, 0.7, 0], [105, 26, 0.58, 1.3], [104, 80, 0.64, 2.2], [17, 84, 0.48, 0.7]].map(([x, y, s, p]) => `<g data-a="levitar" data-o="${x} ${y}" data-p="${p}">${fill(heart(x, y, s), h.f1)}${h.mini ? '' : hl(x - 4 * s, y - 4 * s, 1.4 * s * 2, 0.8 * s * 2, -35, 0.7)}</g>`).join('') },
    versionMini: false,
  },
  {
    id: 'pajarito', nombre: 'Pajarito', art: 'el', icono: '🐤', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FFD23F', color2: '#F5A524',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => `<g data-a="resorte" data-o="77 31">${line('M75.4 30.6 L75 28M78.6 31.2 L78.6 28.4', '#F5A524', 0.9)}${fill('M68 22.6 L62.6 21 L67.4 25Z', h.c1d)}${fill(ell(74.4, 24.4, 6.6, 4.6), h.f1)}${fill(circ(80.4, 19.6, 3.8), h.f1)}${fill('M83.8 19 L87.6 20.2 L83.8 21.4Z', '#F5A524')}${fill(circ(81.4, 18.8, 0.75), INK)}${h.mini ? '' : `${fill('M70 23.6 C72 21.4 76 21.6 77.6 24 C75.6 26.6 72 26.6 70 23.6Z', h.c1d, ' opacity=".55"')}${fill(circ(82.6, 21.4, 0.9), '#FF8FB8', ' opacity=".7"')}${hl(78.6, 17.8, 1, 0.6, -30, 0.7)}`}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'cafe', nombre: 'Café para llevar', art: 'el', icono: '☕', anclaje: 'der', coloreable: true, colorPorDefecto: '#8A5A3B',
    animacion: 'flotar',
    piezas: {
      atras: (h) => `${sh(ell(97, 97, 8, 1.6), 0.22, 'radial')}<g data-a="flotar" data-o="97 90">${fill('M89.4 78.6 L104.6 78.6 L102.6 97 Q102.4 98 101.4 98 L92.6 98 Q91.6 98 91.4 97Z', '#FAF5E8')}${fill('M90.4 84 L103.6 84 L102.8 91.6 L91.2 91.6Z', h.f1)}${fill(rrect(88.4, 75.6, 17.2, 3.6, 1.4), '#FFFFFF')}${fill(rrect(90, 73.6, 14, 2.6, 1.2), '#E9E4D8')}${h.mini ? '' : `${line('M94 70 C92 66 96 64 94 60M99 70 C97 66 101 64 99 60', '#B8B2A6', 1, 0.55)}${hl(93, 88, 0.8, 2.4, 0, 0.35)}`}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'varita', nombre: 'Varita mágica', art: 'la', icono: '🪄', anclaje: 'izq', coloreable: true, colorPorDefecto: '#FFD23F',
    animacion: 'flotar',
    piezas: {
      atras: (h) => `<g data-a="flotar" data-o="16 86">${line('M12 92 L24 66', INK, 2.4)}${line('M12 92 L14.4 87', '#FAF5E8', 2.4)}${fill(star5(25.4, 62.4, 5.4, 2.4), h.f1)}${h.mini ? '' : [[33, 56, 2, 0], [18, 54, 1.6, 1.2], [30, 70, 1.4, 2]].map(([x, y, r, p]) => `<g data-a="brillitos" data-o="${x} ${y}" data-p="${p}">${fill(spark(x, y, r), h.c1)}</g>`).join('')}</g>`,
    },
    versionMini: false,
  },
  {
    id: 'mochila', nombre: 'Mochila', art: 'la', icono: '🎒', anclaje: 'espalda', coloreable: true, colorPorDefecto: '#E5484D', color2: '#34343A',
    piezas: {
      atras: (h) => `${line('M52 20 Q60 12 68 20', h.c2, 2.4)}${fill(rrect(38, 18, 44, 40, 12), h.f1)}${h.mini ? '' : `${line('M40 30 Q60 24 80 30', h.c1d, 1, 0.5)}${hl(46, 22, 5, 1.6, -10, 0.35)}`}`,
      adelante: (h) => `${line(`M${pt(P(-176, -0.6))} C32.6 66 35 74 ${pt(P(128, -1.6))}M${pt(P(-4, -0.6))} C87.4 66 85 74 ${pt(P(52, -1.6))}`, h.c2, 3.4)}${h.mini ? '' : `${line(`M${pt(P(-176, -0.6))} C32.6 66 35 74 ${pt(P(128, -1.6))}M${pt(P(-4, -0.6))} C87.4 66 85 74 ${pt(P(52, -1.6))}`, '#fff', 0.6, 0.25, ' stroke-dasharray="1.4 1.4"')}${fill(`${rrect(30.6, 71.4, 5.2, 3.2, 1)}${rrect(84.2, 71.4, 5.2, 3.2, 1)}`, '#C9CED6')}`}`,
    },
    versionMini: false,
  },
);

// ── Trajes (pintados en la piel, bajo la boca: el cuerpo de Lukas es su pecho) ──
const NECKLINE = [P(16, 2), [86.6, 71.6], [77.6, 75.6], [68, 78], [60, 78.4], [52, 78], [42.4, 75.6], [33.4, 71.6], P(164, 2)];
const SHIRT = `M${pt(P(164, 2))}${along(164, 16, 2)}${through(NECKLINE)}Z`;
const VNECK = [P(16, 2), [86.6, 71.4], [74, 75.4], [60, 86], [46, 75.4], [33.4, 71.4], P(164, 2)];
const SHIRT_V = `M${pt(P(164, 2))}${along(164, 16, 2)}${through(VNECK, 0.6)}Z`;
/** Base de la prenda: color, costura del cuello y sombra suave bajo el borde. */
const garment = (h, d = SHIRT, edge = NECKLINE) => `${fill(d, h.f1)}${h.mini ? '' : `${line(curve(edge), '#1B1250', 2.4, 0.16, ' transform="translate(0 1.2)"')}${line(curve(edge), h.c1d, 1.2, 0.8)}${line(curve(edge), h.c1l, 0.6, 0.5, ' transform="translate(0 1.6)" stroke-dasharray="1.2 1.2"')}`}`;
const EMBLEM_SHIELD = 'M52.6 80.4 L67.4 80.4 L70.8 83.6 L60 92 L49.2 83.6Z';
const spider = (x, y) => `${ell(x, y - 1.4, 1.5, 1.7)}${ell(x, y + 1.8, 2.2, 2.8)}`;
const spiderLegs = (x, y) => [[-1, 1], [1, 1]].map(([s]) => [-2.6, -0.6, 1.4, 3.4].map((dy, i) => `M${f(x + s * 1.4)} ${f(y + dy * 0.4)} L${f(x + s * (4 + i % 2))} ${f(y + dy - 1.4)} L${f(x + s * (5.4 - i * 0.2))} ${f(y + dy + 1)}`).join('')).join('');
const SUITS = [
  {
    id: 'traje-super', nombre: 'Traje de súper', art: 'el', icono: '🦸‍♂️', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#4AA8FF', color2: '#FFD23F',
    piezas: {
      adelante: (h) => `${garment(h)}${fill(EMBLEM_SHIELD, h.f2)}<path d="${EMBLEM_SHIELD}" fill="none" stroke="#E5484D" stroke-width="1.2" stroke-linejoin="round"/>${fill('M56.6 82.2 L59.6 82.2 L59.6 86.6 L64 86.6 L62.8 88.8 L56.6 88.8Z', '#E5484D')}`,
    },
    versionMini: true,
  },
  {
    id: 'traje-murcielago', nombre: 'Traje de murciélago', art: 'el', icono: '🦇', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#34343A', color2: '#FFD23F',
    piezas: {
      adelante: (h) => `${garment(h)}${fill(ell(60, 85.4, 11, 5.4), h.f2)}${fill(ell(60, 85.4, 11, 5.4), 'none', ` stroke="${h.c1d}" stroke-width=".8"`)}${fill(bat(60, 85, 19), INK)}`,
    },
    versionMini: true,
  },
  {
    id: 'traje-arana', nombre: 'Traje arácnido', art: 'el', icono: '🕸️', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#E5484D', color2: '#2D5BD8',
    piezas: {
      adelante: (h) => {
        const sides = `M${pt(P(164, 2))}${along(164, 112, 2)} C44 86 38 80 33.4 71.6Z M${pt(P(16, 2))}${along(16, 68, 2)} C76 86 82 80 86.6 71.6Z`;
        const webL = h.mini ? '' : line('M60 78 L60 94M51 77.6 L46 93M69 77.6 L74 93M43 80 Q51 82.6 60 82 Q69 82.6 77 80M42 86 Q51 88.6 60 88.2 Q69 88.6 78 86', '#1E1E22', 0.6, 0.7);
        return `${garment(h)}${fill(sides, h.f2)}${webL}${fill(spider(60, 84), '#1E1E22')}${h.mini ? '' : line(spiderLegs(60, 84), '#1E1E22', 0.7)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'traje-rayo', nombre: 'Traje de rayo', art: 'el', icono: '⚡', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FFD23F',
    piezas: {
      adelante: (h) => `${garment(h)}${fill(circ(60, 85.4, 6.4), '#FFFFFF')}<circle cx="60" cy="85.4" r="6.4" fill="none" stroke="${h.c2d}" stroke-width=".8"/>${fill(bolt(60, 85.4, 10, 4.8), h.f2)}${h.mini ? '' : line('M34 76 Q31.6 81 33.4 86M86 76 Q88.4 81 86.6 86', h.c2, 1.4, 0.9)}`,
    },
    versionMini: true,
  },
  {
    id: 'esmoquin', nombre: 'Esmoquin', art: 'el', icono: '🤵', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#34343A',
    piezas: {
      adelante: (h) => `${garment(h)}${fill('M49.4 77.6 L60 78.4 L70.6 77.6 L63.4 94 L56.6 94Z', '#FAF8F2')}${fill('M41.6 75.2 L49.6 77.6 L58 92 L47.6 84Z M78.4 75.2 L70.4 77.6 L62 92 L72.4 84Z', h.c1l, ' opacity=".55"')}${h.mini ? '' : `${fill(`${circ(60, 84.4, 0.8)}${circ(60, 88.2, 0.8)}`, INK)}${fill(rrect(38.6, 82.6, 6, 1.6, 0.6), '#FAF8F2')}`}`,
    },
    versionMini: true,
  },
  {
    id: 'rayas', nombre: 'Camiseta de rayas', art: 'la', icono: '⚓', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#2D5BD8',
    piezas: {
      adelante: (h) => `${fill(SHIRT, '#FAF8F2')}${clip(`${h.id}rc`, SHIRT, fill('M20 79.6 H100 V82 H20Z M20 84.4 H100 V86.8 H20Z M20 89.2 H100 V91.6 H20Z', h.c1))}${h.mini ? '' : `${line(curve(NECKLINE), h.c1, 1.6)}${line(curve(NECKLINE), '#1B1250', 2.4, 0.14, ' transform="translate(0 1.4)"')}`}`,
    },
    versionMini: true,
  },
  {
    id: 'futbol', nombre: 'Camiseta de fútbol', art: 'la', icono: '⚽', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#FFD23F', color2: '#2D5BD8',
    piezas: {
      adelante: (h) => `${garment(h, SHIRT_V, VNECK)}${line(curve(VNECK, 0.6), h.c2, 1.8)}${line(curve(VNECK, 0.6), '#E5484D', 0.7, 1, ' transform="translate(0 1.6)"')}${h.mini ? '' : `${line('M68.6 82 L70.4 80.8 L70.4 89M75.4 80.8 Q73 80.8 73 84.9 Q73 89 75.4 89 Q77.8 89 77.8 84.9 Q77.8 80.8 75.4 80.8Z', h.c2, 1.2)}${line('M33 76 L35 90M87 76 L85 90', h.c2, 1.6, 0.8)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'overol', nombre: 'Overol', art: 'el', icono: '👖', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#4AA8FF', color2: GOLD,
    piezas: {
      adelante: (h) => {
        const bib = `M${pt(P(156, 2))}${along(156, 24, 2)} L${pt([82, 84])} L${pt([71, 84])} L71 78.6 L49 78.6 L49 84 L38 84Z`;
        return `${line('M50 79.4 C44 76.6 37.6 74.6 31.4 71.6M70 79.4 C76 76.6 82.4 74.6 88.6 71.6', h.c1d, 3)}${fill(bib, h.f1)}${h.mini ? '' : `${line('M51.6 81.4 H68.4M52.4 81.4 V86.4M67.6 81.4 V86.4M52.4 86.4 H67.6', h.c2, 0.6, 0.85, ' stroke-dasharray="1 1"')}${fill(`${circ(50.6, 80.2, 1.3)}${circ(69.4, 80.2, 1.3)}`, h.c2)}${line('M42 91 Q60 95 78 91', h.c1d, 0.8, 0.6)}`}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'sudadera', nombre: 'Sudadera', art: 'la', icono: '🧥', anclaje: 'cuello', coloreable: true, colorPorDefecto: '#3FC59B',
    piezas: {
      adelante: (h) => `${garment(h)}${h.mini ? '' : `${fill('M47 87 Q48 85.6 50 85.6 L70 85.6 Q72 85.6 73 87 L76 93 L44 93Z', h.c1d, ' opacity=".35"')}${line('M47 87 Q48 85.6 50 85.6 L70 85.6 Q72 85.6 73 87', h.c1d, 0.8, 0.7)}`}${line('M56.2 78.4 Q55.8 81.4 56.6 84.6M63.8 78.4 Q64.2 81.4 63.4 84.6', '#FAF8F2', 1.1)}${fill(`${rrect(55.8, 84.2, 1.6, 2.4, 0.6)}${rrect(62.6, 84.2, 1.6, 2.4, 0.6)}`, '#C9CED6')}`,
    },
    versionMini: true,
  },
  {
    id: 'bata', nombre: 'Bata de médico', art: 'la', icono: '🥼', anclaje: 'cuello', coloreable: false, colorPorDefecto: '#F4F6F8', color2: '#4AA8FF',
    piezas: {
      adelante: (h) => `${garment(h)}${fill('M49.4 77.6 L60 78.4 L70.6 77.6 L63 94 L57 94Z', h.c2)}${fill('M41.6 75.2 L49.6 77.6 L57.6 92 L47.6 84Z M78.4 75.2 L70.4 77.6 L62.4 92 L72.4 84Z', '#DDE3EA')}${h.mini ? '' : `${fill(rrect(73, 85.4, 7, 5.6, 0.8), '#E6EBF0')}${line('M74.6 84 L74.6 88M77 83.6 L77 87.6', '#2D5BD8', 1)}${fill(rrect(39, 84.6, 6.4, 4.4, 0.8), '#FFFFFF')}${line('M40.6 86.8 H43.8M42.2 85.2 V88.4', '#E5484D', 0.9)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'astronauta', nombre: 'Traje espacial', art: 'el', icono: '👨‍🚀', anclaje: 'cuello', coloreable: false, colorPorDefecto: '#F1F3F6', color2: '#4AA8FF',
    piezas: {
      adelante: (h) => `${garment(h)}${fill(rrect(50.6, 80.6, 18.8, 9.4, 2), '#C9CED6')}${fill(circ(55, 85.3, 1.5), '#E5484D')}${fill(circ(60, 85.3, 1.5), '#C8F35A')}${fill(circ(65, 85.3, 1.5), h.c2)}${h.mini ? '' : `${fill(circ(39.6, 81, 3.8), '#2D5BD8')}${fill(star5(39.6, 81, 2.2, 1), '#FFFFFF')}${fill(rrect(75.4, 78.6, 8, 5, 1.2), '#5848EE')}${fill(rrect(76.6, 79.8, 5.6, 2.6, 0.8), '#C8F35A')}${line('M36 90 Q60 96 84 90', '#B8C0CB', 0.9, 0.8)}`}`,
    },
    versionMini: true,
  },
];

export { NECK, EXTRAS, SUITS };

// Cabeza de Lukas: sombreros, gorras, cascos, diademas y máscaras de héroe (cubren o acompañan el cabello).
import {
  P, along, mirrorPath, twin, circ, ell, dome, band, rim, spark, star5, f, pt, rad, through, curve, blob,
  ctrl, rrect, hl, sh, drop, line, fill, GOLD, CREAM, INK,
} from './kit.js';

// ── Cabeza ────────────────────────────────────────────────
const capOff = (a) => 2 + 3.6 * Math.pow(Math.max(0, -Math.sin(rad(a))), 3);
const capDome = (ctrlY = 32) => `M${pt(P(-160, capOff))}${along(-160, -20, capOff)} Q60 ${ctrlY} ${pt(P(-160, capOff))}Z`;
const brimShadow = (y1 = 38, y2 = 47) => sh(band(-158, -22, 0, y1, y2 + 2), 0.3);
const COVERS = ['cabello'];

const HEAD = [
  {
    id: 'gorra', nombre: 'Gorra', art: 'la', icono: '🧢', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FAF5E8',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(39, 48),
      adelante: (h) => `${fill(capDome(32), h.f1)}${h.mini ? '' : `${line('M60 23Q49 28 43 40', h.c1d, 1, 0.4)}${line('M60 23Q71 28 77 40', h.c1d, 1, 0.4)}${hl(45, 30, 6.5, 3.2)}`}${fill(circ(60, 21.8, 2.3), h.c1d)}${fill('M33 40C43 46 77 46 87 40C76 42.4 44 42.4 33 40Z', h.c1d)}${h.mini ? '' : fill('M54 31.6Q60 29.6 66 31.6L65.4 35.4Q60 33.8 54.6 35.4Z', h.f2)}`,
    },
    versionMini: true,
  },
  {
    id: 'gorra-reves', nombre: 'Gorra al revés', art: 'la', icono: '🔄', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#FAF5E8',
    ocultaSlots: COVERS,
    piezas: {
      atras: (h) => fill('M46 21C37 15.6 25 15 17 19.6C14.6 21 15 24.4 18 24.6C26 24.4 35 26 42 30Z', h.c1d),
      sombra: () => brimShadow(38, 46),
      adelante: (h) => `${fill(capDome(32), h.f1)}${h.mini ? '' : `${line('M60 23Q49 28 43 40', h.c1d, 1, 0.4)}${line('M60 23Q71 28 77 40', h.c1d, 1, 0.4)}${hl(44, 30, 6, 3)}`}${fill(circ(60, 21.8, 2.3), h.c1d)}${fill('M51.6 40.4Q60 30.6 68.4 40.4Q60 38.8 51.6 40.4Z', h.c1d)}${h.mini ? '' : line('M53.6 35.8L66.4 35.8', h.c2, 1.8)}`,
    },
    versionMini: true,
  },
  {
    id: 'helice', nombre: 'Gorra con hélice', art: 'la', icono: '🚁', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FFD23F', color2: '#E5484D',
    animacion: 'helice', ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(39, 47),
      adelante: (h) => `${fill(capDome(32), h.f1)}${fill(twin('M60 22.4Q45 25 39.6 40.8Q46.4 40.4 51.6 39.8Q53.6 29.6 60 22.4Z'), h.f2)}${fill('M35 40.4C44 45.4 76 45.4 85 40.4C75 42.6 45 42.6 35 40.4Z', h.c1d)}${fill('M58.8 14L61.2 14L61.6 22.6L58.4 22.6Z', INK)}<g data-a="helice" data-o="60 13.5">${fill(ell(51.6, 13.5, 8.4, 2.5), h.f2)}${fill(ell(68.4, 13.5, 8.4, 2.5), h.f1)}</g>${fill(circ(60, 13.5, 2), INK)}${h.mini ? '' : hl(45, 31, 5.5, 2.8)}`,
    },
    versionMini: true,
  },
  {
    id: 'vueltiao', nombre: 'Sombrero vueltiao', art: 'el', icono: '🇨🇴', anclaje: 'coronilla', coloreable: false, colorPorDefecto: '#F2E6C9', color2: '#2A2420',
    ocultaSlots: COVERS,
    piezas: {
      atras: (h) => `${fill(ell(60, 33, 47, 9), h.f1)}${h.mini ? '' : `<ellipse cx="60" cy="33" rx="40" ry="7.4" fill="none" stroke="${h.c2}" stroke-width="1.4"/><ellipse cx="60" cy="33" rx="33" ry="6" fill="none" stroke="${h.c2}" stroke-width="1.2"/>`}`,
      sombra: () => brimShadow(40, 49),
      adelante: (h) => `${fill('M38.4 34C37.4 22 41 11.6 50 9.4C56 8.2 64 8.2 70 9.4C79 11.6 82.6 22 81.6 34Z', h.f1)}${fill('M39.2 26.6Q60 23.6 80.8 26.6L81.4 31.4Q60 28.4 38.6 31.4Z', h.c2)}${h.mini ? '' : `${fill('M41.6 16.8Q60 13.4 78.4 16.8L79.4 20.4Q60 17 40.6 20.4Z', h.c2)}${line('M40.4 23.4L43.4 21.6L46.4 23.4L49.4 21.6L52.4 23.4L55.4 21.6L58.4 23.4L61.4 21.6L64.4 23.4L67.4 21.6L70.4 23.4L73.4 21.6L76.4 23.4L79.4 21.6', h.c2, 1.1)}${hl(47, 15, 4.5, 2.2, -20, 0.45)}`}${fill('M13 33A47 9 0 0 0 107 33A47 5.2 0 0 1 13 33Z', h.f1)}${h.mini ? '' : `${line('M19.6 36.2A41 6.8 0 0 0 100.4 36.2', h.c2, 1.3)}${line('M27 38.4A34 5.4 0 0 0 93 38.4', h.c2, 1.1)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'vaquero', nombre: 'Sombrero vaquero', art: 'el', icono: '🤠', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#8A5A3B', color2: '#34343A',
    ocultaSlots: COVERS,
    piezas: {
      atras: (h) => fill('M14 25C20 33 40 31 60 31C80 31 100 33 106 25C100 29 86 28.4 60 28.4C34 28.4 20 29 14 25Z', h.c1d),
      sombra: () => brimShadow(40, 48),
      adelante: (h) => `${fill('M40 34C38 24 40 14 46 10.6C51 12.6 55.4 14.6 60 12.8C64.6 14.6 69 12.6 74 10.6C80 14 82 24 80 34Z', h.f1)}${h.mini ? '' : line('M60 13.6Q58.6 20 60 25', h.c1d, 1.2, 0.6)}${fill('M40.6 27.4Q60 25.4 79.4 27.4L79.8 32.6Q60 30.6 40.2 32.6Z', h.f2)}${fill('M16 27C24 40 44 41 60 41C76 41 96 40 104 27C96 34 80 36.4 60 36.4C40 36.4 24 34 16 27Z', h.f1)}${h.mini ? '' : hl(47, 18, 3.8, 2, -25)}`,
    },
    versionMini: true,
  },
  {
    id: 'copa', nombre: 'Sombrero de copa', art: 'el', icono: '🎩', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#34343A', color2: '#E5484D',
    ocultaSlots: COVERS,
    piezas: {
      atras: (h) => fill(ell(60, 33, 30, 5.6), h.c1d),
      sombra: () => brimShadow(39, 46),
      adelante: (h) => `${fill('M43 33L44 6C44 3.4 46 2 49 2L71 2C74 2 76 3.4 76 6L77 33Z', h.f1)}${fill('M43.3 25L76.7 25L77 31.4L43 31.4Z', h.f2)}${fill(ell(60, 2.8, 15.6, 2.6), h.c1l, ' opacity=".35"')}${fill('M30 33A30 5.6 0 0 0 90 33A30 2.8 0 0 1 30 33Z', h.f1)}${h.mini ? '' : hl(49.5, 10, 2.2, 6, 0, 0.3)}`,
    },
    versionMini: true,
  },
  {
    id: 'boina', nombre: 'Boina', art: 'la', icono: '🎨', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(37, 44),
      adelante: (h) => `${fill('M28 36C21 30 28 17.6 46 14.6C62 12 84 14 92.6 22C96.6 27 93 33 86 35.2C70 33 46 34 28 36Z', h.f1)}${fill('M57.6 15.4Q58.6 9 63.4 8Q62.2 12 62.4 15Z', h.c1d)}${line('M30 37.2Q60 30.4 90 36.4', h.c1d, 3)}${h.mini ? '' : hl(44, 19.6, 7, 2.6, -12)}`,
    },
    versionMini: true,
  },
  {
    id: 'lana', nombre: 'Gorro de lana', art: 'el', icono: '🧶', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#FAF5E8',
    animacion: 'resorte', ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(39, 48),
      adelante: (h) => {
        const off = (a) => 2.6 + 2.4 * Math.pow(Math.max(0, -Math.sin(rad(a))), 2);
        const body = `M${pt(P(-162, off))}${along(-162, -18, off)} Q60 33 ${pt(P(-162, off))}Z`;
        const cuff = `M${pt(P(-162, 3))} Q60 33 ${pt(P(-18, 3))} L${pt(P(-24, 3.4))} Q60 25 ${pt(P(-156, 3.4))}Z`;
        const ribs = h.mini ? '' : [36, 42, 48, 54, 60, 66, 72, 78, 84].map((x) => line(`M${x} ${f(31.4 + Math.abs(x - 60) * 0.12)}L${x} ${f(37.6 + Math.abs(x - 60) * 0.1)}`, h.c1d, 1, 0.45)).join('');
        const knit = h.mini ? '' : [[46, 26], [60, 22], [74, 26]].map(([x, y]) => line(`M${x - 3} ${y - 2}L${x} ${y + 1}L${x + 3} ${y - 2}`, h.c1d, 1, 0.35)).join('');
        return `${fill(body, h.f1)}${knit}${fill(cuff, h.c1d)}${fill(cuff, h.f1, ' opacity=".55"')}${ribs}<g data-a="resorte" data-o="60 23">${fill([circ(60, 16, 6.6), circ(55, 18.6, 4), circ(65, 18.6, 4), circ(57, 12, 4), circ(63, 12, 4)].join(''), h.f2)}${h.mini ? '' : hl(56.6, 13.4, 2.6, 1.6)}</g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'pescador', nombre: 'Sombrero de pescador', art: 'el', icono: '🎣', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#2F8F5B',
    ocultaSlots: COVERS,
    piezas: {
      atras: (h) => fill('M27 36C33 28.4 87 28.4 93 36Z', h.c1d),
      sombra: () => brimShadow(41, 49),
      adelante: (h) => `${fill('M40 34C40 24 44 15 52 13C57 12 63 12 68 13C76 15 80 24 80 34Z', h.f1)}${fill('M26 37C30 33 90 33 94 37C96 41 92 44 86 44C72 41.4 48 41.4 34 44C28 44 24 41 26 37Z', h.f1)}${h.mini ? '' : `${line('M31 39.4C44 36.4 76 36.4 89 39.4', h.c1d, 0.9, 0.55, ' stroke-dasharray="1.6 1.6"')}${line('M41.4 28.6Q60 25.6 78.6 28.6', h.c1d, 0.9, 0.55, ' stroke-dasharray="1.6 1.6"')}${hl(48, 18, 4, 2, -20)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'casco', nombre: 'Casco de construcción', art: 'el', icono: '👷', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FFD23F',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(40, 48),
      adelante: (h) => `${fill('M30 36C29 20 43 9 60 9C77 9 91 20 90 36Z', h.f1)}${fill('M55.6 9.6Q60 6.6 64.4 9.6L64.4 35L55.6 35Z', h.c1l, ' opacity=".7"')}${fill('M24 37C24 34 96 34 96 37C96 40 90 41.6 60 41.6C30 41.6 24 40 24 37Z', h.f1)}${fill('M24 37C24 34 96 34 96 37C96 38 95 38.6 93 39C80 37.4 40 37.4 27 39C25 38.6 24 38 24 37Z', h.c1d, ' opacity=".55"')}${h.mini ? '' : hl(41, 19, 5, 2.6, -40)}`,
    },
    versionMini: true,
  },
  {
    id: 'corona', nombre: 'Corona', art: 'la', icono: '👑', anclaje: 'coronilla', coloreable: false, colorPorDefecto: GOLD, color2: '#E5484D',
    animacion: 'brillitos',
    piezas: {
      sombra: () => sh(band(-124, -56, 0, 32, 36), 0.22),
      adelante: (h) => {
        const L = P(-122, 1), R = P(-58, 1);
        const d = `M${pt(L)}L39.6 14L49 21.6L53.6 9.6L60 18.6L66.4 10L71.4 22.6L80.4 16L${pt(R)}${along(-58, -122, 1)}Z`;
        const tips = h.mini ? '' : fill([circ(39.6, 13.6, 2), circ(53.6, 9.2, 2), circ(66.4, 9.6, 2), circ(80.4, 15.6, 2)].join(''), h.f1);
        const gems = `${fill(circ(60, 25.2, 2.3), h.c2)}${h.mini ? '' : fill(`${circ(49.6, 26.6, 1.6)}${circ(70.6, 27.4, 1.6)}`, '#2BB3C0')}`;
        const twinkles = h.mini ? '' : [[34, 10, 0], [86, 9, 1.3], [61, 3, 2.4]].map(([x, y, p]) => `<g data-a="brillitos" data-o="${x} ${y}" data-p="${p}">${fill(spark(x, y, 3), '#fff')}</g>`).join('');
        return `${fill(d, h.f1, ` stroke="${h.c1}" stroke-width="1.6" stroke-linejoin="round"`)}${tips}${gems}${h.mini ? '' : hl(46, 22, 2.4, 1.2, -30, 0.5)}${twinkles}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'fiesta', nombre: 'Gorro de fiesta', art: 'el', icono: '🎉', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#2BB3C0', color2: '#FFD23F',
    animacion: 'resorte',
    piezas: {
      sombra: () => sh(band(-116, -64, 0, 32, 35.4), 0.22),
      adelante: (h) => {
        const L = P(-114, 0.6), R = P(-66, 0.6);
        return `${fill(`M${pt(L)}Q60 9 63 3.2Q66 9 ${pt(R)}${along(-66, -114, 0.6)}Z`, h.f1)}${h.mini ? '' : fill([circ(57, 23, 2), circ(66.6, 22.4, 1.7), circ(62, 14, 1.5), circ(52, 27.6, 1.4), circ(70.6, 28.6, 1.4)].join(''), h.f2)}<g data-a="resorte" data-o="63 5">${fill([circ(63, 2, 3.4), circ(60.4, 0, 2), circ(65.6, 0, 2)].join(''), h.f2)}</g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'chef', nombre: 'Gorro de chef', art: 'el', icono: '👨‍🍳', anclaje: 'coronilla', coloreable: false, colorPorDefecto: '#FAF8F2',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(38, 45),
      adelante: (h) => `${fill([circ(44, 19, 9), circ(56, 12, 10), circ(68, 13, 9.6), circ(77, 20.6, 8), circ(60, 20, 9)].join(''), h.f1)}${fill('M38 26.6Q60 22.6 82 26.6L82 34.4Q60 38.4 38 34.4Z', h.f1)}${h.mini ? '' : `${[46, 53, 60, 67, 74].map((x) => line(`M${x} 26.8L${x} 34.6`, h.c1d, 1, 0.4)).join('')}${hl(49, 10, 4, 2.2)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'mago', nombre: 'Gorro de mago', art: 'el', icono: '🪄', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#4AA8FF', color2: '#FFD23F',
    animacion: 'brillitos', ocultaSlots: COVERS,
    piezas: {
      atras: (h) => fill(ell(60, 33, 36, 6.6), h.c1d),
      sombra: () => brimShadow(40, 47),
      adelante: (h) => `${fill('M40 33C44 22 48 10 52 0C55 -6 62 -9 70 -6C65 -5 61 -2 59 3C62 12 72 24 80 33Z', h.f1)}${fill('M24 33A36 6.6 0 0 0 96 33A36 3.4 0 0 1 24 33Z', h.f1)}${h.mini ? '' : [[54, 22, 3, 0], [66, 14, 2.4, 1.1], [58, 8, 1.8, 2.2]].map(([x, y, r, p]) => `<g data-a="brillitos" data-o="${x} ${y}" data-p="${p}">${fill(star5(x, y, r, r * 0.45), h.c2)}</g>`).join('')}${h.mini ? '' : fill('M68 27A4 4 0 1 1 68 19A3 3 0 1 0 68 27Z', h.c2)}`,
    },
    versionMini: true,
  },
  {
    id: 'gato', nombre: 'Diadema de gato', art: 'la', icono: '🐱', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#34343A', color2: '#FF9EC0',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => {
        const ear = (a, o) => {
          const b1 = P(a - 12, 0.4), b2 = P(a + 12, 0.4), t = P(a, 15);
          const i1 = P(a - 7, 2), i2 = P(a + 7, 2), it = P(a, 11.5);
          return `<g data-a="resorte" data-o="${pt(P(a, 0))}" data-p="${o}">${fill(`M${pt(b1)}Q${pt(P(a - 4, 14))} ${pt(t)}Q${pt(P(a + 4, 14))} ${pt(b2)}Z`, h.f1)}${h.mini ? '' : fill(`M${pt(i1)}Q${pt(P(a - 2.4, 10))} ${pt(it)}Q${pt(P(a + 2.4, 10))} ${pt(i2)}Z`, h.c2)}</g>`;
        };
        return `<path d="M${pt(P(-158, 0.6))}${along(-158, -22, 0.6)}" fill="none" stroke="${h.c1}" stroke-width="3.2" stroke-linecap="round"/>${ear(-126, 0)}${ear(-54, 1.4)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'antenas', nombre: 'Antenitas', art: 'las', icono: '🐝', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#C8F35A',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => {
        const ant = (a, tip, p) => {
          const b = P(a, 0.4);
          let d = `M${pt(b)}`;
          for (let k = 1; k <= 12; k++) {
            const t = k / 12, x = b[0] + (tip[0] - b[0]) * t, y = b[1] + (tip[1] - b[1]) * t;
            const w = k === 12 ? 0 : (k % 2 ? 2.2 : -2.2);
            d += `L${f(x + w)} ${f(y)}`;
          }
          return `<g data-a="resorte" data-o="${pt(b)}" data-p="${p}">${line(d, INK, 1.3)}${fill(circ(tip[0], tip[1] - 3, 4.2), h.f1)}${h.mini ? '' : hl(tip[0] - 1.4, tip[1] - 4.6, 1.5, 1)}</g>`;
        };
        return `<path d="M${pt(P(-158, 0.6))}${along(-158, -22, 0.6)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>${ant(-112, [45, 7], 0)}${ant(-68, [75, 7], 1.2)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'navideno', nombre: 'Gorro navideño', art: 'el', icono: '🎅', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FAF8F2',
    animacion: 'resorte', ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(39, 47),
      adelante: (h) => {
        const fur = `M${pt(P(-164, 3))} Q60 32 ${pt(P(-16, 3))} L${pt(P(-22, 3.6))} Q60 23.6 ${pt(P(-158, 3.6))}Z`;
        return `${fill('M27.6 44C26 28 38 11 60 9C76 7.6 90 14 98 26C101 31 101.6 36 100 40C95 33 89 28.6 81 27C87 31 91 37.6 92.6 44Z', h.f1)}${h.mini ? '' : hl(45, 20, 6, 2.8, -35)}${fill(fur, h.f2, ` stroke="${h.c2}" stroke-width="2.6" stroke-linejoin="round"`)}<g data-a="resorte" data-o="94 30">${fill([circ(99.6, 42, 5), circ(96.6, 39.6, 3), circ(102.6, 39.6, 3)].join(''), h.f2)}</g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'pirata', nombre: 'Sombrero de pirata', art: 'el', icono: '🏴‍☠️', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#34343A', color2: GOLD,
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(36, 44),
      adelante: (h) => `${fill(dome(1.4, 36, -150, -30), h.c1d)}${fill('M20 35C24 18 40 12 60 12C80 12 96 18 100 35C92 30 78 29 60 29C42 29 28 30 20 35Z', h.f1)}${line('M21.4 33.6C29 29.6 42 28.4 60 28.4C78 28.4 91 29.6 98.6 33.6', h.c2, 1.6)}${h.mini ? fill(circ(60, 20.6, 3.6), CREAM) : `${line('M54 26.4L66 18.6M54 18.6L66 26.4', CREAM, 1.8)}${fill('M55.6 20.4C55.6 17.4 57.6 15.6 60 15.6C62.4 15.6 64.4 17.4 64.4 20.4C64.4 22 63.6 23 62.6 23.4L62.6 24.6L57.4 24.6L57.4 23.4C56.4 23 55.6 22 55.6 20.4Z', CREAM)}${fill(`${circ(58.2, 20.4, 1.1)}${circ(61.8, 20.4, 1.1)}`, INK)}${hl(40, 20, 6, 2, -20, 0.22)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'aureola', nombre: 'Aureola', art: 'la', icono: '😇', anclaje: 'coronilla', coloreable: false, colorPorDefecto: GOLD,
    animacion: 'levitar',
    piezas: {
      adelante: (h) => `<g data-a="levitar" data-o="60 12">${h.mini ? '' : '<ellipse cx="60" cy="12" rx="17" ry="4.6" fill="none" stroke="#FFE9A8" stroke-width="6" opacity=".35"/>'}<ellipse cx="60" cy="12" rx="17" ry="4.6" fill="none" stroke="${h.c1}" stroke-width="3"/>${h.mini ? '' : '<ellipse cx="54" cy="8.6" rx="5" ry="1" fill="#fff" opacity=".6"/>'}</g>`,
    },
    versionMini: true,
  },
];

// ── Héroes: capuchas y máscaras pintadas sobre la piel (los ojos y la boca quedan encima) ──
// Borde inferior de una capucha: sube desde la mandíbula, pasa bajo los ojos y hace pico en el puente de la nariz
const COWL_EDGE = [P(24, 1.5), [86.6, 70.4], [80, 65.8], [71.6, 64.2], [64.8, 62.6], [60, 59.8], [55.2, 62.6], [48.4, 64.2], [40, 65.8], [33.4, 70.4], P(156, 1.5)];
const cowlPaint = `M${pt(P(156, 1.5))}${along(156, 384, 1.5)}${through(COWL_EDGE)}Z`;
const cowlShade = (h) => (h.mini ? '' : `${line(curve(COWL_EDGE), '#1B1250', 2.6, 0.18, ' transform="translate(0 1.4)"')}${line(curve(COWL_EDGE), h.c1d, 1.2, 0.7)}`);
// Cejas de la máscara (marco de la cara): ceño decidido justo sobre los ojos
const brows = (h, k = 1) => `${fill(twin(`M42.6 ${f(47.6 - k)} Q50 ${f(44.6 - k)} 57.4 ${f(48.4 - k * 0.4)} Q50 ${f(46.8 - k * 0.6)} 42.6 ${f(47.6 - k)}Z`), h.c1d)}${h.mini ? '' : line(twin('M44 45.4 Q50 43.4 56 46.4'), h.c1l, 0.7, 0.35)}`;
// Telaraña sobre todo el cuerpo: radios desde el entrecejo y anillos que se comban hacia el centro
const web = (() => {
  const c = [60, 57], n = 16, R = [7.6, 14.6, 22, 30, 39];
  const at = (a, r) => [c[0] + r * Math.cos(rad(a)), c[1] + r * Math.sin(rad(a))];
  let d = '';
  for (let i = 0; i < n; i++) d += `M${pt(at((360 * i) / n, 3))}L${pt(at((360 * i) / n, 46))}`;
  for (const r of R) {
    d += `M${pt(at(0, r))}`;
    for (let i = 1; i <= n; i++) d += `Q${pt(at((360 * (i - 0.5)) / n, r * 0.86))} ${pt(at((360 * i) / n, r))}`;
  }
  return d;
})();
const lens = blob([[40.6, 47.2], [47, 45.2], [54.4, 46.6], [57.6, 52.4], [56, 60.6], [49.6, 64], [43.6, 61], [40.6, 54]]);
const ear = (a1, a2, tip) => `M${pt(P(a1, -1))} Q${pt(ctrl(P(a1, -1), tip, -1.6))} ${pt(tip)} Q${pt(ctrl(tip, P(a2, -1), 1.2))} ${pt(P(a2, -1))}Z`;

HEAD.push(
  {
    id: 'capucha-murcielago', nombre: 'Capucha de murciélago', art: 'la', icono: '🦇', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#34343A',
    ocultaSlots: COVERS, ocultaCompleto: true,
    piezas: {
      piel: (h) => `${fill(cowlPaint, h.f1)}${cowlShade(h)}${h.mini ? '' : hl(44, 34, 7, 3, -30, 0.18)}`,
      mascara: (h) => brows(h),
      adelante: (h) => `${fill(rim(156, 384, -0.6, 1.4), h.c1d)}${fill(`${ear(-130, -106, [40.4, 6.6])} ${ear(-74, -50, [79.6, 6.6])}`, h.f1)}${h.mini ? '' : `${line('M42 12 L44.6 27', h.c1l, 0.8, 0.4)}${line('M78 12 L75.4 27', h.c1d, 1, 0.5)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'capucha-rayo', nombre: 'Capucha de rayo', art: 'la', icono: '⚡', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D', color2: '#FFD23F',
    ocultaSlots: COVERS, ocultaCompleto: true,
    piezas: {
      piel: (h) => `${fill(cowlPaint, h.f1)}${cowlShade(h)}${h.mini ? '' : hl(44, 34, 7, 3, -30, 0.2)}`,
      mascara: (h) => brows(h, 0.4),
      adelante: (h) => {
        const wing = 'M31 51 L13.6 40.6 L22.4 41.4 L15 29.6 L27.4 37.6 L25.6 31 L33.6 42.4Z';
        return `${fill(rim(156, 384, -0.6, 1.2), h.c1d)}${fill(twin(wing), h.f2, ` stroke="${h.c2d}" stroke-width=".8" stroke-linejoin="round"`)}${h.mini ? '' : line(twin('M29.6 46 L19.6 40'), '#fff', 0.8, 0.5)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'mascara-arana', nombre: 'Máscara arácnida', art: 'la', icono: '🕷️', anclaje: 'ojos', coloreable: true, colorPorDefecto: '#E5484D', color2: '#1E1E22',
    ocultaSlots: COVERS, ocultaCompleto: true,
    piezas: {
      piel: (h) => `${fill(circ(60, 60, 42), h.f1)}${h.mini ? '' : line(web, h.c2, 0.75, 0.75)}`,
      mascara: (h) => `${fill(twin(lens), '#16161E', ' opacity=".9"')}<path d="${twin(lens)}" fill="none" stroke="${h.c2}" stroke-width="2.6"/>${h.mini ? '' : `<path d="${twin(lens)}" fill="none" stroke="#fff" stroke-width=".7" opacity=".55" transform="translate(60 55) scale(.86) translate(-60 -55)"/>`}`,
    },
    versionMini: true,
  },
  {
    id: 'casco-alado', nombre: 'Casco alado', art: 'el', icono: '🪽', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D', color2: GOLD,
    ocultaSlots: COVERS, animacion: 'mecer',
    piezas: {
      sombra: () => brimShadow(39, 47),
      adelante: (h) => {
        const wing = 'M30.4 40 C22 36 14 30 10.6 20 C16 24 20 25 23 24.6 C18.6 21 16.4 16.6 16 11.6 C21 17 25.6 19.6 29.4 20.4 C27 16.6 26.6 13 27.4 9.6 C31.4 16.6 35 23 36.4 32Z';
        const feathers = 'M31 36 C25 32 20 27 17 20M33 34 C30 28 29 22 28.6 15';
        return `${fill(capDome(33), h.f1)}${fill('M33.4 40.4 Q60 33.4 86.6 40.4 L86 44 Q60 37.4 34 44Z', h.f2)}${h.mini ? '' : `${fill([42, 51, 60, 69, 78].map((x) => circ(x, 38.6 - (x === 60 ? 1 : 0), 0.9)).join(''), h.c2d)}${hl(45, 27, 6.4, 3)}`}<g data-a="mecer" data-o="33 38">${fill(wing, h.f2)}${h.mini ? '' : line(feathers, h.c2d, 0.8, 0.6)}</g><g data-a="mecer" data-o="87 38" data-p="1.2">${fill(mirrorPath(wing), h.f2)}${h.mini ? '' : line(`${mirrorPath('M31 36 C25 32 20 27 17 20')} ${mirrorPath('M33 34 C30 28 29 22 28.6 15')}`, h.c2d, 0.8, 0.6)}</g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'vikingo', nombre: 'Casco vikingo', art: 'el', icono: '🛡️', anclaje: 'coronilla', coloreable: false, colorPorDefecto: '#A7B0BC', color2: '#F2E6C9',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => `${brimShadow(40, 48)}${drop('M58 42 H62 V55 Q60 57 58 55Z', 0.5, 1.4, 0.2)}`,
      adelante: (h) => {
        const horn = 'M31.6 33.6 C24 31.6 16 24 13.6 11.6 C13.2 9.4 15.4 8.6 16.4 10.4 C20 17.4 26 22.6 34.6 25.6Z';
        const plate = `M${pt(P(-160, 2.4))}${along(-160, -20, (a) => 2.4 + 2 * Math.pow(Math.max(0, -Math.sin(rad(a))), 3))} Q60 35 ${pt(P(-160, 2.4))}Z`;
        return `${fill(twin(horn), h.f2)}${h.mini ? '' : line(twin('M18.6 15.6 L22 14.2M22.6 21 L26.4 18.6M27.6 26 L31 23'), h.c2d, 0.9, 0.7)}${fill(plate, h.f1)}${h.mini ? '' : `${line('M60 21.6 L60 36', h.c1d, 1.2, 0.5)}${hl(45, 27, 6, 2.8, -35, 0.45)}`}${fill('M31.4 40.6 Q60 33 88.6 40.6 L88 45.4 Q60 38 32 45.4Z', h.c1d)}${h.mini ? '' : fill([36, 44, 52, 60, 68, 76, 84].map((x) => circ(x, 41.8 - 0.0012 * (60 - x) ** 2 * -1 - 1.6, 0.9)).join(''), h.c1l)}${fill('M58.2 38.6 H61.8 V52.6 Q60 55.4 58.2 52.6Z', h.f1)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'espacial', nombre: 'Casco espacial', art: 'el', icono: '🚀', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FAF5E8', color2: '#4AA8FF',
    piezas: {
      atras: (h) => `<radialGradient id="${h.id}gl"><stop offset=".6" stop-color="#CFE9FF" stop-opacity=".06"/><stop offset="1" stop-color="#9FD3FF" stop-opacity=".42"/></radialGradient>${fill(circ(60, 57, 45), `url(#${h.id}gl)`)}`,
      sombra: () => sh(band(140, 40, 0, 86, 92), 0.24, 'up'),
      adelante: (h) => `<circle cx="60" cy="57" r="45" fill="none" stroke="#CFE9FF" stroke-width="3.4" opacity=".5"/><circle cx="60" cy="57" r="45" fill="none" stroke="#fff" stroke-width="1.1" opacity=".9"/>${h.mini ? '' : `${line('M22 40 C26 28 36 18 48 14.6', '#fff', 3, 0.75)}${line('M19.6 50 C19.8 47 20.4 45 21 43', '#fff', 2.4, 0.6)}${fill('M91 18 Q92 21 95 22 Q92 23 91 26 Q90 23 87 22 Q90 21 91 18Z', '#fff', ' opacity=".8"')}`}${fill('M26 94 C34 88 86 88 94 94 L92.6 101 C84 96.6 36 96.6 27.4 101Z', h.f1)}${h.mini ? '' : `${fill(rrect(52, 93.4, 16, 5, 2), h.f2)}${line('M30 96.4 C40 92.6 80 92.6 90 96.4', h.c1d, 0.9, 0.6)}`}`,
    },
    versionMini: true,
  },
  {
    id: 'ninja', nombre: 'Bandana ninja', art: 'la', icono: '🥷', anclaje: 'frente', coloreable: true, colorPorDefecto: '#34343A', color2: '#C9CED6',
    animacion: 'ondear',
    piezas: {
      atras: (h) => `<g data-a="ondear" data-o="94 42">${fill('M94 41 C101 41 108 45 114 52 C108 51 102 50 96 47Z', h.c1d)}${fill('M94.6 44.6 C100 47 105 53 108 61 C103 58 99 54 95 49Z', h.f1)}</g>`,
      sombra: () => sh(`M${pt(P(-164, 0))} Q60 40.4 ${pt(P(-16, 0))} L${pt(P(-14, 0))} Q60 46.4 ${pt(P(-166, 0))}Z`, 0.3),
      adelante: (h) => {
        const b = `M${pt(P(-162, 1.2))} Q60 26.6 ${pt(P(-18, 1.2))} L${pt(P(-14, 1.2))} Q60 37.4 ${pt(P(-166, 1.2))}Z`;
        return `${fill(b, h.f1)}${h.mini ? '' : line(`M${pt(P(-163, 0.6))} Q60 29.4 ${pt(P(-17, 0.6))}`, h.c1l, 0.8, 0.4)}${fill(rrect(50.4, 30.6, 19.2, 9.6, 2), h.f2)}${h.mini ? '' : `${line('M55 35.4 Q60 31.6 65 35.4 Q60 39.2 55 35.4M60 33.6 L60 37.2', '#6E7480', 0.9, 0.9)}${fill(`${circ(52.4, 32.6, 0.6)}${circ(67.6, 32.6, 0.6)}${circ(52.4, 38.4, 0.6)}${circ(67.6, 38.4, 0.6)}`, '#8A919C')}${hl(54, 32.4, 2.4, 0.7, 0, 0.6)}`}${fill(ell(93.6, 43, 3.4, 3), h.c1d)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'tiara', nombre: 'Tiara de heroína', art: 'la', icono: '👸', anclaje: 'frente', coloreable: false, colorPorDefecto: GOLD, color2: '#E5484D',
    animacion: 'brillitos',
    piezas: {
      sombra: () => sh(band(-160, -20, 0, 36, 42), 0.22),
      adelante: (h) => {
        const d = `M${pt(P(-160, 0.8))} Q46 36.4 54.6 33.4 L60 25.6 L65.4 33.4 Q74 36.4 ${pt(P(-20, 0.8))} L${pt(P(-17, 0.8))} Q74 40.4 60 40.6 Q46 40.4 ${pt(P(-163, 0.8))}Z`;
        return `${fill(d, h.f1, ` stroke="${h.c1d}" stroke-width=".8" stroke-linejoin="round"`)}${fill(star5(60, 34.4, 4.2, 1.8), h.f2)}${h.mini ? '' : `${line(`M${pt(P(-161, 0.8))} Q46 38.6 54.6 36.4M65.4 36.4 Q74 38.6 ${pt(P(-19, 0.8))}`, '#FFF1C4', 0.7, 0.8)}<g data-a="brillitos" data-o="66 28">${fill(spark(66, 28, 2.6), '#fff')}</g>`}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'cuernos', nombre: 'Cuernitos', art: 'los', icono: '😈', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => {
        const horn = (a, s, p) => {
          const b1 = P(a - 9.6, -1), b2 = P(a + 9.6, -1), tip = P(a + s * 5, 17);
          return `<g data-a="resorte" data-o="${pt(P(a, 0))}" data-p="${p}">${fill(`M${pt(b1)} Q${pt(ctrl(b1, tip, s * 3.4))} ${pt(tip)} Q${pt(ctrl(tip, b2, s * 1.4))} ${pt(b2)} Q${pt(P(a, 1.6))} ${pt(b1)}Z`, h.f1)}${h.mini ? '' : line(`M${pt(P(a - 3, 3))} Q${pt(P(a + s * 4, 8))} ${pt(P(a + s * 8, 11))}`, '#fff', 1, 0.4)}</g>`;
        };
        return `${horn(-124, -1, 0)}${horn(-56, 1, 1.3)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'conejo', nombre: 'Orejas de conejo', art: 'las', icono: '🐰', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#F4F1EA', color2: '#FF9EC0',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => {
        const bunny = (cx, cy, rot, o, p) => `<g data-a="resorte" data-o="${o}" data-p="${p}"><g transform="rotate(${rot} ${cx} ${cy + 14})">${fill(ell(cx, cy, 6.2, 15.6), h.f1)}${h.mini ? '' : fill(ell(cx, cy + 1, 3, 11.6), h.c2, ' opacity=".9"')}</g></g>`;
        return `<path d="M${pt(P(-158, 0.6))}${along(-158, -22, 0.6)}" fill="none" stroke="${h.c1d}" stroke-width="3" stroke-linecap="round"/>${bunny(47, 10, -12, '48 27', 0)}${bunny(73, 10, 22, '72 27', 1.4)}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'birrete', nombre: 'Birrete de graduado', art: 'el', icono: '🎓', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#34343A', color2: GOLD,
    ocultaSlots: COVERS, animacion: 'mecer',
    piezas: {
      sombra: () => brimShadow(36, 44),
      adelante: (h) => `${fill(`M${pt(P(-156, 1.8))}${along(-156, -24, (a) => 1.8 + 1.4 * Math.pow(Math.max(0, -Math.sin(rad(a))), 2))} Q60 34.6 ${pt(P(-156, 1.8))}Z`, h.f1)}${fill('M60 9.4 L95 18.4 L60 27.6 L25 18.4Z', h.f1)}${fill('M25 18.4 L60 27.6 L95 18.4 L95 21 L60 30.4 L25 21Z', h.c1d)}${h.mini ? '' : hl(48, 15, 7, 1.6, 10, 0.25)}<g data-a="mecer" data-o="60 18.4">${line('M60 18.4 Q78 16.6 86 22 L86.6 34', h.c2, 1.1)}${fill('M84.4 33.6 H88.8 L89.6 41.4 H83.6Z', h.f2)}${h.mini ? '' : line('M84.6 36 V41M86.2 36 V41.4M87.8 36 V41', h.c2d, 0.6, 0.8)}</g>${fill(circ(60, 18.4, 1.6), h.c2)}`,
    },
    versionMini: true,
  },
  {
    id: 'flores', nombre: 'Corona de flores', art: 'la', icono: '🌼', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#FF7EB6', color2: '#FFD23F',
    piezas: {
      sombra: () => sh(band(-162, -18, 0, 34, 40), 0.2),
      adelante: (h) => {
        const angs = [-162, -144, -126, -108, -90, -72, -54, -36, -18];
        const vine = line(`M${pt(P(-168, 0.6))}${along(-168, -12, 0.6)}`, '#2F8F5B', 1.6);
        const leaves = h.mini ? '' : angs.slice(0, -1).map((a) => { const q = P(a + 9, 0.6); return fill(ell(q[0], q[1] - 1.6, 1.6, 3), '#3FC59B', ` transform="rotate(${f(a + 9 + 90)} ${f(q[0])} ${f(q[1])})"`); }).join('');
        const flower = (a, k) => {
          const [x, y] = P(a, 1.4), r = k % 3 === 1 ? 3 : 3.6, c = k % 3 === 0 ? h.f1 : k % 3 === 1 ? CREAM : h.f2;
          return `${fill([0, 72, 144, 216, 288].map((d) => circ(x + r * 0.9 * Math.cos(rad(d + k * 17)), y + r * 0.9 * Math.sin(rad(d + k * 17)), r * 0.72)).join(''), c)}${fill(circ(x, y, r * 0.45), k % 3 === 2 ? '#F5A524' : '#FFE27A')}`;
        };
        return `${vine}${leaves}${angs.map(flower).join('')}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'lazo', nombre: 'Lazo grande', art: 'el', icono: '🎀', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#E5484D',
    animacion: 'resorte',
    piezas: {
      adelante: (h) => {
        const loop = 'M70 22 C62 10 50 10 50.6 19.6 C51 26 60 27 70 24Z';
        const d = `${loop} ${mirrorPath(loop, 70)}`;
        return `<g data-a="resorte" data-o="74 30"><g transform="translate(4 7) rotate(20 70 23)">${fill(d, h.f1)}${h.mini ? '' : `${fill([[56, 16], [60, 20.4], [54.6, 21.4], [84, 16], [80, 20.4], [85.4, 21.4]].map(([x, y]) => circ(x, y, 1.1)).join(''), '#fff', ' opacity=".9"')}${line('M66 22 C61 18 57 16.6 55 18.6M74 22 C79 18 83 16.6 85 18.6', h.c1d, 0.9, 0.5)}`}${fill(rrect(66.4, 19.4, 7.2, 7, 2.4), h.c1d)}</g></g>`;
      },
    },
    versionMini: true,
  },
  {
    id: 'osito', nombre: 'Gorro de osito', art: 'el', icono: '🧸', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#8A5A3B', color2: '#F2D3A8',
    ocultaSlots: COVERS,
    piezas: {
      sombra: () => brimShadow(39, 48),
      adelante: (h) => {
        const off = (a) => 2.4 + 2.2 * Math.pow(Math.max(0, -Math.sin(rad(a))), 2);
        const body = `M${pt(P(-164, off))}${along(-164, -16, off)} Q60 33 ${pt(P(-164, off))}Z`;
        const earR = (a) => { const [x, y] = P(a, 5); return `${fill(circ(x, y, 7.6), h.f1)}${h.mini ? '' : fill(circ(x + 0.4, y + 0.6, 4.2), h.c2)}`; };
        const cuff = `M${pt(P(-164, 3))} Q60 33 ${pt(P(-16, 3))} L${pt(P(-22, 3.4))} Q60 25.6 ${pt(P(-158, 3.4))}Z`;
        return `${earR(-128)}${earR(-52)}${fill(body, h.f1)}${h.mini ? '' : hl(46, 24, 6, 2.6)}${fill(cuff, h.c1d)}${fill(cuff, h.f1, ' opacity=".5"')}`;
      },
    },
    versionMini: true,
  },
  {
    id: 'dino', nombre: 'Capucha de dinosaurio', art: 'la', icono: '🦖', anclaje: 'coronilla', coloreable: true, colorPorDefecto: '#3FC59B', color2: '#FFD23F',
    ocultaSlots: COVERS, ocultaCompleto: true, animacion: 'resorte',
    piezas: {
      sombra: () => sh(`M${pt(P(-196, 0))} Q60 26 ${pt(P(16, 0))} L${pt(P(18, -6))} Q60 34 ${pt(P(-198, -6))}Z`, 0.26),
      adelante: (h) => {
        const off = (a) => 2.6 + 2.4 * Math.pow(Math.max(0, -Math.sin(rad(a))), 2);
        const inner = [P(18, -3.6), [88.6, 58], [86, 47], [77, 41.4], [60, 39.4], [43, 41.4], [34, 47], [31.4, 58], P(162, -3.6)];
        const hood = `M${pt(P(162, 2.6))}${along(162, 378, off)}${through(inner)}Z`;
        const spikes = [-150, -126, -102, -78, -54, -30].map((a, i) => { const b1 = P(a - 8, off(a) - 0.6), b2 = P(a + 8, off(a) - 0.6), t = P(a, off(a) + (i === 2 || i === 3 ? 10 : 8)); return `M${pt(b1)} Q${pt(ctrl(b1, t, -1.4))} ${pt(t)} Q${pt(ctrl(t, b2, -1.4))} ${pt(b2)}Z`; }).join('');
        const teeth = [[46, 41.4], [53, 40.2], [60, 39.8], [67, 40.2], [74, 41.4]].map(([x, y]) => `M${f(x - 2.4)} ${f(y - 0.6)} L${f(x)} ${f(y + 3.4)} L${f(x + 2.4)} ${f(y - 0.6)}Z`).join('');
        return `<g data-a="resorte" data-o="60 28">${fill(spikes, h.f2)}</g>${fill(hood, h.f1)}${h.mini ? '' : `${line(curve(inner), h.c1d, 1.6, 0.6)}${fill(teeth, '#FFFFFF')}${fill([[36, 32], [84, 32], [30, 44], [90, 44]].map(([x, y]) => circ(x, y, 1.8)).join(''), h.c1d, ' opacity=".35"')}${hl(44, 26, 6, 2.6)}`}`;
      },
    },
    versionMini: true,
  },
);

export { HEAD };

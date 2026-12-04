// Pixel-art app icons for the phone home screen.
// Each icon is drawn with simple shapes on a 32x32 canvas, alpha-thresholded and outlined
// like the fighter sprites, then shown at 2x with crisp pixels.
import { pixelize } from './sprites.js';
import { shade } from './util.js';

const N = 32;
function cv() {
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  return c;
}
const rr = (g, x, y, w, h, r, col) => {
  g.fillStyle = col;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const circ = (g, x, y, r, col) => {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const ell = (g, x, y, rx, ry, col, rot = 0) => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, 7);
  g.fill();
};
const poly = (g, pts, col) => {
  g.fillStyle = col;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
const line = (g, x1, y1, x2, y2, w, col) => {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'square';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
};
const px = (g, x, y, w, h, col) => {
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
};

// 3x5 pixel digits for the calendar
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001010010', '111101111101111', '111101111001111'];
function digits(g, str, cx, y, s, col) {
  const w = str.length * 4 * s - s;
  let x = Math.round(cx - w / 2);
  for (const ch of str) {
    const d = DIG[+ch];
    if (d) for (let i = 0; i < 15; i++) if (d[i] === '1') px(g, x + (i % 3) * s, y + Math.floor(i / 3) * s, s, s, col);
    x += 4 * s;
  }
}

// app glyphs (drawn on a transparent 32x32 canvas)
const GLYPH = {
  kampf(g) {
    // red boxing glove with white cuff
    ell(g, 17, 12, 9, 8.5, '#e3263c');
    ell(g, 9.5, 15, 4, 5, '#c41a2e', -0.3);
    ell(g, 19, 9, 4.5, 3, '#ff6b7a');
    rr(g, 10, 19, 14, 4, 1, '#c41a2e');
    rr(g, 10, 22, 14, 6, 1, '#f4efe6');
    px(g, 10, 24, 14, 1, '#b9b2a6');
    line(g, 14, 23, 20, 27, 1, '#9a9488');
  },
  training(g) {
    rr(g, 7, 14.5, 18, 3, 1, '#b8bcc8');
    for (const s of [1, -1]) {
      const x = s > 0 ? 3 : 25;
      rr(g, x, 8, 4, 16, 1, '#3a3d48');
      rr(g, s > 0 ? x + 4 : x - 3, 10, 3, 12, 1, '#5a5e6c');
      px(g, x + 1, 9, 1, 14, '#6e7282');
    }
    px(g, 9, 15, 14, 1, '#e6e8f0');
  },
  woche(g, o) {
    rr(g, 5, 7, 22, 20, 3, '#ffffff');
    rr(g, 5, 7, 22, 6, 3, '#e3263c');
    px(g, 5, 11, 22, 2, '#e3263c');
    px(g, 10, 4, 2, 5, '#3a3d48');
    px(g, 20, 4, 2, 5, '#3a3d48');
    digits(g, String(o.n ?? 1).slice(0, 2), 16, 15, 2, '#1a1a1f');
  },
  rang(g) {
    // trophy
    g.strokeStyle = '#f2c230';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(8, 11, 4, Math.PI * 0.5, Math.PI * 1.5);
    g.stroke();
    g.beginPath();
    g.arc(24, 11, 4, -Math.PI * 0.5, Math.PI * 0.5);
    g.stroke();
    poly(g, [[8, 6], [24, 6], [23, 14], [19, 19], [13, 19], [9, 14]], '#f2c230');
    px(g, 11, 7, 2, 8, '#fff3b0');
    rr(g, 14, 18, 4, 5, 1, '#d19e12');
    rr(g, 10, 23, 12, 2, 1, '#f2c230');
    rr(g, 8, 25, 16, 4, 1, '#6b3f1d');
    px(g, 13, 26, 6, 1, '#c9a227');
  },
  ernaehrung(g) {
    circ(g, 12.5, 18, 8, '#e3263c');
    circ(g, 19.5, 18, 8, '#e3263c');
    ell(g, 16, 23, 9, 5.5, '#c41a2e');
    ell(g, 11, 15, 2.2, 3.2, '#ff8a95');
    line(g, 16, 11, 17, 5, 2, '#6b3f1d');
    ell(g, 21, 7, 4, 2.2, '#3fbf62', -0.5);
  },
  team(g) {
    circ(g, 21, 9, 4, '#c98d66');
    rr(g, 15, 14, 12, 12, 5, '#1f5fbf');
    circ(g, 11, 11, 4.5, '#f3cfb1');
    px(g, 7, 6, 9, 3, '#3a2416');
    rr(g, 4, 16, 14, 12, 5, '#e3263c');
    px(g, 10, 18, 2, 8, '#f4efe6');
  },
  promo(g) {
    poly(g, [[7, 13], [20, 6], [20, 24], [7, 18]], '#f4efe6');
    rr(g, 4, 12, 5, 7, 1, '#e3263c');
    poly(g, [[9, 18], [13, 18], [14, 26], [11, 26]], '#3a3d48');
    rr(g, 19, 5, 3, 20, 1, '#e3263c');
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.6;
    for (const r of [4, 7]) {
      g.beginPath();
      g.arc(22, 15, r, -0.7, 0.7);
      g.stroke();
    }
  },
  sponsor(g) {
    // signed contract with a gold seal and a pen
    rr(g, 7, 4, 16, 22, 1.5, '#f4efe6');
    px(g, 10, 8, 10, 1.5, '#9aa3b5');
    px(g, 10, 11.5, 10, 1.5, '#9aa3b5');
    px(g, 10, 15, 7, 1.5, '#9aa3b5');
    line(g, 10, 21, 13, 19, 1.2, '#2b3a67');
    line(g, 13, 19, 15, 21.5, 1.2, '#2b3a67');
    circ(g, 21, 22, 4.5, '#f2c230');
    circ(g, 21, 22, 2.6, '#d89a12');
    poly(g, [[18.5, 25], [17.5, 30], [20, 28.5], [21, 30.5]], '#e3263c');
    poly(g, [[23.5, 25], [24.5, 30], [22, 28.5], [21, 30.5]], '#c41a2e');
    line(g, 26, 5, 18, 15, 2.2, '#3a3d48');
    line(g, 26, 5, 24.5, 6.8, 2.2, '#f2c230');
  },
  bank(g) {
    poly(g, [[16, 3], [28, 10], [4, 10]], '#f4efe6');
    px(g, 5, 10, 22, 2, '#d8d2c6');
    for (const x of [7, 12, 18, 23]) rr(g, x, 13, 3, 10, 0.5, '#f4efe6');
    px(g, 4, 23, 24, 2, '#d8d2c6');
    px(g, 3, 25, 26, 3, '#f4efe6');
    circ(g, 16, 7.5, 2, '#f2c230');
  },
  wohnen(g) {
    poly(g, [[16, 4], [29, 15], [3, 15]], '#e3263c');
    px(g, 6, 15, 20, 13, '#f4e3c3');
    px(g, 22, 6, 3, 6, '#7a4a2a');
    rr(g, 14, 19, 5, 9, 1, '#7a4a2a');
    px(g, 17, 23, 1, 1, '#f2c230');
    rr(g, 8, 18, 4, 4, 0.5, '#5ad1ff');
    rr(g, 21, 18, 4, 4, 0.5, '#5ad1ff');
  },
  shop(g) {
    // diamond
    poly(g, [[9, 6], [23, 6], [28, 12], [16, 28], [4, 12]], '#5ad1ff');
    poly(g, [[9, 6], [13, 12], [4, 12]], '#b8f0ff');
    poly(g, [[13, 12], [19, 12], [16, 28]], '#8fe3ff');
    poly(g, [[19, 12], [28, 12], [16, 28]], '#2aa3d6');
    poly(g, [[13, 6], [19, 6], [19, 12], [13, 12]], '#e8fbff');
  },
  boerse(g) {
    rr(g, 4, 5, 24, 22, 2, '#0f1a30');
    for (const y of [10, 16, 22]) px(g, 6, y, 20, 1, '#1e2d4e');
    const pts = [[6, 22], [10, 18], [14, 20], [18, 13], [22, 14], [26, 7]];
    g.strokeStyle = '#3fe08a';
    g.lineWidth = 2;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    poly(g, [[22, 6], [27, 6], [27, 11]], '#3fe08a');
  },
  strasse(g) {
    // brick wall with a graffiti tag
    for (let y = 4; y < 28; y += 5) {
      const off = (y / 5) % 2 ? 0 : 4;
      for (let x = 3 - off; x < 29; x += 8) rr(g, Math.max(3, x), y, Math.min(7, 29 - Math.max(3, x)), 4, 0.5, '#a5523e');
    }
    g.strokeStyle = '#ff4fb0';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(7, 20);
    g.lineTo(11, 10);
    g.lineTo(14, 18);
    g.lineTo(18, 9);
    g.lineTo(21, 19);
    g.lineTo(26, 11);
    g.stroke();
    circ(g, 25, 23, 2, '#f2c230');
  },
  boxgram(g) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.6;
    g.beginPath();
    g.roundRect(6, 6, 20, 20, 6);
    g.stroke();
    g.beginPath();
    g.arc(16, 16, 5, 0, 7);
    g.stroke();
    circ(g, 22, 10, 1.6, '#ffffff');
  },
  nachrichten(g) {
    ell(g, 16, 14.5, 11, 8.5, '#ffffff');
    poly(g, [[8, 19], [6, 26], [14, 21]], '#ffffff');
    for (const x of [11, 16, 21]) circ(g, x, 14.5, 1.6, '#30b84a');
  },
  news(g) {
    rr(g, 5, 6, 22, 21, 1.5, '#f4efe6');
    px(g, 8, 9, 16, 4, '#1a1a1f');
    for (const y of [15, 18, 21, 24]) px(g, 8, y, 7, 1.4, '#7a7a86');
    rr(g, 17, 15, 7, 8, 0.5, '#e3263c');
  },
  health(g) {
    circ(g, 11, 12, 6, '#ff2d55');
    circ(g, 21, 12, 6, '#ff2d55');
    poly(g, [[5.5, 14], [26.5, 14], [16, 27]], '#ff2d55');
    ell(g, 10, 10, 2, 2.5, '#ff8aa3');
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(5, 16);
    g.lineTo(11, 16);
    g.lineTo(13, 12);
    g.lineTo(16, 21);
    g.lineTo(18, 15);
    g.lineTo(27, 15);
    g.stroke();
  },
  akte(g) {
    rr(g, 4, 8, 11, 4, 1, '#d19e12');
    rr(g, 4, 10, 24, 17, 2, '#f2c230');
    rr(g, 7, 6, 18, 12, 1, '#f4efe6');
    px(g, 9, 9, 10, 1.4, '#7a7a86');
    px(g, 9, 12, 13, 1.4, '#7a7a86');
    rr(g, 4, 14, 24, 13, 2, '#f7cf4a');
    px(g, 4, 14, 24, 1, '#ffe48a');
  },
  hilfe(g) {
    // big question mark in a white circle
    circ(g, 16, 16, 12, '#ffffff');
    g.strokeStyle = '#1f6fe0';
    g.lineWidth = 3.6;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(16, 12.5, 4.6, Math.PI * 1.05, Math.PI * 0.35);
    g.lineTo(16, 18.5);
    g.stroke();
    circ(g, 16, 23.5, 2.2, '#1f6fe0');
  },
  jobs(g) {
    // yellow hard hat
    ell(g, 16, 17, 11, 9, '#f2c230');
    px(g, 4, 17, 24, 10, 'rgba(0,0,0,0)');
    g.clearRect(0, 18, 32, 14);
    rr(g, 2, 17, 28, 4, 2, '#e0a90f');
    px(g, 14, 8, 4, 10, '#ffd95a');
    ell(g, 11, 12, 2, 3, '#fff3b0');
    rr(g, 6, 22, 20, 6, 2, '#3a3d48');
    px(g, 9, 24, 14, 1.4, '#6e7282');
  },
  settings(g) {
    g.save();
    g.translate(16, 16);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      px(g, -2.2, -13, 4.4, 6, '#d8dbe3');
    }
    g.restore();
    circ(g, 16, 16, 9, '#d8dbe3');
    circ(g, 16, 16, 7.5, '#b5b9c4');
    circ(g, 16, 16, 3.8, '#5d616e');
  },
};

// app tile backgrounds: top colour, bottom colour
const BG = {
  kampf: ['#ff5a5f', '#a3101f'], training: ['#ffb347', '#d45a0a'], woche: ['#ffffff', '#dcdce3'],
  rang: ['#7a3cb8', '#2c0f4a'], ernaehrung: ['#8fe39a', '#2e8b57'], team: ['#6fb1ff', '#1f4f9c'],
  promo: ['#ffd34d', '#e08a00'], sponsor: ['#3c5aa8', '#141f45'], bank: ['#2f8f6a', '#0c3f2b'], wohnen: ['#7fd0ff', '#2a74c8'],
  shop: ['#3a3a44', '#0d0d12'], boerse: ['#24365e', '#070b16'], strasse: ['#5a2a20', '#1d0b08'],
  boxgram: ['#8a3ab9', '#fbad50'], news: ['#4a5060', '#1a1d24'], health: ['#ffffff', '#e4e4ea'],
  akte: ['#9a6a3a', '#4a2e16'], settings: ['#8e929e', '#4a4d58'], hilfe: ['#4fa3ff', '#1747a8'], jobs: ['#4a9a8a', '#1d4f46'], nachrichten: ['#6ee07a', '#1f9e3a'],
};

const cache = {};
export function appIcon(id, o = {}) {
  const key = id + JSON.stringify(o);
  if (cache[key]) return cache[key];
  const c = cv();
  const g = c.getContext('2d');
  // squircle with banded gradient (pixel-art style)
  const [c1, c2] = BG[id] || ['#888', '#444'];
  g.save();
  g.beginPath();
  g.roundRect(0, 0, N, N, 8);
  g.clip();
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    g.fillStyle = mix(c1, c2, t);
    g.fillRect(0, Math.floor((i * N) / bands), N, Math.ceil(N / bands) + 1);
  }
  if (id === 'boxgram') {
    const gr = g.createLinearGradient(0, N, N, 0);
    gr.addColorStop(0, '#feda75');
    gr.addColorStop(0.35, '#fa7e1e');
    gr.addColorStop(0.65, '#d62976');
    gr.addColorStop(1, '#4f5bd5');
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
  }
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(2, 1, N - 4, 1); // top shine
  g.restore();
  // glyph with crisp outline and a 1px drop shadow
  const gc = cv();
  const gg = gc.getContext('2d', { willReadFrequently: true });
  GLYPH[id] && GLYPH[id](gg, o);
  pixelize(gg, N, N);
  g.globalAlpha = 0.35;
  g.drawImage(gc, 0, 1);
  g.globalAlpha = 1;
  g.drawImage(gc, 0, 0);
  // pixelated rounded mask: re-cut the corners so they stay crisp
  const d = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) d.data[i * 4 + 3] = d.data[i * 4 + 3] < 128 ? 0 : 255;
  g.putImageData(d, 0, 0);
  return (cache[key] = c.toDataURL());
}
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
export { shade };

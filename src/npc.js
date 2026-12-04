import { dispFont } from './fonts.js';
// Pixel-art side characters: corner coaches, gym spectators, ring-card walker, ring announcer.
import { pixelize } from './sprites.js';
import { shade } from './util.js';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function rr(g, x, y, w, h, r, col) {
  g.fillStyle = col;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
function circ(g, x, y, r, col) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}
function limb(g, x1, y1, x2, y2, w, col) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

// coach seen from behind, standing at the apron, shoulders level with the ring edge.
// frame 0 = leaning, 1 = shouting with towel raised. Canvas 64x72, shoulder line at y=30.
export function coachCanvas(o, frame = 0) {
  const c = cv(64, 72);
  const g = c.getContext('2d');
  const jacket = o.jacket, jD = shade(jacket, 0.72), skin = o.skin, hair = o.hair;
  const trim = o.trim && o.trim !== jacket ? o.trim : '#f4efe6';
  // build: shoulder width changes who stands there at a glance
  const wd = { slim: -5, normal: 0, big: 4, huge: 7 }[o.build || 'normal'];
  const x0 = 13 - wd / 2, w = 38 + wd;
  rr(g, x0, 28, w, 50, 9, jacket);
  g.fillStyle = jD;
  g.fillRect(30, 34, 4, 40); // seam
  g.fillStyle = trim;
  g.fillRect(x0 + 1, 31, 3, 40);
  g.fillRect(x0 + w - 4, 31, 3, 40);
  if (o.style === 'hood') rr(g, 22, 24, 20, 12, 5, jD); // hoodie hood on the back
  // name on the back, like a corner jacket
  if (o.name) {
    g.font = 'bold 7px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = shade(trim, 0.95);
    g.save();
    // the left corner's sprite is drawn mirrored: pre-mirror the lettering so it reads right
    if (o.mirror) {
      g.translate(64, 0);
      g.scale(-1, 1);
    }
    g.fillText(o.name, 32, 50);
    g.restore();
  }
  // arms
  limb(g, x0 + 4, 33, 6, 30, 8, jacket);
  circ(g, 5, 29, 3.4, skin);
  if (frame === 0) {
    limb(g, x0 + w - 4, 33, 58, 30, 8, jacket);
    circ(g, 59, 29, 3.4, skin);
    rr(g, 40, 25, 10, 20, 3, '#f4efe6'); // towel over shoulder
  } else {
    limb(g, x0 + w - 4, 33, 55, 14, 8, jacket);
    circ(g, 56, 9, 3.6, skin);
    rr(g, 52, -2, 11, 13, 2, '#f4efe6'); // waving towel
  }
  // neck + head from behind
  g.fillStyle = shade(skin, 0.85);
  g.fillRect(28, 22, 8, 8);
  circ(g, 24, 16, 2.6, skin);
  circ(g, 40, 16, 2.6, skin);
  const st = o.style || (o.bald ? 'bald' : 'short');
  if (st === 'bald' || st === 'headband') circ(g, 32, 14, 8.5, shade(skin, 0.92));
  else if (st === 'fringe') {
    circ(g, 32, 14, 8.5, shade(skin, 0.92)); // bald crown, grey ring around the back
    g.fillStyle = hair;
    g.fillRect(24, 15, 16, 5);
  } else circ(g, 32, 14, 8.5, hair);
  if (st === 'ponytail') {
    limb(g, 32, 18, 33, 34, 4, hair);
    circ(g, 32, 18, 3, shade(hair, 0.8));
  }
  if (st === 'headband') {
    g.fillStyle = trim;
    g.fillRect(23.5, 10, 17, 3);
  }
  if (st === 'flatcap') {
    rr(g, 22, 5, 20, 9, 4, '#4a4440');
    g.fillStyle = '#2f2a27';
    g.fillRect(22, 12, 20, 2);
  }
  if (st === 'hat') {
    rr(g, 17, 10, 30, 4, 2, '#2a2a30'); // brim
    rr(g, 24, 1, 16, 11, 4, '#2a2a30');
    g.fillStyle = '#c8102e';
    g.fillRect(24, 9, 16, 2);
  }
  if (st === 'hood') rr(g, 23, 4, 18, 14, 7, jD);
  if (o.cap) {
    rr(g, 23, 5, 18, 8, 4, o.cap);
    g.fillStyle = shade(o.cap, 0.7);
    g.fillRect(23, 11, 18, 2);
  }
  pixelize(g, 64, 72);
  return c;
}

// soft pixel face: skin-tone eyes and brows instead of black dots, ears, nose shadow
function face(g, x, y, r, skin, hair, o = {}) {
  const sD = shade(skin, 0.8), sDD = shade(skin, 0.62);
  g.fillStyle = sD;
  g.fillRect(x - 2.5, y + r - 2, 5, 5); // neck
  circ(g, x - r + 0.4, y + 0.8, 1.9, sD); // ears
  circ(g, x + r - 0.4, y + 0.8, 1.9, sD);
  circ(g, x, y, r, skin);
  circ(g, x + r * 0.35, y + r * 0.35, r * 0.62, shade(skin, 0.93)); // soft shading
  g.fillStyle = sDD;
  g.fillRect(x - 3, y + 0.2, 2, 1.4); // eyes
  g.fillRect(x + 1.2, y + 0.2, 2, 1.4);
  g.fillStyle = shade(hair, 0.9);
  g.fillRect(x - 3.4, y - 1.6, 2.6, 0.9); // brows
  g.fillRect(x + 1, y - 1.6, 2.6, 0.9);
  g.fillStyle = sD;
  g.fillRect(x - 0.6, y + 1.4, 1.4, 2.2); // nose
  g.fillStyle = shade(skin, 0.7);
  g.fillRect(x - 1.6, y + 4.4, 3.4, 0.9); // mouth
  if (o.beard) {
    g.fillStyle = hair;
    g.beginPath();
    g.arc(x, y + 2.5, r * 0.92, 0.15, Math.PI - 0.15);
    g.fill();
    g.fillStyle = shade(skin, 0.7);
    g.fillRect(x - 1.6, y + 4.4, 3.4, 0.9);
  }
}
function hairdo(g, x, y, r, col, style, back) {
  const hL = shade(col, 1.25);
  if (style === 'bald') return;
  if (back) {
    // long hair / ponytail behind the head
    if (style === 'long') rr(g, x - r - 1, y - 2, 2 * r + 2, r + 9, 4, col);
    if (style === 'tail') rr(g, x + r - 2, y - 1, 4, 11, 2, col);
    if (style === 'afro') circ(g, x, y - 1.5, r + 3, col);
    return;
  }
  if (style === 'cap') {
    rr(g, x - r - 0.5, y - r - 1.2, 2 * r + 1, r * 0.9, 4, '#1f5fbf');
    g.fillStyle = shade('#1f5fbf', 0.7);
    g.fillRect(x - r - 0.5, y - 2.4, 2 * r + 4, 1.6);
    return;
  }
  if (style === 'bun') circ(g, x, y - r - 2, 3.2, col);
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y - 0.6, r + 0.4, Math.PI * 1.02, -0.02);
  g.fill();
  if (style === 'long' || style === 'tail' || style === 'bun') {
    g.fillRect(x - r - 0.4, y - 1, 2.2, 5);
    g.fillRect(x + r - 1.8, y - 1, 2.2, 5);
  }
  if (style === 'afro') circ(g, x, y - 2.5, r + 1.5, col);
  if (style === 'curl') for (let i = -2; i <= 2; i++) circ(g, x + i * 2.4, y - r + 0.6, 2, col);
  g.fillStyle = hL;
  g.fillRect(x - 2, y - r + 0.4, 4, 1); // shine
}

// spectator / gym member standing at the ring, front view, 40x80, feet at bottom
export function personCanvas(o) {
  const c = cv(40, 80);
  const g = c.getContext('2d');
  const shirt = o.shirt, skin = o.skin;
  const hx = 20, hy = 14, r = 7.2;
  hairdo(g, hx, hy, r, o.hair, o.style, true);
  // legs + shoes
  rr(g, 13, 52, 6, 26, 2, o.pants);
  rr(g, 21, 52, 6, 26, 2, o.pants);
  g.fillStyle = shade(o.pants, 0.75);
  g.fillRect(19, 54, 2, 22);
  g.fillStyle = '#1a1a1a';
  g.fillRect(12, 76, 8, 4);
  g.fillRect(20, 76, 8, 4);
  // torso: t-shirt, hoodie or open jacket
  rr(g, 11, 24, 18, 30, 5, shirt);
  if (o.top === 'hoodie') {
    rr(g, 13, 22, 14, 6, 3, shade(shirt, 0.82));
    rr(g, 14, 42, 12, 7, 2, shade(shirt, 0.85));
  } else if (o.top === 'jacket') {
    g.fillStyle = o.inner || '#e8e1d3';
    g.fillRect(17.5, 25, 5, 28);
  } else {
    g.fillStyle = shade(shirt, 0.85);
    g.fillRect(16, 24, 8, 2);
  }
  if (o.cross) {
    rr(g, 9, 34, 22, 7, 3, shade(shirt, 0.82));
    circ(g, 9.5, 37.5, 2.8, skin);
    circ(g, 30.5, 37.5, 2.8, skin);
  } else if (o.pockets) {
    limb(g, 12, 28, 10, 47, 5, shirt);
    limb(g, 28, 28, 30, 47, 5, shirt);
  } else {
    limb(g, 12, 28, 8, 48, 5, shirt);
    limb(g, 28, 28, 32, 48, 5, shirt);
    circ(g, 8, 50, 2.6, skin);
    circ(g, 32, 50, 2.6, skin);
  }
  face(g, hx, hy, r, skin, o.hair, o);
  hairdo(g, hx, hy, r, o.hair, o.style, false);
  pixelize(g, 40, 80);
  return c;
}

// ring-card walker, front view holding the card overhead. 96x96, feet at y=91 like the boxers.
export function cardCanvas(o, round, frame = 0, spons = null) {
  const c = cv(96, 96);
  const g = c.getContext('2d');
  const skin = o.skin, top = o.top;
  const st = frame ? 3 : -3;
  // legs
  limb(g, 44, 62, 44 + st, 86, 6, skin);
  limb(g, 52, 62, 52 - st, 86, 6, skin);
  rr(g, 39 + st, 85, 10, 6, 2, '#f4efe6');
  rr(g, 47 - st, 85, 10, 6, 2, '#f4efe6');
  // shorts + top
  rr(g, 39, 54, 18, 12, 3, '#14141a');
  rr(g, 39, 34, 18, 22, 5, top);
  g.fillStyle = '#f4efe6';
  g.fillRect(44, 42, 8, 2);
  // arms up to the card
  limb(g, 41, 37, 30, 16, 5, skin);
  limb(g, 55, 37, 66, 16, 5, skin);
  // head + ponytail
  hairdo(g, 48, 22, 7.2, o.hair, 'tail', true);
  face(g, 48, 22, 7.2, skin, o.hair);
  hairdo(g, 48, 22, 7.2, o.hair, 'tail', false);
  // the card (with the evening's sponsor underneath)
  const ch = spons ? 21 : 17;
  rr(g, 22, 0, 52, ch + 1, 2, top);
  rr(g, 24, 2, 48, ch - 3, 1, '#f4efe6');
  g.fillStyle = '#14141a';
  g.font = `bold 12px ${dispFont()}, Impact, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`RUNDE ${round}`, 48, spons ? 8 : 10);
  if (spons) {
    g.fillStyle = top;
    g.font = 'bold 6px Arial, sans-serif';
    g.fillText(spons.toUpperCase().slice(0, 18), 48, 16.5);
  }
  pixelize(g, 96, 96);
  return c;
}

// ring announcer in a tux with a microphone. frame 1 = free arm thrown up.
export function announcerCanvas(o, frame = 0) {
  const c = cv(96, 96);
  const g = c.getContext('2d');
  const skin = o.skin;
  limb(g, 44, 62, 43, 86, 7, '#111116');
  limb(g, 52, 62, 54, 86, 7, '#111116');
  rr(g, 38, 84, 9, 7, 2, '#050505');
  rr(g, 50, 84, 9, 7, 2, '#050505');
  rr(g, 37, 33, 22, 32, 5, '#16161c');
  g.fillStyle = '#f4efe6';
  g.beginPath();
  g.moveTo(44, 34);
  g.lineTo(52, 34);
  g.lineTo(48, 48);
  g.fill();
  g.fillStyle = '#c8102e';
  g.fillRect(45, 34, 6, 3);
  // mic arm
  limb(g, 56, 37, 60, 50, 6, '#16161c');
  limb(g, 60, 50, 53, 33, 6, '#16161c');
  circ(g, 53, 31, 3, skin);
  g.fillStyle = '#2a2a30';
  g.fillRect(51, 25, 3, 7);
  circ(g, 52.5, 24, 2.6, '#9a9aa4');
  // free arm
  if (frame) {
    limb(g, 39, 37, 28, 18, 6, '#16161c');
    circ(g, 27, 15, 3.2, skin);
  } else {
    limb(g, 39, 37, 30, 50, 6, '#16161c');
    circ(g, 29, 52, 3.2, skin);
  }
  face(g, 48, 21, 7.2, skin, o.hair);
  hairdo(g, 48, 21, 7.2, o.hair, 'short', false);
  pixelize(g, 96, 96);
  return c;
}

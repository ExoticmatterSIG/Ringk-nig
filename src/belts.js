// Championship belts: pixel art, one look per sanctioning body (colour of the strap, shape of the gold plate).
import { ORGS } from './data.js';
import { shade } from './util.js';

const SHAPE = { WBF: 'round', IBR: 'shield', WBV: 'octagon', GBO: 'star' };
const GEM = { WBF: '#e8fff0', IBR: '#fff1a8', WBV: '#d8ecff', GBO: '#ffd6f4' };

function plate(g, cx, cy, r, kind, gold) {
  g.beginPath();
  if (kind === 'round') g.arc(cx, cy, r, 0, Math.PI * 2);
  else if (kind === 'shield') {
    g.moveTo(cx - r, cy - r * 0.8);
    g.lineTo(cx + r, cy - r * 0.8);
    g.lineTo(cx + r, cy + r * 0.1);
    g.quadraticCurveTo(cx + r * 0.6, cy + r * 0.8, cx, cy + r * 1.05);
    g.quadraticCurveTo(cx - r * 0.6, cy + r * 0.8, cx - r, cy + r * 0.1);
  } else if (kind === 'octagon')
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 1.08);
    }
  else
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.72 : r * 1.12;
      g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
  g.closePath();
  g.fillStyle = gold;
  g.fill();
}

// draws a belt centred at (cx, cy), w = total width in px
export function drawBelt(g, cx, cy, orgId, w = 48) {
  const org = ORGS.find((o) => o.id === orgId) || ORGS[0];
  const k = w / 48;
  const h = 9 * k;
  const strap = org.c, sD = shade(strap, 0.62), sL = shade(strap, 1.25);
  // strap with a slight sag
  g.fillStyle = sD;
  g.beginPath();
  g.roundRect(cx - w / 2, cy - h / 2 + 1 * k, w, h, 3 * k);
  g.fill();
  g.fillStyle = strap;
  g.beginPath();
  g.roundRect(cx - w / 2 + 0.5 * k, cy - h / 2, w - 1 * k, h - 1.5 * k, 3 * k);
  g.fill();
  g.fillStyle = sL;
  g.fillRect(cx - w / 2 + 3 * k, cy - h / 2 + 1 * k, w - 6 * k, 1 * k);
  // gold studs along the edges
  g.fillStyle = '#f6d36b';
  for (let x = cx - w / 2 + 3 * k; x < cx + w / 2 - 2 * k; x += 3.2 * k) {
    g.fillRect(x, cy - h / 2 + 0.6 * k, 0.9 * k, 0.9 * k);
    g.fillRect(x, cy + h / 2 - 2.4 * k, 0.9 * k, 0.9 * k);
  }
  // side plates
  for (const s of [-1, 1])
    for (const d of [10.5, 17]) {
      const px = cx + s * d * k;
      g.fillStyle = '#8a6414';
      g.fillRect(px - 2.6 * k, cy - 3.6 * k, 5.2 * k, 7.2 * k);
      g.fillStyle = '#e8b83a';
      g.fillRect(px - 2.1 * k, cy - 3.1 * k, 4.2 * k, 6.2 * k);
      g.fillStyle = '#fff0b0';
      g.fillRect(px - 1.6 * k, cy - 2.6 * k, 1 * k, 2 * k);
      g.fillStyle = strap;
      g.fillRect(px - 0.8 * k, cy - 0.8 * k, 1.6 * k, 1.6 * k);
    }
  // big centre plate: rim, gold, inner ring, gem
  const kind = SHAPE[org.id] || 'round';
  const R = 8.2 * k;
  plate(g, cx, cy + 0.6 * k, R + 1.2 * k, kind, '#6b4a0c');
  plate(g, cx, cy, R, kind, '#e2ac2c');
  plate(g, cx - 0.6 * k, cy - 0.6 * k, R * 0.78, kind, '#f7d266');
  plate(g, cx, cy, R * 0.52, kind, strap);
  g.fillStyle = GEM[org.id] || '#ffffff';
  g.beginPath();
  g.arc(cx, cy, R * 0.26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.fillRect(cx - R * 0.2, cy - R * 0.22, 1 * k, 1 * k);
}

const cache = {};
// small icon (data URL) for lists and the rankings
export function beltIcon(orgId, scale = 2) {
  const key = orgId + scale;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = 52 * scale;
  c.height = 22 * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.scale(scale, scale);
  drawBelt(g, 26, 11, orgId, 48);
  return (cache[key] = c.toDataURL());
}

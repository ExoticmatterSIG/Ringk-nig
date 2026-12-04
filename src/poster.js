// Little pixel-art "photo": a champion with his belt raised, the referee beside him, the beaten man on the canvas.
import { portrait } from './sprites.js';
import { drawBelt } from './belts.js';
import { ORGS } from './data.js';

function topPixel(c) {
  const g = c.getContext('2d');
  const d = g.getImageData(0, 0, c.width, c.height).data;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) return { x, y };
  return { x: c.width / 2, y: 10 };
}

export function championPoster(look, orgId, oppLook) {
  const W = 240, H = 135;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const org = ORGS.find((o) => o.id === orgId) || ORGS[0];
  // arena darkness and crowd
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#07070c');
  bg.addColorStop(1, '#16121a');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  for (let row = 0; row < 5; row++)
    for (let x = (row % 2) * 4; x < W; x += 8) {
      const y = 26 + row * 9;
      g.fillStyle = `rgb(${30 + row * 7},${24 + row * 6},${30 + row * 6})`;
      g.beginPath();
      g.arc(x + Math.random() * 2, y, 3.2, 0, Math.PI * 2);
      g.fill();
      g.fillRect(x - 3.5, y + 2, 7, 6);
      if (Math.random() < 0.05) {
        g.fillStyle = '#fff8d0';
        g.fillRect(x, y - 6, 1.5, 1.5); // camera flash
      }
    }
  // banner in the org colour
  g.fillStyle = org.c;
  g.fillRect(0, 12, W, 9);
  g.fillStyle = '#f7d266';
  g.font = 'bold 7px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText(`${org.id} WELTMEISTERSCHAFT`, W / 2, 19);
  // spotlight
  const sp = g.createRadialGradient(W / 2, 70, 5, W / 2, 80, 90);
  sp.addColorStop(0, 'rgba(255,245,210,.35)');
  sp.addColorStop(1, 'rgba(255,245,210,0)');
  g.fillStyle = sp;
  g.beginPath();
  g.moveTo(W / 2 - 18, 0);
  g.lineTo(W / 2 + 18, 0);
  g.lineTo(W / 2 + 95, H);
  g.lineTo(W / 2 - 95, H);
  g.fill();
  // ring: canvas, apron, posts
  g.fillStyle = '#d9d4cc';
  g.beginPath();
  g.moveTo(14, 96);
  g.lineTo(W - 14, 96);
  g.lineTo(W, 122);
  g.lineTo(0, 122);
  g.fill();
  g.fillStyle = org.c;
  g.fillRect(0, 122, W, 13);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.font = 'bold 8px Arial, sans-serif';
  g.fillText('RINGKÖNIG', W / 2, 131);
  for (const x of [10, W - 12]) {
    g.fillStyle = '#9aa0a8';
    g.fillRect(x, 50, 3, 74);
  }
  // people (sprites stand with their feet at frame row 91 of 96)
  const draw = (cv, cx, footY) => g.drawImage(cv, Math.round(cx - cv.width / 2), Math.round(footY - 91));
  const opp = portrait({ ...oppLook }, 'down', 1, true, 2);
  draw(opp, 56, 116);
  const ref = portrait({ skin: 1, hair: 'kurz', hairCol: '#8f8a83', shirt: '#f2f2f2', pants: '#16161a', bare: true, gloves: '#16161a', shorts: '#16161a', trim: '#16161a', bow: true }, 'refup', 1, true, 0);
  draw(ref, 151, 113);
  const champ = portrait(look, 'win', 1, false, 1);
  draw(champ, 120, 114);
  // belt held up between the gloves
  const t = topPixel(champ);
  drawBelt(g, 120 - champ.width / 2 + t.x, 114 - 91 + t.y + 4, orgId, 46);
  // ropes in front
  for (const [y, col] of [[66, '#c8102e'], [80, '#f4f1ea'], [94, '#1f5fbf']]) {
    g.fillStyle = col;
    g.fillRect(0, y, W, 2);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(0, y + 2, W, 1);
  }
  return c.toDataURL();
}

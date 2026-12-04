// Procedural pixel-art sprite sheets: a jointed boxer skeleton is posed per frame,
// drawn at native low resolution, alpha-thresholded and outlined like hand-made pixel art.
import { shade, clamp } from './util.js';
import { SKINS } from './data.js';

export const FW = 96, FH = 96, GROUND = 91, ANCHOR = 46;
const D2R = Math.PI / 180;
const V = (a) => [Math.sin(a * D2R), Math.cos(a * D2R)];
const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];

const GF = [25, 155], GB = [15, 165];
const ST = { fl: [24, 2], bl: [-24, -10] };

export const POSES = {
  idle0: { hip: [46, 0], t: 10, h: 5, ...ST, fa: GF, ba: GB },
  idle1: { hip: [46, 1], t: 12, h: 7, fl: [26, 4], bl: [-22, -10], fa: [28, 152], ba: [18, 162] },
  walk0: { hip: [46, 0], t: 12, h: 5, fl: [34, -4], bl: [-12, -20], fa: GF, ba: GB },
  walk1: { hip: [46, 0], t: 12, h: 5, fl: [12, 8], bl: [-32, -4], fa: GF, ba: GB },
  jab0: { hip: [47, 0], t: 14, h: 4, ...ST, fa: [58, 122], ba: GB },
  jab1: { hip: [49, 0], t: 18, h: 4, fl: [30, 4], bl: [-26, -12], fa: [88, 90], ba: GB },
  cross0: { hip: [46, 0], t: 6, h: 3, ...ST, fa: [30, 150], ba: [42, 135] },
  cross1: { hip: [50, 0], t: 26, h: 6, fl: [32, 4], bl: [-30, -20], fa: [20, 150], ba: [86, 90], bFront: true },
  hook0: { hip: [45, 0], t: 2, h: 2, ...ST, fa: [72, 168], ba: GB },
  hook1: { hip: [48, 0], t: 16, h: 4, ...ST, fa: [100, 98, 0.85, 0.8], ba: GB },
  upper0: { hip: [46, 0], t: 20, h: 8, fl: [40, -8], bl: [-18, -16], fa: GF, ba: [6, 96] },
  upperm: { hip: [47, 0], t: 14, h: 4, fl: [34, -4], bl: [-20, -14], fa: GF, ba: [30, 150], bFront: true },
  upper1: { hip: [50, 0], t: 0, h: -10, fl: [20, 8], bl: [-30, -20], fa: [20, 150], ba: [82, 170, 1, 1.05], bFront: true },
  crossm: { hip: [48, 0], t: 16, h: 4, fl: [28, 3], bl: [-27, -15], fa: [22, 152], ba: [65, 105], bFront: true },
  hookm: { hip: [46, 0], t: 8, h: 3, ...ST, fa: [96, 150, 0.9, 0.9], ba: GB },
  bjab1: { hip: [49, 0], t: 32, h: 10, fl: [46, -8], bl: [-26, -16], fa: [74, 78], ba: GB },
  bcross1: { hip: [50, 0], t: 36, h: 10, fl: [46, -8], bl: [-32, -22], fa: [24, 152], ba: [72, 76], bFront: true },
  bhook1: { hip: [48, 0], t: 30, h: 8, fl: [44, -8], bl: [-24, -16], fa: [80, 88, 0.85, 0.8], ba: GB },
  bupper1: { hip: [48, 0], t: 28, h: 6, fl: [42, -8], bl: [-22, -16], fa: GF, ba: [48, 128], bFront: true },
  block: { hip: [45, 0], t: 14, h: 18, ...ST, fa: [40, 172], ba: [30, 176] },
  blockl: { hip: [46, 0], t: 22, h: 8, fl: [34, -4], bl: [-22, -14], fa: [14, 104], ba: [6, 110] },
  slip: { hip: [42, 0], t: -16, h: -10, fl: [26, 8], bl: [-32, -14], fa: GF, ba: GB },
  duck: { hip: [46, 0], t: 44, h: 22, fl: [62, -22], bl: [-6, -44], fa: [30, 160], ba: [20, 168] },
  hith: { hip: [44, 0], t: -18, h: -30, fl: [22, 6], bl: [-28, -14], fa: [48, 108], ba: [30, 122] },
  hitb: { hip: [45, 0], t: 38, h: 18, fl: [32, -4], bl: [-22, -12], fa: [14, 100], ba: [8, 96] },
  hitup: { hip: [43, 0], t: -26, h: -50, fl: [16, 10], bl: [-26, -12], fa: [118, 150], ba: [96, 162] },
  hits: { hip: [45, 0], t: -6, h: 36, fl: [24, 4], bl: [-26, -12], fa: [62, 96], ba: [38, 112] },
  stun0: { hip: [44, 0], t: -6, h: -14, fl: [32, -8], bl: [-16, -14], fa: [12, 30], ba: [6, 24] },
  stun1: { hip: [48, 0], t: 8, h: 16, fl: [20, -12], bl: [-28, -6], fa: [18, 42], ba: [10, 30] },
  fall: { hip: [40, 0], t: -55, h: -30, fl: [72, 30], bl: [44, -24], fa: [-40, -60], ba: [-30, -80] },
  down: { hip: [58, 86], t: -92, h: -10, fl: [82, 96], bl: [86, 104], fa: [-70, -112], ba: [-34, -100], lie: true },
  kneel: { hip: [44, 0], t: 22, h: 10, fl: [88, 2], bl: [14, -92], fa: [44, 18], ba: [22, 40] },
  kneelh: { hip: [44, 0], t: 48, h: 22, fl: [88, 2], bl: [14, -92], fa: [16, 4], ba: [30, 14] },
  rise: { hip: [45, 0], t: 30, h: 14, fl: [52, -4], bl: [-14, -46], fa: [58, 6], ba: [34, 60] },
  win: { hip: [46, 0], t: -4, h: -14, fl: [18, 4], bl: [-18, -6], fa: [160, 176], ba: [170, 180] },
  // overextended misses: the punch sails past and drags the body forward
  upperx: { hip: [52, 0], t: 34, h: 14, fl: [46, -10], bl: [-34, -24], fa: [40, 140], ba: [116, 178, 1, 1.05], bFront: true },
  hookx: { hip: [50, 0], t: 26, h: 10, fl: [38, -6], bl: [-30, -20], fa: [112, 58, 0.85, 0.85], ba: GB },
  // relaxed: gloves down after the bell
  relax0: { hip: [46, 0], t: 3, h: 0, fl: [14, 2], bl: [-14, -4], fa: [12, 24], ba: [6, 18] },
  relax1: { hip: [46, 1], t: 5, h: 4, fl: [14, 2], bl: [-14, -4], fa: [14, 26], ba: [8, 20] },
  rwalk0: { hip: [46, 0], t: 6, h: 2, fl: [30, -4], bl: [-12, -18], fa: [20, 28], ba: [-6, 10] },
  rwalk1: { hip: [46, 0], t: 6, h: 2, fl: [10, 6], bl: [-28, -4], fa: [-4, 12], ba: [16, 26] },
  touch: { hip: [47, 0], t: 8, h: 2, fl: [20, 2], bl: [-18, -8], fa: [70, 96], ba: [8, 20] },
  // headbutt: lean back, then drive the forehead in
  headb0: { hip: [44, 0], t: -16, h: -24, fl: [24, 6], bl: [-28, -12], fa: [60, 120], ba: [50, 128] },
  headb1: { hip: [53, 0], t: 50, h: 34, fl: [50, -14], bl: [-36, -28], fa: [94, 44], ba: [86, 52], bFront: true },
  // referee raising the winner's hand
  refup: { hip: [46, 0], t: 2, h: 0, fl: [12, 2], bl: [-12, -4], fa: [148, 168], ba: [6, 16] },
  clinch: { hip: [50, 0], t: 34, h: 18, fl: [38, -2], bl: [-30, -16], fa: [100, 62], ba: [96, 72], bFront: true },
};
export const FRAMES = Object.keys(POSES);

function seg(g, a, b, w, col) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a[0], a[1]);
  g.lineTo(b[0], b[1]);
  g.stroke();
}
function circ(g, c, r, col) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(c[0], c[1], r, 0, Math.PI * 2);
  g.fill();
}
function poly(g, pts, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
  g.closePath();
  g.fill();
}

function skeleton(P) {
  const L = { thigh: 15, shin: 15, torso: 23, ua: 11.5, fa: 11 };
  const td = V(180 - P.t);
  const leg = (hip, [ta, sa]) => {
    const k = add(hip, V(ta), L.thigh);
    return { k, f: add(k, V(sa), L.shin) };
  };
  let hip;
  if (P.lie) hip = [P.hip[0], P.hip[1]];
  else {
    const h0 = [P.hip[0], 0];
    const a = leg(h0, P.fl), b = leg(h0, P.bl);
    const maxY = Math.max(a.f[1], b.f[1], a.k[1], b.k[1]);
    hip = [P.hip[0], GROUND - maxY + (P.hip[1] || 0)];
  }
  const fl = leg(hip, P.fl), bl = leg(hip, P.bl);
  const sh = add(hip, td, L.torso);
  const fwdT = [-td[1], td[0]];
  const neck = add(sh, td, 2.5);
  const up = V(180 - P.t - (P.h || 0));
  const hc = add(neck, up, 5.5);
  const fsh = add(sh, fwdT, 1.5);
  const bsh = add(add(sh, fwdT, -2.5), td, -0.5);
  const arm = (s, a) => {
    const e = add(s, V(a[0]), L.ua * (a[2] ?? 1));
    return { s, e, h: add(e, V(a[1]), L.fa * (a[3] ?? 1)) };
  };
  return { hip, fl, bl, sh, td, fwdT, hc, up, fa: arm(fsh, P.fa), ba: arm(bsh, P.ba) };
}

function drawPose(g, P, look, dmg) {
  const K = skeleton(P);
  const skin = look.skinHex, skinD = shade(skin, 0.78), skinL = shade(skin, 1.12);
  const sh = look.shorts, shD = shade(sh, 0.7);
  const glove = look.gloves, gloveD = shade(glove, 0.72), gloveL = shade(glove, 1.35);
  const pants = look.pants;
  const shoe = look.bare ? '#2a2422' : '#1a1a1a';

  const drawLeg = (L, back) => {
    const c = back ? skinD : skin;
    if (pants) {
      seg(g, K.hip, L.k, 7.5, back ? shade(pants, 0.7) : pants);
      seg(g, L.k, L.f, 6.5, back ? shade(pants, 0.7) : pants);
    } else {
      seg(g, K.hip, L.k, 8.5, c);
      seg(g, L.k, L.f, 6.5, c);
      seg(g, add(L.f, [0, -2]), add(L.f, [0, -0.5]), 5.5, back ? '#bdb8ae' : '#f2efe8');
    }
    // shoe pointing forward
    poly(g, [add(L.f, [-3, -1.5]), add(L.f, [4.5, -1.5]), add(L.f, [5, 1.5]), add(L.f, [-3, 1.5])], back ? '#0c0c0c' : shoe);
  };
  const drawArm = (A, back) => {
    const c = back ? skinD : skin;
    seg(g, A.s, A.e, 6.4, c);
    seg(g, A.e, A.h, 5.6, c);
    if (!back && !look.shirt) seg(g, add(A.s, [-0.6, -0.6]), add(A.e, [-0.6, -0.6]), 1.4, skinL);
    if (look.shirt) {
      // T-shirt sleeve over the upper arm
      const sl = [A.s[0] + (A.e[0] - A.s[0]) * 0.62, A.s[1] + (A.e[1] - A.s[1]) * 0.62];
      seg(g, A.s, sl, 7.6, back ? shade(look.shirt, 0.72) : look.shirt);
    }
    if (look.tat) {
      const m = [(A.s[0] + A.e[0]) / 2, (A.s[1] + A.e[1]) / 2];
      seg(g, add(m, [-1.6, 0]), add(m, [1.6, 0.4]), 2.4, back ? '#23303d' : '#2e4052');
      seg(g, add(A.s, [0, 1.5]), add(m, [0, -1]), 1, back ? '#23303d' : '#2e4052');
    }
    if (look.bare) {
      circ(g, A.h, 3.3, '#f4f1ea');
      circ(g, add(A.h, [0.6, -0.4]), 2.4, back ? skinD : skin);
    } else {
      const dir = [A.h[0] - A.e[0], A.h[1] - A.e[1]];
      const len = Math.hypot(dir[0], dir[1]) || 1;
      const n = [dir[0] / len, dir[1] / len];
      seg(g, add(A.h, n, -5), add(A.h, n, -2.5), 4.8, back ? '#cfc8bc' : '#f4f1ea');
      circ(g, A.h, 6, back ? gloveD : glove);
      if (!back) circ(g, add(A.h, [-1.4, -1.6]), 1.8, gloveL);
    }
  };

  // swap = the lead side faces away from the camera (orthodox facing right, southpaw facing left)
  const swap = !!look.swap;
  drawLeg(swap ? K.fl : K.bl, true);
  if (swap) drawArm(K.fa, true);
  else if (!P.bFront) drawArm(K.ba, true);

  // torso
  const hipL = add(K.hip, K.fwdT, 6), hipR = add(K.hip, K.fwdT, -6.5);
  const shL = add(K.sh, K.fwdT, 8.5), shR = add(K.sh, K.fwdT, -8);
  if (look.shirt) {
    // shirt reaches up to the neck, with a little shoulder line
    const nL = add(shL, K.td, 2), nR = add(shR, K.td, 2);
    poly(g, [hipL, shL, nL, nR, shR, hipR], look.shirt);
    seg(g, add(K.sh, K.fwdT, 7), add(K.sh, K.fwdT, -7), 3.4, look.shirt);
    seg(g, add(hipR, K.fwdT, 0.5), add(shR, K.fwdT, 0.5), 2.2, shade(look.shirt, 0.82));
  } else {
    poly(g, [hipL, shL, shR, hipR], skin);
    poly(g, [add(hipR, K.fwdT, 0), add(shR, K.fwdT, 0), add(shR, K.fwdT, 3), add(hipR, K.fwdT, 2.5)], skinD);
    // pec + ab hints
    const chest = add(K.sh, K.td, -6);
    seg(g, add(chest, K.fwdT, 1), add(chest, K.fwdT, 5), 1, skinD);
    const ab = add(K.hip, K.td, 9);
    seg(g, add(ab, K.fwdT, 2), add(ab, K.fwdT, 4), 1, skinD);
  }
  drawLeg(swap ? K.bl : K.fl, false);
  // shorts / trunks
  if (!pants) {
    const tb = add(K.hip, K.td, 4);
    seg(g, K.hip, add(K.hip, V((swap ? P.fl : P.bl)[0]), 8.5), 10, shD);
    seg(g, K.hip, add(K.hip, V((swap ? P.bl : P.fl)[0]), 8.5), 10.5, sh);
    poly(g, [add(tb, K.fwdT, 6.5), add(K.hip, K.fwdT, 6.5), add(K.hip, K.fwdT, -7), add(tb, K.fwdT, -7)], sh);
    seg(g, add(tb, K.fwdT, 6.5), add(tb, K.fwdT, -7), 2.2, look.trim);
    seg(g, add(K.hip, V(P.fl[0]), 2), add(K.hip, V(P.fl[0]), 8), 1.3, look.trim);
  } else {
    const tb = add(K.hip, K.td, 3);
    poly(g, [add(tb, K.fwdT, 5.5), add(K.hip, K.fwdT, 5.5), add(K.hip, K.fwdT, -6), add(tb, K.fwdT, -6)], pants);
    seg(g, add(tb, K.fwdT, 5.5), add(tb, K.fwdT, -6), 1.5, '#3b2a1a');
  }

  // head
  const up = K.up, fw = [-up[1], up[0]];
  const hc = K.hc;
  seg(g, add(K.sh, K.td, 0), add(hc, up, -3), 6, skinD); // neck
  if (look.shirt) circ(g, add(K.sh, K.td, 0.3), 3.4, shade(look.shirt, 0.9)); // crew-neck collar
  if (look.bow) {
    // referee: black bow tie at the collar and a dark belt line
    const c = add(K.sh, K.td, 1.6);
    poly(g, [add(c, fw, -2.6), add(add(c, fw, -0.6), up, 1.1), add(add(c, fw, -0.6), up, -1.1)], '#111');
    poly(g, [add(c, fw, 2.2), add(add(c, fw, 0.4), up, 1.1), add(add(c, fw, 0.4), up, -1.1)], '#111');
    circ(g, c, 0.9, '#000');
  }
  const hairCol = look.hairCol;
  if (look.hair === 'locken') circ(g, add(add(hc, up, 1.5), fw, -1.2), 8, hairCol);
  else if (look.hair === 'afro') circ(g, add(add(hc, up, 2.6), fw, -1.4), 9.6, hairCol);
  else if (look.hair === 'dreads') {
    circ(g, add(add(hc, up, 1.2), fw, -1.4), 6.9, hairCol);
    for (let i = 0; i < 4; i++) seg(g, add(add(hc, up, 1 - i * 0.6), fw, -4.5 - i * 0.4), add(add(hc, up, -6 - i * 1.4), fw, -6.5 - i * 0.6), 2.2, shade(hairCol, i % 2 ? 0.85 : 1));
  } else if (look.hair !== 'glatze' && look.hair !== 'undercut') circ(g, add(add(hc, up, 1.2), fw, -1.4), 6.7, hairCol);
  if (look.hair === 'zopf') circ(g, add(add(hc, up, 2), fw, -7), 3, hairCol);
  circ(g, add(add(hc, fw, 0.8), up, -0.4), 6, skin);
  if (look.hair === 'kurz' || look.hair === 'zopf') {
    // keep a hairline on top/back
    g.save();
    g.beginPath();
    g.arc(hc[0], hc[1], 6.6, 0, Math.PI * 2);
    g.clip();
    circ(g, add(add(hc, up, 4.6), fw, -2.5), 5.2, hairCol);
    g.restore();
  }
  if (look.hair === 'undercut') {
    // long on top, shaved sides
    g.save();
    g.beginPath();
    g.arc(hc[0], hc[1], 7.2, 0, Math.PI * 2);
    g.clip();
    circ(g, add(add(hc, up, 5.6), fw, 0.4), 4.6, hairCol);
    g.restore();
    circ(g, add(add(hc, up, 5), fw, 3.4), 2.2, hairCol);
  }
  if (look.hair === 'iro') {
    for (let i = -2; i <= 2; i++) circ(g, add(add(hc, up, 6), fw, i * 1.6 - 0.5), 1.8, hairCol);
  }
  circ(g, add(hc, fw, -1.6), 1.6, skinD); // ear
  // jaw / chin
  circ(g, add(add(hc, fw, 3.6), up, -3.6), 2.6, skin);
  if (look.beard) {
    circ(g, add(add(hc, fw, 2.6), up, -4), 2.8, shade(hairCol, 1.05));
    circ(g, add(add(hc, fw, 4.2), up, -3.4), 1.6, shade(hairCol, 1.05));
  } else if (look.stache) seg(g, add(add(hc, fw, 4.4), up, -1.2), add(add(hc, fw, 6.4), up, -1.1), 1.4, shade(hairCol, 1.05));
  // nose
  circ(g, add(add(hc, fw, 6.2), up, 0), 1.3, skin);
  circ(g, add(add(hc, fw, 6.3), up, -0.6), 0.8, skinD);
  // eye + brow
  const eye = add(add(hc, fw, 3.6), up, 1.2);
  circ(g, eye, 0.9, '#1a1010');
  seg(g, add(eye, up, 1.6), add(add(eye, up, 1.8), fw, 1.8), 1, shade(hairCol, 0.8));
  // mouthguard / mouth
  seg(g, add(add(hc, fw, 4.2), up, -2.2), add(add(hc, fw, 5.6), up, -2.0), 1, look.bare ? '#6b2a24' : '#f4f1ea');

  // damage overlays
  if (dmg >= 1) {
    circ(g, add(add(hc, fw, 2.5), up, -1.5), 1.4, '#b8443a');
    circ(g, add(eye, up, -0.8), 1.3, '#6b3a5a');
  }
  if (dmg >= 2) {
    circ(g, add(add(eye, up, 0.3), fw, -0.2), 2.4, '#5a2848');
    circ(g, eye, 0.7, '#140808');
    seg(g, add(eye, up, 2.2), add(add(eye, up, -3.5), fw, -0.4), 1, '#b3121c');
    seg(g, add(add(hc, fw, 6), up, -1.2), add(add(hc, fw, 5.6), up, -4.5), 1, '#b3121c');
  }

  if (swap) drawArm(K.ba, false);
  else {
    drawArm(K.fa, false);
    if (P.bFront) drawArm(K.ba, false);
  }
}

export function pixelize(g, W = FW, H = FH) {
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const a = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const al = d[i * 4 + 3];
    if (al < 110) d[i * 4 + 3] = 0;
    else {
      d[i * 4 + 3] = 255;
      // undo premultiplied darkening from antialias edges
      const k = 255 / Math.max(al, 1);
      if (al < 250) {
        d[i * 4] = clamp(d[i * 4] * Math.min(k, 1.4), 0, 255);
        d[i * 4 + 1] = clamp(d[i * 4 + 1] * Math.min(k, 1.4), 0, 255);
        d[i * 4 + 2] = clamp(d[i * 4 + 2] * Math.min(k, 1.4), 0, 255);
      }
      a[i] = 1;
    }
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (a[i]) continue;
      if ((x > 0 && a[i - 1]) || (x < W - 1 && a[i + 1]) || (y > 0 && a[i - W]) || (y < H - 1 && a[i + W])) {
        d[i * 4] = 22; d[i * 4 + 1] = 12; d[i * 4 + 2] = 14; d[i * 4 + 3] = 255;
      }
    }
  g.putImageData(img, 0, 0);
}

export function normLook(look) {
  return {
    skinHex: SKINS[look.skin ?? 2] || SKINS[2],
    hair: look.hair || 'kurz',
    hairCol: look.hairCol || '#1b1512',
    shorts: look.shorts || '#c8102e',
    trim: look.trim || '#f2c230',
    gloves: look.gloves || '#c8102e',
    beard: !!look.beard,
    stache: !!look.stache,
    tat: !!look.tat,
    bare: !!look.bare,
    pants: look.pants || null,
    shirt: look.shirt || null,
    swap: !!look.swap,
    bow: !!look.bow,
  };
}

export function buildAtlas(look, dmg = 0, swap = false) {
  const L = normLook({ ...look, swap });
  const cols = 8, rows = Math.ceil(FRAMES.length / cols);
  const c = document.createElement('canvas');
  c.width = cols * FW;
  c.height = rows * FH;
  const g = c.getContext('2d');
  const f = document.createElement('canvas');
  f.width = FW;
  f.height = FH;
  const fg = f.getContext('2d', { willReadFrequently: true });
  FRAMES.forEach((n, i) => {
    fg.clearRect(0, 0, FW, FH);
    drawPose(fg, POSES[n], L, dmg);
    pixelize(fg);
    g.drawImage(f, (i % cols) * FW, Math.floor(i / cols) * FH);
  });
  return { canvas: c, cols, rows, index: Object.fromEntries(FRAMES.map((n, i) => [n, i])) };
}

// Small canvas for menus (portraits / VS posters)
export function portrait(look, pose = 'idle0', scale = 3, flip = false, dmg = 0) {
  const L = normLook(look);
  const f = document.createElement('canvas');
  f.width = FW;
  f.height = FH;
  const fg = f.getContext('2d', { willReadFrequently: true });
  drawPose(fg, POSES[pose], L, dmg);
  pixelize(fg);
  const c = document.createElement('canvas');
  c.width = FW * scale;
  c.height = FH * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.translate(c.width, 0);
    g.scale(-1, 1);
  }
  g.drawImage(f, 0, 0, c.width, c.height);
  return c;
}

// head close-up for the corner screen: crop around the topmost pixels of the idle pose
export function headshot(look, flip = false, dmg = 0, scale = 4, pose = 'idle0') {
  const src = portrait(look, pose, 1, flip, dmg);
  const d = src.getContext('2d').getImageData(0, 0, FW, FH).data;
  let top = -1;
  for (let y = 0; y < FH && top < 0; y++) for (let x = 0; x < FW; x++) if (d[(y * FW + x) * 4 + 3] > 0) { top = y; break; }
  let x0 = FW, x1 = 0;
  for (let y = top; y < top + 7; y++) for (let x = 0; x < FW; x++) if (d[(y * FW + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const S = 30, cx = Math.round((x0 + x1) / 2);
  const c = document.createElement('canvas');
  c.width = S * scale;
  c.height = S * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(src, cx - S / 2, top - 2, S, S, 0, 0, S * scale, S * scale);
  return c.toDataURL();
}

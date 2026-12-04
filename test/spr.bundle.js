(() => {
  // src/util.js
  var clamp = (v, a2, b2) => v < a2 ? a2 : v > b2 ? b2 : v;
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16, g = n >> 8 & 255, b2 = n & 255;
    const m = (x) => clamp(Math.round(f < 1 ? x * f : x + (255 - x) * (f - 1)), 0, 255);
    return "#" + (1 << 24 | m(r) << 16 | m(g) << 8 | m(b2)).toString(16).slice(1);
  }

  // src/data.js
  var SKINS = ["#f3cfb1", "#e2ad86", "#c98d66", "#a96f48", "#7f4c2f", "#57331f"];

  // src/sprites.js
  var FW = 96;
  var FH = 96;
  var GROUND = 91;
  var D2R = Math.PI / 180;
  var V = (a2) => [Math.sin(a2 * D2R), Math.cos(a2 * D2R)];
  var add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
  var GF = [25, 155];
  var GB = [15, 165];
  var ST = { fl: [24, 2], bl: [-24, -10] };
  var POSES = {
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
    upper1: { hip: [50, 0], t: 0, h: -10, fl: [20, 8], bl: [-30, -20], fa: [20, 150], ba: [74, 180, 1, 1.05], bFront: true },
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
    win: { hip: [46, 0], t: -4, h: -14, fl: [18, 4], bl: [-18, -6], fa: [160, 176], ba: [170, 180] },
    clinch: { hip: [50, 0], t: 34, h: 18, fl: [38, -2], bl: [-30, -16], fa: [100, 62], ba: [96, 72], bFront: true }
  };
  var FRAMES = Object.keys(POSES);
  function seg(g, a2, b2, w, col) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(a2[0], a2[1]);
    g.lineTo(b2[0], b2[1]);
    g.stroke();
  }
  function circ(g, c2, r, col) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(c2[0], c2[1], r, 0, Math.PI * 2);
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
    const leg = (hip2, [ta, sa]) => {
      const k = add(hip2, V(ta), L.thigh);
      return { k, f: add(k, V(sa), L.shin) };
    };
    let hip;
    if (P.lie) hip = [P.hip[0], P.hip[1]];
    else {
      const h0 = [P.hip[0], 0];
      const a2 = leg(h0, P.fl), b2 = leg(h0, P.bl);
      const maxY = Math.max(a2.f[1], b2.f[1], a2.k[1], b2.k[1]);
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
    const arm = (s, a2) => {
      const e = add(s, V(a2[0]), L.ua * (a2[2] ?? 1));
      return { s, e, h: add(e, V(a2[1]), L.fa * (a2[3] ?? 1)) };
    };
    return { hip, fl, bl, sh, td, fwdT, hc, up, fa: arm(fsh, P.fa), ba: arm(bsh, P.ba) };
  }
  function drawPose(g, P, look, dmg) {
    const K = skeleton(P);
    const skin = look.skinHex, skinD = shade(skin, 0.78), skinL = shade(skin, 1.12);
    const sh = look.shorts, shD = shade(sh, 0.7);
    const glove = look.gloves, gloveD = shade(glove, 0.72), gloveL = shade(glove, 1.35);
    const pants = look.pants;
    const shoe = look.bare ? "#2a2422" : "#1a1a1a";
    const drawLeg = (L, back) => {
      const c2 = back ? skinD : skin;
      if (pants) {
        seg(g, K.hip, L.k, 7.5, back ? shade(pants, 0.7) : pants);
        seg(g, L.k, L.f, 6.5, back ? shade(pants, 0.7) : pants);
      } else {
        seg(g, K.hip, L.k, 8.5, c2);
        seg(g, L.k, L.f, 6.5, c2);
        seg(g, add(L.f, [0, -2]), add(L.f, [0, -0.5]), 5.5, back ? "#bdb8ae" : "#f2efe8");
      }
      poly(g, [add(L.f, [-3, -1.5]), add(L.f, [4.5, -1.5]), add(L.f, [5, 1.5]), add(L.f, [-3, 1.5])], back ? "#0c0c0c" : shoe);
    };
    const drawArm = (A, back) => {
      const c2 = back ? skinD : skin;
      seg(g, A.s, A.e, 6.4, c2);
      seg(g, A.e, A.h, 5.6, c2);
      if (!back) seg(g, add(A.s, [-0.6, -0.6]), add(A.e, [-0.6, -0.6]), 1.4, skinL);
      if (look.bare) {
        circ(g, A.h, 3.3, "#f4f1ea");
        circ(g, add(A.h, [0.6, -0.4]), 2.4, back ? skinD : skin);
      } else {
        const dir = [A.h[0] - A.e[0], A.h[1] - A.e[1]];
        const len = Math.hypot(dir[0], dir[1]) || 1;
        const n = [dir[0] / len, dir[1] / len];
        seg(g, add(A.h, n, -5), add(A.h, n, -2.5), 4.8, back ? "#cfc8bc" : "#f4f1ea");
        circ(g, A.h, 6, back ? gloveD : glove);
        if (!back) circ(g, add(A.h, [-1.4, -1.6]), 1.8, gloveL);
      }
    };
    drawLeg(K.bl, true);
    if (!P.bFront) drawArm(K.ba, true);
    const hipL = add(K.hip, K.fwdT, 6), hipR = add(K.hip, K.fwdT, -6.5);
    const shL = add(K.sh, K.fwdT, 8.5), shR = add(K.sh, K.fwdT, -8);
    if (look.shirt) {
      poly(g, [hipL, shL, shR, hipR], look.shirt);
    } else {
      poly(g, [hipL, shL, shR, hipR], skin);
      poly(g, [add(hipR, K.fwdT, 0), add(shR, K.fwdT, 0), add(shR, K.fwdT, 3), add(hipR, K.fwdT, 2.5)], skinD);
      const chest = add(K.sh, K.td, -6);
      seg(g, add(chest, K.fwdT, 1), add(chest, K.fwdT, 5), 1, skinD);
      const ab = add(K.hip, K.td, 9);
      seg(g, add(ab, K.fwdT, 2), add(ab, K.fwdT, 4), 1, skinD);
    }
    drawLeg(K.fl, false);
    if (!pants) {
      const tb = add(K.hip, K.td, 4);
      seg(g, K.hip, add(K.hip, V(P.bl[0]), 8.5), 10, shD);
      seg(g, K.hip, add(K.hip, V(P.fl[0]), 8.5), 10.5, sh);
      poly(g, [add(tb, K.fwdT, 6.5), add(K.hip, K.fwdT, 6.5), add(K.hip, K.fwdT, -7), add(tb, K.fwdT, -7)], sh);
      seg(g, add(tb, K.fwdT, 6.5), add(tb, K.fwdT, -7), 2.2, look.trim);
      seg(g, add(K.hip, V(P.fl[0]), 2), add(K.hip, V(P.fl[0]), 8), 1.3, look.trim);
    } else {
      const tb = add(K.hip, K.td, 3);
      poly(g, [add(tb, K.fwdT, 5.5), add(K.hip, K.fwdT, 5.5), add(K.hip, K.fwdT, -6), add(tb, K.fwdT, -6)], pants);
      seg(g, add(tb, K.fwdT, 5.5), add(tb, K.fwdT, -6), 1.5, "#3b2a1a");
    }
    const up = K.up, fw = [-up[1], up[0]];
    const hc = K.hc;
    seg(g, add(K.sh, K.td, 0), add(hc, up, -3), 6, skinD);
    const hairCol = look.hairCol;
    if (look.hair === "locken") circ(g, add(add(hc, up, 1.5), fw, -1.2), 8, hairCol);
    else if (look.hair !== "glatze") circ(g, add(add(hc, up, 1.2), fw, -1.4), 6.7, hairCol);
    if (look.hair === "zopf") circ(g, add(add(hc, up, 2), fw, -7), 3, hairCol);
    circ(g, add(add(hc, fw, 0.8), up, -0.4), 6, skin);
    if (look.hair === "kurz" || look.hair === "zopf") {
      g.save();
      g.beginPath();
      g.arc(hc[0], hc[1], 6.6, 0, Math.PI * 2);
      g.clip();
      circ(g, add(add(hc, up, 4.6), fw, -2.5), 5.2, hairCol);
      g.restore();
    }
    if (look.hair === "iro") {
      for (let i = -2; i <= 2; i++) circ(g, add(add(hc, up, 6), fw, i * 1.6 - 0.5), 1.8, hairCol);
    }
    circ(g, add(hc, fw, -1.6), 1.6, skinD);
    circ(g, add(add(hc, fw, 3.6), up, -3.6), 2.6, skin);
    if (look.beard) {
      circ(g, add(add(hc, fw, 2.6), up, -4), 2.8, shade(hairCol, 1.05));
      circ(g, add(add(hc, fw, 4.2), up, -3.4), 1.6, shade(hairCol, 1.05));
    }
    circ(g, add(add(hc, fw, 6.2), up, 0), 1.3, skin);
    circ(g, add(add(hc, fw, 6.3), up, -0.6), 0.8, skinD);
    const eye = add(add(hc, fw, 3.6), up, 1.2);
    circ(g, eye, 0.9, "#1a1010");
    seg(g, add(eye, up, 1.6), add(add(eye, up, 1.8), fw, 1.8), 1, shade(hairCol, 0.8));
    seg(g, add(add(hc, fw, 4.2), up, -2.2), add(add(hc, fw, 5.6), up, -2), 1, look.bare ? "#6b2a24" : "#f4f1ea");
    if (dmg >= 1) {
      circ(g, add(add(hc, fw, 2.5), up, -1.5), 1.4, "#b8443a");
      circ(g, add(eye, up, -0.8), 1.3, "#6b3a5a");
    }
    if (dmg >= 2) {
      circ(g, add(add(eye, up, 0.3), fw, -0.2), 2.4, "#5a2848");
      circ(g, eye, 0.7, "#140808");
      seg(g, add(eye, up, 2.2), add(add(eye, up, -3.5), fw, -0.4), 1, "#b3121c");
      seg(g, add(add(hc, fw, 6), up, -1.2), add(add(hc, fw, 5.6), up, -4.5), 1, "#b3121c");
    }
    drawArm(K.fa, false);
    if (P.bFront) drawArm(K.ba, false);
  }
  function pixelize(g) {
    const img = g.getImageData(0, 0, FW, FH);
    const d = img.data;
    const a2 = new Uint8Array(FW * FH);
    for (let i = 0; i < FW * FH; i++) {
      const al = d[i * 4 + 3];
      if (al < 110) d[i * 4 + 3] = 0;
      else {
        d[i * 4 + 3] = 255;
        const k = 255 / Math.max(al, 1);
        if (al < 250) {
          d[i * 4] = clamp(d[i * 4] * Math.min(k, 1.4), 0, 255);
          d[i * 4 + 1] = clamp(d[i * 4 + 1] * Math.min(k, 1.4), 0, 255);
          d[i * 4 + 2] = clamp(d[i * 4 + 2] * Math.min(k, 1.4), 0, 255);
        }
        a2[i] = 1;
      }
    }
    for (let y = 0; y < FH; y++)
      for (let x = 0; x < FW; x++) {
        const i = y * FW + x;
        if (a2[i]) continue;
        if (x > 0 && a2[i - 1] || x < FW - 1 && a2[i + 1] || y > 0 && a2[i - FW] || y < FH - 1 && a2[i + FW]) {
          d[i * 4] = 22;
          d[i * 4 + 1] = 12;
          d[i * 4 + 2] = 14;
          d[i * 4 + 3] = 255;
        }
      }
    g.putImageData(img, 0, 0);
  }
  function normLook(look) {
    return {
      skinHex: SKINS[look.skin ?? 2] || SKINS[2],
      hair: look.hair || "kurz",
      hairCol: look.hairCol || "#1b1512",
      shorts: look.shorts || "#c8102e",
      trim: look.trim || "#f2c230",
      gloves: look.gloves || "#c8102e",
      beard: !!look.beard,
      bare: !!look.bare,
      pants: look.pants || null,
      shirt: look.shirt || null
    };
  }
  function buildAtlas(look, dmg = 0) {
    const L = normLook(look);
    const cols = 8, rows = Math.ceil(FRAMES.length / cols);
    const c2 = document.createElement("canvas");
    c2.width = cols * FW;
    c2.height = rows * FH;
    const g = c2.getContext("2d");
    const f = document.createElement("canvas");
    f.width = FW;
    f.height = FH;
    const fg = f.getContext("2d", { willReadFrequently: true });
    FRAMES.forEach((n, i) => {
      fg.clearRect(0, 0, FW, FH);
      drawPose(fg, POSES[n], L, dmg);
      pixelize(fg);
      g.drawImage(f, i % cols * FW, Math.floor(i / cols) * FH);
    });
    return { canvas: c2, cols, rows, index: Object.fromEntries(FRAMES.map((n, i) => [n, i])) };
  }

  // test/spr.js
  var a = buildAtlas({ skin: 2, hair: "kurz", shorts: "#c8102e", trim: "#f2c230", gloves: "#c8102e" }, 0);
  var b = buildAtlas({ skin: 5, hair: "locken", hairCol: "#1b1512", shorts: "#1f5fbf", trim: "#fff", gloves: "#1f5fbf", beard: true }, 2);
  var c = buildAtlas({ skin: 0, hair: "iro", hairCol: "#b03a1e", bare: true, pants: "#2d3e5c" }, 1);
  for (const x of [a, b, c]) {
    x.canvas.style.cssText = "image-rendering:pixelated;width:" + x.canvas.width * 2 + "px;background:#555;display:block;margin:4px";
    document.body.appendChild(x.canvas);
  }
})();

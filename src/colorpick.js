// Colour wheel picker (hue around the circle, saturation towards the edge, brightness slider).
// Works with finger/mouse (drag) and controller (left stick moves the cursor, right stick / LB RB
// brightness, A take it, B cancel).
let cur = null;

function hsv2hex(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
function hex2hsv(hex) {
  const n = parseInt((hex || '#c8102e').slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s: mx ? d / mx : 0, v: mx };
}

export function colorPickerOpen() {
  return !!cur;
}
export function openColorPicker(title, initial, onPick, onLive) {
  if (cur) cur.close(false);
  const st = hex2hsv(initial);
  const wrap = document.createElement('div');
  wrap.className = 'cpwrap';
  wrap.innerHTML = `<div class="cpcard"><h2>${title}</h2>
    <div class="cpwheel"><canvas width="240" height="240"></canvas><i class="cpdot"></i></div>
    <div class="cpbright"><i></i><b></b></div>
    <div class="cprow"><span class="cpprev"></span><button class="btn" data-cp="ok">Übernehmen</button><button class="btn ghost" data-cp="no">Abbrechen</button></div>
    <p class="cphint m-pad">Stick: Farbe · rechter Stick / LB RB: Helligkeit</p></div>`;
  document.body.appendChild(wrap);
  const cv = wrap.querySelector('canvas'), g = cv.getContext('2d');
  // draw the wheel once
  const img = g.createImageData(240, 240);
  for (let y = 0; y < 240; y++)
    for (let x = 0; x < 240; x++) {
      const dx = x - 120, dy = y - 120, r = Math.hypot(dx, dy) / 118;
      const i = (y * 240 + x) * 4;
      if (r > 1) continue;
      const hx = hsv2hex(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, r, 1);
      const n = parseInt(hx.slice(1), 16);
      img.data[i] = n >> 16;
      img.data[i + 1] = (n >> 8) & 255;
      img.data[i + 2] = n & 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const dot = wrap.querySelector('.cpdot'), prev = wrap.querySelector('.cpprev'), bri = wrap.querySelector('.cpbright'), shade = wrap.querySelector('.cpwheel');
  const hex = () => hsv2hex(st.h, st.s, Math.max(0.06, st.v));
  const draw = () => {
    const a = (st.h * Math.PI) / 180;
    dot.style.left = 50 + Math.cos(a) * st.s * 49 + '%';
    dot.style.top = 50 + Math.sin(a) * st.s * 49 + '%';
    shade.style.setProperty('--v', 1 - st.v);
    bri.style.setProperty('--x', st.v * 100 + '%');
    bri.style.setProperty('--c', hsv2hex(st.h, st.s, 1));
    prev.style.background = hex();
    onLive && onLive(hex());
  };
  const fromWheel = (e) => {
    const r = cv.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    st.h = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    st.s = Math.min(1, Math.hypot(dx, dy) * 2);
    draw();
  };
  const fromBright = (e) => {
    const r = bri.getBoundingClientRect();
    st.v = Math.min(1, Math.max(0.06, (e.clientX - r.left) / r.width));
    draw();
  };
  const drag = (el, fn) =>
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      fn(e);
      const mv = (ev) => fn(ev);
      const up = () => {
        el.removeEventListener('pointermove', mv);
        el.removeEventListener('pointerup', up);
      };
      el.addEventListener('pointermove', mv);
      el.addEventListener('pointerup', up);
    });
  drag(cv, fromWheel);
  drag(bri, fromBright);
  const close = (take) => {
    if (!cur) return;
    cur = null;
    wrap.remove();
    take ? onPick(hex()) : onPick(null);
  };
  wrap.addEventListener('click', (e) => {
    const k = e.target.closest('[data-cp]')?.dataset.cp;
    if (k) close(k === 'ok');
  });
  cur = {
    close,
    // controller: called every frame by the menu navigator while the picker is open
    pad(p, edge) {
      let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (p.buttons[14]?.pressed) ax = -1;
      if (p.buttons[15]?.pressed) ax = 1;
      if (p.buttons[12]?.pressed) ay = -1;
      if (p.buttons[13]?.pressed) ay = 1;
      const a = (st.h * Math.PI) / 180;
      let x = Math.cos(a) * st.s, y = Math.sin(a) * st.s;
      if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) {
        x += ax * 0.022;
        y += ay * 0.022;
        const r = Math.min(1, Math.hypot(x, y));
        st.h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
        st.s = r;
        draw();
      }
      const ry = p.axes[3] || 0, rx = p.axes[2] || 0;
      const dv = (Math.abs(rx) > 0.2 ? rx : 0) * 0.015 - (Math.abs(ry) > 0.2 ? ry : 0) * 0.015 + (p.buttons[5]?.pressed ? 0.012 : 0) - (p.buttons[4]?.pressed ? 0.012 : 0);
      if (dv) {
        st.v = Math.min(1, Math.max(0.06, st.v + dv));
        draw();
      }
      if (edge(0)) close(true);
      else if (edge(1)) close(false);
    },
  };
  draw();
}
export function colorPickerPad(p, edge) {
  if (cur) cur.pad(p, edge);
}

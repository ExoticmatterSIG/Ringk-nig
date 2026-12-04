// Virtual joystick + action buttons (multi-touch) and keyboard fallback.
import { glyph } from './pad.js';
export class Controls {
  constructor(root, opts = {}) {
    this.root = root;
    this.state = { mx: 0, my: 0, block: false, down: false };
    this.pending = [];
    this.dodgeReq = false;
    this.clinchReq = false;
    this.mash = 0;
    this.keys = new Set();
    this.joy = null;
    this.left = !!opts.lefty;
    this.build();
    // shrink a button label until it fits (phones upright, sideways, missing web font …)
    this.fit = () => {
      if (!this.el) return;
      this.el.querySelectorAll('.pb b').forEach((b) => {
        b.style.fontSize = '';
        let fs = parseFloat(getComputedStyle(b).fontSize);
        while (b.scrollWidth > b.clientWidth + 0.5 && fs > 9) b.style.fontSize = (fs -= 0.5) + 'px';
      });
    };
    requestAnimationFrame(this.fit);
    document.fonts && document.fonts.ready.then(this.fit);
    window.addEventListener('resize', this.fit);
    this.onKey = this.onKey.bind(this);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }
  build() {
    const el = document.createElement('div');
    el.className = 'pad' + (this.left ? ' lefty' : '');
    el.innerHTML = `
      <div class="joyzone" data-z="joy"><div class="joybase"><div class="joyknob"></div></div><span class="joyhint">↓ Körper · zum Gegner + Ausweichen = vorbei</span></div>
      <div class="btns">
        <button class="pb clinch" data-b="clinch">Klammern</button>
        <button class="pb p-jab" data-b="jab"><b>Jab</b><i>J</i></button>
        <button class="pb p-cross" data-b="cross"><b>Gerade</b><i>K</i></button>
        <button class="pb p-hook" data-b="hook"><b>Haken</b><i>L</i></button>
        <button class="pb p-block" data-b="block"><b>Block</b><i>Leer</i></button>
        <button class="pb p-dodge" data-b="dodge"><b>Ausweichen</b><i>⇧</i></button>
        <button class="pb p-upper" data-b="upper"><b>Aufwärts</b><i>I</i></button>
      </div>
      <button class="mashbtn" data-b="mash">AUFSTEHEN!<small>schnell tippen</small><span class="mashbar"><span></span></span></button>`;
    this.root.appendChild(el);
    this.el = el;
    // controller glyphs on the buttons (only visible while a controller is in use)
    const G = { jab: 'west', cross: 'south', hook: 'north', upper: 'east', block: 'lb', dodge: 'rb', clinch: 'up' };
    el.querySelectorAll('[data-b]').forEach((b) => {
      const g = G[b.dataset.b];
      if (g) b.insertAdjacentHTML('beforeend', `<u class="gp">${glyph(g)}</u>`);
    });
    this.knob = el.querySelector('.joyknob');
    this.base = el.querySelector('.joybase');
    this.mashEl = el.querySelector('.mashbtn');
    const zone = el.querySelector('.joyzone');
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.joy) return;
      zone.setPointerCapture?.(e.pointerId);
      const r = zone.getBoundingClientRect();
      this.joy = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
      this.base.style.left = e.clientX - r.left + 'px';
      this.base.style.top = e.clientY - r.top + 'px';
      this.base.classList.add('on');
      this.moveJoy(e);
    });
    zone.addEventListener('pointermove', (e) => {
      if (this.joy && e.pointerId === this.joy.id) this.moveJoy(e);
    });
    const endJoy = (e) => {
      if (!this.joy || e.pointerId !== this.joy.id) return;
      this.joy = null;
      this.state.mx = 0;
      this.state.my = 0;
      this.knob.style.transform = '';
      this.base.classList.remove('on');
    };
    zone.addEventListener('pointerup', endJoy);
    zone.addEventListener('pointercancel', endJoy);
    el.querySelectorAll('[data-b]').forEach((b) => {
      const k = b.dataset.b;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.classList.add('on');
        this.press(k, true);
      });
      const up = (e) => {
        b.classList.remove('on');
        this.press(k, false);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }
  moveJoy(e) {
    const dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
    const R = 46;
    const len = Math.hypot(dx, dy);
    const k = len > R ? R / len : 1;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    let mx = (dx * k) / R, my = (dy * k) / R;
    if (Math.abs(mx) < 0.18) mx = 0;
    this.state.mx = mx;
    this.state.my = my;
  }
  press(k, down) {
    if (k === 'block') {
      this.blockTouch = down;
      return;
    }
    if (!down) return;
    this.mash++;
    if (k === 'jab' || k === 'cross' || k === 'hook' || k === 'upper') this.pending.push(k);
    if (k === 'dodge') this.dodgeReq = true;
    if (k === 'clinch') this.clinchReq = true;
  }
  onKey(e) {
    const down = e.type === 'keydown';
    const k = e.key.toLowerCase();
    const map = { j: 'jab', k: 'cross', l: 'hook', i: 'upper', u: 'upper' };
    if (down && !e.repeat) {
      if (map[k]) this.pending.push(map[k]);
      if (k === 'shift') this.dodgeReq = true;
      if (k === 'c') this.clinchReq = true;
      if (map[k] || k === ' ' || k === 'shift' || k === 'enter') this.mash++;
    }
    if (['arrowleft', 'arrowright', 'arrowdown', 'arrowup', ' ', 'a', 'd', 's', 'w'].includes(k)) {
      if (down) this.keys.add(k);
      else this.keys.delete(k);
      if (e.target === document.body || e.target.tagName !== 'INPUT') e.preventDefault();
    }
  }
  // Gamepad (Xbox layout; PlayStation works the same by position):
  // stick / d-pad move, down = body & low guard, X jab, A cross, Y hook, B uppercut,
  // LB/LT block, RB/RT dodge, d-pad up / R3 clinch, Start pause. Returns edge events for menus.
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find((x) => x && x.connected);
    if (!p) {
      this.pad = null;
      return [];
    }
    const now = p.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5)));
    const prev = this.padPrev || [];
    this.padPrev = now;
    const edge = (i) => now[i] && !prev[i];
    let mx = Math.abs(p.axes[0] || 0) > 0.25 ? p.axes[0] : 0;
    if (now[14]) mx = -1;
    if (now[15]) mx = 1;
    this.pad = { mx, down: (p.axes[1] || 0) > 0.55 || now[13], block: now[4] || now[6] };
    const ev = [];
    const M = { 2: 'jab', 0: 'cross', 3: 'hook', 1: 'upper' };
    for (const i in M)
      if (edge(+i)) {
        this.press(M[i], true);
        this.flashBtn(M[i]);
      }
    if (edge(5) || edge(7)) {
      this.press('dodge', true);
      this.flashBtn('dodge');
    }
    if (edge(11) || edge(12)) {
      this.press('clinch', true);
      this.flashBtn('clinch');
    }
    this.el.querySelector('.p-block')?.classList.toggle('on', !!this.pad.block);
    if (edge(9)) ev.push('start');
    if (edge(0)) ev.push('a');
    if (edge(1)) ev.push('b');
    return ev;
  }
  flashBtn(k) {
    const b = this.el.querySelector('.p-' + k + ',.pb.' + k);
    if (!b) return;
    b.classList.add('on');
    setTimeout(() => b.classList.remove('on'), 110);
  }
  read() {
    const K = this.keys, P = this.pad;
    let mx = this.state.mx;
    if (P && P.mx) mx = P.mx;
    if (K.has('a') || K.has('arrowleft')) mx = -1;
    if (K.has('d') || K.has('arrowright')) mx = 1;
    const down = this.state.my > 0.55 || K.has('s') || K.has('arrowdown') || !!(P && P.down);
    const out = {
      mx,
      down,
      block: !!this.blockTouch || K.has(' ') || !!(P && P.block),
      punch: this.pending.shift() || null,
      dodge: this.dodgeReq,
      clinch: this.clinchReq,
      mash: this.mash,
    };
    this.dodgeReq = false;
    this.clinchReq = false;
    this.mash = 0;
    if (this.pending.length > 2) this.pending.length = 2;
    return out;
  }
  showMash(on, pct = 0, hint = '') {
    this.mashEl.classList.toggle('show', on);
    if (on) {
      this.mashEl.querySelector('.mashbar span').style.width = pct + '%';
      const sm = this.mashEl.querySelector('small');
      if (hint && sm.textContent !== hint) sm.textContent = hint;
    }
  }
  setVisible(v) {
    this.el.style.display = v ? '' : 'none';
  }
  destroy() {
    window.removeEventListener('resize', this.fit);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    this.el.remove();
  }
}

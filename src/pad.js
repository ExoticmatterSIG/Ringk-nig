import { colorPickerOpen, colorPickerPad } from './colorpick.js';
// Gamepad helpers: button glyphs for Xbox / PlayStation layout and menu navigation.
// Buttons are addressed by position (standard mapping): south, east, west, north, lb, rb, lt, rt …
let layout = 'xbox';
const NAMES = {
  xbox: { south: 'A', east: 'B', west: 'X', north: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'Start', r3: 'R3', up: '↑' },
  ps: { south: '✕', east: '○', west: '□', north: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', start: 'Options', r3: 'R3', up: '↑' },
};
export function setPadLayout(l) {
  layout = l === 'ps' ? 'ps' : 'xbox';
}
export const glyph = (k) => NAMES[layout][k] || k;
// input mode: the UI shows hints for whatever was used last (touch, keyboard/mouse or controller)
export function setMode(m) {
  const B = document.body.classList;
  if (B.contains('g' + m)) return;
  B.remove('gpad', 'gkb', 'gtouch');
  B.add('g' + m);
  if (m !== 'pad' && cur) cur.classList.remove('padfocus');
}
export function padConnected() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  return [...pads].some((p) => p && p.connected);
}
export function controlsText() {
  const g = glyph;
  return `Stick/Steuerkreuz bewegen (unten = Körper) · ${g('west')} Jab · ${g('south')} Gerade · ${g('north')} Haken · ${g('east')} Aufwärtshaken · ${g('lb')}/${g('lt')} Block · ${g('rb')}/${g('rt')} Ausweichen · Steuerkreuz ↑ Klammern · ${g('start')} Pause. In Menüs: ${g('south')} bestätigen, ${g('east')} zurück.`;
}

// ---------- menu navigation (everything outside the fight) ----------
const SEL = 'button, [data-a], select, summary, input:not([type]), input[type=text], input[type=range]:not(:disabled), textarea';
let cur = null, curKey = '', prev = [], hold = { dir: null, t: 0, next: 0 }, started = false;
const keyOf = (el) => [el.dataset.a, el.dataset.v, el.dataset.k, el.dataset.chat, el.tagName, (el.textContent || '').trim().slice(0, 24)].join('|');
function layer() {
  if (document.body.classList.contains('fighting')) return document.querySelector('.dlgwrap:not(.out)') || document.querySelector('#hud .confirm') || document.querySelector('#hud .ovl.show');
  return document.querySelector('.vkb') || document.querySelector('.selpick') || document.querySelector('#tour') || document.querySelector('#modal.show') || document.querySelector('.dlgwrap:not(.out)') || document.querySelector('#ui');
}
function items(root) {
  return [...root.querySelectorAll(SEL)].filter((el) => {
    if (el.disabled || el.dataset.a === 'top' || el.closest('.sbar')) return false;
    if (el.matches('[data-a]') && el.parentElement.closest('[data-a]') && !el.matches('button')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return false;
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && st.pointerEvents !== 'none';
  });
}
const center = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
};
function setCur(el) {
  if (cur && cur !== el) cur.classList.remove('padfocus');
  cur = el;
  if (!el) return;
  curKey = keyOf(el);
  el.classList.add('padfocus');
  const r = el.getBoundingClientRect();
  if (r.top < 60 || r.bottom > innerHeight - 40) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function ensure(list) {
  if (cur && document.contains(cur) && list.includes(cur)) {
    cur.classList.add('padfocus');
    return;
  }
  // after a re-render: find the same control again, else a sensible default
  const same = list.find((e) => keyOf(e) === curKey);
  if (same) return setCur(same);
  // the focused control still exists but is now disabled (e.g. "+" at the limit): stay next to it
  const root = layer();
  const dead = root && [...root.querySelectorAll(SEL)].find((e) => keyOf(e) === curKey);
  if (dead && list.length) {
    const c = center(dead);
    let best = null, bd = Infinity;
    for (const e of list) {
      const p = center(e), dd = Math.hypot(p.x - c.x, p.y - c.y);
      if (dd < bd) [best, bd] = [e, dd];
    }
    if (best) return setCur(best);
  }
  const vis = list.filter((e) => {
    const r = e.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  });
  const L = vis.length ? vis : list;
  const nb = L.filter((e) => !e.matches('.navback, .back, .cback, [data-a=title], [data-a=home], [data-a=hub]'));
  setCur(nb.find((e) => e.matches('.btn:not(.ghost)')) || nb.find((e) => e.matches('.wdg, .appic')) || nb[0] || L[0] || null);
}
function move(list, dir) {
  if (!cur) return ensure(list);
  // selects change their value with left/right
  if (cur.tagName === 'SELECT' && (dir === 'left' || dir === 'right')) {
    const n = cur.options.length;
    cur.selectedIndex = (cur.selectedIndex + (dir === 'right' ? 1 : -1) + n) % n;
    cur.dispatchEvent(new Event('change', { bubbles: true }));
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  // sliders move with left/right
  if (cur.tagName === 'INPUT' && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
    if (dir === 'right') cur.stepUp(); else cur.stepDown();
    cur.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const c = center(cur);
  let best = null, bs = Infinity;
  for (const e of list) {
    if (e === cur) continue;
    const p = center(e);
    const dx = p.x - c.x, dy = p.y - c.y;
    let main, side;
    if (dir === 'down') [main, side] = [dy, dx];
    else if (dir === 'up') [main, side] = [-dy, dx];
    else if (dir === 'right') [main, side] = [dx, dy];
    else [main, side] = [-dx, dy];
    if (main < 6) continue;
    const s = main + Math.abs(side) * 2.4;
    if (s < bs) {
      bs = s;
      best = e;
    }
  }
  if (best) setCur(best);
  else if (dir === 'down' || dir === 'up') scrollBy(dir === 'down' ? 220 : -220);
}
function scrollBy(d) {
  const root = layer();
  const sc = (cur && cur.closest('.appbody, .scroll-body, .page, .card, #modal')) || root.querySelector('.appbody, .scroll-body, .page') || root;
  let el = sc;
  while (el && el !== document.body && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  (el && el !== document.body ? el : document.scrollingElement).scrollBy({ top: d, behavior: 'smooth' });
}
function back() {
  const root = layer();
  if (root.matches('.vkb, .selpick')) return closeOverlay(root);
  const b = root.querySelector('[data-a=resume]') || root.querySelector('.cback') || root.querySelector('[data-a=closemodal]') || root.querySelector('[data-a=tour-end]') || root.querySelector('.navback') || root.querySelector('.phead .back') || root.querySelector('[data-a=hub]') || root.querySelector('[data-a=title]');
  if (b) b.click();
  else if (root.matches('#modal')) root.classList.remove('show');
}
function press(list) {
  if (!cur) return ensure(list);
  if (cur.tagName === 'SELECT') return openSelect(cur);
  if (cur.matches('input, textarea')) return openKeyboard(cur);
  cur.click();
}
// overlays for the controller: a list for dropdowns and an on-screen keyboard for text fields
let back2 = null;
function closeOverlay(el) {
  el.remove();
  const t = back2;
  back2 = null;
  if (t && document.contains(t)) setCur(t);
}
function openSelect(sel) {
  back2 = sel;
  const o = document.createElement('div');
  o.className = 'selpick';
  const lab = sel.closest('label')?.childNodes[0]?.textContent?.trim() || 'Auswahl';
  o.innerHTML = `<div class="spcard"><h2>${lab}</h2><div class="splist">${[...sel.options].map((op, i) => `<button class="spopt ${i === sel.selectedIndex ? 'sel' : ''}" data-i="${i}">${op.textContent}</button>`).join('')}</div></div>`;
  o.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    sel.selectedIndex = +b.dataset.i;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    closeOverlay(o);
  });
  document.body.appendChild(o);
  const s = o.querySelector('.spopt.sel') || o.querySelector('.spopt');
  setCur(s);
  s.scrollIntoView({ block: 'center' });
}
function openKeyboard(inp) {
  back2 = inp;
  const o = document.createElement('div');
  o.className = 'vkb';
  let up = true;
  const rows = ['1234567890', 'QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNMß-.'];
  const render = () => {
    o.innerHTML = `<div class="vkcard"><div class="vkt"><span>${(inp.value || '').replace(/</g, '&lt;')}</span><i></i></div>
      ${rows.map((r) => `<div class="vkr">${[...r].map((c) => `<button data-vk="${c}">${up ? c : c.toLowerCase()}</button>`).join('')}</div>`).join('')}
      <div class="vkr"><button data-vk="shift" class="w">${up ? '⇧ ABC' : '⇧ abc'}</button><button data-vk=" " class="w2">Leerzeichen</button><button data-vk="del" class="w">⌫</button><button data-vk="ok" class="w ok">Fertig</button></div></div>`;
  };
  render();
  const set = (v) => {
    const max = +inp.getAttribute('maxlength') || 40;
    inp.value = v.slice(0, max);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const t = o.querySelector('.vkt span');
    if (t) t.textContent = inp.value;
  };
  o.addEventListener('click', (e) => {
    const k = e.target.closest('[data-vk]')?.dataset.vk;
    if (!k) return;
    if (k === 'ok') return closeOverlay(o);
    if (k === 'del') return set(inp.value.slice(0, -1));
    if (k === 'shift') {
      up = !up;
      render();
      return setCur(o.querySelector('[data-vk=shift]'));
    }
    const ch = up ? k : k.toLowerCase();
    set(inp.value + ch);
    // after the first letter switch to lower case, like a phone keyboard
    if (up && /[A-ZÄÖÜ]/.test(k) && inp.value.length === 1) {
      up = false;
      const at = cur && cur.dataset.vk;
      render();
      setCur(o.querySelector(`[data-vk="${at}"]`));
    }
  });
  document.body.appendChild(o);
  setCur(o.querySelector('[data-vk="Q"]'));
}
function frame(t) {
  requestAnimationFrame(frame);
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = [...pads].find((x) => x && x.connected);
  if (!p) {
    if (document.body.classList.contains('gpad')) setMode(matchMedia('(hover: none)').matches ? 'touch' : 'kb');
    return;
  }
  const now = p.buttons.map((b) => !!(b && (b.pressed || b.value > 0.5)));
  const was = prev;
  prev = now;
  const edge = (i) => now[i] && !was[i];
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  let woke = false;
  if (!document.body.classList.contains('gpad') && (now.some(Boolean) || Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5)) {
    setMode('pad');
    woke = true;
  }
  if (!was.length) return;
  if (colorPickerOpen()) return colorPickerPad(p, edge);
  // in the fight only overlays (round break, pause, result) and dialogues are navigated here
  const fighting = document.body.classList.contains('fighting');
  const root = layer();
  if (!root) {
    if (cur) cur.classList.remove('padfocus');
    return;
  }
  if (root.matches('.dlgwrap')) {
    if (edge(0) || edge(9)) root.click();
    return;
  }
  const list = items(root);
  ensure(list);
  // the first input only shows where the focus is
  if (woke) {
    hold.dir = 'wake';
    return;
  }
  const dir = now[12] || ay < -0.6 ? 'up' : now[13] || ay > 0.6 ? 'down' : now[14] || ax < -0.6 ? 'left' : now[15] || ax > 0.6 ? 'right' : null;
  if (hold.dir === 'wake') {
    if (!dir && !now.some(Boolean)) hold.dir = null;
    return;
  }
  if (dir) {
    if (hold.dir !== dir) {
      hold = { dir, next: t + 380 };
      move(list, dir);
    } else if (t >= hold.next) {
      hold.next = t + 130;
      move(list, dir);
    }
  } else hold.dir = null;
  if (edge(0)) press(list);
  if (edge(1)) back();
  // Start = the screen's main action (continue, create the boxer, start the quick fight, go to the ring)
  if (edge(9) && !fighting) {
    const m = root.querySelector('[data-a=continue], [data-a=create], [data-a=q-go], [data-a=fight-play], [data-a=finish], [data-a=prefight]');
    if (m && !m.disabled) m.click();
  }
  // right stick or shoulder buttons scroll long pages
  const ry = p.axes[3] || 0;
  if (Math.abs(ry) > 0.3) scrollBy(ry * 26);
  if (edge(4)) scrollBy(-320);
  if (edge(5)) scrollBy(320);
}
export function initPadNav() {
  if (started) return;
  started = true;
  setMode(matchMedia('(hover: none)').matches ? 'touch' : 'kb');
  window.addEventListener('keydown', () => setMode('kb'), true);
  window.addEventListener('pointerdown', (e) => setMode(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'kb'), true);
  window.addEventListener('gamepaddisconnected', () => {
    if (!padConnected()) {
      setMode(matchMedia('(hover: none)').matches ? 'touch' : 'kb');
      if (cur) cur.classList.remove('padfocus');
    }
  });
  requestAnimationFrame(frame);
}

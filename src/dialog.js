// Stardew-style dialogue box: portrait with name plate, typewriter text,
// tap finishes the line, the next tap continues.
import { sfx } from './audio.js';

export function dialog(lines, { onEnd = () => {}, onSkip = null, dark = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'dlgwrap' + (dark ? ' dark' : '');
  wrap.innerHTML = `${onSkip ? '<button class="dskip">Überspringen ›</button>' : ''}
    <div class="dpic"><img alt=""></div>
    <div class="dlg"><div class="dtext"><p></p><i class="dnext">▼</i></div>
    <div class="dport"><div class="dface"><img alt=""></div><b class="dname"></b></div></div>`;
  document.body.appendChild(wrap);
  const box = wrap.querySelector('.dlg'), P = wrap.querySelector('.dtext p');
  const pic = wrap.querySelector('.dpic');
  const port = wrap.querySelector('.dport'), img = wrap.querySelector('.dface img'), nm = wrap.querySelector('.dname');
  let i = -1, full = '', shown = 0, timer = null, gone = false, pitch = 1;
  const stopType = () => {
    clearTimeout(timer);
    timer = null;
    P.textContent = full;
    wrap.classList.add('ready');
  };
  const type = () => {
    if (shown >= full.length) return stopType();
    const ch = full[shown++];
    P.textContent = full.slice(0, shown);
    if (shown % 2 === 0 && ch !== ' ') sfx.blip(pitch);
    timer = setTimeout(type, '.!?'.includes(ch) ? 170 : ch === ',' || ch === '–' ? 90 : 26);
  };
  const close = (fn) => {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    wrap.classList.add('out');
    setTimeout(() => {
      wrap.remove();
      fn && fn();
    }, 280);
  };
  const next = () => {
    if (++i >= lines.length) return close(onEnd);
    const L = lines[i];
    if (L.face) {
      port.style.display = '';
      img.src = L.face;
      nm.textContent = L.who || '';
    } else port.style.display = 'none';
    box.classList.toggle('narr', !L.face);
    // optional picture above the box (a scene "photo")
    if (L.pic) {
      pic.querySelector('img').src = L.pic;
      pic.classList.add('on');
    } else pic.classList.remove('on');
    box.classList.toggle('shout', !!L.shout);
    pitch = L.pitch || 1;
    full = L.text;
    shown = 0;
    wrap.classList.remove('ready');
    box.classList.remove('dpa');
    void box.offsetWidth;
    box.classList.add('dpa');
    if (L.on) L.on();
    type();
  };
  wrap.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.dskip')) {
      sfx.ui('tap');
      return close(onSkip);
    }
    if (timer) stopType();
    else next();
  });
  next();
  return { close: () => close(null), el: wrap };
}

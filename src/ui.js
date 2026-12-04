import { esc, eur, eurK, clamp, pick, randi, rand } from './util.js';
import {
  JOBS, CONTRACTS,
  STATS, STYLES, WEIGHTS, COUNTRIES, SKINS, HAIRS, HAIRCOLS, KITCOLS, ORGS, MANAGERS, TRAINERS, CUTMEN, PROMOTERS,
  SPONSORS, TRAINING, PROMOS, FIRST, LAST, NICKS, DIETS, GYMS, LUXURY, INVEST, ASSETS, GANGS, STANCES, STYLE_SIGS, SIGS, sigName, COACH_LOOKS,
} from './data.js';
import * as C from './career.js';
import * as NET from './net.js';
import { portrait, headshot } from './sprites.js';
import { dialog } from './dialog.js';
import { initPadNav, setPadLayout, controlsText } from './pad.js';
import { openColorPicker } from './colorpick.js';
import { championPoster } from './poster.js';
import { beltIcon } from './belts.js';
import { appIcon } from './icons.js';
import { FightView } from './fightView.js';
import { simulate } from './fight.js';
import { sfx, initAudio, audio, lobbyMusic, setMix } from './audio.js';

let app;
const $ = (s) => document.querySelector(s);
const ui = () => $('#ui');
let bizSub = 'promo';
let screen = 'title', tab = 'home', draft = null, report = null, prefight = null, quick = null;

export function initUI(a) {
  app = a;
  ui().addEventListener('click', onClick);
  ui().addEventListener('input', onInput);
  ui().addEventListener('change', onInput);
  $('#modal').addEventListener('click', onClick);
  setPadLayout(app.settings.padLayout);
  initPadNav();
  window.addEventListener('gamepadconnected', () => toast(['🎮 Controller verbunden. ' + controlsText()]));
  $('#toast').addEventListener('click', (e) => {
    const m = e.target.closest('[data-chat]');
    if (m) openChat(m.dataset.chat);
  });
  $('#toast').addEventListener('click', (e) => e.currentTarget.classList.remove('show'));
  swipeAway($('#toast'));
  ui().addEventListener('scroll', onScroll, { passive: true });
  initGestures();
  go('title');
}

// big screens (result, legacy, the fight itself) get the stage to themselves: banners wait until you are back
const QUIET = ['report', 'legacy', 'fight', 'prefight'];
let held = [];
function go(s, t) {
  screen = s;
  if (t) tab = t;
  if (QUIET.includes(s)) {
    const el = $('#toast');
    if (el) el.classList.remove('show');
  }
  render();
  if (s === 'hub' && held.length) {
    const h = held;
    held = [];
    setTimeout(() => toast(h.flatMap((x) => x[0]), h.flatMap((x) => x[1])), 400);
  }
}

// ---------- portraits ----------
const pcache = new Map();
function pimg(look, pose = 'idle0', flip = false, scale = 3, dmg = 0) {
  const key = JSON.stringify(look) + pose + flip + scale + dmg;
  if (!pcache.has(key)) {
    if (pcache.size > 80) pcache.clear();
    pcache.set(key, portrait(look, pose, scale, flip, dmg).toDataURL());
  }
  return `<img class="spr" alt="" src="${pcache.get(key)}">`;
}

// ---------- toasts / modal ----------
export function toast(lines, msgs = [], app = null) {
  if ((!lines || !lines.length) && !msgs.length) return;
  if (QUIET.includes(screen)) {
    held.push([lines || [], msgs, app]);
    return;
  }
  const t = $('#toast');
  // the banner carries the icon of the app it comes from, like a real phone notification
  const id = app || (!(lines || []).length ? 'nachrichten' : screen === 'hub' && tab && tab !== 'home' ? tab : 'woche');
  const nm = (APPS.find(([k]) => k === id) || [id, 'Ringkönig'])[1];
  t.innerHTML = `<div class="tapp"><img alt="" src="${appIcon(id)}"><span>${esc(nm)}</span></div>` + (lines || []).map((l) => `<p>${esc(l)}</p>`).join('') + (msgs.length ? msgRows(msgs) : '');
  if (msgs.length) sfx.ui('notify');
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('show'), 2800 + (lines || []).length * 700 + msgs.length * 1500);
}
// banners can be flicked away up or sideways, like on a phone
function swipeAway(el) {
  let x0 = 0, y0 = 0, dx = 0, dy = 0, on = false;
  el.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    x0 = t.clientX;
    y0 = t.clientY;
    dx = dy = 0;
    on = true;
    el.style.transition = 'none';
    clearTimeout(toast.h);
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!on) return;
    const t = e.touches[0];
    dx = t.clientX - x0;
    dy = Math.min(0, t.clientY - y0);
    el.style.transform = `translate(calc(-50% + ${dx}px), ${dy}px)`;
    el.style.opacity = String(Math.max(0, 1 - (Math.abs(dx) + Math.abs(dy)) / 220));
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (!on) return;
    on = false;
    el.style.transition = '';
    const gone = dy < -30 || Math.abs(dx) > 70;
    el.style.transform = gone ? `translate(calc(-50% + ${dx * 3}px), ${Math.min(dy * 3, -120)}px)` : '';
    el.style.opacity = gone ? '0' : '';
    if (gone) {
      el.classList.remove('show');
      setTimeout(() => {
        el.style.transform = '';
        el.style.opacity = '';
      }, 300);
    } else toast.h = setTimeout(() => el.classList.remove('show'), 2500);
  });
}
function modal(html) {
  const m = $('#modal');
  if (!html) {
    m.classList.remove('show');
    m.innerHTML = '';
    return;
  }
  m.innerHTML = `<div class="card">${html}</div>`;
  m.classList.add('show');
}

// ---------- render ----------
function render() {
  const el = ui();
  // how much of the 3D arena behind the menus is visible: none inside an app, a little on the home screen
  app.bg = screen === 'hub' ? (tab === 'home' ? 'low' : 'off') : screen === 'fight' ? 'normal' : 'low';
  el.className = 'scr-' + screen;
  ui().scrollTop = 0;
  if (screen === 'title') el.innerHTML = titleHTML();
  else if (screen === 'create') el.innerHTML = createHTML();
  else if (screen === 'hub') {
    el.innerHTML = hubHTML();
    fitHome();
  }
  else if (screen === 'prefight') el.innerHTML = prefightHTML();
  else if (screen === 'report') el.innerHTML = reportHTML();
  else if (screen === 'legacy') el.innerHTML = legacyHTML();
  else if (screen === 'quick') el.innerHTML = quickHTML();
  else if (screen === 'online') el.innerHTML = onlineHTML();
  else if (screen === 'fight') el.innerHTML = '';
  if (screen === 'hub' && C.S) setTimeout(flushFresh, 250);
  if (screen === 'hub' && C.S) setTimeout(eventPopup, 600);
  if (screen === 'hub' && tab === 'home' && !app.settings.tourDone && tourStep < 0 && !(C.S && C.S.event)) tourStep = 0;
  setTimeout(showTour, 30);
}
// home screen pages like a phone: what doesn't fit above the dock moves to a second, swipeable page
let homePage = 0;
function fitHome() {
  const ph = ui().querySelector('.phone.home');
  if (!ph) return;
  const g1 = ph.querySelector('.g1'), g2 = ph.querySelector('.g2'), foot = ph.querySelector('.hfoot'), pages = ph.querySelector('.hpages');
  if (!g1 || !g2 || !foot) return;
  [...g2.children].forEach((c) => g1.appendChild(c));
  ph.classList.remove('paged');
  const icons = [...g1.children];
  const cols = getComputedStyle(g1).gridTemplateColumns.split(' ').length || 4;
  const limit = foot.getBoundingClientRect().top - 4;
  let keep = icons.length;
  for (let i = 0; i < icons.length; i++) {
    if (icons[i].getBoundingClientRect().bottom > limit) {
      keep = Math.max(cols, i - (i % cols));
      break;
    }
  }
  icons.slice(keep).forEach((c) => g2.appendChild(c));
  const paged = g2.children.length > 0;
  ph.classList.toggle('paged', paged);
  if (!paged) homePage = 0;
  pages.scrollLeft = homePage * pages.clientWidth;
  const dots = ph.querySelectorAll('.pager i');
  const mark = () => dots.forEach((d, i) => d.classList.toggle('on', i === homePage));
  mark();
  pages.onscroll = () => {
    const p = Math.round(pages.scrollLeft / Math.max(1, pages.clientWidth));
    if (p !== homePage) {
      homePage = p;
      mark();
    }
  };
}
window.addEventListener('resize', () => {
  if (screen === 'hub' && tab === 'home') fitHome();
});
function rerenderKeepScroll() {
  const y = ui().scrollTop;
  const sc = ui().querySelector('.scroll-body');
  const y2 = sc ? sc.scrollTop : 0;
  render();
  ui().scrollTop = y;
  const sc2 = ui().querySelector('.scroll-body');
  if (sc2) sc2.scrollTop = y2;
}

// ---------- title ----------
function titleHTML() {
  const sv = C.loadSave();
  return `
  <div class="title">
    <div class="logo"><span>RING</span><span>KÖNIG</span></div>
    <p class="tag">Box-Karriere-Simulator · vom Hinterhof-Gym zum unangefochtenen Weltmeister</p>
    <div class="menu">
      ${sv && !sv.retired ? `<button class="btn big" data-a="continue">Karriere fortsetzen<small>${esc(sv.boxer.name)} · ${sv.amateur ? 'Amateur ' + sv.am.w + '-' + sv.am.l : C.recStr(sv.rec)} · KW ${(sv.week % 52) + 1}/${2027 + Math.floor(sv.week / 52)}</small></button>` : ''}
      <button class="btn big ${sv && !sv.retired ? 'ghost' : ''}" data-a="newcareer">Neue Karriere</button>
      <button class="btn ghost" data-a="quick">Schnellkampf</button>
      <button class="btn ghost" data-a="online">Online-Kampf<small>Beta · 1 gegen 1 per Lobbycode</small></button>
      <button class="btn ghost" data-a="tutorial">Training: Steuerung lernen</button>
      <button class="btn ghost" data-a="settings">Einstellungen</button>
    </div>
    <p class="foot"><span class="m-touch">Touch: Stick links, Schlagknöpfe rechts</span><span class="m-kb">Tastatur: A/D bewegen · J K L I schlagen · Leertaste Block · Shift Ausweichen</span><span class="m-pad">Controller: ${esc(controlsText().split(' In Menüs')[0])}</span></p>
  </div>`;
}

// ---------- create ----------
function newDraft() {
  return {
    name: pick(FIRST) + ' ' + pick(LAST), nick: pick(NICKS), country: 'GER', wc: 4, style: 'allround', start: 'amateur',
    stance: 'orth', sig: ['cross'],
    look: { skin: 2, hair: 'kurz', hairCol: '#1b1512', shorts: '#c8102e', trim: '#f2c230', gloves: '#c8102e', beard: false },
    points: Object.fromEntries(STATS.map(([k]) => [k, 0])),
  };
}
const POINTS = 14;
function createHTML() {
  const d = draft;
  const used = Object.values(d.points).reduce((a, b) => a + b, 0);
  const W = WEIGHTS[d.wc];
  const sw = (key, list) =>
    list.map((c, i) => `<button class="sw ${d.look[key] === (key === 'skin' ? i : c) ? 'sel' : ''}" style="background:${key === 'skin' ? c : c}" data-a="look" data-k="${key}" data-v="${key === 'skin' ? i : c}" aria-label="Farbe"></button>`).join('');
  const preview = (k) => {
    const b = (STYLES[d.style].bonus[k] || 0) + (k === 'pow' ? W.pow : k === 'spd' ? W.spd : k === 'chin' ? W.chin : 0);
    return clamp((d.start === 'amateur' ? 33 : 42) + b + d.points[k], 10, 99);
  };
  return `
  <div class="page">
    <header class="phead"><button class="back" data-a="title">‹</button><h1>Neuer Boxer</h1></header>
    <div class="create">
      <div class="cprev">
        <div class="pv">${pimg(d.look, 'idle0', false, 4)}</div>
        <div class="pvbtns">
          <button class="chip" data-a="pose" data-v="jab1">Jab</button><button class="chip" data-a="pose" data-v="hook1">Haken</button><button class="chip" data-a="pose" data-v="win">Jubel</button>
        </div>
      </div>
      <div class="cform">
        <label>Name<input id="f-name" value="${esc(d.name)}" maxlength="22" autocomplete="off"></label>
        <label>Kampfname<input id="f-nick" value="${esc(d.nick)}" maxlength="20" autocomplete="off"></label>
        <div class="two">
          <label>Herkunft<select id="f-country">${COUNTRIES.map(([c, n]) => `<option value="${c}" ${d.country === c ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label>Gewichtsklasse<select id="f-wc">${WEIGHTS.map((w, i) => `<option value="${i}" ${d.wc === i ? 'selected' : ''}>${w.n}${w.kg ? ' (bis ' + w.kg.toLocaleString('de-DE') + ' kg)' : ''}</option>`).join('')}</select></label>
        </div>
        ${window.__TEST ? `<h3>Karrierestart</h3>
        <div class="seg">
          <button class="${d.start === 'amateur' ? 'sel' : ''}" data-a="start" data-v="amateur"><b>Amateur mit 18</b><small>Schwächer, aber höchstes Potenzial. Titel bringen Startbonus.</small></button>
          <button class="${d.start === 'pro' ? 'sel' : ''}" data-a="start" data-v="pro"><b>Profi mit 21</b><small>Direkt Geld verdienen, weniger Luft nach oben.</small></button>
        </div>` : '<p class="mute small">Du startest mit 18 als Amateur. Profi wirst du nach mindestens 3 Amateurkämpfen mit 2 Siegen.</p>'}
        <h3>Kampfstil</h3>
        <div class="styles">${Object.entries(STYLES).map(([k, s]) => `<button class="stylec ${d.style === k ? 'sel' : ''}" data-a="style" data-v="${k}"><b>${s.n}</b><small>${s.d}</small></button>`).join('')}</div>
        <h3>Auslage</h3>
        <div class="seg">${Object.entries(STANCES).map(([k, s]) => `<button class="${d.stance === k ? 'sel' : ''}" data-a="stance" data-v="${k}"><b>${s.n}</b><small>${s.d}</small></button>`).join('')}</div>
        <h3>Spezialschlag</h3>
        <div class="styles">${STYLE_SIGS[d.style].map((k) => `<button class="stylec ${d.sig[0] === k ? 'sel' : ''}" data-a="sig" data-v="${k}"><b>${sigName(k, d.stance)}</b><small>${SIGS[k].d}</small></button>`).join('')}</div>
        <h3>Aussehen</h3>
        <div class="swrow"><span>Haut</span>${sw('skin', SKINS)}</div>
        <div class="swrow"><span>Frisur</span>${HAIRS.map(([k, n]) => `<button class="chip ${d.look.hair === k ? 'sel' : ''}" data-a="look" data-k="hair" data-v="${k}">${n}</button>`).join('')}<button class="chip ${d.look.beard ? 'sel' : ''}" data-a="beard">Bart</button></div>
        <div class="swrow"><span>Haare</span>${sw('hairCol', HAIRCOLS)}</div>
        ${[['shorts', 'Hose'], ['trim', 'Streifen'], ['gloves', 'Handschuhe']].map(([k, n]) => `<div class="swrow"><span>${n}</span><button class="cpick" data-a="colorpick" data-k="${k}" style="--c:${d.look[k]}"><i></i>Farbe wählen</button></div>`).join('')}
        <h3>Talentpunkte <span class="pts">${POINTS - used} übrig</span></h3>
        ${radarHTML(d, preview, used)}
        <button class="btn big" data-a="create">Karriere starten</button>
      </div>
    </div>
  </div>`;
}

// spider chart for the talent points: tap a stat on the web, then − / +
function radarHTML(d, preview, used) {
  const sel = d.ptSel || 'pow';
  const N = STATS.length, R = 78;
  const fr = (v) => clamp((v - 24) / 36, 0.08, 1);
  const pt = (i, f) => {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * R * f, Math.sin(a) * R * f];
  };
  const poly = (fn) => STATS.map(([k], i) => pt(i, fn(k)).map((x) => x.toFixed(1)).join(',')).join(' ');
  const base = (k) => preview(k) - d.points[k];
  const rings = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${STATS.map((_, i) => pt(i, f).join(',')).join(' ')}" class="rg"/>`).join('');
  const axes = STATS.map((_, i) => `<line x1="0" y1="0" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}" class="ax"/>`).join('');
  const dots = STATS.map(([k], i) => { const [x, y] = pt(i, fr(preview(k))); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k === sel ? 5 : 3}" class="${k === sel ? 'dsel' : 'dt'}"/>`; }).join('');
  const labs = STATS.map(([k, n], i) => {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    const x = 50 + Math.cos(a) * 41, y = 50 + Math.sin(a) * 41;
    const p = d.points[k];
    return `<button class="rl ${k === sel ? 'sel' : ''}" data-a="ptsel" data-v="${k}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%"><small>${n}</small><b>${preview(k)}${p ? `<i>+${p}</i>` : ''}</b></button>`;
  }).join('');
  const n = STATS.find(([k]) => k === sel)[1], p = d.points[sel];
  return `<div class="radar"><svg viewBox="-100 -100 200 200" aria-hidden="true">${rings}${axes}
      <polygon points="${poly((k) => fr(base(k)))}" class="pbase"/><polygon points="${poly((k) => fr(preview(k)))}" class="pcur"/>${dots}</svg>${labs}</div>
    <div class="rpick"><div class="rpt"><b>${n} <span>${preview(sel)}</span></b><small>${p ? `+${p} Punkte` : 'keine Punkte'} · höchstens 8 pro Wert</small><p>${esc(STAT_INFO[sel])}</p></div>
      <div class="rbtn"><button class="mini" data-a="pt" data-k="${sel}" data-v="-1" ${p <= 0 ? 'disabled' : ''} aria-label="Punkt abziehen">−</button><button class="mini plus" data-a="pt" data-k="${sel}" data-v="1" ${used >= POINTS || p >= 8 ? 'disabled' : ''} aria-label="Punkt hinzufügen">+</button></div></div>
    ${used ? '<div class="rreset"><button class="linkbtn" data-a="ptreset">Punkte zurücksetzen</button></div>' : ''}`;
}

// ---------- hub ----------
const TABS = [
  ['home', 'Zentrale', '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>'],
  ['fights', 'Kämpfe', '<path d="M7 4h7a5 5 0 015 5v3a4 4 0 01-4 4H9l-2 4H5V8a4 4 0 012-4z"/>'],
  ['train', 'Training', '<path d="M2 10h3v4H2zM19 10h3v4h-3zM5 8h3v8H5zM16 8h3v8h-3zM8 11h8v2H8z"/>'],
  ['team', 'Team & Gym', '<circle cx="8" cy="8" r="3.5"/><circle cx="16.5" cy="9" r="3"/><path d="M1 20c0-4 3-7 7-7s7 3 7 7zM14 20c0-2-.6-4-1.8-5.4A6 6 0 0123 20z"/>'],
  ['biz', 'Business', '<path d="M3 7h18v12H3zM8 7V4h8v3"/><path d="M3 12h18" stroke="#000" stroke-width="1.5"/>'],
  ['street', 'Straße', '<path d="M4 20L9 4h2l-2 16zM20 20L15 4h-2l2 16zM11.3 7h1.4v2h-1.4zM11.3 12h1.4v2h-1.4zM11.3 17h1.4v2h-1.4z"/>'],
  ['more', 'Mehr', '<circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/>'],
];
function bar(v, max = 100, cls = '') {
  return `<span class="bar ${cls}"><i style="width:${clamp((v / max) * 100, 0, 100)}%"></i></span>`;
}
// ---------- phone home screen ----------
const APPS = [
  ['woche', 'Woche'], ['kampf', 'Kämpfe'], ['rang', 'Rangliste'], ['training', 'Training'],
  ['ernaehrung', 'Ernährung'], ['team', 'Team & Gym'], ['health', 'Gesundheit'], ['boxgram', 'Boxgram'],
  ['news', 'News'], ['jobs', 'Jobs'], ['promo', 'Promo'], ['sponsor', 'Sponsoring'], ['bank', 'Bank'], ['wohnen', 'Wohnen'],
  ['shop', 'Luxus'], ['boerse', 'Börse'], ['strasse', 'Straße'], ['akte', 'Akte'], ['hilfe', 'Hilfe'], ['settings', 'Einstellungen'], ['nachrichten', 'Nachrichten'],
];
const DOCK = ['woche', 'kampf', 'training', 'nachrichten'];
const LEGACY = { home: 'home', fights: 'kampf', train: 'training', team: 'team', street: 'strasse', more: 'settings', biz: 'promo' };
const BIZ = { promo: 'promo', bank: 'geld', wohnen: 'wohnen', shop: 'besitz', boerse: 'anlagen' };
const appName = (id) => (APPS.find((x) => x[0] === id) || [id, id])[1];
let openFrom = null;
function openApp(id, anim = true) {
  const from = tab;
  tab = LEGACY[id] || id;
  sfx.ui(tab === 'home' ? 'close' : 'open');
  if (tab === 'boxgram') C.markFeedSeen();
  if (C.S) C.appSeen(tab);
  go('hub');
  if (!anim) return;
  // iOS-like transitions: apps zoom out of their icon, the home screen settles back in
  const ph = ui().querySelector('.phone');
  if (!ph) return;
  if (tab === 'home' && from !== 'home') ph.classList.add('returning');
  else if (tab !== 'home' && openFrom) {
    ph.style.transformOrigin = `${openFrom.left + openFrom.width / 2}px ${openFrom.top + openFrom.height / 2}px`;
    ph.classList.add('opening');
  }
  openFrom = null;
  setTimeout(() => ph.classList.remove('opening', 'returning'), 450);
}
// large title collapses into the nav bar while scrolling (iOS behaviour)
function onScroll() {
  const nav = ui().querySelector('.appnav');
  if (!nav) return;
  const st = ui().scrollTop;
  // the bar turns solid as soon as content slides under it, the small title appears once the big one is gone
  nav.classList.toggle('solid', st > 2);
  nav.classList.toggle('scrolled', st > 38);
  const lt = ui().querySelector('.ltitle');
  if (lt) lt.style.opacity = Math.max(0, 1 - st / 34);
}
// iOS gestures: swipe in from the left edge = back, swipe up from the home bar = home
function initGestures() {
  const el = ui();
  let g = null;
  el.addEventListener('touchstart', (e) => {
    if (screen !== 'hub' || tab === 'home' || e.touches.length > 1) return;
    const t = e.touches[0];
    const ph = el.querySelector('.phone.inapp');
    if (!ph) return;
    const mode = t.clientX < 30 ? 'back' : t.clientY > window.innerHeight - 70 ? 'home' : null;
    if (!mode) return;
    g = { mode, x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0, dy: 0, ph, on: false };
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    g.dx = Math.max(0, t.clientX - g.x0);
    g.dy = Math.max(0, g.y0 - t.clientY);
    if (!g.on) {
      // only take over once the movement clearly matches the gesture
      if (g.mode === 'back' && g.dx > 8 && g.dx > Math.abs(t.clientY - g.y0)) g.on = true;
      else if (g.mode === 'home' && g.dy > 8) g.on = true;
      else if (Math.abs(t.clientX - g.x0) + Math.abs(t.clientY - g.y0) > 14) {
        g = null;
        return;
      } else return;
      g.ph.style.transition = 'none';
      g.ph.classList.add('dragging');
    }
    e.preventDefault();
    const sy = el.scrollTop;
    if (g.mode === 'back') g.ph.style.transform = `translateX(${g.dx}px)`;
    else {
      const k = Math.min(0.55, g.dy / 700);
      g.ph.style.transformOrigin = `50% ${sy + window.innerHeight * 0.55}px`;
      g.ph.style.transform = `translateY(${-g.dy * 0.6}px) scale(${1 - k})`;
      g.ph.style.borderRadius = `${Math.min(44, g.dy / 3)}px`;
    }
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const G = g;
    g = null;
    if (!G.on) return;
    const dt = Math.max(1, performance.now() - G.t0);
    const go = G.mode === 'back' ? G.dx > window.innerWidth * 0.33 || G.dx / dt > 0.6 : G.dy > 110 || G.dy / dt > 0.7;
    G.ph.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1), border-radius .28s, opacity .28s';
    if (go) {
      G.ph.style.transform = G.mode === 'back' ? `translateX(${window.innerWidth}px)` : `translateY(${-window.innerHeight * 0.3}px) scale(.2)`;
      G.ph.style.opacity = G.mode === 'back' ? '1' : '0';
      setTimeout(() => openApp('home'), 230);
    } else {
      G.ph.style.transform = '';
      G.ph.style.borderRadius = '';
      setTimeout(() => G.ph.classList.remove('dragging'), 300);
    }
  };
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}
function fmtCount(n) {
  return n >= 1e6 ? (n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mio.' : n >= 1e4 ? Math.round(n / 1000) + ' Tsd.' : n.toLocaleString('de-DE');
}
function badges() {
  const S = C.S, b = {};
  if (!S.next && S.offers.length) b.kampf = S.offers.length;
  // red circles always carry a number: how many things are waiting in that app
  b.woche = (S.next && S.next.weeks === 0 ? 1 : 0) + (S.monthReport && !S.monthReport.seen ? 1 : 0);
  const ud = C.unreadDeals() + (C.S.event && /^(sp|pr):/.test(C.S.event.th || C.S.event.from || '') ? 1 : 0);
  if (ud) b.sponsor = ud > 9 ? '9+' : ud;
  const um = C.unreadMsgs();
  if (um) b.nachrichten = um > 9 ? '9+' : um;
  const fu = C.unreadFeed();
  if (fu) b.boxgram = fu > 9 ? '9+' : fu;
  if (S.rivalCall) b.strasse = 1;
  if (S.boxer.injuries.length) b.health = S.boxer.injuries.length;
  if (S.money < 0 || ((S.loans || []).length && S.money + C.weeklyCosts().reduce((a, [, v]) => a + v, 0) < -C.DISPO)) b.bank = 1;
  if (S.contract && S.contract.left > 0) b.jobs = S.contract.left;
  if (S.boxer.energy < 30 && !S.forced) b.training = 1;
  const wi = C.weightInfo();
  if (S.next && S.next.weeks <= 2 && wi.over) b.ernaehrung = 1;
  if (!S.amateur && S.next && !S.side && S.boxer.energy >= 20 && C.appOn('promo')) b.promo = 1;
  for (const k in b) if (!b[k]) delete b[k];
  return b;
}
function statusBar() {
  const S = C.S, B = S.boxer;
  const en = clamp(Math.round(B.energy), 0, 100);
  const bars = Math.ceil(clamp(B.morale, 1, 100) / 25);
  return `<div class="sbar" data-a="top"><b>${C.dateLabel().split(' · ')[0]}</b><i class="island"></i>
    <span class="sic"><span class="sig">${[1, 2, 3, 4].map((i) => `<u class="${i <= bars ? 'on' : ''}"></u>`).join('')}</span>
    <span class="bat ${en < 25 ? 'low' : ''}"><u style="width:${en}%"></u></span><small>${en}</small></span></div>`;
}
function iconBtn(id, b) {
  const o = id === 'woche' ? { n: C.S.next ? C.S.next.weeks : (C.S.week % 52) + 1 } : {};
  const fresh = C.appFresh(id);
  return `<button class="appic" data-a="app" data-v="${id}"><img alt="" src="${appIcon(id, o)}">${b[id] ? `<em>${b[id]}</em>` : ''}<span>${fresh ? '<i class="newdot"></i>' : ''}${appName(id)}</span></button>`;
}
function homeScreen(fightWeek) {
  const S = C.S, B = S.boxer;
  const b = badges();
  const r = C.myRank();
  const nx = S.next;
  const wi = C.weightInfo();
  const weekly = C.weeklyCosts().reduce((a, [, v]) => a + v, 0);
  const fight = S.forced
    ? `<button class="wdg big hot" data-a="retire"><div class="wl"><small>KARRIERE</small><b>Karriereende</b><span>${esc(S.forced)}</span></div></button>`
    : nx
      ? `<button class="wdg big ${fightWeek ? 'hot' : ''}" data-a="${fightWeek ? 'prefight' : 'app'}" data-v="kampf"><div class="wl"><small>${fightWeek ? 'KAMPFWOCHE' : 'NÄCHSTER KAMPF'}</small><b>vs. ${esc(nx.opp.name)}</b><span>${C.KIND[nx.kind]} · ${esc(nx.venue.n)}</span><em>${fightWeek ? 'Jetzt zum Ring ›' : `in ${nx.weeks} ${nx.weeks === 1 ? 'Woche' : 'Wochen'}`}</em></div><div class="wr">${pimg(B.look, 'idle0', false, 1)}${pimg(nx.opp.look, 'idle0', true, 1)}</div></button>`
      : `<button class="wdg big" data-a="app" data-v="kampf"><div class="wl"><small>KÄMPFE</small><b>Kein Kampf angesetzt</b><span>${B.susp ? `Gesperrt: ${B.susp} Wochen · ` : ''}${S.offers.length} Angebot${S.offers.length === 1 ? '' : 'e'}</span><em>${S.amateur ? `Amateur ${S.am.w}-${S.am.l}` : `${C.recStr()} · ${r ? 'Rang #' + r : 'ungerankt'}`}</em></div><div class="wr">${pimg(B.look, 'idle0', false, 1)}</div></button>`;
  const ring = (v, col) => `<i class="ring" style="--v:${clamp(v, 0, 100)};--c:${col}"><b>${Math.round(v)}</b></i>`;
  const small = `<div class="wdgs">
      <button class="wdg" data-a="app" data-v="bank"><small>KONTO</small><b class="${S.money < 0 ? 'neg' : ''}">${eurK(S.money)}</b><span class="${weekly < 0 ? 'neg' : 'pos'}">${weekly > 0 ? '+' : ''}${eur(weekly)}/Wo.</span><span>Bekanntheit ${Math.round(S.fame)}</span></button>
      <button class="wdg" data-a="app" data-v="health"><small>FORM</small><div class="rings">${ring(B.energy, B.energy < 30 ? '#ff453a' : '#30d158')}${ring(B.morale, '#ffd60a')}</div><span class="${wi.over || wi.light ? 'neg' : ''}">${wi.txt}</span></button>
    </div>`;
  const fresh = C.appsUpdate();
  if (fresh.length) setTimeout(() => toast([`Neue App: ${fresh.map(appName).join(', ')}`]), 500);
  const grid = APPS.filter(([k]) => !DOCK.includes(k) && C.appOn(k)).map(([k]) => iconBtn(k, b)).join('');
  return `<div class="phone home">${statusBar()}
    <div class="hpages"><div class="hpage"><div class="hs">${fight}${small}<div class="grid g1">${grid}</div></div></div><div class="hpage p2"><div class="hs"><div class="grid g2"></div></div></div></div>
    <div class="hfoot"><div class="pager"><i class="on"></i><i></i></div><button class="exitbtn" data-a="title" aria-label="Zum Startbildschirm"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h7"/><path d="M13 4l5 1.5v13L13 20z" fill="currentColor" fill-opacity=".25"/><path d="M10 12h10M17 9l3 3-3 3"/></svg></button></div>
    <nav class="dock">${DOCK.map((k) => iconBtn(k, b)).join('')}</nav></div>`;
}
function appBody(id, fightWeek) {
  const S = C.S;
  const parts = (h) => h.split('<!--split-->');
  if (id === 'woche') return parts(homeTab(fightWeek))[0];
  if (id === 'health') return parts(homeTab(fightWeek))[1] + healthInfo();
  if (id === 'news') return parts(homeTab(fightWeek))[2];
  if (id === 'kampf') return parts(fightsTab())[0];
  if (id === 'rang') return parts(fightsTab())[1] || '<section class="card"><h2>Weltrangliste</h2><p class="mute">Als Amateur stehst du noch in keiner Profi-Rangliste.</p></section>';
  if (id === 'training') return fightWeekCard('Training und Ruhewoche sind erst danach wieder möglich.') + parts(trainTab(fightWeek))[0];
  if (id === 'ernaehrung') return parts(trainTab(fightWeek))[1];
  if (id === 'team') return teamTab();
  if (BIZ[id]) {
    bizSub = BIZ[id];
    return bizTab();
  }
  if (id === 'strasse') return fightWeekCard('Straßenkämpfe gehen erst nach dem Kampf wieder.') + rivalCallCard(fightWeek) + streetTab(fightWeek);
  if (id === 'sponsor') return sponsorApp(fightWeek);
  if (id === 'boxgram') return socialApp();
  if (id === 'nachrichten') return messengerApp();
  if (id === 'akte') return akteApp();
  if (id === 'settings') return settingsApp();
  if (id === 'hilfe') return helpApp();
  if (id === 'jobs') return fightWeekCard('Arbeiten geht erst nach dem Kampf wieder.') + jobsApp(fightWeek);
  return '';
}
function hubHTML() {
  const S = C.S;
  const fightWeek = S.next && S.next.weeks === 0;
  tab = LEGACY[tab] || tab;
  if (tab === 'home' || !APPS.some(([k]) => k === tab)) {
    tab = 'home';
    return homeScreen(fightWeek);
  }
  const ic = appIcon(tab, tab === 'woche' ? { n: S.next ? S.next.weeks : (S.week % 52) + 1 } : {});
  return `<div class="phone inapp app-${tab}">${statusBar()}
    <header class="appnav"><button class="navback" data-a="home"><svg viewBox="0 0 12 21" aria-hidden="true"><path d="M10.5 1.5 2 10.5l8.5 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Home</button><span class="navtitle">${appName(tab)}</span><img class="navic" alt="" src="${ic}"></header>
    <main class="appbody"><h1 class="ltitle">${appName(tab)}</h1>${withQH(appBody(tab, fightWeek))}</main>
    <button class="homebar" data-a="home" aria-label="Home"><i></i></button></div>`;
}
// ---------- sponsoring & contracts app ----------
function sponsorApp(fightWeek) {
  const S = C.S;
  C.readDeals();
  const ev = S.event;
  const weekly = S.sponsors.reduce((a, x) => a + x.pay, 0);
  const pending = ev && /^(sp|pr):/.test(ev.th || ev.from || '') ? `<section class="card hot"><h2>Offenes Angebot</h2>
      <p>${esc(ev.msg || ev.t)}</p><div class="row">${ev.o.map((o, i) => `<button class="btn sm ${i ? 'ghost' : ''}" data-a="evpop" data-v="${i}">${esc(o)}</button>`).join('')}</div></section>` : '';
  const bar = (left, total) => `<span class="spbar"><i style="width:${clamp((left / total) * 100, 0, 100)}%"></i></span>`;
  const cons = S.sponsors.map((x) => {
    const d = SPONSORS.find((y) => y.id === x.id);
    const q = x.quest ? C.questText(x) : '';
    return `<div class="spc"><div class="sph"><b>${esc(d.n)}</b><span class="pos">${eur(x.pay)}/Wo.</span></div>
      <small class="mute">${esc(d.cat || '')} · seit ${C.dateLabel(x.since ?? S.week).split(' · ')[0]}${d.clause ? ` · Klausel: ${d.clause === 'street' ? 'keine illegalen Kämpfe' : 'Kündigung bei K.o.-Niederlage'}` : ''}</small>
      <div class="spl">${bar(x.left, d.wk)}<small>noch ${x.left} von ${d.wk} Wo.</small></div>
      ${q ? `<p class="quest">🎯 ${esc(q)}</p>` : '<small class="mute">Keine Herausforderung aktiv</small>'}
      ${x.strikes ? `<small class="neg">${x.strikes} Verwarnung – beim zweiten Mal steigen sie aus</small>` : ''}</div>`;
  }).join('');
  const pr = S.team.promoter && PROMOTERS.find((p) => p.id === S.team.promoter.id);
  const prCard = pr ? `<div class="spc"><div class="sph"><b>${esc(pr.n)}</b><span>Promoter</span></div>
      <small class="mute">Gagen ×${pr.purse.toFixed(2)} · Bekanntheit +${pr.exp} pro Kampf</small>
      <div class="spl">${bar(S.team.promoter.left, pr.fights)}<small>noch ${S.team.promoter.left} von ${pr.fights} Kämpfen</small></div></div>` : '';
  const scout = S.next && C.scoutName(S.next) ? `<p class="small">👀 Beim nächsten Kampf sitzt <b>${esc(C.scoutName(S.next))}</b> am Ring. Ein Sieg, am besten vorzeitig, kann ein Angebot bringen.</p>` : '';
  const brands = SPONSORS.slice().sort((a, b) => a.fame - b.fame).map((x) => {
    const st = C.spAskState(x);
    const right = st.st === 'partner' ? '<span class="badge">Partner</span>'
      : st.st === 'pending' ? '<span class="badge">Anfrage läuft</span>'
      : st.st === 'ask' ? `<button class="btn sm" data-a="sp-ask" data-v="${x.id}">Anfragen</button>`
      : `<small class="mute">${esc(st.t)}</small>`;
    return `<div class="tm ${st.st === 'locked' ? 'off' : ''}"><div><b>${esc(x.n)}</b>${x.mgr ? `<small class="gold">Exklusiv über ${x.mgr.map((m) => esc(MANAGERS.find((y) => y.id === m).n)).join(' / ')}</small>` : ''}<small>${esc(x.cat || '')} · ca. ${eur(x.pay)}/Wo. · ${x.wk} Wo.${x.clause ? ' · mit Klausel' : ''}</small>${st.st === 'ask' ? `<small class="mute">Chance auf Zusage: ${st.p >= 0.66 ? 'gut' : st.p >= 0.4 ? 'mittel' : 'gering'}</small>` : ''}</div>${right}</div>`;
  }).join('');
  const mail = C.dealMail(8).map((m) => {
    const c = C.contact(m.k);
    return `<div class="spm"><b>${esc(c.n)}</b><small class="mute">${C.dateLabel(m.w).split(' · ')[0]}</small><p>${esc(m.t)}</p></div>`;
  }).join('');
  return `${pending}
  <section class="card"><div class="sptiles"><div><small>Pro Woche</small><b class="pos">${eur(weekly)}</b></div><div><small>Verträge</small><b>${S.sponsors.length + (pr ? 1 : 0)}</b></div><div><small>Bekanntheit</small><b>${Math.round(S.fame)}</b></div></div>${scout}</section>
  <section class="card"><h2>Laufende Verträge</h2>${cons || prCard ? cons + prCard : '<p class="mute">Noch keine Verträge. Frag unten selbst bei Marken an – oder überzeuge Scouts bei deinen Kämpfen.</p>'}</section>
  <section class="card"><h2>Marken anfragen</h2><p class="mute small">Eine Anfrage gleichzeitig, die Antwort kommt nächste Woche. Bekanntheit, deine letzten Kämpfe und dein Manager entscheiden. Wer abgesagt hat, kann erst nach 10 Wochen wieder gefragt werden.</p>${brands}</section>
  <section class="card"><h2>Postfach</h2>${mail || '<p class="mute">Noch keine Post.</p>'}</section>`;
}
// popups for things that cannot wait: forced loans, staff walking out, contract offers
const POP = ['mustloan', 'staffquit', 'debt', 'sponsor', 'scoutSp', 'scoutPr', 'promoter', 'showinv', 'bro4', 'bro5'];
function eventPopup() {
  const ev = C.S && C.S.event;
  if (!ev || !POP.includes(ev.id) || screen !== 'hub' || $('#modal').classList.contains('show')) return;
  const deal = /^(sp|pr):/.test(ev.th || ev.from || '') || ['sponsor', 'scoutSp', 'scoutPr', 'promoter'].includes(ev.id);
  const appId = ev.id === 'showinv' || /^bro/.test(ev.id) ? 'kampf' : deal ? 'sponsor' : ev.id === 'staffquit' ? 'team' : 'bank';
  const who = ev.from ? C.contact(ev.from).n : appName(appId);
  const title = { bro4: 'Bruderduell', bro5: 'Nach dem Kampf', showinv: 'Showkampf-Einladung', mustloan: 'Dispo ausgereizt', debt: 'Konto überzogen', staffquit: 'Kündigung', sponsor: 'Sponsoring-Angebot', scoutSp: 'Sponsoring-Angebot', scoutPr: 'Promoter-Angebot', promoter: 'Promoter-Angebot' }[ev.id];
  modal(`<div class="evpop"><div class="evh"><img alt="" src="${appIcon(appId)}"><div><small>${esc(appName(appId))}</small><b>${esc(who)}</b></div></div>
    <h2>${title}</h2><p>${esc(ev.id === 'mustloan' || ev.id === 'staffquit' || ev.id === 'debt' ? ev.t : ev.msg || ev.t)}</p>
    <div class="col">${ev.o.map((o, i) => `<button class="btn ${i ? 'ghost' : ''}" data-a="evpop" data-v="${i}">${esc(o)}</button>`).join('')}</div></div>`);
  sfx.ui('notify');
}
// ---------- jobs app ----------
function jobsApp(fightWeek) {
  const S = C.S, c = S.contract;
  const maxW = C.maxContractWeeks();
  const cur = c ? `<section class="card hot"><h2>Laufender Vertrag</h2>
      <div class="kv"><span>${esc(c.n)}</span><b>noch ${c.left} von ${c.weeks} Wo.</b></div>
      <div class="kv"><span>Lohn pro Woche</span><b>${eur(c.pay)}</b></div>
      <div class="kv"><span>Bisher verdient</span><b class="pos">${eur(c.earned)}</b></div>
      <div class="row"><button class="btn sm" data-a="jobgo" ${fightWeek || c.left > maxW ? 'disabled' : ''}>${fightWeek ? 'Kampfwoche' : c.left > maxW ? `Erst nach dem Kampf (max. ${maxW} Wo.)` : `Weiterarbeiten (${c.left} Wo.)`}</button><button class="btn sm ghost red" data-a="jobquit">Kündigen</button></div></section>` : '';
  const list = JOBS.map((J) => {
    const no = fightWeek ? 'Kampfwoche' : C.jobBlock(J);
    const btns = CONTRACTS.map(([w, , label]) => {
      const dis = no || c || w > maxW;
      return `<button class="chip" data-a="job" data-k="${J.id}" data-v="${w}" ${dis ? 'disabled' : ''}><b>${w} Wo.</b><small>${!no && c ? 'Vertrag läuft' : !no && w > maxW ? 'zu lang vorm Kampf' : eur(C.contractPay(J, w) * w)}</small></button>`;
    }).join('');
    return `<div class="job ${no ? 'off' : ''}"><div class="jh"><b>${esc(J.n)}</b><span>${eur(J.pay)}/Wo.</span></div>
      <small>${esc(J.d)}</small>
      <em>Energie −${J.en}/Wo.${J.kg ? ' · Gewicht ' + C.kgS(J.kg) + '/Wo.' : ''}${J.inj ? ' · Verletzungsrisiko' : ''}${J.stat ? ' · ' + STATS.find((x) => x[0] === J.stat)[1] + ' +' : ''}${no ? ` · <span class="neg">${esc(no)}</span>` : ''}</em>
      <div class="seg jobseg">${btns}</div></div>`;
  }).join('');
  return `${cur}<section class="card"><h2>Jobangebote</h2>${list}
    <p class="mute small">Längere Verträge zahlen mehr pro Woche (bis +20 %). Die Wochen laufen am Stück durch – in der Zeit trainierst du nicht. ${S.next ? `Dein Kampf ist in ${S.next.weeks} Wochen, länger geht kein Vertrag.` : ''} Bist du zu erschöpft, endet der Vertrag vorzeitig.</p></section>`;
}
function runContract() {
  const lines = [];
  let res = null;
  for (let i = 0; i < 9 && C.S.contract; i++) {
    res = C.workWeek();
    if (res.msg) lines.push(res.msg);
    const more = C.endWeek();
    for (const m of more) if (!lines.includes(m)) lines.push(m);
    if (res.stop || C.S.event || (C.S.next && C.S.next.weeks === 0)) break;
  }
  if (C.S.contract) lines.unshift(`${C.S.contract.n}: ${C.S.contract.weeks - C.S.contract.left} Wochen gearbeitet, ${eur(C.S.contract.earned)} verdient. Unterbrochen – in der Jobs-App weiterarbeiten.`);
  toast(lines.slice(0, 6));
  sfx.ui('cash');
  rerenderKeepScroll();
}

// ---------- help app ----------
export const STAT_INFO = {
  pow: 'Mehr Schaden pro Treffer, mehr K.o.-Gefahr für den Gegner.',
  spd: 'Schnellere Schläge (kürzeres Ausholen) und schnellere Beinarbeit.',
  sta: 'Ausdauer erholt sich schneller, auch zwischen den Runden. Müde Boxer schlagen schwächer.',
  chin: 'Weniger Kopfschaden und schwerer zu Boden zu schicken.',
  def: 'Blocks halten mehr ab, Kopf- und Körpertreffer tun weniger weh.',
  ref: 'Längeres Ausweich- und Konterfenster, du rollst mit Schlägen mit (etwas weniger Kopfschaden).',
  iq: 'Timing und Trefferwahl: mehr Blitz-Niederschläge, öfter Cuts beim Gegner, härtere Konter, die Punktrichter sehen dich etwas lieber. Gegner-KI reagiert damit schneller.',
  heart: 'Steht nach Niederschlägen leichter auf, erholt sich besser in der Ecke.',
};
const HELP = [
  ['Die Woche', 'Jede Woche hast du eine Hauptaktion: Training, Ruhe, ein Job oder Reha. Sie beendet die Woche. Zusätzlich geht eine Promo-Aktion pro Woche. Kämpfe kommen über die Kämpfe-App, Straßenkämpfe über die Straße-App.'],
  ['Kampfsteuerung', 'Stick links/rechts zum Bewegen, nach unten halten für Körpertreffer bzw. tiefe Deckung. Jab ist schnell und weit, die Gerade hart, der Haken kurz und gefährlich, der Aufwärtshaken ganz nah. Block schützt den Kopf (mit Stick unten den Körper) und kostet Deckung (blauer Balken). Ist sie leer, bricht die Deckung kurz auf – dann ausweichen statt blocken. Ausweichen: neutral pendeln, unten abtauchen, zurück ausweichen, zum Gegner hin an ihm vorbei (wer das zu oft macht, wird abgeschnitten). Rückwärts gehst du langsamer als vorwärts, mit wenig Ausdauer wirst du insgesamt langsamer, und Klammern geht nur alle paar Sekunden. Konter: nach jedem erfolgreichen Ausweichen und nach geblockten Geraden, Haken und Aufwärtshaken (nicht nach Jabs). Der Gegner braucht dann etwas länger, dein Konter kommt schneller und härter. In der Pause erklärt das ?-Symbol alles noch einmal.'],
  ['Balken im Kampf', 'Rot ist der Kopf, der gestreifte Teil ist Dauerschaden, der in diesem Kampf nicht mehr zurückkommt. Orange ist der Körper, gelb die Ausdauer. Ist der Kopf leer, gehst du zu Boden. Ist der Körper leer, droht der Leberhaken-Kollaps.'],
  ['Niederschlag & Aufstehen', 'Tippe schnell, um den Balken zu füllen. Je mehr Dauerschaden, desto weniger bringt jeder Tipp. Drei Niederschläge in einer Runde beenden den Kampf.'],
  ['Verletzungen & Ringarzt', 'Cuts und Schwellungen nehmen dir die Sicht, dann gehen Schläge daneben. Ab Cut 4,6 oder Schwellung 6 bricht der Ringarzt in der Rundenpause ab. Wird ein Cut ab 5 oder ein Auge ab etwa 5 schlimm, ruft der Ringrichter den Arzt schon während der Runde – je schlimmer, desto eher ist Schluss. Im Kampf kann die Nase, der Kiefer, die Augenhöhle oder eine Rippe brechen. Nasenbruch: Ausdauer erholt sich langsamer. Kieferbruch: dein Kinn wird schwach. Augenhöhle: du triffst schlechter. Rippe: weniger Wucht, langsamer, Körpertreffer tun mehr weh. Der Ringarzt bricht wegen eines Bruchs nur ab, wenn du zusätzlich schwer bearbeitet bist (2+ Niederschläge, Körperbalken fast leer oder viel Dauerschaden). Nach dem Kampf fallen Brüche wochenlang aus.'],
  ['Werte', Object.entries(STAT_INFO).map(([k, v]) => `${STATS.find((x) => x[0] === k)[1]}: ${v}`).join(' · ')],
  ['Stil, Auslage & Spezialschlag', 'Dein Stil bestimmt Grundwerte und Lieblingskombinationen. Normalausleger schlagen hart mit rechts, Rechtsausleger mit links. Dein Spezialschlag macht deutlich mehr Schaden. Jeder Gegner hat das auch – schau vor dem Kampf unter „Gefährlich“ nach.'],
  ['Gewicht & Ernährung', 'Beim Wiegen musst du unter dem Limit deiner Klasse sein, sonst gibt es Abzüge. Liegst du mehr als 2,5 kg darunter, wirst du schwächer. Cut senkt das Gewicht, Bulk baut Masse auf, Ausdauertraining verbrennt am meisten.'],
  ['Geld & Jobs', 'Bei den Eltern zahlst du bis 20 keine Miete. Geht das Konto ins Minus, nutzt du automatisch den Dispo (bis −2.500 €, 12 % Zinsen). Reicht der nicht, wandelt die Bank den Rest automatisch in einen Ratenkredit um – sofern sie dir Kredit gibt (Einkommen aus Profikämpfen oder Sponsoren). Sonst helfen die Eltern einmalig oder der Kredithai. Im Minus kannst du nicht trainieren. Geld verdienst du nebenbei in der Jobs-App: Verträge über 2, 4 oder 8 Wochen zahlen pro Woche mehr, laufen aber am Stück durch.'],
  ['Team & Gym', 'Trainer und Gym bestimmen, wie viel jede Einheit bringt. Der Manager bringt bessere Angebote, der Cutman stoppt Blutungen. Alle wollen einen Anteil deiner Börse.'],
  ['Rangliste & Titel', 'Siege gegen gerankte Gegner bringen dich nach oben. Die vier Verbände lassen ihre Titel regelmäßig gegen die Top 5 verteidigen. Ab den Top 5 kommen WM-Chancen.'],
  ['Rivalen & Boxgram', 'Nach knappen oder bitteren Kämpfen wird manchmal ein Gegner zum Rivalen. Er postet über dich und fordert dich auch auf der Straße heraus. Gewinnst du dort, fällt er 20 Wochen aus. Zwei Siege beenden die Fehde. Und dann ist da noch dein Bruder …'],
  ['Straße & Milieu', 'Illegale Kämpfe bringen schnelles Geld und Straßenruf, aber Razzien kosten Sperren und Sponsoren. Ab Straßenruf 20 melden sich Gangs mit Jobs und Kampfabsprachen.'],
];
// context help: a small ? on section headers opens the matching help text
const HELP_X = {
  Kampfangebote: 'Jedes Angebot zeigt Gegner, Gage, Vorbereitungszeit und Runden. Die Balken vergleichen deine Werte (rot) mit seinen (blau). Mehr Wochen heißt mehr Camp-Zeit zum Trainieren und Gewichtmachen, kurzfristige Angebote zahlen 50 % mehr. Die Gage hängt an beiden Namen: deine Bekanntheit, dein Rang und deine Bilanz, dazu Rang, Bilanz und Gürtel des Gegners. Gegen Aufbaugegner und in ungleichen Duellen zahlt das Fernsehen wenig, die ersten Profikämpfe zahlen weniger, Hype und große Hallen zahlen mehr. Abgelehnte Angebote kommen nicht wieder, einen angesetzten Kampf abzusagen kostet Bekanntheit.',
  'Promo & Sponsoren': 'Eine Promo-Aktion pro Woche, sie beendet die Woche nicht. Manche Aktionen brauchen einen angesetzten Kampf. Bekanntheit bringt Sponsoren (ab 4) und höhere Gagen.',
};
const QH = {
  'Diese Woche': 'Die Woche', Werte: 'Werte', Trainingswoche: 'Die Woche', Ernährung: 'Gewicht & Ernährung', Gewichtsklasse: 'Gewicht & Ernährung',
  Angebote: 'Kampfangebote', Angesetzt: 'Kampfangebote', Weltrangliste: 'Rangliste & Titel', Finanzen: 'Geld & Jobs', 'Kredit aufnehmen': 'Geld & Jobs',
  'Offene Kredite': 'Geld & Jobs', Jobangebote: 'Geld & Jobs', 'Laufender Vertrag': 'Geld & Jobs', Trainer: 'Team & Gym', Manager: 'Team & Gym',
  Cutman: 'Team & Gym', Promoter: 'Team & Gym', Gym: 'Team & Gym', Rivalen: 'Rivalen & Boxgram', Milieu: 'Straße & Milieu', Untergrund: 'Straße & Milieu',
  Herausforderung: 'Straße & Milieu', Zustand: 'Verletzungen & Ringarzt', 'Promo & Medien': 'Promo & Sponsoren', Sponsoren: 'Promo & Sponsoren',
};
function withQH(html) {
  return html.replace(/<h2>([^<]+)<\/h2>/g, (m, t) => (QH[t] ? `<h2>${t}<button class="qh" data-a="qh" data-v="${esc(QH[t])}" aria-label="Erklärung">?</button></h2>` : m));
}
function helpText(key) {
  if (HELP_X[key]) return HELP_X[key];
  const h = HELP.find(([t]) => t === key);
  return h ? h[1] : '';
}
function helpApp() {
  return `<section class="card"><h2>Wie funktioniert …?</h2>${HELP.map(([t, d]) => `<details class="help"><summary>${esc(t)}</summary><p>${esc(d)}</p></details>`).join('')}</section>
  <section class="card"><h2>Einführung</h2><p class="mute small">Die kurze Tour durch dein Handy noch einmal ansehen.</p><div class="row"><button class="btn sm" data-a="tour" data-v="0">Tour starten</button><button class="btn sm ghost" data-a="tutorial">Kampfsteuerung üben</button></div></section>`;
}
// ---------- onboarding tour (skippable) ----------
const TOUR = [
  [null, 'Willkommen in Ringkönig', 'Das ist dein Handy. Jede App ist ein Bereich deiner Karriere, weitere Apps kommen im Lauf der Karriere dazu. Diese Tour dauert eine halbe Minute – du kannst sie jederzeit überspringen.'],
  ['.wdg.big', 'Nächster Kampf', 'Hier siehst du immer, wann und gegen wen du boxt. In der Kampfwoche bringt dich ein Tipp direkt in den Ring.'],
  ['.dock [data-v=woche]', 'Woche', 'Hier planst du die Woche: ausruhen, jobben oder zur Reha. Jede Hauptaktion beendet die Woche.'],
  ['.dock [data-v=kampf]', 'Kämpfe', 'Angebote annehmen, Gegner prüfen, Kampf absagen. Die rote Zahl zeigt neue Angebote.'],
  ['.dock [data-v=training]', 'Training', 'Werte steigern. Training kostet Energie (der Akku oben) und klappt nur, wenn dein Konto nicht im Minus ist.'],
  ['.dock [data-v=nachrichten]', 'Nachrichten', 'Hier schreiben dir Trainer, Manager, Familie, Sponsoren und dein Bro. Was früher ein Pop-up war, kommt jetzt als Nachricht – antworte direkt im Chat.'],
  ['.grid [data-v=boxgram]', 'Boxgram', 'Fans, Gegner, Rivalen – und dein Bruder posten hier. Lies mit, hier fangen Geschichten an.'],
  ['.grid [data-v=hilfe]', 'Hilfe', 'Hier wird alles erklärt: Steuerung, Balken, Verletzungen, Werte, Geld. Die Tour kannst du dort neu starten.'],
  [null, 'Bereit?', 'Willst du die Kampfsteuerung kurz im Gym üben? Das geht auch später über die Hilfe-App.'],
];
let tourStep = -1;
function showTour() {
  document.querySelectorAll('.tour-hl').forEach((e) => e.classList.remove('tour-hl'));
  let ov = $('#tour');
  if (tourStep < 0 || tourStep >= TOUR.length || screen !== 'hub' || tab !== 'home') {
    if (ov) ov.remove();
    return;
  }
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'tour';
    document.body.appendChild(ov);
    ov.addEventListener('click', onClick);
  }
  const [sel, t, d] = TOUR[tourStep];
  const el = sel && ui().querySelector(sel);
  if (el) el.classList.add('tour-hl');
  const r = el ? el.getBoundingClientRect() : null;
  const below = r && r.top < window.innerHeight * 0.5;
  const last = tourStep === TOUR.length - 1;
  ov.className = el ? 'spot' : 'dim';
  ov.innerHTML = `<div class="tbub ${below ? 'below' : 'above'}" style="${r ? (below ? `top:${r.bottom + 14}px` : `bottom:${window.innerHeight - r.top + 14}px`) : 'top:30%'}">
    <small>${tourStep + 1} / ${TOUR.length}</small><b>${esc(t)}</b><p>${esc(d)}</p>
    <div class="row">${last ? '<button class="btn sm" data-a="tutorial">Kampf üben</button><button class="btn sm ghost" data-a="tour-end">Später</button>' : '<button class="btn sm" data-a="tour-next">Weiter</button><button class="btn sm ghost" data-a="tour-end">Überspringen</button>'}</div></div>`;
}
function endTour() {
  tourStep = -1;
  app.settings.tourDone = true;
  app.saveSettings();
  showTour();
}
function healthInfo() {
  return `<section class="card"><h2>Gesundheit verstehen</h2>
    <p class="small">Jeder harte Kopftreffer senkt im Kampf deine maximale Kopf-Energie – du erholst dich nie ganz. Haken und Aufwärtshaken drehen den Kopf und sind daher die gefährlichsten K.o.-Schläge; Konter in einen Schlag hinein wirken stärker. Leberhaken lösen verzögert einen Kollaps aus, gegen den man kaum ankommt.</p>
    <p class="small">Nach K.o. folgt eine Sperre von etwa 60 Tagen, nach T.K.o. 30 Tagen. Hirnschäden schwächen im Kampf Kinn, Reflexe und Schnelligkeit und beenden ab 95 % die Laufbahn. Etwa ein Drittel jeder Verletzung bleibt dauerhaft. Den Rest bauen kampffreie Wochen langsam ab, eine Neuro-Reha schneller. Im echten Boxen sind wiederholte Kopftreffer ein reales Risiko (CTE).</p></section>`;
}
function rivalCallCard(fightWeek) {
  const S = C.S, rc = S.rivalCall;
  if (!rc) return '';
  const o = rc.opp;
  const no = fightWeek ? 'Kampfwoche' : S.money < rc.stake ? 'Zu wenig Geld' : S.boxer.energy < 25 ? 'Zu erschöpft' : null;
  return `<section class="card dark hot"><h2>Herausforderung</h2>
    <article class="offer street"><div class="ohead"><span class="kind k-street">${esc(rc.loc)}</span><span class="mute">bis ${C.dateLabel(rc.until)}</span></div>
      <div class="obody"><div class="oimg">${pimg(o.look, 'idle0', true, 1)}</div>
        <div class="oinfo"><b>${esc(o.name)}</b><small>Dein Rivale · ${rankTag(C.rankOf(S.pool.find((p) => p.id === rc.rival) || o))}</small><small>Stärke ${C.oppOverall(o)} (du: ${C.myOverall()})</small><small class="gold">Gewinnst du, fällt er 20 Wochen aus.</small></div>
        <div class="omoney"><b>${eur(rc.stake)}</b><small>Einsatz</small></div></div>
      ${rc.threat ? `<p class="warnline">⚠ ${esc({ rumor: 'Kneifst du, geht das Video viral: Bekanntheit sinkt.', rob: 'Kneifst du, wird bei dir eingebrochen.', asset: 'Kneifst du, wird dein Geschäft verwüstet.' }[rc.threat])}</p>` : ''}
      <div class="row"><button class="btn sm red" data-a="rivalfight" ${no ? 'disabled' : ''}>${no || 'Antreten'}</button></div></article></section>`;
}
// ---------- messenger ----------
let chatKey = null;
function avatar(k, big = false) {
  const c = C.contact(k);
  if (k === 'bruder' && C.brother()) return `<i class="av ${big ? 'big' : ''}"><img alt="" src="${pimg(C.brother().look, 'idle0', false, 1)}"></i>`;
  return `<i class="av ${big ? 'big' : ''}" style="background:${c.col}">${esc(c.ini)}</i>`;
}
function messengerApp() {
  const D = C.chatData(), ev = C.S.event;
  if (chatKey && D.th[chatKey]) {
    const c = C.contact(chatKey);
    let lastW = null;
    const msgs = D.th[chatKey].map((m) => {
      const day = m.w !== lastW ? `<div class="cday">${C.dateLabel(m.w)}</div>` : '';
      lastW = m.w;
      if (m.sys) return day + `<div class="csys">${esc(m.t)}</div>`;
      return day + `<div class="cb ${m.me ? 'me' : ''}">${esc(m.t)}</div>`;
    }).join('');
    const pending = ev && ev.posted && ev.th === chatKey;
    const replies = pending ? `<div class="creply">${ev.o.map((o, i) => `<button class="crb" data-a="event" data-v="${i}">${esc(o)}</button>`).join('')}</div>` : '';
    return `<section class="chat"><div class="chead"><button class="cback" data-a="chat" data-v="">‹ Chats</button>${avatar(chatKey, true)}<div><b>${esc(c.n)}</b><small>${esc(c.sub || '')}</small></div></div>
      <div class="clog">${msgs}</div>${replies}</section>`;
  }
  chatKey = null;
  const list = D.order.filter((k) => D.th[k] && D.th[k].length && !C.isDealKey(k)).map((k) => {
    const c = C.contact(k), th = D.th[k], last = th[th.length - 1], un = D.unread[k] || 0;
    const wait = ev && ev.posted && ev.th === k;
    return `<button class="crow" data-a="chat" data-v="${esc(k)}">${avatar(k)}<div class="cmid"><b>${esc(c.n)}</b><span>${last.me ? 'Du: ' : ''}${esc(last.t)}</span></div><div class="cr"><small>${C.dateLabel(last.w).split(' · ')[0]}</small>${wait ? '<em class="cwait">Antwort</em>' : un ? `<em>${un}</em>` : ''}</div></button>`;
  }).join('');
  return `${relCard()}<section class="card chats">${list || '<p class="mute">Noch keine Nachrichten.</p>'}</section>`;
}
function gymStatus() {
  const S = C.S;
  if (S.gym === 'none') return '<p class="warnline">Kein Gym: Du trainierst im Park und im Keller, Training wirkt nur ×0,6. Nach deinem nächsten Kampf nimmt dich ein Gym wieder auf.</p>';
  const idle = S.week - Math.max(S.lastFight ?? -999, S.gymSince ?? 0);
  return idle >= 10 && !S.next ? `<p class="warnline">${idle} Wochen ohne Kampf. Ab 18 Wochen fliegst du aus dem Gym – nimm einen Kampf an.</p>` : '';
}
function coachRel() {
  const S = C.S;
  if (S.team.trainer === 'none') return '<p class="warnline">Du hast keinen Trainer. Training wirkt nur ×0,75 und in der Ecke steht niemand mit Plan. Verpflichte einen neuen.</p>';
  const r = C.relList().find((x) => x.k === 'coach');
  if (!r) return '';
  const col = r.v >= 60 ? '#30d158' : r.v >= 35 ? '#ffd60a' : '#ff453a';
  return `<div class="relr"><b>Verhältnis</b><span class="relbar"><i style="width:${r.v}%;background:${col}"></i></span><small style="color:${col}">${C.relMood(r.v)}</small></div><p class="mute small">Er will dich regelmäßig im Gym sehen. Wochen ohne Training, Straßenkämpfe und Doping kosten Vertrauen.</p>`;
}
// how the people around you feel about you: answering, showing up and training keeps it up
function relCard() {
  if (!C.S) return '';
  const col = (v) => (v >= 60 ? '#30d158' : v >= 35 ? '#ffd60a' : '#ff453a');
  const rows = C.relList().map((r) => `<div class="relr"><b>${esc(r.n)}</b><span class="relbar"><i style="width:${r.v}%;background:${col(r.v)}"></i></span><small style="color:${col(r.v)}">${C.relMood(r.v)}</small></div>`).join('');
  return `<section class="card"><h2>Beziehungen</h2>${rows}<p class="mute small">Antworten, hingehen und trainieren hält sie gut. Wer ignoriert wird, drückt auf die Moral – ein Trainer kann hinschmeißen, die Eltern können dich rauswerfen.</p></section>`;
}
function scrollChat() {
  const l = ui().querySelector('.appbody');
  if (chatKey && l) l.scrollTop = l.scrollHeight;
}
function openChat(k) {
  chatKey = k;
  C.readThread(k);
  $('#toast').classList.remove('show');
  openApp('nachrichten');
  setTimeout(scrollChat, 60);
}
function msgRows(f) {
  const rows = f.slice(-2).map((m) => {
    const c = C.contact(m.key);
    return `<div class="tmsg" data-chat="${esc(m.key)}">${avatar(m.key)}<div><b>${esc(c.n)}</b><span>${esc(m.t)}</span></div></div>`;
  }).join('');
  return rows + (f.length > 2 ? `<p class="tmore">+${f.length - 2} weitere Nachrichten</p>` : '');
}
function flushFresh() {
  if (!C.S || screen !== 'hub') return;
  const all = C.takeFresh();
  if (!all.length) return;
  const deal = all.filter((m) => C.isDealKey(m.key)), f = all.filter((m) => !C.isDealKey(m.key));
  if (deal.length) setTimeout(() => toast([], deal, 'sponsor'), f.length ? 3800 : 0);
  if (!f.length) return;
  const t = $('#toast');
  if (t.classList.contains('show')) {
    t.insertAdjacentHTML('beforeend', msgRows(f));
    clearTimeout(toast.h);
    toast.h = setTimeout(() => t.classList.remove('show'), 5000);
  } else toast([], f);
}
function socialApp() {
  const S = C.S, B = S.boxer;
  const followers = Math.round(80 + Math.pow(S.fame, 2.3) * 45 + S.hype * 30);
  const riv = S.rivals.map((id) => S.pool.find((p) => p.id === id)).filter(Boolean);
  const rivCards = riv.map((p) => `<div class="rvc ${p.bro ? 'bro' : ''}">${pimg(p.look, 'idle0', true, 1)}<b>${esc(p.name.split(' ')[0])}</b><small>${p.bro ? 'Bruder' : 'Rivale'} · #${C.rankOf(p) || '–'}</small>${p.inj ? `<small class="neg">verletzt ${p.inj} Wo.</small>` : ''}</div>`).join('');
  const ago = (w) => (S.week - w <= 0 ? 'diese Woche' : `vor ${S.week - w} Wo.`);
  const av = (p) => {
    const col = { bro: '#f2c230', rival: '#ff453a', news: '#0a84ff', pro: '#bf5af2', me: '#30d158', fan: '#8e8e93' }[p.k] || '#8e8e93';
    return `<i class="pav" style="--c:${col}">${esc((p.from.replace('@', '')[0] || '?').toUpperCase())}</i>`;
  };
  const feed = (S.feed || []).map((p) => `<article class="post k-${p.k}">${av(p)}<div><header><b>${esc(p.from)}</b>${p.k === 'news' ? '<span class="vf">✓</span>' : ''}<small>${esc(p.h || '')} · ${ago(p.w)}</small></header><p>${esc(p.t)}</p><footer>♥ ${fmtCount(p.likes)}${p.k === 'bro' ? ' <span class="tagb">Bruder</span>' : p.k === 'rival' ? ' <span class="tagr">Rivale</span>' : ''}</footer></div></article>`).join('');
  return `<section class="card prof"><div class="pfa">${pimg(B.look, 'idle0', false, 1)}</div><div><b>${esc(B.name)}</b><small>${esc(C.myHandle())}</small></div>
      <div class="pst"><b>${fmtCount(followers)}</b><small>Follower</small></div><div class="pst"><b>${(S.feed || []).filter((p) => p.k === 'me').length}</b><small>Posts</small></div></section>
    ${riv.length ? `<section class="card"><h2>Rivalen</h2><div class="rvrow">${rivCards}</div><p class="mute small">Rivalen posten über dich und fordern dich manchmal auf der Straße heraus. Zwei Siege gegen einen Rivalen beenden die Fehde.</p></section>` : ''}
    <section class="card feed">${feed || '<p class="mute">Noch nichts los. Werde bekannter.</p>'}</section>`;
}
function akteApp() {
  const S = C.S;
  const hist = S.history.slice(0, 40).map((h) => `<li class="${h.res === 'S' ? 'good' : h.res === 'N' ? 'bad' : ''}"><i>${h.res}</i><b>${esc(h.opp)}</b><span>${h.method}${['KO', 'TKO'].includes(h.method) ? ' R' + h.round : ''}${h.am ? ' · Amateur' : ''}</span><em>${h.net ? eurK(h.net) : ''}</em></li>`).join('');
  const st = C.S.story;
  const bro = C.brother();
  return `<section class="card"><h2>Bilanz</h2>
      <div class="kv"><span>Profi</span><b>${C.recStr()} (${S.rec.ko || 0} K.o.)</b></div>
      <div class="kv"><span>Amateur</span><b>${S.am.w}-${S.am.l}</b></div>
      <div class="kv"><span>Kampfeinnahmen netto</span><b>${eur(S.earnings)}</b></div>
      <div class="kv"><span>Gürtel</span><b>${C.myBelts().map((o) => o.id).join(', ') || '–'}</b></div></section>
    ${bro ? `<section class="card"><h2>Familie</h2><p class="small">${esc(bro.name)} „${esc(bro.nick)}“, dein großer Bruder · ${rankTag(C.rankOf(bro))} · ${bro.w}-${bro.l}.</p><p class="mute small">${st.stage >= 5 ? (st.reconciled ? 'Ihr habt euch versöhnt.' : 'Du hast ihn geschlagen.') : st.stage >= 4 ? 'Das Bruderduell steht im Raum.' : 'Er hat vergessen, wo er herkommt. Du nicht.'}</p></section>` : ''}
    <section class="card"><h2>Kampfhistorie</h2>${hist ? `<ul class="hist">${hist}</ul>` : '<p class="mute">Noch keine Kämpfe.</p>'}</section>
    ${eggCard()}`;
}
// collected boxing-history curiosities: only shown once the first one turned up
function eggCard() {
  const E = C.eggStats();
  if (!E.found.length) return '';
  return `<section class="card"><h2>Kuriositäten</h2><p class="mute small">${E.found.length} von ${E.total} entdeckt. Manche passieren erst nach Jahren – und nicht in jeder Karriere.</p>
    <ul class="eggs">${E.found.map((f) => `<li><i>★</i><b>${esc(f.n)}</b><span>${C.dateLabel(f.w)}</span></li>`).join('')}${'<li class="q"><i>?</i><b>???</b></li>'.repeat(Math.min(3, E.total - E.found.length))}</ul></section>`;
}
function settingsApp() {
  return `${settingsCard()}
  <section class="card"><h2>Spielstand</h2>
    <p class="mute small">Wird automatisch in diesem Browser gespeichert. Für ein anderes Gerät: Code kopieren und dort einfügen.</p>
    <div class="row"><button class="btn sm ghost" data-a="export">Code kopieren</button><button class="btn sm ghost" data-a="import">Code einfügen</button></div>
    <textarea id="savecode" rows="3" placeholder="Spielstand-Code"></textarea>
  </section>
  <section class="card"><h2>Karriere</h2><div class="row"><button class="btn sm ghost" data-a="retire">Karriere beenden</button><button class="btn sm ghost" data-a="title">Hauptmenü</button></div></section>
  <section class="card"><h2>Credits</h2><p class="mute small">Sounds unter CC0 (gemeinfrei): Publikum, Jubel und Buhrufe von Freesound-Nutzern stomachache, FoolBoyMedia, NeoSpica, FOSSarts und RadioCounseling; Schlag- und Button-Sounds sowie die Zählstimme von Kenney (kenney.nl). Ringsprecher-Ansagen: synthetisiert mit der Piper-Stimme „norman“ (trainiert auf gemeinfreien LibriVox-Aufnahmen). Musik, Grafik und alle übrigen Sounds werden im Spiel erzeugt.</p></section>`;
}

function vsCard(nx, big = false) {
  const S = C.S, B = S.boxer, o = nx.opp;
  const orank = C.rankOf(o);
  const ob = o.id ? C.beltsOf(o) : [];
  return `
  <div class="vs ${big ? 'big' : ''}">
    <div class="vs-a">${pimg(B.look, 'idle0', false, big ? 3 : 2)}<b>${esc(B.name)}</b><small>${S.amateur ? S.am.w + '-' + S.am.l : C.recStr()} · Stärke ${C.myOverall()}</small></div>
    <div class="vs-mid"><span>VS</span><small>${C.KIND[nx.kind]}${nx.org ? ' · ' + nx.org : ''}</small></div>
    <div class="vs-b">${pimg(o.look, 'idle0', true, big ? 3 : 2)}<b>${esc(o.name)}</b><small>${o.w}-${o.l}${o.d ? '-' + o.d : ''} · Stärke ${C.oppOverall(o)} · ${rankTag(orank)}${ob.length ? ' · ' + ob.map((x) => x.id).join('/') : ''}</small></div>
  </div>`;
}

function weightHint() {
  const m = C.underweightMalus();
  if (m.u > 0) return `<p class="warnline">Untergewicht: Im Kampf Schlagkraft −${m.pow}, Kinn −${m.chin}, Ausdauer −${m.sta}, Herz −${m.heart}. Außerdem weniger Energie. Stell auf „Halten“ oder „Bulk“.</p>`;
  const f = C.weightForecast();
  if (!f) return '';
  const d = C.diet();
  const kg = (v) => Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (f.ok) return `<p class="mute small">Prognose zum Wiegen in ${f.weeks} Wo. mit „${d.n}“: ${f.est <= 0 ? kg(f.est) + ' kg unter' : 'genau am'} Limit – passt.</p>`;
  return `<p class="warnline">Prognose zum Wiegen in ${f.weeks} Wo. mit „${d.n}“: ${kg(f.est)} kg zu schwer. Stell auf Cut (−0,6 kg/Wo.) oder mach Ausdauertraining (−0,9 kg).</p>`;
}
function statusBlock() {
  const B = C.S.boxer;
  const inj = B.injuries;
  const wi = C.weightInfo();
  return `
  <section class="card">
    <h2>Zustand</h2>
    <div class="meters">
      <div><span>Energie</span>${bar(B.energy, 100, B.energy < 35 ? 'red' : 'green')}<b>${Math.round(B.energy)}</b></div>
      <div><span>Moral</span>${bar(B.morale, 100, 'gold')}<b>${Math.round(B.morale)}</b></div>
      <div><span>Hirnschäden</span><span class="bar red brainbar"><i style="width:${clamp(B.brain, 0, 100)}%"></i><u style="width:${clamp(B.brainPerm || 0, 0, 100)}%"></u></span><b>${Math.round(B.brain)} %</b></div>
      ${B.brain >= 1 ? `<div><span></span><em class="brainfx">davon ${Math.round(B.brainPerm || 0)} % dauerhaft · im Kampf: Kinn −${Math.round(C.brainEffects().chin)}, Reflexe −${Math.round(C.brainEffects().ref)}, Schnelligkeit −${Math.round(C.brainEffects().spd)}</em></div>` : ''}
      <div><span>Stil</span><em><b>${STYLES[B.style].n}</b> <small>· ${STANCES[B.stance].n} · Spezialschlag: ${B.sig.map((k) => sigName(k, B.stance)).join(', ')}</small></em></div>
      <div><span>Gewicht</span><em class="wt ${wi.over || wi.light ? 'neg' : 'pos'}"><b>${wi.txt}</b> <small>${wi.limit ? 'Limit' : ''} · ${wi.sub} · Ernährung: ${C.diet().n} (${C.kgS(C.diet().kg)}/Wo.)</small></em></div>
    </div>
    ${weightHint()}
    ${inj.length ? `<ul class="inj">${inj.map((i) => `<li><b>${esc(i.n)}</b> – noch ${i.wk} Wo.</li>`).join('')}</ul>` : '<p class="mute">Keine Verletzungen.</p>'}
    ${B.susp > 0 ? `<p class="warnline">Gesperrt: noch ${B.susp} Wochen ${B.ban > 0 ? '(Dopingsperre)' : '(medizinische Sperre)'}</p>` : ''}
    ${B.doping > 0 ? '<p class="warnline">„Vitamine“ im Blut – Testrisiko bei jedem Kampf.</p>' : ''}
    ${C.S.money < -C.DISPO ? `<p class="warnline">Dispo überzogen (${eur(C.S.money)}). Ohne Kredit sinkt die Moral jede Woche, nach 4 Wochen Schufa.</p>` : C.S.money < 0 ? `<p class="mute small">Im Dispo: ${eur(-C.S.money)} von ${eur(C.DISPO)} genutzt.</p>` : ''}
    <p class="mute small">Wohnen: ${esc(C.home().n)}${C.home().rent ? ` (${eur(C.home().rent)}/Monat)` : ''}${C.S.loans.length ? ` · ${C.S.loans.length} Kredit(e), ${eur(C.S.loans.reduce((x, l) => x + l.pay, 0))}/Woche` : ''}</p>
  </section>`;
}

// separate row under the week's actions, like a settings link
function monthAct() {
  const r = C.lastMonthReport();
  return `<section class="card mrow">${r
    ? `<button class="mlink" data-a="month"><span>${r.seen ? '' : '<i class="newdot"></i>'}Monatsbilanz</span><small>Monat ${r.m}</small><b>›</b></button>`
    : `<div class="mlink off"><span>Monatsbilanz</span><small>kommt nach 4 Wochen</small></div>`}</section>`;
}
function weekActions(fightWeek) {
  if (fightWeek) return '';
  return `
  <section class="card">
    <h2>Diese Woche</h2>
    <p class="mute">Eine Hauptaktion beendet die Woche. Zusätzlich ist eine Promo-Aktion pro Woche möglich (Business).</p>
    <div class="acts">
      <button class="act" data-a="app" data-v="training"><b>Trainieren</b><small>${C.S.boxer.energy < 14 ? 'Zu erschöpft – erst ausruhen' : 'Werte steigern'}</small></button>
      <button class="act" data-a="rest"><b>Ruhewoche</b><small>Energie +45, Heilung</small><em>Gewicht ${C.kgS(C.WKG.rest)}</em></button>
      <button class="act" data-a="app" data-v="jobs"><b>Jobs</b><small>${C.S.contract ? `Vertrag läuft: noch ${C.S.contract.left} Wo.` : 'Nebenjobs, auch für mehrere Wochen'}</small><em>Zur Jobs-App ›</em></button>
      <button class="act" data-a="reha" ${C.S.boxer.brain - (C.S.boxer.brainPerm || 0) < 0.3 ? 'disabled' : ''}><b>Neuro-Reha</b>${C.S.boxer.brain - (C.S.boxer.brainPerm || 0) < 0.3 ? '<small class="why">Gerade nichts zu behandeln</small>' : ''}<small>Hirnschäden bis −2,5 %, Energie +25 · ${eur(C.REHA_COST)}</small><em>Gewicht ${C.kgS(C.WKG.rest)}</em></button>
      ${C.appOn('strasse') ? '<button class="act" data-a="app" data-v="strasse"><b>Straße</b><small>Illegale Kämpfe</small></button>' : ''}
    </div>
  </section>
  ${monthAct()}`;
}

function homeTab(fightWeek) {
  const S = C.S;
  let top = '';
  if (S.forced) {
    top = `<section class="card hot"><h2>Karriereende</h2><p>${esc(S.forced)}</p><button class="btn" data-a="retire">Zur Bilanz</button></section>`;
  } else if (S.next) {
    const nx = S.next;
    top = `<section class="card poster">${vsCard(nx)}
      <div class="pinfo"><span>${esc(nx.venue.n)}</span><span>${nx.rounds} Runden</span><span>${S.amateur ? 'Amateur' : 'Gage ' + eurK(nx.purse * (1 + (nx.bonus || 0)))}</span>${nx.ppv ? `<span>PPV ~${eurK(nx.ppv)}</span>` : ''}<span>Hype ${Math.round(S.hype)}</span></div>
      ${fightWeek ? `<button class="btn big pulse" data-a="prefight">Kampfwoche – zum Ring</button>` : `<p class="count-w">Noch <b>${nx.weeks}</b> ${nx.weeks === 1 ? 'Woche' : 'Wochen'} Camp</p>`}
    </section>`;
  } else {
    top = `<section class="card"><h2>Kein Kampf angesetzt</h2><p class="mute">${S.boxer.susp ? `Medizinische Sperre: ${S.boxer.susp} Wochen. ` : ''}${S.offers.length} Angebot(e) liegen vor.</p><button class="btn" data-a="app" data-v="kampf">Angebote ansehen</button></section>`;
  }
  const logs = S.log.slice(0, 40).map((l) => {
    const o = C.outletFor(l);
    const h = o.f === 'tab' ? l.t.replace(/[.!]?$/, '!') : l.t;
    return `<article class="np np-${o.f}${l.egg ? ' np-egg' : ''}" style="--oc:${o.c}"><header><b>${esc(o.n)}</b><small>${esc(o.tag)}</small><time>${C.dateLabel(l.w)}</time></header>${l.egg ? '<i class="kurios">Kurios</i>' : ''}<p>${esc(h)}</p></article>`;
  }).join('');
  return `${top}${weekActions(fightWeek)}<!--split-->${statusBlock()}<!--split--><section class="card"><h2>Schlagzeilen</h2><div class="npl">${logs}</div></section>`;
}

// energy as a phone-style battery in the free grid cell next to the rest week
function batteryTile(e) {
  const v = Math.round(clamp(e, 0, 100));
  const col = v < 25 ? '#ff453a' : v < 45 ? '#ffd60a' : '#30d158';
  return `<div class="batt" aria-label="Energie ${v} von 100"><div class="bshell"><i style="width:${v}%;background:${col}"></i><b>${v}</b></div><small>Energie${v < 25 ? ' · Verletzungsgefahr' : v < 45 ? ' · weniger Effekt' : ''}</small></div>`;
}
// ---- fight archive: every bout, tap for the numbers ----
let archAll = false;
const KINDNAME = { amateur: 'Amateur', street: 'Straße', club: 'Milieu', title: 'WM-Kampf', unify: 'Vereinigung', defense: 'Titelverteidigung', brother: 'Bruderduell', rematch: 'Rückkampf' };
function archiveCard() {
  const A = C.archive();
  if (!A.length) return '<section class="card"><h2>Archiv</h2><p class="mute">Hier landen alle gelaufenen Kämpfe mit Statistik.</p></section>';
  const L = archAll ? A : A.slice(0, 12);
  const rows = L.map((h) => `<button class="arow ${h.res === 'S' ? 'good' : h.res === 'N' ? 'bad' : ''}" data-a="arch" data-v="${esc(h.id)}"><i>${h.res}</i><div><b>${esc(h.opp)}${h.nick ? ` <small>„${esc(h.nick)}“</small>` : ''}</b><span>${esc(h.method)}${['KO', 'TKO'].includes(h.method) ? ' · R' + h.round : ''} · ${KINDNAME[h.kind] || (h.am ? 'Amateur' : 'Profi')} · ${C.dateLabel(h.w)}</span></div><em class="${h.net < 0 ? 'neg' : ''}">${h.net ? (h.net < 0 ? '−' : '') + eurK(Math.abs(h.net)) : ''}</em></button>`).join('');
  const sum = A.reduce((s, h) => (h.res === 'S' ? s.w++ : h.res === 'N' ? s.l++ : s.d++, s), { w: 0, l: 0, d: 0 });
  return `<section class="card"><h2>Archiv</h2><p class="mute small">${A.length} Kämpfe · ${sum.w} Siege, ${sum.l} Niederlagen${sum.d ? ', ' + sum.d + ' Unentschieden' : ''}. Antippen für Details.</p><div class="alist">${rows}</div>
    ${A.length > 12 ? `<button class="btn sm ghost" data-a="archall">${archAll ? 'Weniger anzeigen' : `Alle ${A.length} anzeigen`}</button>` : ''}</section>`;
}
function showArch(id) {
  const h = C.archive().find((x) => String(x.id) === String(id));
  if (!h) return;
  const kv = (k, v, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
  const resT = h.res === 'S' ? 'Sieg' : h.res === 'N' ? 'Niederlage' : h.res === 'NC' ? 'No Contest' : 'Unentschieden';
  let st = '';
  if (h.st && h.st.a && h.st.b) {
    const a = h.st.a, b = h.st.b, pct = (x, y) => (y ? Math.round((x / y) * 100) + ' %' : '–');
    const row = (t, va, vb, na, nb) => `<div class="rrow"><b class="${na > nb ? 'up' : ''}">${va}</b><span>${t}</span><b class="${nb > na ? 'up' : ''}">${vb}</b></div>`;
    st = `<div class="rtab lst"><div class="rrow hd"><b>Du</b><span>Statistik</span><b>Gegner</b></div>
      ${row('Treffer', `${a.landed}/${a.thrown}`, `${b.landed}/${b.thrown}`, a.landed, b.landed)}
      ${row('Quote', pct(a.landed, a.thrown), pct(b.landed, b.thrown), a.landed / (a.thrown || 1), b.landed / (b.thrown || 1))}
      ${row('Kraftschläge', `${a.pLanded}/${a.pThrown}`, `${b.pLanded}/${b.pThrown}`, a.pLanded, b.pLanded)}
      ${row('Körpertreffer', a.body, b.body, a.body, b.body)}
      ${row('Niederschläge', h.kd ? h.kd[1] : a.kd, h.kd ? h.kd[0] : b.kd, h.kd ? h.kd[1] : a.kd, h.kd ? h.kd[0] : b.kd)}
      ${row('Ausgewichen', a.dodges, b.dodges, a.dodges, b.dodges)}
      ${row('Geblockt', a.blocks, b.blocks, a.blocks, b.blocks)}</div>`;
  } else st = '<p class="mute small">Für diesen Kampf gibt es keine Detailstatistik.</p>';
  const cards = h.cards && h.cards.length && !h.street ? kv('Punktzettel', h.cards.map((c) => `${c[0]}:${c[1]}`).join(' · ')) : '';
  modal(`<h2>${resT} gegen ${esc(h.opp)}</h2>
    ${kv('Datum', C.dateLabel(h.w))}
    ${kv('Art', (KINDNAME[h.kind] || (h.am ? 'Amateur' : 'Profi')) + (h.org ? ' · ' + h.org : ''))}
    ${h.venue ? kv('Ort', esc(h.venue)) : ''}
    ${h.oppRec ? kv('Gegner', esc(h.oppRec)) : ''}
    ${kv('Ergebnis', `${esc({ UD: 'Einstimmig nach Punkten', SD: 'Geteilte Punktentscheidung', MD: 'Mehrheitlich nach Punkten', KO: 'K.o.', TKO: 'Technischer K.o.', DQ: 'Disqualifikation' }[h.method] || h.method)}${['KO', 'TKO'].includes(h.method) ? ` · Runde ${h.round}${h.time != null ? ` (${Math.floor(h.time / 60)}:${String(Math.round(h.time % 60)).padStart(2, '0')})` : ''}` : h.rounds ? ` · ${h.rounds} Runden` : ''}`, h.res === 'S' ? 'pos' : h.res === 'N' ? 'neg' : '')}
    ${h.note ? kv('Anmerkung', esc(h.note)) : ''}
    ${cards}
    ${h.net ? kv(h.street ? 'Einsatz' : 'Netto', (h.net < 0 ? '−' : '+') + eur(Math.abs(h.net)), h.net < 0 ? 'neg' : 'pos') : ''}
    ${st}
    ${h.inj && h.inj.length ? `<p class="small"><b>Verletzungen:</b> ${h.inj.map(esc).join(', ')}</p>` : ''}
    <div class="row"><button class="btn" data-a="closemodal">Schließen</button></div>`);
}
// one rank format everywhere: "#12" or "Ohne Rang"
const rankTag = (r) => (r ? '#' + r : 'Ohne Rang');
// you vs him: overall plus the stats that decide most fights
function cmpBars(op) {
  const B = C.S.boxer;
  const rows = [['Gesamt', C.myOverall(), C.oppOverall(op)], ...['pow', 'spd', 'chin', 'sta', 'def'].map((k) => [STATS.find((x) => x[0] === k)[1], Math.round(B.stats[k]), Math.round(op.stats[k])])];
  return `<div class="cmp"><div class="cmph"><span>Du</span><span></span><span>Er</span></div>${rows.map(([n, a, b]) => `<div class="cmpr ${n === 'Gesamt' ? 'tot' : ''}"><b class="${a > b + 2 ? 'pos' : ''}">${a}</b><span class="cmb l"><i style="width:${clamp(((a - 10) / 75) * 100, 4, 100)}%"></i></span><em>${n}</em><span class="cmb r"><i style="width:${clamp(((b - 10) / 75) * 100, 4, 100)}%"></i></span><b class="${b > a + 2 ? 'neg' : ''}">${b}</b></div>`).join('')}</div>`;
}
// why an offer pays what it pays (a few short reasons, best first)
function purseWhy(o) {
  if (o.kind === 'show') return `<small class="gold">${esc(o.host || 'Showkampf')} · zählt nicht für Bilanz und Rangliste</small>`;
  const P = C.purseParts(o.opp, o.rounds, o.kind, o.short, o.venue);
  const up = [], down = [];
  if (P.opp >= 55) up.push('großer Name');
  else if (P.opp < 15) down.push(o.opp.journey ? 'Gegner zieht kaum' : 'unbekannter Gegner');
  if (P.comp < 0.85) down.push('ungleiches Duell');
  if (P.exp < 1) down.push('Profi-Neuling');
  if (P.hype >= 1.1) up.push(`Hype +${Math.round((P.hype - 1) * 100)} %`);
  if (P.tier > 1) up.push('Stadion');
  else if (P.tier < 1) down.push('kleine Halle');
  if (!up.length && !down.length) return '';
  return `<small class="pwhy">Gage: ${[...up.map((t) => `<span class="pos">${t}</span>`), ...down.map((t) => `<span class="neg">${t}</span>`)].join(' · ')}</small>`;
}
// the fights that move you up come first
const OFFER_RANK = { unify: 0, title: 1, stepup: 2, defense: 3, show: 4, showcase: 4, brother: 5, rematch: 6, regular: 7, tuneup: 8, amateur: 9 };
const offerOrder = (l) => l.slice().sort((a, b) => (OFFER_RANK[a.kind] ?? 7) - (OFFER_RANK[b.kind] ?? 7) || b.opp.rating - a.opp.rating);
function offerCard(o) {
  const op = o.opp;
  const rk = C.rankOf(op);
  const diff = C.oppOverall(op) - C.myOverall();
  const tag = diff > 6 ? 'Favorit: Gegner' : diff < -6 ? 'Du bist Favorit' : 'Ausgeglichen';
  const blocked = C.S.boxer.susp > o.weeks;
  return `
  <article class="offer">
    <div class="ohead"><span class="kind k-${o.kind}">${C.KIND[o.kind]}${o.org ? ' · ' + o.org : ''}${o.short ? ' · kurzfristig' : ''}</span><span class="mute">${o.weeks} Wo. · ${o.rounds} Rd.</span></div>
    <div class="obody">
      <div class="oimg">${pimg(op.look, 'idle0', true, 1)}</div>
      <div class="oinfo">
        <b>${esc(op.name)}</b><small>„${esc(op.nick)}“ · ${STYLES[op.style].n} · ${op.age} J.</small><small class="sigl">${(() => { const t = C.traitText(op); return `${t.stance} · Spezial: ${t.sig.join(', ')}`; })()}</small>
        <small><span class="rk ${rk ? '' : 'none'}">${rankTag(rk)}</span> ${op.w}-${op.l}${op.d ? '-' + op.d : ''} (${op.ko} K.o.)${op.journey ? ' · Aufbaugegner' : ''}</small>
        <small class="${diff > 6 ? 'neg' : diff < -6 ? 'pos' : ''}">${tag}</small>
        ${C.S.amateur ? '' : purseWhy(o)}
        ${(() => { const R = C.rankPreview(o); if (!R) return ''; const t = (r) => (r ? '#' + r : 'ohne Rang'); return `<small class="rkprev">Rang: <span class="pos">Sieg → ${t(R.win)}</span> · <span class="neg">Niederlage → ${t(R.loss)}</span></small>`; })()}
        ${o.main ? `<small class="gold">Vor dem WM-Kampf ${esc(o.main)} · viel Bekanntheit bei Sieg</small>` : ''}
      </div>
      <div class="omoney">${C.S.amateur ? '<b>Amateur</b>' : `<b>${eurK(o.purse)}</b>${o.ppv ? `<small>+ PPV ~${eurK(o.ppv)}</small>` : '<small>Gage</small>'}`}<small>${esc(o.venue.n)}</small></div>
    </div>
    ${cmpBars(op)}
    <div class="row"><button class="btn sm" data-a="accept" data-v="${o.id}" ${blocked ? 'disabled' : ''}>${blocked ? `Gesperrt (noch ${Math.ceil(C.S.boxer.susp)} Wo. Schutzsperre)` : 'Annehmen'}</button><button class="btn sm ghost" data-a="decline" data-v="${o.id}">Ablehnen</button></div>
  </article>`;
}

function fightsTab() {
  const S = C.S;
  let h = '';
  if (S.amateur) {
    h += `<section class="card"><h2>Amateurlaufbahn</h2><p>Bilanz ${S.am.w}-${S.am.l}. Titel: ${S.am.titles.length ? S.am.titles.map(esc).join(', ') : 'noch keine'}.</p>
      <p class="mute">Nächster Titel bei ${(C.S.am.w < 4 ? 4 : C.S.am.w < 8 ? 8 : C.S.am.w < 13 ? 13 : C.S.am.w < 19 ? 19 : 26)} Siegen. Jeder Sieg und Titel macht dich als Profi bekannter.</p>
      ${(() => { const why = S.next ? 'Erst nach deinem angesetzten Kampf' : C.canTurnPro(); return `<button class="btn" data-a="turnpro" ${why ? 'disabled' : ''}>${why ? 'Profi werden · ' + why : 'Profi werden'}</button><p class="mute small">Voraussetzung: mindestens 3 Amateurkämpfe, davon 2 gewonnen.</p>`; })()}</section>`;
  }
  if (S.next) h += `<section class="card"><h2>Angesetzt</h2>${vsCard(S.next)}<div class="row"><button class="btn sm ghost" data-a="cancelfight">Kampf absagen</button></div></section>`;
  else
    h += `<section class="card"><h2>Angebote</h2>${S.offers.length ? offerOrder(S.offers).map(offerCard).join('') : '<p class="mute">Keine Angebote. Ein besserer Manager bringt mehr Anfragen.</p>'}
      <p class="mute small">Kurzfristige Angebote zahlen 50 % mehr – du hast aber kaum Camp-Zeit.</p></section>`;
  h += archiveCard();
  if (!S.amateur) {
    const r = C.myRank();
    const rows = [];
    let placed = false;
    S.pool.forEach((p, i) => {
      if (!placed && S.rating > p.rating && r) {
        rows.push(`<li class="mine"><i>#${r}</i><b>${esc(S.boxer.name)}</b><span>${C.recStr()}</span>${C.myBelts().map((o) => `<em class="belt" style="--c:${o.c}"><img alt="" src="${beltIcon(o.id)}">${o.id}</em>`).join('')}</li>`);
        placed = true;
      }
      const bl = C.beltsOf(p);
      const tr = C.trendOf(p);
      rows.push(`<li><i>#${C.rankOf(p)}</i><b>${esc(p.name)}</b><span class="tr ${tr > 0 ? 'up' : tr < 0 ? 'dn' : ''}">${tr > 0 ? '▲' + tr : tr < 0 ? '▼' + -tr : '–'}</span><span>${p.w}-${p.l}</span>${bl.map((o) => `<em class="belt" style="--c:${o.c}"><img alt="" src="${beltIcon(o.id)}">${o.id}</em>`).join('')}${p.bro ? '<em class="riv bro">Bruder</em>' : S.rivals.includes(p.id) ? '<em class="riv">Rivale</em>' : ''}${p.inj ? `<em class="inj">${p.susp ? 'gesperrt' : 'verletzt'} ${p.inj} Wo.</em>` : ''}</li>`);
    });
    h += `<!--split--><section class="card"><h2>Weltrangliste ${WEIGHTS[S.boxer.wc].n}</h2>
      <div class="beltrow">${ORGS.map((o) => {
        const hd = C.holderOf(o.id);
        return `<div class="bh" style="--c:${o.c}"><img class="bimg" alt="" src="${beltIcon(o.id, 3)}"><b>${o.id}</b><small>${hd ? esc(hd.name) : 'DU'}</small></div>`;
      }).join('')}</div>
      ${r ? '' : '<p class="mute">Du bist noch nicht in den Top 100. Siege gegen gerankte Gegner bringen dich rein.</p>'}
      <ol class="rank">${rows.join('')}</ol></section>`;
  }
  return h;
}

// fight week: blocked apps say why and lead straight to the ring
function fightWeekCard(what) {
  const nx = C.S.next;
  if (!nx || nx.weeks !== 0) return '';
  return `<section class="card fwk"><h2>Kampfwoche</h2><p>Diese Woche boxt du gegen <b>${esc(nx.opp.name)}</b> (${esc(nx.venue.n)}). ${what}</p>
    <div class="row"><button class="btn big pulse" data-a="prefight">Zum Ring ›</button></div></section>`;
}
function trainPreview(t) {
  const f = C.trainForecast(t.id);
  const txt = f.filter(([, d]) => d >= 0.05).map(([n, d]) => `${n} +${d.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`).join(', ');
  const mono = f[0] && f[0][2] ? ` (Wiederholung −${f[0][2] === 1 ? 30 : 55} %)` : '';
  return `<span class="tfc">≈ ${txt || 'kaum Fortschritt'}${mono}</span>`;
}
function trainTab(fightWeek) {
  const B = C.S.boxer;
  const tr = C.trainer();
  const stats = STATS.map(([k, n]) => `
    <div class="st" title="${esc(STAT_INFO[k])}"><span>${n}${tr.focus.includes(k) ? ' <i class="foc">Fokus</i>' : ''}</span>
      <span class="bar pot"><i style="width:${B.stats[k]}%"></i><u style="left:${B.pot[k]}%"></u></span><b>${Math.floor(B.stats[k])}</b></div>`).join('');
  const opts = TRAINING.map((t) => `
    <button class="trn" data-a="train" data-v="${t.id}" ${fightWeek || C.S.forced || C.canTrain(t) ? 'disabled' : ''}>
      <b>${t.n}</b><small>${t.d}</small><em>${fightWeek ? 'Kampfwoche' : C.S.forced ? 'Karriere beendet' : C.canTrain(t) ? C.canTrain(t) : `${trainPreview(t)}Energie −${t.en} · Gewicht ${C.kgS(t.kg || 0)}${t.risk ? ' · Verletzungsrisiko' : ''}`}</em></button>`).join('');
  const G = C.gym(), D = C.diet();
  const diets = DIETS.map((d) => `<button class="chip ${D.id === d.id ? 'sel' : ''}" data-a="diet" data-v="${d.id}"><b>${d.n} · ${C.kgS(d.kg)} pro Woche</b><small>${d.d}</small></button>`).join('');
  const W = WEIGHTS[B.wc], dn = WEIGHTS[B.wc - 1], up = WEIGHTS[B.wc + 1];
  const lim = (w) => (w.kg ? 'bis ' + w.kg.toLocaleString('de-DE') + ' kg' : 'ohne Limit');
  return `
  <section class="card"><h2>Werte</h2><p class="mute small">Der Strich markiert dein Potenzial. Je näher du ihm kommst, desto langsamer geht es. Ab 31 baust du ab.</p>
    <div class="stats">${stats}</div>
    <details class="help"><summary>Was bringt welcher Wert?</summary>${STATS.map(([k, n]) => `<p><b>${n}:</b> ${esc(STAT_INFO[k])}</p>`).join('')}</details><p class="mute small">Pro Einheit: Trainer ${esc(tr.n)} ×${tr.mult} · Gym ${esc(G.n)} ×${G.mult}${C.S.flags.gym ? ' · eigenes Equipment ×1,1' : ''}${D.id === 'bulk' ? ' · Bulk: Kraft/Kinn ×1,15' : ''}</p></section>
  <section class="card"><h2>Trainingswoche</h2><p class="mute small">Energie: ${Math.round(B.energy)} von 100. Jede Einheit kostet Energie, pro Woche kommen nur etwa 12 zurück – plane Ruhewochen ein.</p>${C.S.money < 0 ? `<p class="warnline">Dein Konto steht bei ${eur(C.S.money)}. Im Minus kannst du nicht trainieren – such dir einen Job, nimm einen Kampf an oder einen Kredit auf.</p><div class="row"><button class="btn ghost" data-a="gomoney">Zu Kredit &amp; Geld</button></div>` : B.susp > 0 ? `<p class="warnline">Medizinische Sperre noch ${B.susp} ${B.susp === 1 ? 'Woche' : 'Wochen'}: Der Körper heilt, Training wirkt nur halb so gut und Sparring ist tabu.</p>` : B.energy < 30 ? '<p class="warnline">Wenig Energie: Unter 45 sinkt der Effekt, unter 25 steigt das Verletzungsrisiko stark.</p>' : ''}<div class="trns">${opts}
      <button class="trn rest" data-a="rest" ${fightWeek || C.S.forced ? 'disabled' : ''}><b>Ruhewoche</b><small>Ausschlafen, Physio, Wunden heilen lassen.</small><em>${fightWeek ? 'Kampfwoche · ' : ''}Energie +45 · Heilung · Gewicht ${C.kgS(C.WKG.rest)}</em></button>${batteryTile(B.energy)}</div>
    <p class="mute small">Dazu kommt jede Woche deine Ernährung (${D.n}: ${C.kgS(D.kg)}).</p></section>
<!--split-->
  <section class="card"><h2>Ernährung</h2>
    <div class="kv"><span>Gewicht jetzt</span><b class="${C.weightInfo().over || C.weightInfo().light ? 'neg' : 'pos'}">${C.weightInfo().txt}</b></div>
    <p class="mute small">Gesunder Korridor: bis 2,5 kg unter dem Limit. Leichter heißt schwächer, und unter 90 % des Limits geht es gar nicht.</p>
    ${weightHint()}
    <div class="chips col1">${diets}</div></section>
  <section class="card"><h2>Gewichtsklasse</h2>
    <p>Du boxt im <b>${W.n}</b> (${lim(W)}).</p>
    <p class="mute small">Ein Wechsel startet dich in einer neuen Rangliste (Wertung −80), Gürtel werden frei. Dein Körpergewicht bleibt gleich – runter heißt also abnehmen. Möglich alle 26 Wochen.</p>
    <div class="row">
      ${dn ? `<button class="btn sm ghost" data-a="wc" data-v="-1" ${C.canChangeClass(-1) ? 'disabled' : ''}>${C.canChangeClass(-1) || `Runter: ${dn.n} (${lim(dn)})`}</button>` : ''}
      ${up ? `<button class="btn sm ghost" data-a="wc" data-v="1" ${C.canChangeClass(1) ? 'disabled' : ''}>${C.canChangeClass(1) || `Hoch: ${up.n} (${lim(up)})`}</button>` : ''}
    </div></section>`;
}

function teamList(kind, list, cur) {
  return list.map((it) => {
    const no = C.canHire(kind, it);
    const isCur = cur === it.id;
    const info = kind === 'trainer' ? `${Math.round(it.cut * 100)} % Gage · ${it.wk ? eur(it.wk) + '/Woche' : 'kein Fixum'} · Training ×${it.mult}` : kind === 'manager' ? `${Math.round(it.cut * 100)} % Gage · Kontakte ${'●'.repeat(it.q)}${'○'.repeat(5 - it.q)}${it.sign ? ' · Handgeld ' + eur(it.sign) : ''}${it.q ? ` · Titelkampf ab Rang ${5 + it.q + (it.q >= 5 ? 1 : 0)}, Ranglistenpunkte +${it.q * 4} %` : ''}${(() => { const ex = SPONSORS.filter((x) => x.mgr && x.mgr.includes(it.id)); return ex.length ? ' · Exklusiv-Sponsoren: ' + ex.map((x) => x.n).join(', ') : ''; })()}` : `${it.cut ? Math.round(it.cut * 100) + ' % Gage' : 'kostenlos'} · Blutstillung ×${it.skill}`;
    return `<div class="tm ${isCur ? 'cur' : ''}"><div><b>${esc(it.n)}</b><small>${esc(it.d)}</small><small class="mute">${info}</small></div>
      ${isCur ? '<span class="badge">Aktiv</span>' : `<button class="btn sm" data-a="hire" data-k="${kind}" data-v="${it.id}" ${no ? 'disabled' : ''}>${no || 'Verpflichten'}</button>`}</div>`;
  }).join('');
}
function teamTab() {
  const S = C.S;
  const p = C.promoter();
  return `
  <section class="card"><h2>Gym</h2><p class="mute small">Bessere Gyms bringen mehr pro Trainingseinheit, kosten aber Wochenbeitrag und einen Anteil jeder Kampfbörse. Beim Wechsel fällt eine Aufnahmegebühr (4 Wochenbeiträge) an.</p>${gymStatus()}${GYMS.map((g) => {
    const no = C.canJoinGym(g);
    const cur = g.id === S.gym;
    const extra = [g.inj < 1 ? `${Math.round((1 - g.inj) * 100)} % weniger Trainingsverletzungen` : '', g.rec ? `Energie +${g.rec} pro Woche` : '', g.sta ? 'Ausdauer +25 %' : ''].filter(Boolean).join(' · ');
    return `<div class="tm ${cur ? 'cur' : ''}"><div><b>${esc(g.n)}</b><small>${esc(g.d)}</small><small class="mute">Training ×${g.mult.toLocaleString('de-DE')} · ${eur(g.fee)}/Woche${g.cut ? ` · ${Math.round(g.cut * 100)} % jeder Börse` : ''}${extra ? ' · ' + extra : ''}</small></div>
      ${cur ? '<span class="badge">Dein Gym</span>' : `<button class="btn sm" data-a="gym" data-v="${g.id}" ${no ? 'disabled' : ''}>${no || 'Wechseln'}</button>`}</div>`;
  }).join('')}</section>
  <section class="card"><h2>Manager</h2><p class="mute small">Verhandelt Gagen, bringt mehr und bessere Angebote, öffnet Titelchancen.</p>${teamList('manager', MANAGERS, S.team.manager)}</section>
  <section class="card"><h2>Trainer</h2><p class="mute small">Bestimmt, wie viel du aus jeder Trainingswoche herausholst.</p>${coachRel()}${teamList('trainer', TRAINERS, S.team.trainer)}</section>
  <section class="card"><h2>Cutman</h2><p class="mute small">Arbeitet zwischen den Runden an Cuts und Schwellungen – entscheidend gegen Abbrüche durch den Ringarzt.</p>${teamList('cutman', CUTMEN, S.team.cutman)}</section>
  <section class="card"><h2>Promoter</h2>${p ? `<p><b>${esc(p.n)}</b> – noch ${S.team.promoter.left} Kämpfe. Gagen ×${p.purse}, Bekanntheit +${p.exp} pro Kampf.</p>` : `<p class="mute">Kein Promotervertrag. Promoter melden sich, wenn du bekannt genug bist:</p><ul class="plain">${PROMOTERS.map((x) => `<li>${esc(x.n)} – ab ${x.fame} Bekanntheit (×${x.purse} Gage)</li>`).join('')}</ul>`}</section>`;
}

function bizTab() {
  const S = C.S;
  const spon = S.sponsors.map((s) => {
    const d = SPONSORS.find((x) => x.id === s.id);
    const q = s.quest ? C.questText(s) : '';
    return `<li><b>${esc(d.n)}</b> ${eur(s.pay)}/Woche · noch ${s.left} Wo.${d.clause ? ` <i class="mute">(${d.clause === 'street' ? 'keine illegalen Kämpfe' : 'kein K.o.'})</i>` : ''}${s.strikes ? ` <i class="neg">· ${s.strikes} Verwarnung</i>` : ''}${q ? `<br><small class="quest">🎯 ${esc(q)}</small>` : ''}</li>`;
  }).join('');
  const items = C.weeklyCosts();
  const weekly = items.reduce((a, [, v]) => a + v, 0);
  const H = C.home();
  const homes = C.HOMES.map((h) => {
    const no = C.canMove(h);
    const cur = h.id === S.home;
    return `<div class="tm ${cur ? 'cur' : ''}"><div><b>${esc(h.n)}</b><small>${esc(h.d)}</small><small class="mute">${h.rent ? `${eur(h.rent)} pro Monat · Kaution ${eur(h.rent * 2)}` : 'keine Miete'}</small></div>
      ${cur ? '<span class="badge">Zuhause</span>' : `<button class="btn sm" data-a="move" data-v="${h.id}" ${no ? 'disabled' : ''}>${no || 'Umziehen'}</button>`}</div>`;
  }).join('');
  const loans = S.loans.map((l) => `<div class="tm"><div><b>${esc(l.n)}</b><small>Restschuld ${eur(l.rest)} · ${eur(l.pay)} pro Woche · noch ${l.left} Wo.${l.rate ? ' · ' + Math.round(l.rate * 100) + ' % Zinsen' : ''}</small></div>
      <button class="btn sm ghost" data-a="payoff" data-v="${l.id}" ${S.money - l.rest < -C.DISPO ? 'disabled' : ''}>${S.money - l.rest < -C.DISPO ? 'Ablösen – zu wenig Geld' : 'Ablösen'}</button></div>`).join('');
  const bl = C.bankLimit();
  const offer = Math.min(bl, 5000);
  const nw = C.netWorth();
  const luxList = LUXURY.map((it) => {
    const own = C.owns(it.id);
    const no = C.canBuyLux(it);
    const o = S.items.find((x) => x.id === it.id);
    return `<div class="tm ${own ? 'cur' : ''}"><div><b>${esc(it.n)}</b><small>${esc(it.d)}</small><small class="mute">${it.price ? eur(it.price) : 'kein Kaufpreis'}${it.upkeep ? ` · ${eur(it.upkeep)} pro Woche` : ''}${it.fame ? ` · Bekanntheit +${it.fame.toLocaleString('de-DE')}` : ''}${it.mood ? ` · Moral +${it.mood.toLocaleString('de-DE')}/Wo.` : ''}${it.resale ? ` · Wiederverkauf ${Math.round(it.resale * 100)} %` : ''}</small></div>
      ${own ? `<button class="btn sm ghost" data-a="lux-sell" data-v="${it.id}">${it.resale ? 'Verkaufen ' + eur(o.paid * it.resale) : 'Auflösen'}</button>` : `<button class="btn sm" data-a="lux-buy" data-v="${it.id}" ${no ? 'disabled' : ''}>${no || 'Kaufen'}</button>`}</div>`;
  }).join('');
  const invList = INVEST.map((I) => {
    const v = S.inv[I.id] || 0;
    const chips = [1000, 10000, 100000].filter((x) => x <= Math.max(S.money, 0)).map((x) => `<button class="chip" data-a="inv" data-k="${I.id}" data-v="${x}">+${eurK(x)}</button>`).join('') + (S.money >= 100 ? `<button class="chip" data-a="inv" data-k="${I.id}" data-v="all">Alles</button>` : '');
    return `<div class="inv"><div class="invh"><b>${esc(I.n)}</b><span>${v ? eur(v) : '–'}</span></div><small class="mute">${esc(I.d)} Erwartet ${Math.round(I.mu * 100)} % pro Jahr${I.sigma ? `, Schwankung ±${Math.round(I.sigma * 100)} %` : ''}${I.fee ? `, Gebühr ${(I.fee * 100).toLocaleString('de-DE')} %` : ''}.</small>
      <div class="chips">${chips}${v ? `<button class="chip" data-a="divest" data-k="${I.id}" data-v="0.5">Hälfte verkaufen</button><button class="chip" data-a="divest" data-k="${I.id}" data-v="1">Alles verkaufen</button>` : ''}</div></div>`;
  }).join('');
  const assetList = ASSETS.map((a) => {
    const o = S.assets.find((x) => x.id === a.id);
    const no = C.canBuyAsset(a);
    return `<div class="tm ${o ? 'cur' : ''}"><div><b>${esc(a.n)}</b><small>${esc(a.d)}</small><small class="mute">${o ? `Wert ${eur(o.value)} · Ertrag ${o.failed ? 'pleite' : eur(C.assetIncome(o)) + '/Woche'}` : `${eur(a.price)} · Ertrag ca. ${eur(a.income + (a.perFame || 0) * S.fame)}/Woche${a.fail ? ` · Pleite-Risiko ${Math.round(a.fail * 100)} %` : ''}`}</small></div>
      ${o ? `<button class="btn sm ghost" data-a="asset-sell" data-v="${a.id}">Verkaufen</button>` : `<button class="btn sm" data-a="asset-buy" data-v="${a.id}" ${no ? 'disabled' : ''}>${no || 'Kaufen'}</button>`}</div>`;
  }).join('');
  const subs = [['promo', 'Promo'], ['geld', 'Finanzen'], ['wohnen', 'Wohnen'], ['besitz', 'Besitz'], ['anlagen', 'Anlagen']];
  const nav = `<nav class="subnav">${subs.map(([k, n]) => `<button class="${bizSub === k ? 'sel' : ''}" data-a="bizsub" data-v="${k}">${n}</button>`).join('')}</nav>`;
  const worth = `<section class="card"><div class="kv total"><span>Vermögen (Konto, Anlagen, Besitz − Schulden)</span><b class="${nw < 0 ? 'neg' : 'pos'}">${eur(nw)}</b></div></section>`;
  const parts = {
    promo: `<section class="card"><h2>Promo & Medien</h2><p class="mute small">${S.side ? 'Diese Woche schon erledigt.' : 'Eine Aktion pro Woche, beendet die Woche nicht.'}</p>
    <div class="trns">${PROMOS.map((p) => `<button class="trn" data-a="promo" data-v="${p.id}" ${S.side || (p.needFight && !S.next) ? 'disabled' : ''}><b>${p.n}</b><small>${p.d}</small><em>Energie −${p.en}${p.cost ? ' · ' + eur(p.cost) : ''}${p.id === 'party' ? ' · Gewicht ' + C.kgS(C.WKG.party) : ''}${p.needFight ? ' · braucht Kampf' : ''}${S.side ? ' · diese Woche schon eine Aktion' : p.needFight && !S.next ? ' · kein Kampf angesetzt' : ''}</em></button>`).join('')}</div></section>
  <section class="card"><h2>Sponsoren</h2>${spon ? `<ul class="plain">${spon}</ul>` : '<p class="mute">Noch keine.</p>'}<div class="row"><button class="btn sm ghost" data-a="app" data-v="sponsor">Zur Sponsoring-App</button></div>
    <p class="mute small">Sponsoren geben ab und zu Aufträge mit Bonus. Zwei verpatzte Aufträge, mehrere Niederlagen in Folge oder über 20 Wochen ohne Kampf (Verletzungen ausgenommen) beenden den Vertrag.</p>
    <p class="mute small">Vom Kampfgeld gehen Manager (10–30 %), Trainer (5–18 %), Cutman (2–3 %), Verbandsgebühr bei Titelkämpfen (3 %), Camp und Steuern ab.</p></section>`,
    geld: `<section class="card"><h2>Finanzen</h2>
    <div class="kv"><span>Kontostand</span><b class="${S.money < 0 ? 'neg' : ''}">${eur(S.money)}</b></div>
    <div class="kv"><span>Verfügbar inkl. Dispo</span><b class="${S.money + C.DISPO < 0 ? 'neg' : ''}">${eur(S.money + C.DISPO)}</b></div>
    <div class="dispo"><span class="bar ${S.money < 0 ? 'red' : ''}"><i style="width:${clamp((Math.max(0, -S.money) / C.DISPO) * 100, 0, 100)}%"></i></span><small>${-S.money > C.DISPO ? `Dispo überzogen um ${eur(-S.money - C.DISPO)}!` : S.money < 0 ? `Dispo genutzt: ${eur(-S.money)} von ${eur(C.DISPO)} · 12 % Zinsen` : `Dispo frei: ${eur(C.DISPO)} – wird automatisch genutzt, wenn das Konto ins Minus geht`}</small></div>
    <h3>Jede Woche</h3>
    ${items.map(([n, v]) => `<div class="kv"><span>${esc(n)}</span><b class="${v < 0 ? 'neg' : v > 0 ? 'pos' : ''}">${v ? (v > 0 ? '+' : '') + eur(v) : '0 €'}</b></div>`).join('')}
    <div class="kv total"><span>Saldo pro Woche</span><b class="${weekly < 0 ? 'neg' : 'pos'}">${weekly > 0 ? '+' : ''}${eur(weekly)}</b></div>
    <p class="mute small">Das sind ${weekly > 0 ? "+" : ""}${eur((weekly * 52) / 12)} pro Monat. Einnahmen kommen aus Kämpfen, Sponsoren und der Jobs-App.</p>
    <div class="kv"><span>Kampfeinnahmen netto (gesamt)</span><b>${eur(S.earnings)}</b></div>
  </section>
  <section class="card"><h2>Offene Kredite</h2>
    ${loans || '<p class="mute">Keine offenen Kredite.</p>'}
  </section>
  <section class="card"><h2>Kredit aufnehmen</h2>
    ${bl >= 1000 ? loanSlider(bl) : `<p class="mute small">${S.flags.schufa ? 'Schufa-Eintrag: Die Bank leiht dir nichts mehr.' : 'Bankkredit erst mit Einkommen aus Profikämpfen oder Sponsoren.'}</p>`}
    ${S.home === 'eltern' && !S.flags.familyLoan ? `<div class="tm"><div><b>Darlehen der Eltern</b><small>${esc(C.loanDesc('family', 2000))} · nur einmal</small></div><button class="btn sm ghost" data-a="loan" data-k="family" data-v="2000">Fragen</button></div>` : ''}
    ${S.loans.filter((l) => l.type === 'shark').length < 2 ? `<div class="tm"><div><b>Kredithai „Onkel Dragan“</b><small>${esc(C.loanDesc('shark', 5000))} · fragt nicht nach Einkommen, aber nach Zahlungen</small></div><button class="btn sm ghost red" data-a="loan" data-k="shark" data-v="5000">Anrufen</button></div>` : ''}
    <p class="mute small">So funktioniert es: Geht dein Konto ins Minus, nutzt du automatisch den Dispo (bis ${eur(-C.DISPO)}, 12 % Zinsen). Reicht der nicht, wandelt die Bank den Rest automatisch in einen Ratenkredit um – wenn sie dir Kredit gibt. Kredite tilgen sich mit jeder Wochenrate von selbst, ablösen kannst du sie jederzeit. Im Minus kannst du nicht trainieren.</p>
  </section>
  `,
    wohnen: `<section class="card"><h2>Wohnen</h2><p class="mute small">${S.home === 'eltern' ? 'Bei den Eltern zahlst du keine Miete – bis du 21 wirst oder Ärger mit der Polizei bekommst.' : 'Beim Umzug sind 2 Monatsmieten Kaution fällig.'}</p>${homes}</section>
  `,
    besitz: `${worth}<section class="card"><h2>Luxus</h2><p class="mute small">Bekanntheit durch Luxus zählt nur so weit, wie deine Erfolge im Ring es hergeben. Laufende Kosten werden jede Woche abgebucht.</p>${luxList}</section>`,
    anlagen: `${worth}<section class="card"><h2>Geldanlage</h2><p class="mute small">Kurse ändern sich jede Woche zufällig. Hohe Rendite heißt hohes Risiko.</p>${invList}</section>
      <section class="card"><h2>Immobilien & Geschäfte</h2><p class="mute small">Bringen jede Woche Ertrag. Beim Verkauf fallen Gebühren an. Viele Sportler haben mit Geschäften von Freunden Geld verloren.</p>${assetList}</section>`,
  };
  return parts[bizSub];
}

// street perk tree ("Straßenschule"): octagon coins in four branches, unlocked top to bottom
const ROMAN = (n) => (n.match(/ (I{1,3}|IV|V)$/) || [])[1];
function perkCard() {
  const pts = C.perkPoints();
  const own = C.perkTree().reduce((a, br) => a + br.nodes.filter((n) => n.st === 'own').length, 0);
  const tree = C.perkTree().map((br) => `<div class="br" style="--bc:${br.c}"><div class="brh">${br.h || esc(br.n)}</div>
      ${br.nodes.map((n, i) => `${i ? `<i class="pl ${n.st === 'own' ? 'on' : ''}"></i>` : ''}<button class="pn ${n.big ? 'big' : ''} st-${n.st}" data-a="perk-info" data-v="${n.id}" aria-label="${esc(n.n)}"><span>${n.big ? n.ic || '★' : ROMAN(n.n) || '•'}</span></button>`).join('')}
    </div>`).join('');
  return `<section class="card ptree"><h2>Straßenschule</h2>
    <div class="perkpts"><b>${pts}</b><span>Perk-Punkte · ${own} Tricks gelernt</span></div>
    <p class="mute small">1 Punkt pro Straßenkampf, Extra-Punkte für Meilensteine (erster Sieg, erster K.o., 5/10/25 Siege, Straßenruf 50, Rivale besiegt, König der Hinterhöfe). Jeder Zweig wird von oben nach unten gelernt, jede Stufe kostet mehr. Kleine Münzen bringen rund 1 %, die großen einen Spezialeffekt. Tippe eine Münze an.</p>
    <div class="tree">${tree}</div></section>`;
}
function perkInfo(id) {
  for (const br of C.perkTree())
    for (const n of br.nodes)
      if (n.id === id) {
        const pts = C.perkPoints();
        const why = n.st === 'own' ? '<p class="pos">Gelernt.</p>' : n.st === 'lock' ? '<p class="mute">Erst die Münze darüber lernen.</p>' : n.st === 'next' ? `<p class="mute">Dir fehlen ${n.cost - pts} Punkte.</p>` : '';
        modal(`<div class="perkm" style="--bc:${br.c}"><div class="pn ${n.big ? 'big' : ''} st-${n.st === 'own' ? 'own' : 'buy'}"><span>${n.big ? n.ic || '★' : ROMAN(n.n) || '•'}</span></div>
          <small>${esc(br.n)}${n.big ? ' · Spezial' : ''}</small><h2>${esc(n.n)}</h2><p>${esc(n.d)}</p>${why}
          <div class="row">${n.st === 'buy' ? `<button class="btn" data-a="perk" data-v="${n.id}">Lernen · ${n.cost} P.</button>` : ''}<button class="btn ghost" data-a="closemodal">Schließen</button></div></div>`);
        return;
      }
}
function streetTab(fightWeek) {
  const S = C.S;
  const list = S.street.map((s) => {
    const o = s.opp;
    const no = fightWeek ? 'Kampfwoche' : C.injuryActive() > 0 ? 'Verletzt' : S.money < s.stake ? 'Zu wenig Geld' : S.boxer.energy < 25 ? 'Zu erschöpft' : null;
    return `<article class="offer street">
      <div class="ohead"><span class="kind k-street">${esc(s.loc)}</span><span class="mute">Polizei-Risiko ${Math.round((s.risk + S.heat / 400) * 100)} %</span></div>
      <div class="obody"><div class="oimg">${pimg(o.look, 'idle0', true, 1)}</div>
        <div class="oinfo"><b>„${esc(o.nick)}“</b><small>${esc(o.type)} · ${STYLES[o.style].n}</small><small>${(() => { const t = C.traitText(o); return `${t.stance} · Spezial: ${t.sig.join(', ')}`; })()}</small><small>Stärke ${C.oppOverall(o)} (du: ${C.myOverall()})</small></div>
        <div class="omoney"><b>${eur(s.stake)}</b><small>Einsatz · Sieger nimmt alles</small></div></div>
      <div class="row"><button class="btn sm red" data-a="streetfight" data-v="${s.id}" ${no ? 'disabled' : ''}>${no || 'Antreten'}</button></div></article>`;
  }).join('');
  return `
  <section class="card dark"><h2>Untergrund</h2>
    <p class="mute small">Ohne Handschuhe, ohne Ringrichter, ohne Runden: wer liegen bleibt, verliert (5 Sekunden). Bloße Fäuste schneiden tiefer und brechen öfter. Als Profi riskierst du bei einer Razzia Sperre, Sponsoren und Ruf.</p>
    <div class="meters"><div><span>Straßenruf</span>${bar(S.rep, 100, 'gold')}<b>${Math.round(S.rep)}</b></div><div><span>Polizei</span>${bar(S.heat, 100, 'red')}<b>${Math.round(S.heat)}</b></div></div>
    ${S.flags.streetKing ? '<p class="gold">Titel: König der Hinterhöfe</p>' : ''}
  </section>
  ${perkCard()}
  <section class="card dark"><h2>Heute Nacht</h2>${list || '<p class="mute">Nächste Woche gibt es neue Kämpfe.</p>'}</section>
  ${milieuHTML(fightWeek)}`;
}
const GTYPE = { gangfight: 'Revierkampf', tuer: 'Türsteher-Job', bodyguard: 'Bodyguard', inkasso: 'Inkasso', clubfight: 'Clubhaus-Kampf', fix: 'Kampfabsprache', fixtitle: 'Kampfabsprache', deal: 'Management-Deal' };
function milieuHTML(fightWeek) {
  const S = C.S;
  if (S.rep < 20 && !Object.values(S.gangs).some((g) => g.anger > 0)) return `<section class="card dark"><h2>Milieu</h2><p class="mute">Ab Straßenruf 20 interessieren sich Rocker, Syndikate und Strippenzieher für dich. Je höher dein Ruf, desto größer – und gefährlicher – die Angebote.</p></section>`;
  const rels = GANGS.map((g) => {
    const r = C.gangRel(g.id);
    const M = S.gangM, mine = M && M.id === g.id, foe = M && C.enemyOf(M.id) === g.id;
    const state = mine ? '<em class="pos">deine Gang</em>' : foe ? '<em class="neg">Rivalen deiner Gang</em>' : r.anger >= 1 ? '<em class="neg">verfeindet</em>' : r.anger > 0 ? '<em class="neg">verstimmt</em>' : r.favor >= 4 ? '<em class="pos">vertraut dir</em>' : r.favor > 0 ? '<em>kennt dich</em>' : '<em class="mute">neutral</em>';
    const col = mine ? (M.rel >= 60 ? '#30d158' : M.rel >= 35 ? '#ffd60a' : '#ff453a') : '';
    const memb = mine ? `<div class="relr"><b>Ansehen</b><span class="relbar"><i style="width:${M.rel}%;background:${col}"></i></span><small style="color:${col}">${C.relMood(M.rel)}</small></div><small class="mute">Sinkt jede Woche. Jobs und Revierkämpfe halten es oben – bei 0 fliegst du raus, und sie holen sich Geld.</small>` : '';
    const jb = C.JOINABLE.includes(g.id) && !M ? C.canJoinGang(g.id) : 'x';
    const btn = mine ? `<button class="btn sm ghost" data-a="gangleave">Austreten</button>` : jb === null ? `<button class="btn sm" data-a="gangjoin" data-v="${g.id}">Anschließen</button>` : '';
    return `<div class="tm"><div><b>${esc(g.n)}</b> ${state}<small>${esc(g.d)}</small>${memb}</div>${btn}${r.anger > 0 && !foe ? `<button class="btn sm ghost" data-a="peace" data-v="${g.id}" ${S.money < C.peacePrice(g.id) ? 'disabled' : ''}>Frieden: ${eur(C.peacePrice(g.id))}${S.money < C.peacePrice(g.id) ? ' – zu wenig Geld' : ''}</button>` : ''}</div>`;
  }).join('');
  const active = [];
  if (S.gangJob) active.push(`Türsteher-Job: noch ${S.gangJob.left} Wo., ${eur(S.gangJob.pay)} pro Woche`);
  if (S.fix) active.push(`Absprache: Gegen deinen nächsten Gegner gehst du in Runde ${S.fix.round} zu Boden`);
  if (S.gangDeal) active.push(`Management-Deal mit dem Grafen: noch ${S.gangDeal.left} Kämpfe`);
  const offers = S.gangOffers.map((o) => {
    const hurt = C.injuryActive() > 0 && ['tuer', 'clubfight', 'gangfight', 'inkasso', 'bodyguard'].includes(o.type);
    const busy = hurt || (o.type === 'tuer' && S.gangJob) || ((o.type === 'clubfight' || o.type === 'gangfight' || o.type === 'inkasso' || o.type === 'bodyguard') && fightWeek);
    const pay = o.type === 'fixtitle' ? 'WM-Kampf' : o.type === 'tuer' ? eur(o.pay) + '/Wo.' : eur(o.pay);
    return `<article class="offer street"><div class="ohead"><span class="kind k-street">${esc(C.gangName(o.gang))} · ${GTYPE[o.type]}</span></div>
      <div class="gofr"><div><b>${esc(o.t)}</b><small>${esc(o.d)}</small></div><div class="omoney"><b>${pay}</b></div></div>
      <div class="row"><button class="btn sm red" data-a="gang-yes" data-v="${o.id}" ${busy ? 'disabled' : ''}>${busy ? (hurt ? 'Verletzt' : o.type === 'tuer' ? 'Du stehst schon an einer Tür' : 'Nicht in der Kampfwoche') : 'Annehmen'}</button><button class="btn sm ghost" data-a="gang-no" data-v="${o.id}">Ablehnen</button></div></article>`;
  }).join('');
  return `<section class="card dark"><h2>Milieu</h2>
    <p class="mute small">Angelehnt an echte Fälle: In den 1950ern kontrollierten Mafiosi wie Frankie Carbo Boxer und schoben Kämpfe. Jake LaMotta ging 1947 absichtlich zu Boden, um einen WM-Kampf zu bekommen. Alle Gruppen hier sind erfunden.</p>
    ${active.length ? `<ul class="plain">${active.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${rels}
    <div class="kv"><span>Ermittlungsdruck</span><b class="${S.gangHeat > 30 ? 'neg' : ''}">${Math.round(S.gangHeat)}</b></div>
  </section>
  <section class="card dark"><h2>Angebote</h2>${offers || '<p class="mute">Gerade nichts. Alle paar Wochen kommen neue Anfragen.</p>'}</section>`;
}

function moreTab() {
  const S = C.S;
  const hist = S.history.slice(0, 30).map((h) => `<li class="${h.res === 'S' ? 'good' : h.res === 'N' ? 'bad' : ''}"><i>${h.res}</i><b>${esc(h.opp)}</b><span>${h.method}${['KO', 'TKO'].includes(h.method) ? ' R' + h.round : ''}${h.am ? ' · Amateur' : ''}</span><em>${h.net ? eurK(h.net) : ''}</em></li>`).join('');
  return `
  <section class="card"><h2>Kampfhistorie</h2>${hist ? `<ul class="hist">${hist}</ul>` : '<p class="mute">Noch keine Kämpfe.</p>'}</section>
  <section class="card"><h2>Gesundheit verstehen</h2>
    <p class="small">Jeder harte Kopftreffer senkt im Kampf deine maximale Kopf-Energie – du erholst dich nie ganz. Haken und Aufwärtshaken drehen den Kopf und sind daher die gefährlichsten K.o.-Schläge; Konter in einen Schlag hinein wirken stärker. Leberhaken lösen verzögert einen Kollaps aus, gegen den man kaum ankommt.</p>
    <p class="small">Nach K.o. folgt eine Sperre von etwa 60 Tagen, nach T.K.o. 30 Tagen. Hirnschäden schwächen im Kampf Kinn, Reflexe und Schnelligkeit und beenden ab 95 % die Laufbahn. Etwa ein Drittel jeder Verletzung bleibt dauerhaft (dunkler Teil des Balkens). Den Rest bauen kampffreie Wochen langsam ab, eine Neuro-Reha schneller. Im echten Boxen sind wiederholte Kopftreffer ein reales Risiko (CTE).</p></section>
  ${settingsCard()}
  <section class="card"><h2>Spielstand</h2>
    <p class="mute small">Wird automatisch in diesem Browser gespeichert. Für ein anderes Gerät: Code kopieren und dort einfügen.</p>
    <div class="row"><button class="btn sm ghost" data-a="export">Code kopieren</button><button class="btn sm ghost" data-a="import">Code einfügen</button></div>
    <textarea id="savecode" rows="3" placeholder="Spielstand-Code"></textarea>
  </section>
  <section class="card"><h2>Karriere</h2><div class="row"><button class="btn sm ghost" data-a="retire">Karriere beenden</button><button class="btn sm ghost" data-a="title">Hauptmenü</button></div></section>`;
}

function settingsCard() {
  const s = app.settings;
  const opt = (k, v, n) => `<button class="chip ${s[k] === v ? 'sel' : ''}" data-a="set" data-k="${k}" data-v="${v}">${n}</button>`;
  // iOS-style switch for on/off settings
  const sw = (k, n, on = s[k] !== false) => `<div class="setrow tglrow"><span>${n}</span><button class="iosw ${on ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${!on}" role="switch" aria-checked="${on}" aria-label="${n}"><i></i></button></div>`;
  return `<section class="card"><h2>Kampf</h2>
    <div class="setrow"><span>Rundenlänge</span><div class="seg">${opt('roundTime', 45, '45 s')}${opt('roundTime', 60, '60 s')}${opt('roundTime', 90, '90 s')}${opt('roundTime', 180, '3 min')}</div></div>
    <div class="setrow"><span>Gegner-KI</span><div class="seg">${opt('diff', 'leicht', 'Leicht')}${opt('diff', 'normal', 'Normal')}${opt('diff', 'schwer', 'Schwer')}${opt('diff', 'legende', 'Legende')}</div></div>
    <div class="setrow"><span>Steuerung</span><div class="seg">${opt('lefty', false, 'Stick links')}${opt('lefty', true, 'Stick rechts')}</div></div>
    <div class="setrow"><span>Controller</span><div class="seg">${opt('padLayout', 'xbox', 'Xbox')}${opt('padLayout', 'ps', 'PlayStation')}</div></div>
  </section>
  <section class="card"><h2>Ton & Haptik</h2>
    ${sw('sound', 'Ton')}${sw('music', 'Musik')}${sw('amb', 'Publikum & Gym')}${sw('voice', 'Ringrichter zählt')}${sw('vib', 'Vibration')}
  </section>`;
}

// ---------- prefight ----------
function prefightHTML() {
  const S = C.S, nx = S.next, o = nx.opp, B = S.boxer;
  const wi = C.weighIn();
  const P = C.playerDef();
  const tape = STATS.map(([k, n]) => {
    const a = Math.round(P.stats[k]), b = Math.round(o.stats[k] + (nx.oppBoost || 0));
    return `<div class="tp"><b class="${a > b ? 'pos' : ''}">${a}</b><span class="tb l"><i style="width:${a}%"></i></span><em>${n}</em><span class="tb r"><i style="width:${b}%"></i></span><b class="${b > a ? 'neg' : ''}">${b}</b></div>`;
  }).join('');
  const inj = C.injuryActive();
  return `
  <div class="page pre">
    <header class="phead"><button class="back" data-a="hub">‹</button><h1>${esc(nx.venue.n)}</h1></header>
    <section class="card poster">${vsCard(nx, true)}${C.scoutName(nx) ? `<p class="scout">👀 Heute im Publikum: <b>${esc(C.scoutName(nx))}</b></p>` : ''}
      <div class="pinfo"><span>${nx.rounds} × ${app.settings.roundTime} s</span>${S.amateur ? '<span>Kopfschutz-Regeln</span>' : `<span>Gage ${eurK(nx.purse * (1 + (nx.bonus || 0)))}</span>`}${nx.ppv ? `<span>PPV ~${eurK(nx.ppv)}</span>` : ''}<span>Ecke: ${esc(C.cutman().n)}</span></div>
    </section>
    <section class="card"><h2>Tale of the Tape</h2><div class="tape">${tape}</div>
      ${C.cornerMalus().lines.map((l) => `<p class="warnline">⚠ ${esc(l)}</p>`).join('')}
      <p class="small">${STYLES[o.style].n}: ${esc(STYLES[o.style].d)}</p>
      ${(() => { const t = C.traitText(o); return `<p class="small"><b>${t.stance}</b> – ${esc(t.stanceD)}.<br>Gefährlich: <b class="neg">${t.sig.join(' und ')}</b> <span class="mute">(${esc(t.sigD.join('; '))})</span></p>`; })()}
      <p class="${wi.ok ? 'mute' : 'warnline'}">${esc(wi.txt)}</p>
      ${inj ? '<p class="warnline">Du gehst verletzt in den Kampf: alle Werte −6.</p>' : ''}
      ${B.energy < 45 ? '<p class="warnline">Übertrainiert/müde: weniger Ausdauer im Kampf.</p>' : ''}
      ${nx.oppBoost ? '<p class="warnline">Dein Trash Talk hat ihn heiß gemacht: Gegner +' + nx.oppBoost + ' auf alle Werte.</p>' : ''}
    </section>
    ${C.S.fix && C.S.fix.opp === nx.opp.id ? `<section class="card hot"><h2>Absprache</h2><p>Du hast ${esc(C.gangDat(C.S.fix.gang))} zugesagt, in Runde ${C.S.fix.round} zu Boden zu gehen${C.S.fix.title ? ' – dafür bekommst du einen WM-Kampf' : ` – für ${eur(C.S.fix.pay)}`}.</p>
      <p class="mute small">„Simulieren“ hält die Absprache automatisch ein: Der Kampf endet in dieser Runde mit deinem K.o. Nur wer selbst boxt, kann sie brechen. Gewinnst du dann, rächen sie sich.</p>
      <div class="row"><button class="btn" data-a="fix-keep">Absprache einhalten</button></div></section>` : ''}
    <div class="row sticky">
      <button class="btn big" data-a="fight-play">${C.S.fix && C.S.fix.opp === nx.opp.id ? 'Absprache brechen – selbst boxen' : 'Selbst boxen'}</button>
      <button class="btn ghost" data-a="fight-sim">${C.S.fix && C.S.fix.opp === nx.opp.id ? 'Simulieren (Absprache einhalten)' : 'Simulieren'}</button>
      <button class="btn ghost" data-a="cancelfight">Absagen</button>
    </div>
  </div>`;
}

// ---------- report ----------
const METHOD = {
  KO: 'K.o.', TKO: 'Technischer K.o.', UD: 'Einstimmige Punktentscheidung', SD: 'Geteilte Punktentscheidung (2:1 Richter)',
  MD: 'Mehrheitsentscheidung (2 Richter, 1 Remis)', Unentschieden: 'Unentschieden nach Punkten', Abbruch: 'Abbruch – Zuschauer entscheiden',
};
const num = (v) => (Math.abs(v) < 10 ? (Math.round(v * 10) / 10).toLocaleString('de-DE') : Math.round(v).toLocaleString('de-DE'));
function reportHTML() {
  const r = report;
  if (!r) return '';
  const head = r.street ? (r.win ? 'SIEG AUF DER STRASSE' : 'NIEDERLAGE AUF DER STRASSE') : r.nc ? 'NO CONTEST' : r.win ? 'SIEG' : r.loss ? 'NIEDERLAGE' : 'UNENTSCHIEDEN';
  const money = (r.money || []).map(([n, v]) => `<div class="kv"><span>${esc(n)}</span><b class="${v < 0 ? 'neg' : ''}">${v ? eur(v) : ''}</b></div>`).join('');
  const S = C.S;
  const stop = r.method === 'KO' || r.method === 'TKO';
  const when = stop && r.round ? ` in Runde ${r.round}${r.time != null && !r.street ? ' (' + Math.floor(r.time / 60) + ':' + String(Math.floor(r.time % 60)).padStart(2, '0') + ')' : ''}` : r.rounds && !r.street ? ` nach ${r.rounds} Runden` : '';
  const cards = !stop && !r.street && r.cards && r.cards.length
    ? `<p class="cards">Punktzettel: ${r.cards.map((c) => `${c[0]}:${c[1]}`).join(' · ')}</p><p class="mute small">Deine Punkte zuerst, je Ringrichter.</p>` : '';
  const net = r.net || 0;
  return `
  <div class="page rep">
    <section class="card poster"><h1 class="res ${r.win ? 'win' : r.loss || (r.street && !r.win) ? 'loss' : ''}">${head}</h1>
      <p class="method">${esc(METHOD[r.method] || r.method)}${when}</p>
      <p class="mute">gegen ${esc(r.opp.name)}</p>
      ${cards}
      ${r.lines.map((l) => `<p class="line">${esc(l)}</p>`).join('')}
    </section>
    ${money ? `<section class="card"><h2>Abrechnung</h2>${money}<div class="kv total"><span>Netto aufs Konto</span><b class="${net < 0 ? 'neg' : 'pos'}">${eur(net)}</b></div>${r.amateur ? '<p class="mute small">Amateure boxen ohne Gage. Geld gibt es erst als Profi.</p>' : ''}</section>` : ''}
    <section class="card"><h2>Folgen</h2>
      ${r.injuries && r.injuries.length ? `<ul class="inj">${r.injuries.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '<p class="mute">Keine ernsten Verletzungen.</p>'}
      ${r.susp != null ? `<div class="kv"><span>${r.medical ? 'Medizinische Sperre' : 'Pflichtpause (Regeneration)'}</span><b>${r.susp} ${r.susp === 1 ? 'Woche' : 'Wochen'}</b></div>` : ''}
      ${r.brainAdd != null ? `<div class="kv"><span>Hirnschäden</span><b>+${num(r.brainAdd)} → ${num(S.boxer.brain)} %</b></div>` : ''}
      ${r.fame0 != null ? `<div class="kv"><span>Bekanntheit (0–100)</span><b>${num(r.fame0)} → ${num(r.fame1)}</b></div>` : ''}
      ${r.amRec ? `<div class="kv"><span>Amateurbilanz</span><b>${r.amRec}</b></div>${r.nextTitle ? `<div class="kv"><span>Nächster Titel</span><b>${esc(r.nextTitle)}</b></div>` : ''}` : ''}
      ${!r.amateur && !r.street && r.rank1 !== undefined ? `<div class="kv"><span>Weltrangliste</span><b>${r.rank0 ? '#' + r.rank0 : 'nicht gelistet'} → ${r.rank1 ? '#' + r.rank1 : 'nicht gelistet'}</b></div>` : ''}
    </section>
    <div class="row"><button class="btn big" data-a="hub">Weiter</button></div>
  </div>`;
}

function legacyHTML() {
  const S = C.S;
  const L = C.legacy();
  const verdict = L >= 160 ? 'Hall of Fame – erster Wahlgang. Eine Legende.' : L >= 110 ? 'Hall of Fame. Man wird noch lange über dich reden.' : L >= 60 ? 'Respektable Karriere. Ein Name, den Kenner schätzen.' : L >= 25 ? 'Solider Profi. Ehrliche Arbeit im Ring.' : 'Der Traum blieb unerfüllt – aber du bist in den Ring gestiegen.';
  const titles = S.history.filter((h) => (h.kind === 'title' || h.kind === 'unify') && h.res === 'S').length;
  return `
  <div class="page">
    <section class="card poster"><h1 class="res">KARRIEREENDE</h1>
      <div class="legacy">${pimg(S.boxer.look, 'win', false, 3)}<div><b>${esc(S.boxer.name)}</b><small>„${esc(S.boxer.nick)}“</small><p class="big">${L}<small> Legacy-Punkte</small></p></div></div>
      <p class="line">${verdict}</p></section>
    <section class="card"><h2>Bilanz</h2>
      <div class="kv"><span>Profibilanz</span><b>${C.recStr()} (${S.rec.ko} K.o.)</b></div>
      <div class="kv"><span>Amateure</span><b>${S.am.w}-${S.am.l}${S.am.titles.length ? ' · ' + S.am.titles.map(esc).join(', ') : ''}</b></div>
      <div class="kv"><span>WM-Titel gewonnen</span><b>${titles}</b></div>
      <div class="kv"><span>Titelverteidigungen</span><b>${S.defenses}</b></div>
      <div class="kv"><span>Beste Platzierung</span><b>${S.peakRank < 99 ? '#' + S.peakRank : '–'}</b></div>
      <div class="kv"><span>Karriere-Einnahmen netto</span><b>${eur(S.earnings)}</b></div>
      <div class="kv"><span>Vermögen bei Karriereende</span><b class="${C.netWorth() < 0 ? 'neg' : 'pos'}">${eur(C.netWorth())}</b></div>
      ${C.netWorth() < 0 ? '<p class="warnline">Pleite. Wie so viele Champions vor dir – zurück in den Ring oder auf Tour, um die Schulden zu bezahlen.</p>' : C.netWorth() > 5000000 ? '<p class="gold">Ausgesorgt. Das schaffen die wenigsten.</p>' : ''}
      <div class="kv"><span>Hirnschäden</span><b>${Math.round(S.boxer.brain)} %</b></div>
      ${S.flags.undisputed ? '<p class="gold">Unangefochtener Weltmeister</p>' : ''}${S.flags.streetKing ? '<p class="gold">König der Hinterhöfe</p>' : ''}
    </section>
    <div class="row"><button class="btn big" data-a="newcareer">Neue Karriere</button><button class="btn ghost" data-a="title">Hauptmenü</button></div>
  </div>`;
}

// ---------- online 1-gegen-1 ----------
let online = null;
function newOnline() {
  const sv = C.loadSave();
  return { style: 'allround', rounds: 3, env: 'arena', name: sv ? sv.boxer.name : 'Herausforderer', look: sv ? sv.boxer.look : C.randomLook(), stance: sv ? sv.boxer.stance : 'orth', mode: 'menu', code: '', err: '', conn: null };
}
function onlineHTML() {
  const o = online;
  const opt = (k, v, n) => `<button class="chip ${o[k] === v ? 'sel' : ''}" data-a="on-set" data-k="${k}" data-v="${v}" ${o.mode !== 'menu' ? 'disabled' : ''}>${n}</button>`;
  let lobby;
  if (o.mode === 'host') lobby = `<section class="card lobby"><h2>Deine Lobby</h2><p class="mute">Gib diesen Code deinem Gegner:</p><div class="lcode">${o.code.split('').map((c) => `<b>${c}</b>`).join('')}</div><p class="lwait">Warte auf Gegner …</p><div class="row"><button class="btn ghost" data-a="on-cancel">Abbrechen</button></div></section>`;
  else if (o.mode === 'join') lobby = `<section class="card lobby"><h2>Verbinde mit ${esc(o.code)} …</h2><p class="lwait">Suche die Lobby …</p><div class="row"><button class="btn ghost" data-a="on-cancel">Abbrechen</button></div></section>`;
  else lobby = `<section class="card"><h2>Lobby erstellen</h2>
      <h3>Runden</h3><div class="chips">${opt('rounds', 1, '1')}${opt('rounds', 3, '3')}${opt('rounds', 5, '5')}</div>
      <h3>Ort</h3><div class="chips">${opt('env', 'gym', 'Gym')}${opt('env', 'hall', 'Halle')}${opt('env', 'arena', 'Arena')}${opt('env', 'stadium', 'Stadion')}${opt('env', 'street', 'Straße')}</div>
      <div class="row"><button class="btn" data-a="on-host">Lobby erstellen</button></div></section>
    <section class="card"><h2>Beitreten</h2><p class="mute small">Code von deinem Gegner eingeben.</p>
      <input id="on-code" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="CODE" value="${esc(o.code)}" style="text-transform:uppercase;letter-spacing:.3em;font-size:24px;text-align:center">
      <div class="row"><button class="btn" data-a="on-join">Beitreten</button></div></section>`;
  return `
  <div class="page">
    <header class="phead"><button class="back" data-a="on-back">‹</button><h1>Online-Kampf <small class="mute">Beta</small></h1></header>
    ${o.err ? `<p class="warnline">${esc(o.err)}</p>` : ''}
    <section class="card"><h2>Dein Boxer</h2>
      <label class="small mute">Name</label><input id="on-name" maxlength="18" value="${esc(o.name)}" ${o.mode !== 'menu' ? 'disabled' : ''}>
      <h3>Stil</h3><div class="chips">${Object.entries(STYLES).map(([k, s2]) => opt('style', k, s2.n)).join('')}</div>
      <p class="mute small">Beide Boxer haben dieselben Grundwerte (60 + Stilbonus) – es entscheidet, wer besser boxt. Aussehen: dein Karriere-Boxer bzw. ein Zufalls-Look.</p>
    </section>
    ${lobby}
    <p class="mute small">Direktverbindung zwischen beiden Geräten (WebRTC) mit Rollback-Netcode. Im selben WLAN klappt das fast immer, über Mobilfunk nicht in jedem Netz. Maximal 2 Spieler pro Lobby. Beide brauchen dieselbe Spielversion.</p>
  </div>`;
}
function onlineDef() {
  const o = online;
  const st = {};
  for (const [k] of STATS) st[k] = clamp(Math.round(60 + (STYLES[o.style].bonus[k] || 0)), 10, 99);
  const street = o.env === 'street';
  return { name: o.name || 'Boxer', style: o.style, stance: o.stance, stats: st, look: { ...o.look, bare: street, pants: street ? '#2d3e5c' : null }, ...C.rollTraits(o.style) };
}
function onlineReset(err = '') {
  if (online.conn) online.conn.cancel();
  online.conn = null;
  if (online.tr) {
    try { online.tr.close(); } catch (e) {}
  }
  online.tr = null;
  online.mode = 'menu';
  online.err = err;
}
function onlineHost() {
  const o = online;
  o.code = NET.newCode();
  o.mode = 'host';
  o.err = '';
  const myDef = onlineDef();
  o.conn = NET.hostLobby(o.code, (tr) => {
    o.tr = tr;
    tr.onclose = () => {
      if (screen === 'online') {
        onlineReset('Der Gegner hat die Verbindung getrennt.');
        render();
      }
    };
    tr.onmsg = (m) => {
      if (m.t !== 'hello') return;
      if (m.v !== NET.NET_VERSION) {
        tr.send({ t: 'err', msg: 'Unterschiedliche Spielversionen – beide bitte die Seite neu laden.' });
        onlineReset('Dein Gegner hat eine andere Spielversion. Beide bitte die Seite neu laden.');
        return render();
      }
      const street = o.env === 'street';
      const simCfg = {
        a: myDef, b: m.def, rounds: street ? 1 : o.rounds, roundTime: app.settings.roundTime || 90, street,
        human: true, humanB: true, net: true, breakT: 12, introT: 5.2, threeKD: true,
        seed: Math.floor(Math.random() * 4294967296),
      };
      const venue = quickVenue(o.env);
      tr.send({ t: 'start', simCfg, env: street ? 'street' : 'arena', venue });
      netFight('a', tr, simCfg, street ? 'street' : 'arena', venue);
    };
  }, (err) => {
    onlineReset(err);
    render();
  });
  render();
}
function onlineJoin(code) {
  const o = online;
  o.code = NET.cleanCode(code);
  if (o.code.length !== 4) {
    o.err = 'Der Code hat 4 Zeichen.';
    return render();
  }
  o.mode = 'join';
  o.err = '';
  const myDef = onlineDef();
  o.conn = NET.joinLobby(o.code, (tr) => {
    o.tr = tr;
    tr.onclose = () => {
      if (screen === 'online') {
        onlineReset('Verbindung getrennt.');
        render();
      }
    };
    tr.onmsg = (m) => {
      if (m.t === 'err') {
        onlineReset(m.msg);
        return render();
      }
      if (m.t === 'start') netFight('b', tr, m.simCfg, m.env, m.venue);
    };
    tr.send({ t: 'hello', v: NET.NET_VERSION, def: myDef });
  }, (err) => {
    onlineReset(err);
    render();
  });
  render();
}
function netFight(me, tr, simCfg, env, venue) {
  const mine = me === 'a' ? simCfg.a : simCfg.b, theirs = me === 'a' ? simCfg.b : simCfg.a;
  // the view always shows you on the left (A); the simulation keeps host = A, guest = B
  const viewCfg = { ...simCfg, a: mine, b: theirs };
  online.conn = null;
  online.tr = null;
  launch(viewCfg, {
    aName: mine.name, bName: theirs.name, aRec: STYLES[mine.style].n, bRec: STYLES[theirs.style].n, env, envOpts: venue,
    subtitle: 'Online-Kampf', net: { me, tr, simCfg },
  }, (res, fight) => {
    app.backdrop();
    online.mode = 'menu';
    online.err = !res ? 'Kampf abgebrochen.' : '';
    go('online');
    if (res) toast([res.winner === 'a' ? `Sieg gegen ${theirs.name} (${res.method}).` : res.winner ? `Niederlage gegen ${theirs.name} (${res.method}).` : `Unentschieden gegen ${theirs.name}.`]);
  });
}

// ---------- quick fight ----------
function quickHTML() {
  const q = quick;
  const opt = (k, v, n) => `<button class="chip ${q[k] === v ? 'sel' : ''}" data-a="q" data-k="${k}" data-v="${v}">${n}</button>`;
  return `
  <div class="page">
    <header class="phead"><button class="back" data-a="title">‹</button><h1>Schnellkampf</h1></header>
    <section class="card">
      <div class="vs"><div class="vs-a">${pimg(q.lookA, 'idle0', false, 2)}<b>Du</b></div><div class="vs-mid"><span>VS</span></div><div class="vs-b">${pimg(q.lookB, 'idle0', true, 2)}<b>Gegner</b></div></div>
      <h3>Dein Stil</h3><div class="chips">${Object.entries(STYLES).map(([k, s]) => opt('sa', k, s.n)).join('')}</div>
      <h3>Gegner-Stil</h3><div class="chips">${Object.entries(STYLES).map(([k, s]) => opt('sb', k, s.n)).join('')}</div>
      <h3>Gegnerstärke</h3><div class="chips">${opt('lvl', 40, 'Aufbaugegner')}${opt('lvl', 55, 'Gleichwertig')}${opt('lvl', 70, 'Weltklasse')}${opt('lvl', 85, 'Champion')}</div>
      <h3>Runden</h3><div class="chips">${opt('rounds', 3, '3')}${opt('rounds', 6, '6')}${opt('rounds', 12, '12')}</div>
      <h3>Ort</h3><div class="chips">${opt('env', 'gym', 'Gym')}${opt('env', 'hall', 'Halle')}${opt('env', 'arena', 'Arena')}${opt('env', 'stadium', 'Stadion')}${opt('env', 'street', 'Straße (ohne Handschuhe)')}</div>
      <div class="row"><button class="btn ghost sm" data-a="q-reroll">Neue Looks</button></div>
    </section>
    <div class="row sticky"><button class="btn big" data-a="q-go">Kampf!</button></div>
  </div>`;
}
function quickVenue(k) {
  if (k === 'gym') return { tier: 'gym', crowd: 0, banner: 'BOXCLUB EINTRACHT', sub: 'SPARRING' };
  if (k === 'hall') return { tier: 'hall', theme: pick(['kanal', 'kiez', 'zelt', 'stadthalle', 'messe', 'west']), crowd: 0.6, banner: 'KAMPFNACHT', sub: 'SCHNELLKAMPF' };
  if (k === 'stadium') return { tier: 'stadium', crowd: 1, banner: 'WELTMEISTERSCHAFT', sub: 'SCHNELLKAMPF' };
  return { tier: 'arena', crowd: 0.9 };
}
function newQuick() {
  const sv = C.loadSave();
  return { sa: 'allround', sb: pick(Object.keys(STYLES)), lvl: 55, rounds: 3, env: 'arena', lookA: sv ? sv.boxer.look : C.randomLook(), lookB: C.randomLook() };
}

// ---------- events ----------
function showEvent() {
  const ev = C.S.event;
  if (!ev) return;
  modal(`<h2>Ereignis</h2><p>${esc(ev.t)}</p><div class="col">${ev.o.map((o, i) => `<button class="btn ${i ? 'ghost' : ''}" data-a="event" data-v="${i}">${esc(o)}</button>`).join('')}</div>`);
}

// ---------- fights ----------
// new career: sparring against the brother at 17 ends with his illegal headbutt
function prologue() {
  const S = C.S, b = C.brother();
  const bn = b ? b.name.split(' ')[0] : 'Dein Bruder';
  const gap = Math.max(1, Math.round(S.boxer.age) - 17);
  const bAge = b ? Math.max(18, Math.round(b.age) - gap) : 21;
  if (!S.story) S.story = { stage: 0, fights: 0 };
  S.story.prologue = true;
  C.save();
  const later = gap === 1 ? 'Ein Jahr später' : `${gap} Jahre später`;
  const belt = C.giveBrotherBelt();
  const finish = () => {
    app.backdrop();
    tab = 'home';
    go('hub');
    toast([S.amateur ? 'Willkommen zurück im Boxclub. Gewinne Amateurtitel, dann werde Profi.' : 'Willkommen bei den Profis. Onkel Kalle ist dein erster Manager.']);
  };
  if (window.__NOPRO) return finish();
  const me = S.boxer, look = me.look;
  // at 17 they still spar in T-shirts
  const broLook = { ...(b?.look || {}), skin: look.skin, hairCol: look.hairCol, shorts: '#1f5fbf', gloves: '#1f5fbf', trim: '#f4f1ea', beard: false, stache: false, tat: false, bare: false, shirt: '#2b3a55' };
  const youLook = { ...look, beard: false, stache: false, tat: false, shirt: '#9aa0a6' };
  if (!broLook.hair || broLook.hair === look.hair) broLook.hair = look.hair === 'kurz' ? 'locken' : 'kurz';
  const hs = (l) => headshot({ shorts: '#333', gloves: '#333', trim: '#999', ...l }, true, 0, 4, 'relax0');
  const F = {
    me: hs(youLook),
    bro: hs(broLook),
    coach: hs({ skin: 1, hair: 'glatze', hairCol: '#9a948b', beard: true, shirt: '#2b2f3a' }),
    doc: hs({ skin: 0, hair: 'kurz', hairCol: '#e8e4dc', shirt: '#e9eef2' }),
    mom: hs({ skin: look.skin, hair: 'zopf', hairCol: look.hairCol, shirt: '#8c4a6a' }),
  };
  const first = me.name.split(' ')[0];
  const after = () =>
    dialog([
      { text: 'Uniklinik. Drei Stunden später.' },
      { who: 'Ärztin', face: F.doc, text: 'Augenhöhlenbruch links und eine schwere Gehirnerschütterung.' },
      { who: 'Ärztin', face: F.doc, text: 'Ein Jahr kein Kontakt. Mindestens. Ob du danach wieder boxen kannst, sehen wir dann.' },
      { who: 'Mama', face: F.mom, text: `${bn} ist nicht gekommen. Er hat noch am selben Abend beim Promoter unterschrieben.` },
      { who: 'Mama', face: F.mom, text: `Er packt gerade seine Sachen, ${first}. Er sagt, er kommt nicht zurück.` },
      { text: later + '.' },
      { text: `${b ? b.name : bn}, „${b?.nick || 'Der Prinz'}“. Profi, Weltmeister des ${belt ? belt.id : 'IBR'}, Nummer ${b ? S.pool.indexOf(b) + 1 : 3} der Welt. Sein Gesicht hängt an der Bushaltestelle vor dem Gym.`, pic: belt && b ? championPoster({ ...b.look, shirt: null, bare: false }, belt.id, (S.pool.find((p) => p !== b && !p.bro) || b).look) : null },
      { who: first, face: F.me, text: gap > 1 ? 'Ein Jahr verloren. Danach habe ich mich durch die Amateure zurückgekämpft. Jetzt bin ich dran.' : 'Die Narbe über dem Auge bleibt. Ich auch.' },
      { who: 'Coach', face: F.coach, text: 'Willkommen zurück, Junge. Diesmal machen wir es richtig.' },
    ], { onEnd: finish, onSkip: finish, dark: true });
  launch({
    a: { name: me.name, style: me.style, stats: Object.fromEntries(STATS.map(([k]) => [k, 55])), look: youLook, stance: me.stance },
    b: { name: b ? b.name : bn, style: b?.style || 'allround', stats: Object.fromEntries(STATS.map(([k]) => [k, 48])), look: broLook, stance: b?.stance },
    rounds: 1, roundTime: 180, human: true, diff: 'dummy', dmgMul: 0.5,
  }, {
    aName: me.name, bName: b ? b.name : bn, aRec: '17 Jahre', bRec: bAge + ' Jahre', env: 'arena', envOpts: { crowd: 0, tier: 'gym', banner: 'BOXCLUB EINTRACHT', sub: 'SPARRING' }, tutorial: true, subtitle: 'Hake oben alle Übungen ab', coachA: COACH_LOOKS.jupp,
    prologue: {
      bro: bn,
      faces: { coach: F.coach, bro: F.bro, me: F.me },
      intro: [
        { text: (gap === 1 ? 'Ein Jahr' : gap + ' Jahre') + ' vor dem Debüt. Boxclub Eintracht, kurz vor Feierabend.' },
        { who: 'Coach', face: F.coach, text: 'Heute sitzt ein Promoter aus der Stadt am Ring. Also reißt euch zusammen.' },
        { who: bn, face: F.bro, text: 'Keine Sorge, Coach. Ich pass auf den Kleinen auf.' },
        { who: first, face: F.me, text: `Ich bin 17, ${bn}. Nicht mehr klein.` },
        { who: 'Coach', face: F.coach, text: 'Eine lockere Runde. Zeig mir alles: bewegen, Jab, Haken, Körper, blocken, ausweichen. Oben links hakst du ab.' },
      ],
    },
  }, () => after());
}
function launch(cfg, meta, done) {
  screen = 'fight';
  render();
  app.startFight(cfg, meta, done);
}
function careerFight(play, keepFix = false) {
  const S = C.S, nx = S.next;
  const wi = C.weighIn();
  nx.weighMiss = !wi.ok;
  const cfg = {
    a: C.playerDef(), b: C.oppDef(nx.opp, nx.oppBoost), rounds: nx.rounds, roundTime: app.settings.roundTime,
    amateur: S.amateur, human: play, diff: app.settings.diff, threeKD: true, title: ['title', 'unify', 'defense'].includes(nx.kind), headbutt: nx.kind === 'brother',
  };
  const fixActive = C.S.fix && C.S.fix.opp === nx.opp.id;
  // simulating a fight with an agreed fix always plays the fix as agreed
  if (!play && fixActive) keepFix = true;
  const finish = (res) => {
    let fx = null;
    if (fixActive) {
      fx = C.settleFix(!!keepFix, res);
      if (fx.withhold) {
        nx.purse = 0;
        nx.ppv = 0;
      }
    }
    report = C.applyFight(res);
    if (fx) report.lines.unshift(...fx.lines);
    const msgs = C.endWeek();
    if (msgs.length) setTimeout(() => toast(msgs), 600);
    app.backdrop();
    go('report');
  };
  if (!play) {
    let r = simulate({ ...cfg, cutmanA: C.cutman().skill, cutmanB: 0.7 });
    // test build: always win the simulation (unless a fix is kept on purpose)
    for (let i = 0; C.isGod() && !keepFix && r.winner !== 'a' && i < 40; i++) r = simulate({ ...cfg, cutmanA: C.cutman().skill, cutmanB: 0.7 });
    if (C.isGod() && !keepFix && r.winner !== 'a') {
      r.winner = 'a';
      r.method = 'UD';
      if (r.cards) r.cards = r.cards.map(([x, y]) => [Math.max(x, y) + (x === y ? 1 : 0), Math.min(x, y)]);
    }
    if (keepFix) {
      r.winner = 'b';
      r.method = 'KO';
      r.round = Math.min(C.S.fix.round, nx.rounds);
      r.time = 40 + Math.random() * 80;
      r.a.kdTotal = Math.max(1, r.a.kdTotal);
    }
    finish(r);
    return;
  }
  const go2 = () => launch(cfg, {
    aName: S.boxer.name, bName: nx.opp.name, aRec: S.amateur ? S.am.w + '-' + S.am.l : C.recStr(), bRec: `${nx.opp.w}-${nx.opp.l}`, noCoach: S.team.trainer === 'none', coachA: COACH_LOOKS[S.team.trainer] || COACH_LOOKS.jupp,
    env: 'arena', envOpts: (() => { const v = C.venueLook(nx.venue); return { crowd: v.crowd, tier: v.tier, theme: v.theme, banner: v.banner, sub: v.sub, accent: nx.org ? ORGS.find((o) => o.id === nx.org).c : undefined, spons: C.eveningSponsors() }; })(),
    career: true, cutA: C.cutman().skill, cutB: 0.7, cutName: C.cutman().id === 'none' ? 'dein Trainer' : C.cutman().n, subtitle: nx.venue.n,
    title: !!nx.org && ['title', 'unify', 'defense', 'brother'].includes(nx.kind), org: nx.org, kind: nx.kind, defend: !!nx.broDefend,
  }, (res) => {
    if (!res) return go('hub');
    finish(res);
  });
  // the brother duel starts in the catacombs, like the prologue ended
  if (nx.kind === 'brother') return lockerRoom(nx, go2);
  go2();
}
function lockerRoom(nx, go) {
  const S = C.S, b = C.brother() || nx.opp, me = S.boxer;
  const bn = b.name.split(' ')[0], first = me.name.split(' ')[0];
  const hs = (l) => headshot({ shorts: '#333', gloves: '#333', trim: '#999', ...l }, true, 0, 4, 'relax0');
  const F = { me: hs({ ...me.look, shirt: '#9aa0a6' }), bro: hs({ ...b.look, shirt: '#2b3a55' }), coach: hs({ skin: 1, hair: 'glatze', hairCol: '#9a948b', beard: true, shirt: '#2b2f3a' }) };
  const coach = C.trainer().id === 'none' ? null : C.trainer().n.split(' ').pop();
  const again = (S.story && S.story.fights) > 0;
  const lines = [
    { text: `${nx.venue.n}, Katakomben. Noch 40 Minuten bis zum Einlauf. Durch die Wände dröhnt das Publikum.` },
    coach ? { who: coach, face: F.coach, text: 'Hände sind getapt. Atme. Da drin steht heute nur ein Gegner – egal, wie er heißt.' } : { who: first, face: F.me, text: 'Kein Trainer, keine Ecke. Nur ich und er. Wie früher.' },
    { text: `Die Tür geht auf. ${bn} lehnt im Türrahmen. Bademantel, Gürtel über der Schulter.` },
    again
      ? { who: bn, face: F.bro, text: 'Nochmal? Reicht dir eine Lektion nicht, Kleiner?' }
      : { who: bn, face: F.bro, text: 'Na, Kleiner. Hast dich verlaufen? Die Kabinen für die Vorkämpfe sind unten.' },
    { who: first, face: F.me, text: 'Ich bin der Hauptkampf. Genau wie du.' },
    { who: bn, face: F.bro, text: 'Mama sitzt in der ersten Reihe. Ich hab ihr gesagt, sie soll wegschauen, wenn es weh tut.' },
    ...(S.story && S.story.prologue
      ? [
          { who: first, face: F.me, text: 'Sie hat damals auch hingeschaut. Als du nach dem Gong deinen Kopf benutzt hast.' },
          { who: bn, face: F.bro, text: 'Das war ein Unfall.' },
          { who: first, face: F.me, text: 'Die Narbe über meinem Auge sieht das anders. Heute nicht, Bruder. Heute bin ich nicht 17, und heute ist der Ringrichter wach.' },
        ]
      : [
          { who: first, face: F.me, text: 'Sie hat dich zwei Jahre nicht gesehen. Nicht mal an ihrem Geburtstag.' },
          { who: bn, face: F.bro, text: 'Ich hatte zu tun. Weltmeister wird man nicht vom Sofa aus.' },
          { who: first, face: F.me, text: 'Heute hast du Zeit. Zwölf Runden lang. Und falls du wieder mit dem Kopf kommst wie im Sparring früher – heute guckt die ganze Welt zu.' },
        ]),
    { who: bn, face: F.bro, text: '… Wir sehen uns im Ring.' },
    { text: 'Die Tür fällt ins Schloss.' },
    coach ? { who: coach, face: F.coach, text: 'Wenn er den Kopf senkt: weg da. Ausweichen oder Block. Den Rest machst du mit den Händen.' } : { who: first, face: F.me, text: 'Wenn er den Kopf senkt, bin ich weg. Diesmal schon.' },
  ];
  screen = 'fight';
  render();
  dialog(lines, { onEnd: go, onSkip: go, dark: true });
}
function clubFight(o) {
  const S = C.S;
  const turf = o.type === 'gangfight';
  const opp = C.genFighter(Math.min(1900, S.rating + (turf ? (o.boss ? 200 : 60) : 150)), S.boxer.wc, { style: pick(['slugger', 'swarmer', 'allround']), bare: true });
  opp.nick = pick(turf ? ['Kettenhund', 'Der Zahnarzt', 'Brecheisen', 'Hafenratte', 'Stiernacken', 'Der Lange'] : ['Der Schlächter', 'Panzer', 'Eisenkiefer', 'Bulldogge']);
  opp.type = turf ? 'Schläger von ' + C.gangName(C.enemyOf(o.gang)) : 'Champion der Konkurrenz';
  launch({ a: C.playerDef(true), b: C.oppDef(opp), rounds: 1, roundTime: 240, street: true, human: true, diff: app.settings.diff }, {
    aName: S.boxer.name, bName: '„' + opp.nick + '“', aRec: C.gangName(o.gang), bRec: turf ? C.gangName(C.enemyOf(o.gang)) : 'Rivalen-Gang', env: 'street', career: true, subtitle: turf ? 'Revierkampf' : 'Clubhaus', cutA: 0.2, cutB: 0.2,
  }, (res) => {
    if (!res) return go('hub');
    res.oppObj = opp;
    const r = C.applyClubFight(res, o);
    r.street = true;
    const msgs = C.endWeek();
    report = r;
    if (msgs.length) setTimeout(() => toast(msgs), 400);
    app.backdrop();
    go('report');
  });
}
function rivalFight() {
  if (C.S.rivalCall) streetFight(null, C.S.rivalCall);
}
function streetFight(id, given) {
  const S = C.S;
  const off = given || S.street.find((s) => s.id === id);
  if (!off) return;
  launch({ a: C.playerDef(true), b: C.oppDef(off.opp), rounds: 1, roundTime: 240, street: true, human: true, diff: app.settings.diff }, {
    aName: S.boxer.name, bName: off.rival ? off.opp.name : '„' + off.opp.nick + '“', aRec: 'Straßenruf ' + Math.round(S.rep), bRec: off.opp.type, env: 'street', career: true, subtitle: off.loc, cutA: 0.2, cutB: 0.2,
  }, (res) => {
    if (!res) return go('hub');
    const r = C.applyStreet(res, off);
    r.street = true;
    const msgs = C.endWeek();
    report = r;
    if (msgs.length) setTimeout(() => toast(msgs), 400);
    app.backdrop();
    go('report');
  });
}

// ---------- input ----------
let loanAmt = 2500;
function loanInfo(v) {
  const r = C.loanRate('bank', v);
  return `<b class="lamt">${eur(v)}</b><span>${eur(r)} pro Woche · Zinsen gesamt ${eur(r * 52 - v)}</span>`;
}
function loanSlider(bl) {
  const v = clamp(Math.round(loanAmt / 500) * 500, 1000, bl);
  const pct = bl > 1000 ? ((v - 1000) / (bl - 1000)) * 100 : 100;
  return `<div class="loanbox"><div class="lhead"><b>Bankkredit</b><small>9 % Zinsen · 52 Wochen · bis ${eur(bl)}</small></div>
    <div class="linfo">${loanInfo(v)}</div>
    <input type="range" class="lrange" id="loan-amt" min="1000" max="${bl}" step="500" value="${v}" style="--p:${pct}%" ${bl <= 1000 ? 'disabled' : ''} aria-label="Kreditbetrag">
    <div class="lscale"><small>${eur(1000)}</small><small>${eur(bl)}</small></div>
    <button class="btn" data-a="loan" data-k="bank" data-v="${v}" id="loan-go">${eur(v)} beantragen</button></div>`;
}

function onInput(e) {
  const t = e.target;
  if (t.id === 'on-name' && online) {
    online.name = t.value.slice(0, 18);
    return;
  }
  if (t.id === 'on-code' && online) {
    online.code = NET.cleanCode(t.value);
    return;
  }
  if (t.id === 'loan-amt') {
    const v = +t.value;
    loanAmt = v;
    const mn = +t.min, mx = +t.max;
    t.style.setProperty('--p', (mx > mn ? ((v - mn) / (mx - mn)) * 100 : 100) + '%');
    const box = t.closest('.loanbox');
    box.querySelector('.linfo').innerHTML = loanInfo(v);
    const b = box.querySelector('#loan-go');
    b.dataset.v = v;
    b.textContent = `${eur(v)} beantragen`;
    return;
  }
  if (screen === 'create' && draft) {
    if (t.id === 'f-name') draft.name = t.value;
    if (t.id === 'f-nick') draft.nick = t.value;
    if (t.id === 'f-country') draft.country = t.value;
    if (t.id === 'f-wc' && e.type === 'change') {
      draft.wc = +t.value;
      rerenderKeepScroll();
    }
  }
}

function showMonth() {
  const r = C.lastMonthReport();
  if (!r) return;
  C.seeMonthReport();
  const sg = (x, f = (v) => v) => (x > 0 ? '+' : x < 0 ? '−' : '±') + f(Math.abs(x));
  const kv = (k, v, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
  const rk = (x) => (x ? '#' + x : 'ungerankt');
  const st = r.stats.length ? r.stats.slice(0, 4).map(([n, d]) => `${n} ${sg(d, (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 1 }))}`).join(' · ') : 'keine Veränderung';
  modal(`<h2>Monatsbilanz · Monat ${r.m}</h2>
    ${kv('Kontostand', `${eur(r.moneyNow)} (${sg(r.money, eur)})`, r.money >= 0 ? 'pos' : 'neg')}
    ${r.earned ? kv('Kampfeinnahmen netto', eur(r.earned), 'pos') : ''}
    ${kv('Kämpfe', r.fights ? `${r.fights} (${r.wins} Siege)` : 'keine')}
    ${kv('Rangliste', r.rankOld === r.rankNew ? rk(r.rankNew) : `${rk(r.rankOld)} → ${rk(r.rankNew)}`, r.rankNew && (!r.rankOld || r.rankNew < r.rankOld) ? 'pos' : r.rankOld && (!r.rankNew || r.rankNew > r.rankOld) ? 'neg' : '')}
    ${kv('Bekanntheit', sg(Math.round(r.fame)), r.fame > 0 ? 'pos' : r.fame < 0 ? 'neg' : '')}
    <p class="small"><b>Werte:</b> ${esc(st)}</p>
    ${kv('Energie', r.energy, r.energy < 35 ? 'neg' : '')}
    ${kv('Gewicht', esc(r.weight))}
    ${r.injuries.length ? kv('Verletzt', esc(r.injuries.join(', ')), 'neg') : ''}
    ${r.loans > 0 ? kv('Offene Kredite', eur(r.loans), 'neg') : ''}
    <div class="row"><button class="btn" data-a="closemodal">Weiter</button></div>`);
}
function afterWeek(msgs) {
  const more = C.endWeek();
  const f = C.takeFresh();
  const deal = f.filter((m) => C.isDealKey(m.key)), rest = f.filter((m) => !C.isDealKey(m.key));
  if (!deal.length || more.length || msgs.length || rest.length) toast([...msgs, ...more], rest);
  if (deal.length) setTimeout(() => toast([], deal, 'sponsor'), more.length || msgs.length || rest.length ? 3800 : 0);
  sfx.ui();
  rerenderKeepScroll();
  setTimeout(eventPopup, 450);
}

// actions with lasting consequences ask first: [title, text, confirm label]
function confirmText(a, v, k) {
  const S = C.S;
  const lux = () => LUXURY.find((x) => x.id === v), ast = () => ASSETS.find((x) => x.id === v);
  switch (a) {
    case 'decline': {
      const o = S.offers.find((x) => String(x.id) === String(v));
      return ['Angebot ablehnen?', `${o ? 'Der Kampf gegen ' + o.opp.name : 'Dieses Angebot'} ist dann weg und kommt nicht wieder.`, 'Ablehnen'];
    }
    case 'cancelfight':
      return ['Kampf absagen?', 'Promoter und Fans sind verärgert: Bekanntheit −3 und schlechtere Laune. Das lässt sich nicht rückgängig machen.', 'Absagen'];
    case 'loan':
      return ['Kredit aufnehmen?', C.loanDesc(k || 'bank', +v) + '. Die Rate wird jede Woche automatisch abgebucht.', k === 'bank' || !k ? 'Beantragen' : 'Aufnehmen'];
    case 'jobquit':
      return ['Job kündigen?', 'Der Vertrag endet sofort, die restlichen Wochen werden nicht bezahlt.', 'Kündigen'];
    case 'lux-buy': {
      const it = lux();
      return it && ['Kaufen?', `${it.n} für ${eur(it.price)}. Beim Wiederverkauf bekommst du etwa ${Math.round((it.resale || 0) * 100)} % zurück.`, 'Kaufen'];
    }
    case 'lux-sell': {
      const it = lux();
      return it && ['Verkaufen?', `${it.n} wird für etwa ${eur(it.price * (it.resale || 0))} verkauft.`, 'Verkaufen'];
    }
    case 'asset-buy': {
      const it = ast();
      return it && ['Investieren?', `${it.n} für ${eur(it.price)}.${it.fail ? ' Das Projekt kann scheitern – dann ist das Geld weg.' : ''}`, 'Investieren'];
    }
    case 'asset-sell': {
      const it = ast();
      return it && ['Verkaufen?', `${it.n} verkaufen${it.fee ? ` (Gebühren/Abschlag ca. ${Math.round(it.fee * 100)} %)` : ''}.`, 'Verkaufen'];
    }
    case 'divest':
      return ['Anlage auflösen?', 'Der aktuelle Wert wird ausgezahlt. Kursgewinne danach verpasst du.', 'Auflösen'];
    case 'move':
      return ['Umziehen?', 'Die Kaution und der Umzug kosten Geld, die neue Miete gilt ab sofort.', 'Umziehen'];
    case 'hire':
      if (!C.S.team || !C.S.team[k]) return null;
      return ['Wechseln?', 'Dein bisheriger ' + ({ trainer: 'Trainer', manager: 'Manager', cutman: 'Cutman', promoter: 'Promoter' }[k] || 'Partner') + ' wird ersetzt.', 'Wechseln'];
    case 'gangjoin':
      return ['Der Gang anschließen?', `${C.gangName(v)} erwarten, dass du dich regelmäßig zeigst. ${C.gangName(C.enemyOf(v))} werden zu deinen Feinden – Überfälle inklusive.`, 'Anschließen'];
    case 'gangleave':
      return ['Austreten?', 'Einfach gehen kränkt die Gang. Danach sind sie sauer auf dich.', 'Austreten'];
    case 'turnpro':
      return ['Profi werden?', 'Du verlässt die Amateure endgültig. Es gibt kein Zurück.', 'Profi werden'];
    case 'gang-yes':
      return ['Wirklich?', 'Illegale Sachen können dir Ärger mit der Polizei und den Gangs einbringen.', 'Machen'];
  }
  return null;
}
function onClick(e) {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  initAudio();
  lobbyMusic();
  const a = b.dataset.a, v = b.dataset.v, k = b.dataset.k;
  if (b.dataset.ok) modal(null);
  else {
    const cf = confirmText(a, v, k);
    if (cf) {
      sfx.ui('tap');
      modal(`<h2>${esc(cf[0])}</h2><p>${esc(cf[1])}</p><div class="row"><button class="btn" data-a="${esc(a)}" ${v !== undefined ? `data-v="${esc(v)}"` : ''} ${k !== undefined ? `data-k="${esc(k)}"` : ''} data-ok="1">${esc(cf[2])}</button><button class="btn ghost" data-a="closemodal">Abbrechen</button></div>`);
      return;
    }
  }
  // app open/close make their own sound; ending the week confirms
  if (!['tab', 'app', 'home', 'top'].includes(a)) sfx.ui(['rest', 'job', 'reha', 'train', 'accept'].includes(a) ? 'confirm' : ['set', 'diet', 'stance', 'sig', 'style', 'look'].includes(a) ? 'toggle' : ['decline', 'closemodal', 'cancelfight'].includes(a) ? 'back' : 'tap');
  switch (a) {
    case 'app':
      openFrom = b.getBoundingClientRect();
      return openApp(v);
    case 'tour':
      tourStep = 0;
      return openApp('home');
    case 'tour-next':
      tourStep++;
      return showTour();
    case 'tour-end':
      return endTour();
    case 'home':
      return openApp('home');
    case 'top':
      return ui().scrollTo({ top: 0, behavior: 'smooth' });
    case 'rivalfight':
      return rivalFight();
    case 'title':
      app.backdrop();
      return go('title');
    case 'continue': {
      const sv = C.loadSave();
      if (!sv) return;
      C.setS(sv);
      app.backdrop();
      return go('hub', 'home');
    }
    case 'newcareer':
      draft = newDraft();
      return go('create');
    case 'quick':
      quick = newQuick();
      return go('quick');
    case 'online':
      online = newOnline();
      return go('online');
    case 'on-set':
      online[k] = isNaN(+v) ? v : +v;
      return rerenderKeepScroll();
    case 'on-host':
      return onlineHost();
    case 'on-join':
      return onlineJoin((document.getElementById('on-code') || {}).value);
    case 'on-cancel':
      onlineReset();
      return render();
    case 'on-back':
      onlineReset();
      return go('title');
    case 'settings':
      modal(settingsCard().replace('<section class="card">', '<div>').replace(/<\/section>$/, '</div>') + '<div class="row"><button class="btn" data-a="closemodal">Fertig</button></div>');
      return;
    case 'qh':
      modal(`<h2>${esc(v)}</h2><p>${esc(helpText(v))}</p><div class="row"><button class="btn" data-a="closemodal">Verstanden</button><button class="btn ghost" data-a="qhall">Alle Erklärungen</button></div>`);
      return;
    case 'qhall':
      modal(null);
      return openApp('hilfe');
    case 'closemodal':
      return modal(null);
    case 'tutorial': {
      if (tourStep >= 0) endTour();
      const back = screen === 'hub' && C.S ? 'hub' : 'title';
      return launch({
        a: { name: 'Du', style: 'allround', stats: Object.fromEntries(STATS.map(([k]) => [k, 60])), look: (C.loadSave() || {}).boxer?.look || { skin: 2, hair: 'kurz', shorts: '#c8102e', gloves: '#c8102e', trim: '#f2c230' } },
        b: { name: 'Sparringspartner', style: 'allround', stats: Object.fromEntries(STATS.map(([k]) => [k, 40])), look: { skin: 4, hair: 'glatze', shorts: '#1f5fbf', gloves: '#1f5fbf', trim: '#f4f1ea' } },
        rounds: 1, roundTime: 180, human: true, diff: 'dummy', dmgMul: 0.5,
      }, { aName: 'Du', bName: 'Sparringspartner', aRec: 'Training', bRec: 'locker', env: 'arena', envOpts: { crowd: 0, tier: 'gym', banner: 'BOXCLUB EINTRACHT', sub: 'TRAINING' }, tutorial: true, subtitle: 'Hake alle Übungen ab' }, () => {
        app.backdrop();
        go(back);
      });
    }
    case 'hub':
      return go('hub');
    case 'tab':
      return openApp(v);
    case 'look':
      draft.look[k] = k === 'skin' ? +v : v;
      return rerenderKeepScroll();
    case 'colorpick': {
      const old = draft.look[k];
      let raf = 0;
      // live preview on the boxer while picking
      const live = (hex) => {
        draft.look[k] = hex;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const pv = ui().querySelector('.pv');
          if (pv) pv.innerHTML = pimg(draft.look, 'idle0', false, 4);
        });
      };
      openColorPicker({ shorts: 'Farbe der Hose', trim: 'Farbe der Streifen', gloves: 'Farbe der Handschuhe' }[k] || 'Farbe', old, (hex) => {
        draft.look[k] = hex || old;
        rerenderKeepScroll();
      }, live);
      return;
    }
    case 'beard':
      draft.look.beard = !draft.look.beard;
      return rerenderKeepScroll();
    case 'pose': {
      const pv = ui().querySelector('.pv');
      pv.innerHTML = pimg(draft.look, v, false, 4);
      setTimeout(() => pv && (pv.innerHTML = pimg(draft.look, 'idle0', false, 4)), 700);
      return;
    }
    case 'start':
      draft.start = v;
      return rerenderKeepScroll();
    case 'style':
      draft.style = v;
      if (!STYLE_SIGS[v].includes(draft.sig[0])) draft.sig = [STYLE_SIGS[v][0]];
      return rerenderKeepScroll();
    case 'stance':
      draft.stance = v;
      return rerenderKeepScroll();
    case 'sig':
      draft.sig = [v];
      return rerenderKeepScroll();
    case 'ptsel':
      draft.ptSel = v;
      return rerenderKeepScroll();
    case 'ptreset':
      for (const x of Object.keys(draft.points)) draft.points[x] = 0;
      return rerenderKeepScroll();
    case 'pt': {
      const used = Object.values(draft.points).reduce((x, y) => x + y, 0);
      const d = +v;
      if (d > 0 && (used >= POINTS || draft.points[k] >= 8)) return;
      draft.points[k] = clamp(draft.points[k] + d, 0, 8);
      return rerenderKeepScroll();
    }
    case 'create': {
      draft.name = (draft.name || '').trim() || 'Namenlos';
      draft.nick = (draft.nick || '').trim() || 'Der Neue';
      C.newCareer(draft);
      if (C.isGod()) setTimeout(() => toast(['Test-Build aktiv: alle Werte 99, maximale Bekanntheit, jede Simulation gewonnen.']), 400);
      return prologue();
    }
    case 'reha':
      return afterWeek(C.doReha());
    case 'rest':
      // the rest itself is visible in the battery; only side effects get a banner
      return afterWeek(C.doRest().filter((m) => !m.startsWith('Ruhewoche:')));
    case 'job':
      if (!C.startContract(k, +v)) return toast(['Diesen Job kannst du gerade nicht annehmen.']);
      return runContract();
    case 'jobgo':
      return runContract();
    case 'jobquit':
      toast([C.quitContract()]);
      return rerenderKeepScroll();
    case 'train': {
      // the gains are already shown as preview and in the stats; only side effects (injuries etc.) get a banner
      const T = TRAINING.find((x) => x.id === v);
      return afterWeek(C.doTraining(v).filter((m) => !m.startsWith(T.n + ':') && !/^(Zweimal|Dreimal) dasselbe/.test(m)));
    }
    case 'month':
      return showMonth();
    case 'diet':
      toast([C.setDiet(v)]);
      return rerenderKeepScroll();
    case 'gym':
      toast([C.joinGym(v)]);
      return rerenderKeepScroll();
    case 'wc': {
      const to = WEIGHTS[C.S.boxer.wc + +v];
      modal(`<h2>Ins ${esc(to.n)} wechseln?</h2><p>${+v > 0 ? 'Größere Gegner. Schlagkraft und Kinn steigen, Schnelligkeit sinkt.' : 'Kleinere, schnellere Gegner. Du wirst schneller, verlierst aber Wucht und Kinn – und musst Gewicht machen.'}</p><p class="mute small">Neue Rangliste (Wertung −80). ${C.myBelts().length ? 'Deine Gürtel werden frei. ' : ''}Nächster Wechsel frühestens in 26 Wochen.</p><div class="row"><button class="btn" data-a="wc-yes" data-v="${v}">Wechseln</button><button class="btn ghost" data-a="closemodal">Abbrechen</button></div>`);
      return;
    }
    case 'wc-yes':
      modal(null);
      toast([C.changeClass(+v)]);
      return rerenderKeepScroll();
    case 'gomoney':
      return openApp('bank');
    case 'bizsub':
      bizSub = v;
      return rerenderKeepScroll();
    case 'lux-buy':
      toast([C.buyLux(v)]);
      return rerenderKeepScroll();
    case 'lux-sell':
      toast([C.sellLux(v)]);
      return rerenderKeepScroll();
    case 'inv':
      toast([C.invest(k, v === 'all' ? C.S.money : +v)]);
      return rerenderKeepScroll();
    case 'divest':
      toast([C.divest(k, +v)]);
      return rerenderKeepScroll();
    case 'asset-buy':
      toast([C.buyAsset(v)]);
      return rerenderKeepScroll();
    case 'asset-sell':
      toast([C.sellAsset(v)]);
      return rerenderKeepScroll();
    case 'peace':
      toast([C.buyPeace(v)]);
      return rerenderKeepScroll();
    case 'gang-no':
      toast([C.declineGang(v)]);
      return rerenderKeepScroll();
    case 'arch':
      return showArch(v);
    case 'archall':
      archAll = !archAll;
      return rerenderKeepScroll();
    case 'gangjoin':
      toast([C.joinGang(v)]);
      return rerenderKeepScroll();
    case 'gangleave':
      toast([C.leaveGang()]);
      return rerenderKeepScroll();
    case 'gang-yes': {
      const r = C.acceptGang(v);
      if (r.fight) return clubFight(r.fight);
      if (r.week) return afterWeek(r.msgs);
      toast(r.msgs);
      return rerenderKeepScroll();
    }
    case 'fix-keep':
      return careerFight(false, true);
    case 'move':
      toast([C.moveTo(v)]);
      return rerenderKeepScroll();
    case 'loan':
      toast([C.takeLoan(k || 'bank', +v)]);
      return rerenderKeepScroll();
    case 'payoff':
      toast([C.payOff(v)]);
      return rerenderKeepScroll();
    case 'promo':
      toast(C.doPromo(v));
      return rerenderKeepScroll();
    case 'accept':
      C.acceptOffer(v);
      tab = 'home';
      return go('hub');
    case 'decline':
      C.declineOffer(v);
      return rerenderKeepScroll();
    case 'cancelfight':
      C.cancelFight();
      return go('hub', 'home');
    case 'turnpro':
      C.turnPro();
      toast(['Du bist Profi! Onkel Kalle managt dich vorerst – suche dir bessere Leute, sobald du bekannter bist.']);
      return rerenderKeepScroll();
    case 'prefight':
      return go('prefight');
    case 'fight-play':
      return careerFight(true);
    case 'fight-sim':
      return careerFight(false);
    case 'hire':
      C.hire(k, v);
      return rerenderKeepScroll();
    case 'streetfight':
      return streetFight(v);
    case 'evpop': {
      const r = C.resolveEvent(+v);
      modal();
      sfx.ui('confirm');
      rerenderKeepScroll();
      if (r) toast([r]);
      return setTimeout(eventPopup, 700);
    }
    case 'perk-info':
      return perkInfo(v);
    case 'perk': {
      const r = C.buyPerk(v);
      modal();
      rerenderKeepScroll();
      return r && toast([r], [], 'strasse');
    }
    case 'sp-ask': {
      const r = C.requestSponsor(v);
      rerenderKeepScroll();
      return r && toast([r], [], 'sponsor');
    }
    case 'event':
      C.resolveEvent(+v);
      sfx.ui('select');
      rerenderKeepScroll();
      return scrollChat();
    case 'chat':
      chatKey = v || null;
      if (chatKey) C.readThread(chatKey);
      rerenderKeepScroll();
      return scrollChat();
    case 'retire':
      modal(`<h2>Karriere beenden?</h2><p>Das ist endgültig. Deine Legacy wird berechnet.</p><div class="row"><button class="btn" data-a="retire-yes">Beenden</button><button class="btn ghost" data-a="closemodal">Abbrechen</button></div>`);
      return;
    case 'retire-yes':
      modal(null);
      C.retire();
      return go('legacy');
    case 'set': {
      const s = app.settings;
      const val = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
      s[k] = val;
      if (k === 'padLayout') setPadLayout(val);
      app.saveSettings();
      setMix();
      lobbyMusic(audio.on && audio.music);
      if ($('#modal').classList.contains('show')) {
        modal(settingsCard().replace('<section class="card">', '<div>').replace(/<\/section>$/, '</div>') + '<div class="row"><button class="btn" data-a="closemodal">Fertig</button></div>');
        return;
      }
      return rerenderKeepScroll();
    }
    case 'export': {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(C.S))));
      const ta = $('#savecode');
      ta.value = code;
      ta.select();
      try {
        navigator.clipboard.writeText(code).then(() => toast(['Spielstand-Code kopiert.']), () => toast(['Code steht im Feld – bitte manuell kopieren.']));
      } catch (err) {
        toast(['Code steht im Feld – bitte manuell kopieren.']);
      }
      return;
    }
    case 'import': {
      try {
        const s = JSON.parse(decodeURIComponent(escape(atob($('#savecode').value.trim()))));
        if (!s.boxer || !s.pool) throw 0;
        C.setS(s);
        C.save();
        toast(['Spielstand geladen.']);
        app.backdrop();
        return go('hub', 'home');
      } catch (err) {
        toast(['Ungültiger Code.']);
      }
      return;
    }
    case 'q':
      quick[k] = isNaN(+v) ? v : +v;
      return rerenderKeepScroll();
    case 'q-reroll':
      quick.lookB = C.randomLook();
      quick.lookA = C.randomLook();
      return rerenderKeepScroll();
    case 'q-go': {
      const q = quick;
      const st = (lvl, style) => {
        const o = {};
        for (const [k2] of STATS) o[k2] = clamp(Math.round(lvl + (STYLES[style].bonus[k2] || 0) + rand(-4, 4)), 10, 99);
        return o;
      };
      const street = q.env === 'street';
      const la = { ...q.lookA, bare: street, pants: street ? '#2d3e5c' : null }, lb = { ...q.lookB, bare: street, pants: street ? '#3b3b3b' : null };
      return launch({ a: { name: 'Du', style: q.sa, stats: st(60, q.sa), look: la, ...C.rollTraits(q.sa) }, b: { name: 'Gegner', style: q.sb, stats: st(q.lvl, q.sb), look: lb, ...C.rollTraits(q.sb, 1500) }, rounds: q.rounds, roundTime: app.settings.roundTime, street, human: true, diff: app.settings.diff },
        { aName: 'Du', bName: STYLES[q.sb].n, aRec: STYLES[q.sa].n, bRec: 'Stärke ' + q.lvl, env: street ? 'street' : 'arena', envOpts: quickVenue(q.env), subtitle: street ? 'Hinterhof' : 'Schnellkampf' }, () => {
          app.backdrop();
          go('quick');
        });
    }
  }
}

export function currentScreen() {
  return screen;
}

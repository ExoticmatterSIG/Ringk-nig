import { Stage } from './scene.js';
import { initUI } from './ui.js';
import { FightView } from './fightView.js';
import * as C from './career.js';
import { audio } from './audio.js';
import { randomLook } from './career.js';

const SKEY = 'ringkoenig_settings';
const app = {
  settings: { roundTime: 60, diff: 'normal', sound: true, voice: true, vib: true, lefty: false, music: true, amb: true, padLayout: 'xbox' },
  view: null,
  bd: null,
  saveSettings() {
    try {
      localStorage.setItem(SKEY, JSON.stringify(this.settings));
    } catch (e) {}
    audio.on = this.settings.sound;
    audio.voice = this.settings.voice;
    audio.vib = this.settings.vib;
    audio.music = this.settings.music !== false;
    audio.amb = this.settings.amb !== false;
  },
  backdrop() {
    if (this.view) return;
    const st = this.stage;
    st.clear();
    st.setEnv('arena', { crowd: 0.85 });
    st.zoomTarget = 1;
    const la = (C.S && C.S.boxer.look) || randomLook();
    this.bd = { a: st.addFighter(la), b: st.addFighter(randomLook()), t: 0, next: 1.2, act: null };
  },
  startFight(cfg, meta, done) {
    this.bd = null;
    document.body.classList.add('fighting');
    this.view = new FightView(this, cfg, meta, (res, fight) => {
      this.view = null;
      document.body.classList.remove('fighting');
      done(res, fight);
    });
  },
};
if (window.__TEST) window.__C = C;
try {
  Object.assign(app.settings, JSON.parse(localStorage.getItem(SKEY) || '{}'));
} catch (e) {}
app.saveSettings();

function boot() {
  const canvas = document.getElementById('c');
  try {
    app.stage = new Stage(canvas);
  } catch (e) {
    document.getElementById('ui').innerHTML = '<div class="page"><section class="card"><h2>WebGL nicht verfügbar</h2><p>Dein Browser kann die 3D-Grafik nicht starten. Bitte aktiviere Hardwarebeschleunigung oder nutze einen aktuellen Browser.</p></section></div>';
    return;
  }
  window.addEventListener('resize', () => app.stage.resize());
  app.backdrop();
  initUI(app);
  let last = performance.now(), acc = 0, drawnOff = false;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    if (app.view) {
      app.view.update(dt);
      app.stage.update(dt);
      app.stage.render();
      drawnOff = false;
      return;
    }
    // menus: the arena behind the phone only needs a few frames. Inside an app it is fully covered: no drawing at all
    // (blurred glass panels over a moving 3D scene cost a lot on phones)
    const mode = app.bg || 'normal';
    if (mode === 'off') {
      if (drawnOff) return;
      drawnOff = true;
    } else drawnOff = false;
    acc += dt;
    const step = mode === 'low' ? 1 / 15 : 1 / 30;
    if (mode !== 'off' && acc < step) return;
    const d = Math.min(0.1, acc);
    acc = 0;
    backdropAnim(d);
    app.stage.update(d);
    app.stage.render();
  };
  requestAnimationFrame(loop);
}

function backdropAnim(dt) {
  const bd = app.bd;
  if (!bd) return;
  bd.t += dt;
  const st = app.stage;
  const seq = { jab: ['jab0', 'jab1', 'jab0'], cross: ['cross0', 'cross1', 'cross0'], hook: ['hook0', 'hook1', 'hook0'], block: ['block', 'block', 'block'] };
  bd.next -= dt;
  if (bd.next <= 0) {
    bd.act = { who: Math.random() < 0.5 ? 'a' : 'b', s: seq[['jab', 'jab', 'cross', 'hook'][Math.floor(Math.random() * 4)]], t: 0 };
    bd.next = 0.8 + Math.random() * 1.6;
  }
  const idle = Math.floor(bd.t * 2.2) % 2 ? 'idle1' : 'idle0';
  let fa = idle, fb = Math.floor(bd.t * 2.2 + 0.5) % 2 ? 'idle1' : 'idle0';
  if (bd.act) {
    bd.act.t += dt;
    const i = Math.floor(bd.act.t / 0.12);
    if (i >= bd.act.s.length) bd.act = null;
    else if (bd.act.who === 'a') {
      fa = bd.act.s[i];
      if (i === 1) fb = 'block';
    } else {
      fb = bd.act.s[i];
      if (i === 1) fa = 'block';
    }
  }
  bd.a.setFrame(fa);
  bd.b.setFrame(fb);
  const sway = Math.sin(bd.t * 0.7) * 0.15;
  bd.a.place(-0.85 + sway, 1);
  bd.b.place(0.85 + sway, -1);
  st.focusX = Math.sin(bd.t * 0.12) * 0.6;
}

const fontsReady = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('40px Anton'), document.fonts.load('600 20px "Barlow Condensed"')]), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
fontsReady.then(boot, boot);

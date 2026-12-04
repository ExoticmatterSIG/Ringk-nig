import { Fight, INSTR, PUNCH, visionLoss, FRACTURES } from './fight.js';
import { POSES, headshot } from './sprites.js';
import { Controls } from './controls.js';
import { sfx, crowd, say, knockoutCall, roundCall, annCall, vibrate, initAudio, startScene, stopScene, setMix, setMusicIntensity, audio, tinnitus } from './audio.js';
import { esc, fmtTime, clamp, rand, chance, pick } from './util.js';
import { sigName } from './data.js';
import { dialog } from './dialog.js';
import { controlsText } from './pad.js';
import { Rollback } from './net.js';
import { beltIcon } from './belts.js';

// the guest plays fighter B of the shared simulation but sees himself as "A" (left, HUD "Du"):
// this view swaps a/b and everything stored per side
function mirrorFight(real) {
  const sw = (p) => p.map((r) => [r[1], r[0]]);
  return new Proxy(real, {
    get(t, k) {
      if (k === 'a') return t.b;
      if (k === 'b') return t.a;
      if (k === 'cards') return t.cards.map(sw);
      if (k === 'ai') return { a: t.ai.b, b: t.ai.a };
      if (k === 'lastRound' && t.lastRound) return { ...t.lastRound, a: t.lastRound.b, b: t.lastRound.a };
      if (k === 'result' && t.result) {
        const r = t.result, w = { a: 'b', b: 'a' };
        return { ...r, winner: w[r.winner] || null, cards: r.cards ? sw(r.cards) : r.cards, a: r.b, b: r.a, stats: r.stats && { a: r.stats.b, b: r.stats.a } };
      }
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
}

const DT = 1 / 60;
// write to the DOM only when the shown value actually changes (keeps frames cheap)
function setW(el, v) {
  v = Math.round(v * 2) / 2;
  if (el._w !== v) {
    el._w = v;
    el.style.width = v + '%';
  }
}
function setT(el, t) {
  if (el._t !== t) {
    el._t = t;
    el.textContent = t;
  }
}

export class FightView {
  constructor(app, cfg, meta, onDone) {
    this.app = app;
    this.meta = meta;
    this.onDone = onDone;
    this.stage = app.stage;
    this.cfg = cfg;
    this.net = meta.net || null;
    if (this.net) {
      // online: one shared, deterministic fight driven by the rollback session
      this.real = new Fight(this.net.simCfg);
      this.session = new Rollback(this.real, this.net.me, this.net.tr);
      this.fight = this.net.me === 'b' ? mirrorFight(this.real) : this.real;
      this.mir = this.net.me === 'b' ? 'scaleX(-1) ' : '';
      this.net.tr.onclose = () => (this.netLost = true);
    } else this.fight = new Fight(cfg);
    this.mir = this.mir || '';
    this.acc = 0;
    this.slow = 1;
    this.slowT = 0;
    this.paused = false;
    this.brk = false;
    this.doneShown = false;
    this.popQ = [];
    if (window.__TEST) window.__fv = this;
    this.kbA = { x: 0, y: 0 };
    this.kbB = { x: 0, y: 0 };
    this.freeze = 0;
    this.bloodFlash = 0;
    this.tut = meta.tutorial ? { move: 0, jab: 0, body: 0, block: 0, dodge: 0, hook: 0 } : null;
    const st = this.stage;
    st.clear();
    const la = cfg.a.look || {}, lb = cfg.b.look || {};
    st.setEnv(meta.env || 'arena', { ...(meta.envOpts || {}), coachA: { ...(meta.coachA || {}), jacket: la.shorts, trim: la.trim }, coachB: { jacket: lb.shorts, trim: lb.trim } });
    st.zoomTarget = 1;
    st.renderer.domElement.style.transform = this.mir;
    this.sa = st.addFighter({ ...cfg.a.look, stance: cfg.a.stance || 'orth' });
    this.sb = st.addFighter({ ...cfg.b.look, stance: cfg.b.stance || 'orth' });
    this.tint = st.env.tint;
    this.hud = document.getElementById('hud');
    this.hud.innerHTML = this.hudHTML();
    this.hud.classList.add('show');
    this.q = (s) => this.hud.querySelector(s);
    this.controls = new Controls(this.hud, { lefty: app.settings.lefty });
    this.hud.addEventListener('click', (this.onClick = (e) => this.click(e)));
    document.addEventListener('visibilitychange', (this.onVis = () => {
      if (!this.net && document.hidden && (this.fight.state === 'fight' || this.fight.state === 'count') && !this.paused) this.pause(true);
    }));
    initAudio();
    startScene(meta.env === 'street' ? 'street' : st.env.tier || 'arena', meta.envOpts?.crowd ?? 0.8);
    setMusicIntensity(1);
    this.timers = [];
    const env = st.env;
    if (meta.prologue) {
      this.hold = true;
      this.pose = { a: 'relax0', b: 'relax1' };
      this.hud.classList.add('scripted');
      this.say(meta.prologue.intro, () => {
        this.hold = false;
        this.pose = null;
        this.hud.classList.remove('scripted');
        this.banner('SPARRING', meta.subtitle || '');
      });
    } else if (this.net) this.introduce(true);
    else if ((env.tier === 'arena' || env.tier === 'stadium') && meta.env !== 'street' && !meta.tutorial && !meta.prologue) this.introduce();
    else {
      this.banner(meta.env === 'street' ? 'KAMPF!' : 'RUNDE 1', meta.subtitle || '');
      if (meta.env !== 'street' && !meta.tutorial) roundCall(1, this.cfg.rounds === 1);
    }
    this.renderFighters(0);
  }

  // ring announcer: the referee stands between them, the voice calls the corners, the names appear big
  introduce(net = false) {
    const f = this.fight, m = this.meta;
    const D = net ? 5.2 : 6.4, k = D / 6.4;
    // online the intro length is part of the shared simulation (cfg.introT) – never change it here
    if (!net) f.introT = D;
    this.refShow(true, 0, 'relax0', 1);
    this.introOn = true;
    annCall('an_ladies');
    this.banner('MEINE DAMEN UND HERREN', m.subtitle || '');
    const later = (ms, fn) => this.timers.push(setTimeout(fn, ms));
    later(1600 * k, () => {
      this.refShow(true, 0, 'refup', -1);
      annCall('an_red');
      later(1050 * k, () => this.bigName(m.aName, m.aRec || '', 'red', 'ROTE ECKE'));
    });
    later(3500 * k, () => {
      this.refShow(true, 0, 'refup', 1);
      annCall('an_blue');
      later(1250 * k, () => this.bigName(m.bName, m.bRec || '', 'blue', 'BLAUE ECKE'));
    });
    later(D * 1000 - 600, () => {
      this.refShow(false);
      this.introOn = false;
      this.banner('RUNDE 1', '');
      roundCall(1, this.cfg.rounds === 1);
    });
    if (net) return;
    const sk = this.q('.skipintro');
    if (sk) sk.classList.add('show');
    later(D * 1000, () => sk && sk.classList.remove('show'));
  }
  // the official between the fighters: during the intro and the title ceremony
  refShow(on, x = 0, pose = 'relax0', face = 1, depth = 0.55) {
    if (!on) {
      if (this.ref) this.ref.mesh.visible = this.ref.shadow.visible = false;
      return;
    }
    if (!this.ref) this.ref = this.stage.addFighter({ skin: 1, hair: 'kurz', hairCol: '#8f8a83', shirt: '#f2f2f2', pants: '#16161a', bare: true, gloves: '#16161a', shorts: '#16161a', trim: '#16161a', bow: true });
    this.ref.mesh.visible = this.ref.shadow.visible = true;
    this.ref.setFrame(pose);
    this.ref.place(x, face, 0, this.tint, depth);
  }
  // a name across the middle of the screen, in the corner's colour
  bigName(name, sub, side, label) {
    const el = this.q('.bigname');
    if (!el) return;
    el.className = 'bigname ' + side;
    el.innerHTML = `<small>${esc(label)}</small><b>${esc(name)}</b>${sub ? `<em>${esc(sub)}</em>` : ''}`;
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(this.bnT);
    this.bnT = setTimeout(() => el.classList.remove('show'), 1700);
  }
  skipIntro() {
    if (this.net) return; // the intro length belongs to the shared simulation online
    const f = this.fight;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (f.state === 'intro') f.introT = 0;
    this.refShow(false);
    this.introOn = false;
    const bn = this.q('.bigname');
    if (bn) bn.classList.remove('show');
    this.q('.skipintro').classList.remove('show');
    try { speechSynthesis.cancel(); } catch (e) {}
    this.banner('RUNDE ' + f.round, '');
    roundCall(f.round, f.round === f.rounds);
  }
  soundRow() {
    const t = (k, label, on) => `<button class="chip tg ${on ? 'sel' : ''}" data-a="snd" data-v="${k}">${label}<small>${on ? 'an' : 'aus'}</small></button>`;
    return `<div class="sndrow">${t('music', 'Musik', audio.music)}${t('amb', this.stage.env.tier === 'gym' ? 'Gym-Geräusche' : 'Publikum', audio.amb)}${t('all', 'Alle Töne', audio.on)}</div>`;
  }
  // prologue: the sparring ends with the bell, then the brother lands an illegal headbutt
  say(lines, then) {
    this.dlg = dialog(lines, {
      onEnd: () => {
        this.dlg = null;
        then && then();
      },
      onSkip: this.meta.prologue ? () => this.skipPrologue() : null,
    });
  }
  skipPrologue() {
    this.dlg = null;
    this.script = null;
    this.destroy();
    this.onDone({ prologue: true, skipped: true }, null);
  }
  startScript() {
    const f = this.fight;
    this.script = { t: 0, step: -1 };
    this.pose = { a: 'relax0', b: 'relax1' };
    f.a.act = f.b.act = null;
    f.a.block = f.b.block = 0;
    f.a.dodge = f.b.dodge = null;
    this.hud.classList.add('scripted');
    sfx.bell(3);
    this.banner('GONG', 'Sparring vorbei');
  }
  runScript(dt) {
    const S = this.script, f = this.fight, A = f.a, B = f.b, P = this.meta.prologue;
    if (this.dlg) return;
    S.t += dt;
    const at = (t) => S.t >= t && S.step < t && ((S.step = t), true);
    const face = P.faces;
    const breathe = (k) => (Math.floor(S.t * 2 + k) % 2 ? 'relax0' : 'relax1');
    if (S.t < 1.8) this.pose.a = breathe(0);
    if (S.t < 1.0) this.pose.b = breathe(0.5);
    if (at(0.8)) return this.say([{ who: 'Coach', face: face.coach, text: 'Gong! Handschuhe runter, Jungs. Gute Arbeit.' }]);
    if (S.t > 1.0 && S.t < 1.8) {
      // he walks over, gloves down, like he wants to touch gloves
      B.x += (A.x - 1.02 * B.face - B.x) * Math.min(1, dt * 5);
      this.pose.b = Math.floor(S.t * 7) % 2 ? 'rwalk0' : 'rwalk1';
    }
    if (at(1.8)) {
      this.pose.b = 'touch';
      return this.say([{ who: P.bro, face: face.bro, text: 'Komm her, Kleiner. Abklatschen.' }]);
    }
    if (at(1.9)) this.pose.a = 'touch';
    if (at(2.3)) {
      this.pose.b = 'headb0';
      sfx.swing(0.6);
    }
    if (S.t > 2.55 && S.t < 2.7) B.x += (A.x - 0.82 * B.face - B.x) * Math.min(1, dt * 18);
    if (at(2.55)) {
      this.pose.b = 'headb1';
      this.pose.a = 'hitup';
      sfx.crack();
      sfx.punch(1.7, false, true);
      tinnitus(6);
      vibrate(300);
      this.flash(0.9, '#fff');
      this.stage.shake(0.24, 0.7);
      this.stage.kick(0, 0.12);
      const [x, y] = this.sa.headPos();
      this.stage.fx.burst(x, y, 16, '#b3121c', 2.6, 1.8, true);
      this.stage.fx.burst(x, y, 8, '#cfe8ff', 2, 2);
      this.stage.fx.spark(x, y, 1.8, '#fff5d0');
      this.kbA.x += B.face * 0.25;
      this.kbA.y += 0.12;
      A.flash = 1;
      A.cuts = 3.2;
      A.swell = 4;
      this.bloodFlash = 0.8;
    }
    if (at(2.85)) this.pose.a = 'fall';
    if (at(3.2)) {
      this.pose.a = 'down';
      this.stage.shake(0.08, 0.3);
      sfx.punch(0.8, true, true);
      this.banner('KOPFSTOSS NACH DEM GONG', 'Ein Foul mit Absicht');
    }
    if (at(3.7)) this.pose.b = 'relax0';
    if (at(4.3))
      return this.say([
        { who: 'Coach', face: face.coach, text: 'BIST DU WAHNSINNIG?! Das war nach dem Gong!', shout: true, pitch: 0.8 },
        { who: P.bro, face: face.bro, text: 'Hab den Gong nicht gehört.' },
        { who: P.bro, face: face.bro, text: 'Der Mann da drüben wollte sehen, wer von uns der Echte ist. Jetzt weiß er es.' },
        { text: 'Alles wird leise. Nur das Pfeifen im Ohr bleibt.' },
      ]);
    if (at(4.4)) this.flash(1, '#000');
    if (at(5.0)) {
      this.script = null;
      this.destroy();
      this.onDone({ prologue: true }, null);
    }
  }
  // controller in overlays: A = main button (or next dialogue line), B = back/resume, Start = pause
  padMenu(pe) {
    const f = this.fight;
    const ovl = this.q('.ovl.show');
    if (this.dlg || ovl || this.paused) this.controls.pending.length = 0;
    if (!pe.length || this.dlg) return;
    if (pe.includes('start')) {
      if (this.paused && this.ovlKind === 'pause') return this.pause(false);
      if (!ovl && (f.state === 'fight' || f.state === 'count')) return this.pause(true);
    }
  }
  // floating combat text at a fighter's head
  // where a punch ends: in front of the attacker's head at full reach
  fistAt(F, A) {
    const sp = F === this.fight.a ? this.sa : this.sb;
    const [hx, hy] = sp.headPos();
    const k = A.p.kind;
    return [hx + F.face * (k === 'straight' ? 0.85 : 0.65), hy + (A.tgt === 'body' ? -0.8 : k === 'upper' ? 0.1 : -0.05)];
  }
  // pos = impact point in world units; the word flies out comic-style in the punch direction
  ftxt(F, text, cls = '', pos = null, dir = 0) {
    const sp = F === this.fight.a ? this.sa : this.sb;
    const [x, y] = pos || sp.headPos();
    const c = this.stage.camera;
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    const v = c.position.clone().set(x, y - 0.15, 2).project(c);
    let nx = (v.x + 1) / 2;
    const ny = (v.y + 1) / 2;
    let d = dir || -F.face || 1;
    if (this.mir) {
      nx = 1 - nx;
      d = -d;
    }
    const el = document.createElement('div');
    el.className = 'ftxt ' + cls;
    el.innerHTML = `<i class="fl"><b></b><b></b><b></b></i><span>${esc(text)}</span>`;
    el.style.left = r.left + nx * r.width + 'px';
    el.style.top = r.top + (1 - ny) * r.height + 'px';
    el.style.setProperty('--d', d);
    el.style.setProperty('--rot', -d * (10 + Math.random() * 10) + 'deg');
    this.hud.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
  head(side) {
    const sp = side === 'a' ? this.sa : this.sb;
    const look = side === 'a' ? this.cfg.a.look : this.cfg.b.look;
    this.heads = this.heads || {};
    const k = side + sp.level;
    if (!this.heads[k]) this.heads[k] = headshot(look, side === 'b', sp.level);
    return this.heads[k];
  }

  hudHTML() {
    const m = this.meta;
    const side = (k, n, r) => `
      <div class="hp ${k}">
        <div class="hpn"><b>${esc(n)}</b><span>${esc(r || '')}</span></div>
        <div class="bar head"><i class="lost"></i><i class="fill"></i><em>KOPF</em></div>
        <div class="bar2"><div class="bar body"><i class="fill"></i><em>KÖRPER</em></div><div class="bar sta"><i class="fill"></i><em>AUSDAUER</em></div><div class="bar grd"><i class="fill"></i><em>DECKUNG</em></div></div>
        <div class="tags"></div>
      </div>`;
    return `
      <div class="bloodfx" style="background-image:url(${bloodImage()})"></div>
      <div class="swellfx"></div>
      <div class="stunfx"></div>
      <div class="topbar">
        ${side('a', m.aName, m.aRec)}
        <div class="clock"><span class="rnd">R1</span><span class="tm">${fmtTime(this.cfg.roundTime)}</span><button class="pause" data-a="pause" aria-label="Pause">II</button></div>
        ${side('b', m.bName, m.bRec)}
      </div>
      ${this.tut ? '<div class="tut"></div>' : ''}<div class="shout"></div>
      <div class="pop"></div>
      <div class="bigmsg"><b></b><small></small></div>
      <div class="bigname"></div>
      <img class="cerbelt" alt="">
      <div class="count"></div>
      <div class="flash"></div>
      <button class="skipintro" data-a="skipintro">Überspringen ›</button>${this.net ? '<div class="netst"></div>' : ''}
      <div class="ovl"></div>`;
  }

  click(e) {
    if (this.cer) {
      this.cer.skip = true;
      return;
    }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    // taps still meant for the punch buttons must not hit a freshly opened window
    const sinceOvl = performance.now() - (this.ovlAt || 0), sinceConfirm = performance.now() - (this.confirmAt || 0);
    if (a === 'towel-yes' ? sinceConfirm < 400 : a !== 'pause' && a !== 'towel-no' && a !== 'skipintro' && a !== 'help' && a !== 'snd' && sinceOvl < 650) return;
    sfx.ui();
    if (a === 'pause' && this.net) this.confirmTowel(true);
    else if (a === 'pause') this.pause(true);
    else if (a === 'skipintro') this.skipIntro();
    else if (a === 'snd') {
      const key = { music: 'music', amb: 'amb', all: 'sound' }[b.dataset.v];
      this.app.settings[key] = !this.app.settings[key];
      this.app.saveSettings();
      setMix();
      this.q('.sndrow').outerHTML = this.soundRow();
    }
    else if (a === 'help') {
      const h = this.q('.ctlhelp');
      if (h) {
        h.classList.toggle('show');
        b.classList.toggle('on', h.classList.contains('show'));
      }
    }
    else if (a === 'resume') this.pause(false);
    else if (a === 'towel') {
      this.confirmTowel(true);
    } else if (a === 'towel-no') {
      this.confirmTowel(false);
    } else if (a === 'towel-yes' && this.net) {
      this.confirmTowel(false);
      this.netTowel = true;
    } else if (a === 'towel-yes') {
      this.confirmTowel(false);
      this.pause(false);
      this.closeOvl();
      this.fight.state = 'fight';
      this.fight.stop(this.fight.a, 'towel');
    } else if (a === 'quit') {
      this.destroy();
      this.onDone(null, null);
    } else if (a === 'instr') {
      this.instr = b.dataset.v;
      this.hud.querySelectorAll('[data-a=instr]').forEach((x) => x.classList.toggle('sel', x === b));
    } else if (a === 'next') {
      this.closeOvl();
      const f = this.fight;
      f.corner(this.instr || 'none', this.meta.cutA ?? 0.35, this.meta.cutB ?? 0.6);
      const stopped = f.doctorCheck();
      if (stopped) this.pop(stopped === f.a ? 'RINGARZT STOPPT DICH' : 'RINGARZT STOPPT GEGNER', 'red');
      else {
        const env = this.stage.env;
        if (env.hasCard) {
          f.nextRound(2.1);
          env.ringCard(f.round, 2.0);
        } else f.nextRound();
        this.banner('RUNDE ' + f.round, f.round === f.rounds ? 'Letzte Runde' : '');
        roundCall(f.round, f.round === f.rounds);
      }
      this.brk = false;
    } else if (a === 'finish') {
      const r = this.fight.result;
      this.destroy();
      this.onDone(r, this.fight);
    }
  }

  pause(on) {
    if (on && (this.brk || this.fight.state === 'break' || this.fight.state === 'over' || this.fight.state === 'koanim')) return;
    this.paused = on;
    if (on) {
      this.openOvl(`
        <button class="helpbtn" data-a="help" aria-label="Steuerung erklären">?</button>
        <h2>Pause</h2>
        ${this.liveStats()}
        ${this.soundRow()}
        <div class="ctlhelp">
          <p><b>Stick</b> links/rechts bewegen, <b>nach unten halten</b> = Körpertreffer bzw. tiefe Deckung.</p>
          <p><b>Jab</b> schnell, weite Reichweite · <b>Gerade</b> hart, weit · <b>Haken</b> kurz, höchstes K.o.-Risiko · <b>Aufwärts</b> ganz nah, durchbricht hohe Deckung.</p>
          <p><b>Block</b> halten schützt den Kopf (mit Stick unten: den Körper). <b>Ausweichen</b>: neutral = Pendeln, unten = Abtauchen, zurück = Rückschritt, <b>zum Gegner hin = um ihn herum</b> (raus aus Ecke und Seilen). Jeder Block kostet <b>Deckung</b> (blauer Balken), leer = Deckung bricht kurz auf. <b>Konter</b>: nach erfolgreichem Ausweichen und nach geblockten Power-Schlägen (nicht nach Jabs) – dein Schlag kommt dann schneller und härter.</p>
          <p><b>Niederschlag:</b> Schnell tippen füllt den Balken. Je größer der gestreifte Teil deiner Kopfleiste (bleibender Schaden), desto weniger bringt jeder Tipp.</p>
          <p class="m-kb">Tastatur: A/D bewegen · S Körper · J K L I schlagen · Leertaste Block · Shift Ausweichen · C Klammern.</p>
          <p class="m-pad">Controller: ${controlsText()}</p>
        </div>
        <div class="row">
          <button class="btn" data-a="resume">Weiter</button>
          ${this.meta.career && !this.cfg.street ? '<button class="btn ghost" data-a="towel">Handtuch werfen</button>' : ''}
          ${!this.meta.career ? '<button class="btn ghost" data-a="quit">Kampf verlassen</button>' : ''}
        </div>`);
    } else {
      this.closeOvl();
      this.ovlKind = null;
    }
  }
  // live hit statistics: this round and the whole fight
  liveStats() {
    const f = this.fight, A = f.a, B = f.b;
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    const row = (label, va, vb, na, nb) => `<div class="rrow"><b class="${na > nb ? 'up' : ''}">${va}</b><span>${label}</span><b class="${nb > na ? 'up' : ''}">${vb}</b></div>`;
    const blk = (t, a, b) => `<div class="rtab lst"><div class="rrow hd"><b>Du</b><span>${t}</span><b>Gegner</b></div>
      ${row('Treffer', `${a.landed}/${a.thrown}`, `${b.landed}/${b.thrown}`, a.landed, b.landed)}
      ${row('Quote', pct(a.landed, a.thrown) + ' %', pct(b.landed, b.thrown) + ' %', pct(a.landed, a.thrown), pct(b.landed, b.thrown))}
      ${row('Kraftschläge', `${a.pLanded}/${a.pThrown}`, `${b.pLanded}/${b.pThrown}`, a.pLanded, b.pLanded)}
      ${row('Körper', a.body, b.body, a.body, b.body)}
      ${row('Geblockt / ausgewichen', `${a.blocks} / ${a.dodges}`, `${b.blocks} / ${b.dodges}`, a.blocks + a.dodges, b.blocks + b.dodges)}</div>`;
    return blk('Runde ' + f.round, A.rs, B.rs) + (f.round > 1 ? blk('Gesamt', A.st, B.st) : '');
  }
  confirmTowel(on) {
    let c = this.q('.confirm');
    if (!on) {
      if (c) c.remove();
      return;
    }
    if (c) return;
    c = document.createElement('div');
    c.className = 'confirm';
    c.innerHTML = `<div class="card"><h2>Wirklich aufgeben?</h2><p>Deine Ecke wirft das Handtuch. Der Kampf ist sofort verloren (T.K.o.).</p>
      <div class="row"><button class="btn ghost" data-a="towel-no">Weiterkämpfen</button><button class="btn" data-a="towel-yes">Ja, aufgeben</button></div></div>`;
    this.hud.appendChild(c);
    this.confirmAt = performance.now();
  }
  openOvl(html, kind = 'pause') {
    this.ovlKind = kind;
    this.ovlAt = performance.now();
    const o = this.q('.ovl');
    o.innerHTML = `<div class="card">${html}</div>`;
    o.classList.add('show');
    this.controls.setVisible(false);
  }
  closeOvl() {
    const o = this.q('.ovl');
    o.classList.remove('show');
    o.innerHTML = '';
    this.controls.setVisible(true);
  }

  banner(t, s = '') {
    const m = this.q('.bigmsg');
    m.querySelector('b').textContent = t;
    m.querySelector('small').textContent = s;
    m.classList.remove('show');
    void m.offsetWidth;
    m.classList.add('show');
  }
  pop(t, cls = '') {
    const p = this.q('.pop');
    const d = document.createElement('div');
    d.className = 'pp ' + cls;
    d.textContent = t;
    p.appendChild(d);
    setTimeout(() => d.remove(), 1300);
    while (p.children.length > 3) p.firstChild.remove();
  }
  flash(a = 0.6, col = '#fff') {
    const f = this.q('.flash');
    f.style.background = col;
    f.style.opacity = a;
    requestAnimationFrame(() => (f.style.opacity = 0));
  }

  update(dt) {
    const f = this.fight;
    const pe = this.controls.pollPad();
    if (pe.length || this.paused || this.dlg || this.brk) this.padMenu(pe);
    if (this.script || this.hold) {
      if (this.script) this.runScript(dt);
      this.renderFighters(dt);
      return;
    }
    this.watchdog();
    if (this.cer) {
      this.cerTick(dt);
      this.renderFighters(dt);
      return;
    }
    if (this.net) return this.netUpdate(dt);
    if (this.paused || this.brk) {
      this.renderFighters(dt);
      return;
    }
    if (this.slowT > 0) {
      this.slowT -= dt;
      if (this.slowT <= 0) this.slow = 1;
    }
    if (this.freeze > 0) {
      this.freeze -= dt;
      this.renderFighters(0);
      this.updHUD();
      return;
    }
    this.acc += Math.min(dt, 0.1) * this.slow;
    // only take inputs out of the buffer when a simulation step actually runs this frame
    // (on 120/144 Hz screens or in slow motion many frames have no step – inputs used to get lost there)
    if (this.acc < DT) {
      this.renderFighters(dt);
      this.updHUD();
      return;
    }
    let input = this.controls.read();
    if (this.tut) this.tutTrack(input);
    while (this.acc >= DT) {
      this.acc -= DT;
      f.step(DT, input);
      input = { ...input, punch: null, dodge: false, clinch: false, mash: 0 };
      this.handleEvents();
    }
    if (f.state === 'break' && !this.brk) this.corner();
    if (f.state === 'over' && !this.doneShown) this.done();
    this.renderFighters(dt);
    this.updHUD();
  }

  // ---- online: fixed 60 Hz ticks through the rollback session (no pause, no slow motion) ----
  netUpdate(dt) {
    const f = this.fight, S = this.session;
    this.acc += Math.min(dt, 0.25);
    let n = 0;
    while (this.acc >= DT && n++ < 8) {
      this.acc -= DT;
      const inp = { ...this.controls.read() };
      // the guest sees the ring mirrored: "right" on his screen is left in the shared simulation
      if (this.mir) inp.mx = -(inp.mx || 0);
      inp.instr = this.instr || 'none';
      if (this.netTowel) {
        inp.towel = true;
        this.netTowel = false;
      }
      S.tick(inp);
      const ev = S.takeEvents();
      if (ev.length) {
        this.real.events.push(...ev);
        this.handleEvents();
      }
    }
    if (n > 8) this.acc = 0;
    // a new round started inside the simulation (round breaks run on a clock online)
    if (f.round !== this.netRound) {
      if (this.netRound != null && f.state === 'intro') {
        const env = this.stage.env;
        if (env.hasCard) env.ringCard(f.round, 2.0);
        this.banner('RUNDE ' + f.round, f.round === f.rounds ? 'Letzte Runde' : '');
        roundCall(f.round, f.round === f.rounds);
      }
      this.netRound = f.round;
    }
    if (f.state === 'break' && !this.brk) this.corner();
    if (this.brk) {
      const cd = this.hud.querySelector('.netcd b');
      if (cd) cd.textContent = Math.max(0, Math.ceil((this.real.cfg.breakT || 12) - this.real.stateT));
    }
    if (f.state === 'over' && !this.doneShown) this.done();
    // connection status
    const w = this.q('.netst');
    if (w) {
      const lost = this.netLost || S.remoteLeft || performance.now() - S.lastSeen > 8000;
      const txt = lost ? 'Verbindung verloren' : S.stallT > 0.4 ? 'Verbindung hakt …' : `Online · ${Math.round(S.ping)} ms`;
      if (w._t !== txt) {
        w._t = txt;
        w.textContent = txt;
        w.classList.toggle('bad', lost || S.stallT > 0.4);
      }
      if (lost && !this.lostShown && f.state !== 'over') {
        this.lostShown = true;
        this.openOvl(`<h2>Verbindung verloren</h2><p>Dein Gegner ist nicht mehr erreichbar. Der Kampf wird nicht gewertet.</p><div class="row"><button class="btn" data-a="quit">Zurück</button></div>`, 'lost');
      }
    }
    this.renderFighters(dt);
    this.updHUD();
  }

  handleEvents() {
    const f = this.fight;
    for (const e of f.events) {
      const isA = (x) => x === f.a;
      switch (e.type) {
        case 'hit': {
          this.cornerSaw(e);
          const sp = e.def === f.a ? this.sa : this.sb;
          let [x, y] = e.body ? sp.bodyPos() : sp.headPos();
          const pw = e.dmg / 3;
          const up = !e.body && e.A.p.kind === 'upper', hook = !e.body && e.A.p.kind === 'hook';
          if (up) y -= 0.18;
          sfx.punch(pw * (up ? 1.25 : 1), e.body, !!f.cfg.street);
          if (pw > 1.5 && chance(0.15)) sfx.cheer(Math.min(0.7, pw * 0.3));
          this.stage.fx.spark(x, y, (0.5 + pw * 0.5) * (up ? 1.35 : 1), e.counter ? '#ffd34d' : up ? '#ffe9a8' : '#fff5d0');
          this.stage.fx.burst(x, y, 4 + (pw * 6) | 0, '#cfe8ff', up ? 1.2 : 2, up ? 3.2 : 1.4);
          // impact: short freeze, directional camera kick, knockback of the hit fighter
          if (pw > 0.5) this.freeze = Math.min(0.12, 0.03 + pw * 0.045) * (up ? 1.3 : 1);
          this.stage.kick(up ? 0 : e.att.face * (0.03 + pw * 0.05), up ? 0.06 + pw * 0.08 : 0);
          const kb = e.def === f.a ? this.kbA : this.kbB;
          kb.x += e.att.face * (0.05 + pw * (hook ? 0.1 : 0.07));
          kb.y += up ? 0.06 + pw * 0.08 : 0;
          if (isA(e.att) && e.A.combo >= 3) this.ftxt(e.def, `${e.A.combo}ER KOMBO +${Math.round((e.A.comboF - 1) * 100)}%`, 'gold', [x, y + 0.42], -e.att.face);
          if (isA(e.att) && e.A.sureHit) this.ftxt(e.def, 'KONTER!', 'gold big', [x, y], e.att.face);
          else if (isA(e.att) && up) this.ftxt(e.def, pw > 0.9 ? 'VOLL DRAUF!' : 'TREFFER', 'gold big', [x, y], e.att.face);
          else if (isA(e.att) && pw > 1.2) this.ftxt(e.def, e.counter ? 'KONTER!' : 'WUMMS!', 'gold big', [x, y], e.att.face);
          else if (isA(e.def) && pw > 1.2) this.ftxt(e.def, 'AUTSCH', 'red', [x, y], e.att.face);
          {
            const ka = e.att === f.a ? this.kbA : this.kbB;
            ka.x += e.att.face * (0.02 + pw * 0.025);
          }
          if (isA(e.def) && !e.body && e.def.cuts > 0.3) this.bloodFlash = Math.min(0.6, this.bloodFlash + 0.25);
          if (e.A.sig && pw > 0.8 && !e.counter) {
            const nm = sigName(e.A.sig, e.att.stance);
            this.pop(isA(e.att) ? nm.toUpperCase() + '!' : nm + ' kassiert', isA(e.att) ? 'gold' : 'red');
          } else if (up && pw > 0.9 && !e.counter) this.pop(isA(e.att) ? 'AUFWÄRTSHAKEN!' : 'Aufwärtshaken kassiert', isA(e.att) ? 'gold' : 'red');
          else if (hook && pw > 1.2 && !e.counter) this.pop(isA(e.att) ? 'HAKEN SITZT!' : 'Harter Haken', isA(e.att) ? 'gold' : 'red');
          if ((e.def.cuts > 0.5 || f.cfg.street) && !e.body && chance(0.55)) this.stage.fx.burst(x, y, 3 + (pw * 5) | 0, '#b3121c', 2.4, 1.6, true);
          // landing a big shot shakes a little less than eating one
          const sk = isA(e.att) && !f.ai.a ? 0.7 : 1;
          this.stage.shake((0.02 + pw * 0.05) * sk, (0.15 + pw * 0.1) * (isA(e.att) && !f.ai.a ? 0.85 : 1));
          if (isA(e.def)) {
            vibrate(20 + pw * 40);
            if (pw > 1) this.flash(0.25, '#a00');
          }
          if (e.counter && pw > 0.8) this.pop(isA(e.att) ? 'KONTER!' : 'Konter kassiert', isA(e.att) ? 'gold' : 'red');
          if (e.cut) this.pop(isA(e.def) ? 'CUT! Du blutest' : 'CUT beim Gegner!', 'red');
          if (e.big) {
            this.stage.env.excite(0.6);
            sfx.roar(0.6);
          }
          if (this.tut && isA(e.att)) {
            if (e.A.type === 'jab') this.tut.jab = 1;
            if (e.body) this.tut.body = 1;
            if (e.A.type === 'hook' || e.A.type === 'upper') this.tut.hook = 1;
          }
          break;
        }
        case 'block': {
          sfx.block();
          const sp = e.def === f.a ? this.sa : this.sb;
          const [hx, hy] = sp.headPos();
          const x = hx + e.def.face * 0.32, y = hy - 0.1;
          this.stage.fx.spark(x, y, 0.35, '#9fb4d8');
          if (this.tut && isA(e.def)) this.tut.block = 1;
          if (isA(e.att)) {
            const thru = e.A.p.kind === 'upper' && e.dmg > 0.3;
            this.ftxt(e.def, thru ? 'DURCH DIE DECKUNG' : 'GEBLOCKT', thru ? 'gold' : 'blk', [x, y], e.att.face);
          } else this.ftxt(e.def, 'GEBLOCKT', 'blk', [x, y], e.att.face);
          break;
        }
        case 'whiff': {
          sfx.whoosh();
          const kind = e.A.p.kind;
          // overswing drags the attacker forward
          const kb = e.att === f.a ? this.kbA : this.kbB;
          kb.x += e.att.face * (kind === 'straight' ? 0.04 : 0.09);
          if (isA(e.att) && e.why !== 'down') {
            const near = e.why === 'range' && e.over < 0.16;
            this.ftxt(e.def, e.why === 'pivot' ? 'VORBEI' : near ? 'KNAPP!' : 'NÄHER RAN', 'miss', this.fistAt(e.att, e.A), e.att.face);
          } else if (isA(e.def) && e.why === 'pivot') this.ftxt(e.att, 'VORBEI', 'miss', this.fistAt(e.att, e.A), e.att.face);
          break;
        }
        case 'blindMiss':
          sfx.whoosh();
          if (isA(e.att)) this.ftxt(e.def, 'DANEBEN', 'red', this.fistAt(e.att, e.A), e.att.face);
          if (this.fight.t - (this.lastBlind || -9) > 3) {
            this.lastBlind = this.fight.t;
            this.pop(isA(e.att) ? 'Blut im Auge – daneben!' : 'Er sieht dich kaum – daneben', isA(e.att) ? 'red' : 'gold');
          }
          break;
        case 'dodge':
          sfx.whoosh();
          if (isA(e.att)) {
            this.ftxt(e.def, e.kind === 'back' ? 'ZURÜCKGEWICHEN' : e.kind === 'duck' ? 'GEDUCKT' : 'AUSGEWICHEN', 'miss', this.fistAt(e.att, e.A), e.att.face);
            const kb = this.kbA;
            kb.x += e.att.face * 0.07;
          } else this.ftxt(e.def, 'AUSGEWICHEN', 'gold', this.fistAt(e.att, e.A), e.att.face);
          if (isA(e.def)) this.pop('AUSGEWICHEN – KONTER JETZT!', 'gold');
          if (this.tut && isA(e.def)) this.tut.dodge = 1;
          break;
        case 'stun':
          this.pop(isA(e.f) ? 'DU BIST ANGESCHLAGEN!' : 'GEGNER WACKELT!', isA(e.f) ? 'red' : 'gold');
          if (isA(e.f)) {
            this.flash(0.35, '#600');
            tinnitus(Math.min(3, 1.4 + e.f.stun * 0.6));
          }
          break;
        case 'doctor':
          this.banner('RINGARZT', isA(e.f) ? 'Er schaut sich dein ' + (e.why === 'cut' ? 'Cut' : 'Auge') + ' an …' : 'Er untersucht ' + (e.why === 'cut' ? 'den Cut' : 'das Auge') + ' des Gegners …');
          sfx.whistle && sfx.whistle();
          crowd(0.15);
          break;
        case 'docOk':
          this.pop(isA(e.f) ? 'Der Arzt lässt dich weiterboxen!' : 'Der Arzt lässt weiterboxen', isA(e.f) ? 'gold' : '');
          crowd(0.3);
          sfx.cheer(0.5);
          break;
        case 'fracture': {
          const F = FRACTURES[e.kind];
          this.pop(isA(e.f) ? `${F.n.toUpperCase()}!` : `${F.n} beim Gegner!`, isA(e.f) ? 'red' : 'gold');
          sfx.crack();
          if (isA(e.f)) {
            vibrate(120);
            this.flash(0.4, '#700');
          }
          break;
        }
        case 'liver':
          this.pop(isA(e.def) ? 'Leber getroffen …' : 'LEBERHAKEN!', isA(e.def) ? 'red' : 'gold');
          break;
        case 'guardbreak':
          this.pop(isA(e.f) ? 'DECKUNG DURCHBROCHEN' : 'Deckung bricht!', isA(e.f) ? 'red' : 'gold');
          break;
        case 'hand':
          this.pop(isA(e.f) ? 'HAND VERLETZT – weniger Wucht' : 'Gegner hält sich die Hand', isA(e.f) ? 'red' : '');
          break;
        case 'warn':
          this.pop(isA(e.f) ? 'Verwarnung: zu viel Klammern' : 'Gegner verwarnt', '');
          break;
        case 'knockdown': {
          const sp = e.f === f.a ? this.sa : this.sb;
          if (e.f === f.b && !f.cfg.street) {
            sfx.stinger(0.8);
            sfx.cheer(1);
          }
          if (e.f === f.a) {
            tinnitus(3);
            sfx.aww(0.8);
          }
          this.slow = 0.25;
          this.slowT = 0.5;
          this.stage.zoomTarget = 1.35;
          this.stage.focusX = sp.mesh.position.x;
          this.stage.shake(0.14, 0.45);
          sfx.thud(0.55);
          this.fallPending = true;
          sfx.roar(1.2);
          crowd(0.35);
          this.stage.env.excite(2);
          this.flash(0.5);
          vibrate(isA(e.f) ? 200 : 80);
          this.banner('NIEDERSCHLAG!', e.cause === 'liver' ? 'Leberhaken – der Körper schaltet ab' : e.cause === 'flash' ? 'Volltreffer aufs Kinn' : '');
          this.controls.pending.length = 0;
          break;
        }
        case 'count':
          this.q('.count').textContent = e.n;
          this.q('.count').classList.add('show');
          say(e.n);
          break;
        case 'resume':
          this.q('.count').classList.remove('show');
          this.stage.zoomTarget = 1;
          crowd(0.2);
          this.pop(isA(e.f) ? 'Weiter geht’s – überleb die Runde!' : 'Er steht wieder!', '');
          break;
        case 'hbwind':
          this.tpose = { f: e.f, name: 'headb0', t: 0.7 };
          this.ftxt(e.f, 'KOPFSTOSS?!', 'red big');
          this.pop('Er senkt den Kopf – wie damals! Weg da!', '');
          sfx.corner && sfx.corner('cs_lookout');
          break;
        case 'hbmiss':
          this.tpose = { f: e.f, name: 'headb1', t: 0.35 };
          this.ftxt(e.def, 'NICHT HEUTE!', 'gold big');
          this.pop(`Ringrichter: Punktabzug für ${this.meta.bName || 'ihn'}`, '');
          crowd(0.6);
          break;
        case 'hbhit':
          this.tpose = { f: e.f, name: 'headb1', t: 0.4 };
          this.ftxt(e.def, e.blocked ? 'ABGEBLOCKT' : 'KOPFSTOSS!', e.blocked ? 'gold' : 'red big');
          this.pop(`Foul! Punktabzug für ${this.meta.bName || 'ihn'}${e.blocked ? '' : ' – aber das sitzt.'}`, '');
          sfx.fall && !e.blocked && sfx.fall();
          this.stage.env.excite(3);
          break;
        case 'giveup':
          this.ftxt(e.f, 'GIBT AUF!', 'gold big');
          this.pop(`${e.f === this.fight.a ? 'Du gibst' : 'Er gibt'} auf – zu viele Verletzungen.`, '');
          break;
        case 'slump':
          this.ftxt(e.f, isA(e.f) ? 'BEINE WEG' : 'SACKT WIEDER ZUSAMMEN!', isA(e.f) ? 'red' : 'gold big');
          crowd(0.5);
          sfx.punch && sfx.punch(0.5, true, true);
          break;
        case 'refwarn':
          this.ftxt(e.f, 'RINGRICHTER SCHAUT GENAU HIN', isA(e.f) ? 'red' : 'gold');
          if (isA(e.f)) this.pop('Wehr dich – oder er bricht ab!', '');
          break;
        case 'ko':
        case 'stopped':
          this.q('.count').classList.remove('show');
          sfx.bell(3);
          sfx.roar(1.5);
          this.stage.env.excite(4);
          this.banner(e.type === 'ko' ? (e.method === 'TKO' ? 'T.K.O.!' : 'K.O.!') : 'ABBRUCH!', e.type === 'stopped' ? ({ ref: 'Ringrichter: keine Gegenwehr mehr', doctor: 'Ringarzt: Cut / Schwellung', fracture: 'Ringarzt: Bruch', towel: 'Handtuch geworfen', corner: 'Die Ecke gibt auf', giveup: 'Gibt auf – zu schwer verletzt' }[e.why] || '') : '');
          if (e.type === 'ko' && e.method === 'KO') knockoutCall();
          this.slow = 0.35;
          this.slowT = 1.2;
          break;
        case 'bell':
          sfx.bell(e.n);
          if (e.n === 1) {
            setMusicIntensity(1);
            crowd(0.3);
          }
          break;
        case 'swing':
          if (e.f === f.a && this.corner2) this.corner2.lastPunch = performance.now();
          if (isA(e.f)) sfx.swing(0.8);
          break;
        case 'pivot':
          sfx.whoosh();
          if (isA(e.f)) this.pop('Vorbei!', 'gold');
          break;
        case 'pivotDone':
          if (isA(e.f)) this.pop('Neuer Winkel – schlag jetzt!', 'gold');
          break;
        case 'pivotFail':
          if (e.cut) {
            if (isA(e.f)) this.ftxt(e.f, 'ABGESCHNITTEN', 'red');
            else this.ftxt(e.f, 'KOMMT NICHT RAUS', 'gold');
          } else if (isA(e.f)) this.pop('Kein Platz – er steht an den Seilen', '');
          break;
        case 'stood':
          this.pop('Du stehst! Der Ringrichter zählt bis 8 …', 'gold');
          break;
        case 'clinch':
          this.pop('Clinch', '');
          break;
        case 'roundEnd':
          crowd(0.18);
          sfx.applause(0.5);
          setMusicIntensity(0.2);
          break;
      }
    }
    f.events.length = 0;
  }

  frameFor(f, sp) {
    const t = this.fight.t;
    if (this.tpose && this.tpose.f === f && this.tpose.t > 0) return this.tpose.name;
    if (this.pose) {
      const o = this.pose[f === this.fight.a ? 'a' : 'b'];
      if (o) return o;
    }
    if (this.fight.state === 'over' && this.fight.result) {
      const w = this.fight.result.winner;
      if ((w === 'a' && f === this.fight.a) || (w === 'b' && f === this.fight.b)) return 'win';
    }
    if (f.down) {
      // get up in stages: hand on the canvas, one knee, push up, stand
      if (f.stood) {
        const st = f.standT || 0;
        return st < 0.35 ? 'kneel' : st < 0.9 ? 'rise' : 'idle0';
      }
      if (f.downT < 0.35) return 'fall';
      const F = this.fight;
      const human = f === F.a && !F.ai.a;
      const g = human || f.aiPlan ? f.getup : f.getupAt && f.getupAt < 11 ? (F.count >= f.getupAt - 1 ? 80 : F.count >= f.getupAt - 2 ? 50 : 0) : 0;
      return g > 65 ? 'kneel' : g > 35 ? 'kneelh' : 'down';
    }
    if (f.pivot) return f.pivot.t / f.pivot.dur < 0.65 ? 'duck' : Math.floor(f.walk * 4) % 2 ? 'walk0' : 'walk1';
    if (f.clinch > 0) return 'clinch';
    if (f.act) {
      const A = f.act;
      const body = A.tgt === 'body';
      const pose = A.p.pose;
      if (A.phase === 'w') return A.t > A.dw * 0.5 && POSES[pose + 'm'] ? pose + 'm' : pose + '0';
      if (A.whiffed && A.phase !== 'w' && !body && POSES[pose + 'x'] && A.t < A.dr * 0.8) return pose + 'x';
      if (A.phase === 'a' || A.t < A.dr * 0.55) return body ? 'b' + pose + '1' : pose + '1';
      return pose + '0';
    }
    if (f.hitT > 0) return { body: 'hitb', up: 'hitup', side: 'hits' }[f.hitKind] || 'hith';
    if (f.dodge) return f.dodge.kind === 'duck' ? 'duck' : 'slip';
    if (f.stun > 0) return Math.floor(t * 3) % 2 ? 'stun0' : 'stun1';
    if (f.block === 1) return 'block';
    if (f.block === 2) return 'blockl';
    if (Math.abs(f.moveIn) > 0.1) return Math.floor(f.walk * 3.2) % 2 ? 'walk0' : 'walk1';
    return Math.floor(t * 2.2 + (f.side > 0 ? 0.5 : 0)) % 2 ? 'idle1' : 'idle0';
  }

  renderFighters(dt) {
    const f = this.fight;
    if (this.tpose && (this.tpose.t -= dt) <= 0) this.tpose = null;
    for (const [F, sp] of [[f.a, this.sa], [f.b, this.sb]]) {
      sp.setFrame(this.frameFor(F, sp));
      const lvl = F.cuts > 1.6 || F.swell > 3.5 || F.headMax < 55 ? 2 : F.cuts > 0.3 || F.swell > 1.4 || F.headMax < 82 ? 1 : 0;
      sp.setDamage(lvl);
      const kb = F === f.a ? this.kbA : this.kbB;
      const dk = Math.exp(-dt * 10);
      kb.x *= dk;
      kb.y *= dk;
      let x = F.x + kb.x;
      if (F.down && F.downT < 0.4) x -= F.face * F.downT * 0.6;
      else if (F.down) x -= F.face * 0.24;
      // attacker leans into the punch
      if (F.act && F.act.phase !== 'w') x += F.face * (F.act.p.kind === 'straight' ? 0.1 : 0.06);
      sp.place(x, F.face, F.flash, this.tint, F.depth || 0, kb.y);
      if (F.act && F.act.phase === 'a' && !F.act.sw && (F.act.p.kind === 'upper' || F.act.p.kind === 'hook')) {
        F.act.sw = true;
        const [hx, hy] = sp.headPos();
        const upc = F.act.p.kind === 'upper';
        const body = F.act.tgt === 'body';
        this.stage.fx.swoosh(hx + F.face * (upc ? 0.55 : 0.5), hy - (body ? 0.75 : upc ? 0.25 : 0.05), F.face, upc ? 'upper' : 'hook', upc ? 0.95 : 0.85, F === f.a ? '#ffe3a0' : '#cfe0ff');
      }
    }
    if (f.state !== 'count' && f.state !== 'koanim') this.stage.focusX = (f.a.x + f.b.x) / 2;
    // sweat when tired
    for (const [F, sp] of [[f.a, this.sa], [f.b, this.sb]])
      if (!F.down && F.sta < 35 && Math.random() < 0.04) {
        const [x, y] = sp.headPos();
        this.stage.fx.burst(x, y + 0.1, 1, '#cfe8ff', 0.6, 0.6);
      }
  }

  updHUD() {
    const f = this.fight;
    // the opponent's get-up meter under the count: you see him fight his way up – or fail
    const cnt = this.q('.count');
    if (cnt) {
      const D = f.state === 'count' && f.downF;
      const show = D && D !== f.a && D.aiPlan && !D.stood;
      const v = show ? Math.round(D.getup || 0) : -1;
      if (cnt._g !== v) {
        cnt._g = v;
        cnt.style.setProperty('--g', Math.max(0, v) + '%');
        cnt.classList.toggle('meter', !!show);
      }
    }
    this.screenFx();
    if (this.controls.el && !f.ai.a) {
      // cooldowns: punch buttons drain while you are still in a punch / hit / turn, dodge and clinch have own timers
      const P = f.a, A = P.act;
      let pc = 0;
      if (A) {
        const tot = A.dw + A.da + A.dr, done = A.phase === 'w' ? A.t : A.phase === 'a' ? A.dw + A.t : A.dw + A.da + A.t;
        pc = clamp(1 - done / tot, 0, 1);
      } else if (P.hitT > 0.08) pc = clamp(P.hitT / 0.35, 0, 1);
      else if (P.turnT > 0) pc = clamp(P.turnT / 0.32, 0, 1);
      else if (P.pivot || P.dodge || P.clinch > 0) pc = 0.6;
      const dc = P.pivot || P.dodge ? 1 : clamp(P.dodgeCd / (P.dodgeCdMax || 0.5), 0, 1);
      const cc = clamp(1 - (f.t - (P.lastClinch ?? -99)) / 5, 0, 1);
      const cds = this.cds || (this.cds = {});
      const setCd = (k, v) => {
        v = Math.round(v * 20) / 20;
        if (cds[k] === v) return;
        cds[k] = v;
        const b = this.controls.el.querySelector('.p-' + k + ',.pb.' + k);
        if (!b) return;
        b.style.setProperty('--cd', v);
        b.classList.toggle('busy', v > 0);
      };
      for (const k of ['jab', 'cross', 'hook', 'upper']) setCd(k, pc);
      setCd('dodge', dc);
      setCd('clinch', cc);
      const d = Math.abs(f.a.x - f.b.x), r = f.a.def.reach || 0;
      for (const k of ['upper', 'hook']) {
        const on = f.state === 'fight' && d <= PUNCH[k].range + r;
        const b = this.controls.el.querySelector('.p-' + k);
        if (b && b._on !== on) {
          b._on = on;
          b.classList.toggle('inr', on);
        }
      }
    }
    for (const [k, F] of [['a', f.a], ['b', f.b]]) {
      const el = this.q('.hp.' + k);
      const E = el._e || (el._e = { h: el.querySelector('.head .fill'), l: el.querySelector('.head .lost'), b: el.querySelector('.body .fill'), s: el.querySelector('.sta .fill'), g: el.querySelector('.grd'), gf: el.querySelector('.grd .fill') });
      setW(E.h, clamp(F.head, 0, 100));
      setW(E.l, 100 - clamp(F.headMax, 0, 100));
      setW(E.b, clamp(F.body, 0, 100));
      setW(E.s, clamp(F.sta, 0, 100));
      const g = E.g;
      setW(E.gf, clamp(F.guard, 0, 100));
      g.classList.toggle('broken', F.guardBreak > 0);
      g.classList.toggle('low', F.guardBreak <= 0 && F.guard < 30);
      const tags = [];
      if (F.stun > 0) tags.push('<i class="t red">angeschlagen</i>');
      if (F.cuts > 0.3) tags.push(`<i class="t red">Cut ${F.cuts.toFixed(1)}${F.cuts >= 4.6 ? ' · Arzt!' : ''}</i>`);
      if (F.swell > 2) tags.push('<i class="t">Auge schwillt</i>');
      if (F.handHurt) tags.push('<i class="t">Hand</i>');
      for (const k in F.fx) if (F.fx[k]) tags.push(`<i class="t red">${({ nose: 'Nase', jaw: 'Kiefer', orbit: 'Augenhöhle', rib: 'Rippe', skull: 'Schädel' }[k] || k)}</i>`);
      if (F.counterWin > 0) tags.push('<i class="t gold">Konter!</i>');
      if (F.sta < 20) tags.push('<i class="t">erschöpft</i>');
      const html = tags.join('');
      const tg = el.querySelector('.tags');
      if (tg._h !== html) {
        tg.innerHTML = html;
        tg._h = html;
      }
    }
    setT(this.rndEl || (this.rndEl = this.q('.rnd')), f.cfg.street ? 'STRASSE' : 'R' + f.round + '/' + f.rounds);
    setT(this.tmEl || (this.tmEl = this.q('.tm')), fmtTime(f.time));
    this.cornerTick();
    // the body slapping onto the canvas, timed to the landing (like the prologue)
    if (this.fallPending && f.state === 'count' && f.downF && f.downF.downT >= 0.33) {
      this.fallPending = false;
      sfx.fall();
      this.stage.shake(0.07, 0.22);
    } else if (this.fallPending && f.state !== 'count') this.fallPending = false;
    const human = !f.ai.a;
    const showMash = human && f.state === 'count' && f.downF === f.a && !f.a.stood;
    let hint = '';
    if (showMash) {
      const per = f.getupPerTap(f.a), dec = f.getupDecay(f.a);
      hint = f.a.R < 0 ? 'Die Beine gehorchen nicht …' : dec / per > 9 ? 'Sehr schwer – du hast zu viel abbekommen' : dec / per > 6 ? 'Schwer – die Beine sind wacklig' : 'Schnell tippen!';
    }
    this.controls.showMash(showMash, f.a.getup, hint);
    if (this.tut) {
      const T = this.tut;
      const items = [['move', 'Mit dem Stick bewegen'], ['jab', 'Jab landen'], ['hook', 'Haken oder Aufwärtshaken landen'], ['body', 'Körpertreffer (Stick ↓ + Schlag)'], ['block', 'Einen Schlag blocken'], ['dodge', 'Einem Schlag ausweichen']];
      const html = items.map(([k, n]) => `<span class="${T[k] ? 'ok' : ''}">${T[k] ? '✓' : '○'} ${n}</span>`).join('');
      if (f.ai.b) f.ai.b.feed = !(T.block && T.dodge);
      const el = this.q('.tut');
      if (el._h !== html) {
        el.innerHTML = html;
        el._h = html;
      }      // all drills done: offer to leave
      if (!T.offered && this.meta.prologue && f.state === 'fight' && !this.paused && (items.every(([k]) => T[k]) || f.time < 4)) {
        T.offered = true;
        this.startScript();
      } else if (!T.offered && items.every(([k]) => T[k]) && f.state === 'fight' && !this.paused) {
        T.offered = true;
        this.paused = true;
        sfx.ui('confirm');
        this.openOvl(`<h2>Alles geschafft!</h2><p>Du hast alle Übungen erledigt. Die Steuerung sitzt.</p>
          <div class="row"><button class="btn" data-a="quit">Training beenden</button><button class="btn ghost" data-a="resume">Weiter üben</button></div>`);
        this.ovlKind = 'pause';
      }
    }
  }
  // ---- the corner shouts now and then: at most 2–3 calls a round, never back to back ----
  cornerOn() {
    const f = this.fight;
    return !f.ai.a && !f.cfg.street && !this.meta.noCoach && !this.meta.prologue && f.state === 'fight' && !this.paused && !this.dlg;
  }
  cornerSaw(e) {
    const f = this.fight, C = this.corner2 || (this.corner2 = { r: 0, n: 0, last: 0, hits: [], max: 2 });
    if (e.def === f.a) {
      const now = performance.now();
      C.hits = C.hits.filter((t) => now - t < 2500);
      C.hits.push(now);
      if (e.dmg > 4.5) C.big = now;
    } else if (e.att === f.a && e.A && e.A.combo >= 3) C.combo = performance.now();
  }
  cornerTick() {
    const f = this.fight, C = this.corner2 || (this.corner2 = { r: 0, n: 0, last: 0, hits: [], max: 2 });
    if (C.r !== f.round) {
      C.r = f.round;
      C.n = 0;
      C.max = chance(0.35) ? 3 : 2;
      C.start = performance.now();
    }
    if (!this.cornerOn() || C.n >= C.max) return;
    const now = performance.now();
    if (now - C.start < 6000 || now - C.last < 11000) return;
    const A = f.a, B = f.b;
    const recent = (t) => t && now - t < 900;
    // what the corner sees decides what it shouts (clip, text); a clip of null = shout without a recording
    const corneredF = (x) => Math.abs(x.x) > 4.0 && Math.sign(x.x) === -x.face;
    const hurtA = A.stun > 0 || A.head < A.headMax * 0.3, hurtB = B.stun > 0 || B.head < B.headMax * 0.3;
    const opts = [];
    if (hurtB) opts.push([0.55, pick([['gogogo', 'FINISH HIM! Mach ihn fertig!'], ['gogogo', 'GO! GO! GO! Er ist fertig!'], ['go', 'JETZT! Drauf, drauf!']])]);
    if (hurtA) opts.push([0.45, pick([['hold', 'HOLD! Klammer dich ran!'], ['lookout', 'DEFENSE! Hände hoch!'], ['getdown', 'GET DOWN! Kopf runter!'], ['hold', 'Ab in den Clinch, Zeit gewinnen!']])]);
    if (corneredF(A) && !hurtB) opts.push([0.4, pick([['go', 'RAUS AUS DER ECKE! Get out!'], ['lookout', 'Seile! Dreh dich raus!'], ['go', 'Weg von den Seilen! Move!']])]);
    if (corneredF(B) && !hurtA) opts.push([0.35, pick([['go', 'Halt ihn in der Ecke! Keep him there!'], ['combo', 'Er sitzt fest! Kombinationen!']])]);
    if (recent(C.combo)) opts.push([0.45, pick([['combo', 'COMBO! Weiter so!'], ['combo', 'Schöne Serie!']])]);
    if (C.hits.length >= 3) opts.push([0.35, pick([['getdown', 'GET DOWN! Abtauchen!'], ['lookout', 'Beweg den Kopf! Move your head!']])]);
    if (recent(C.big)) opts.push([0.4, ['lookout', 'LOOK OUT! Pass auf seine Rechte auf!']]);
    if (A.sta < A.staMax * 0.25) opts.push([0.03, ['hold', 'Atmen! Lass ihn kommen, spar Kraft!']]);
    if (f.round === f.rounds && f.rounds > 1 && f.time < 50 && this.behind()) opts.push([0.02, ['hurry', 'HURRY UP! Du liegst hinten!']]);
    if (now - (C.lastPunch || C.start) > 7000 && !A.act) opts.push([0.01, pick([['go', 'GO! Arbeite!'], ['go', 'Jab! Jab! Hände los!']])]);
    let k = null;
    for (const [p, o] of opts) if (chance(p)) {
      k = o;
      break;
    }
    if (!k) return;
    C.n++;
    C.last = now;
    if (k[0] === 'getdown') C.hits = [];
    if (k[0]) sfx.corner(k[0]);
    this.stage.env.coachShout && this.stage.env.coachShout(0, 1.4);
    const el = this.q('.shout');
    if (el) {
      el.innerHTML = `<small>Ecke</small>${k[1]}`;
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
    }
  }
  behind() {
    const f = this.fight;
    const t = f.cards.map((c) => c.reduce((s, r) => s + r[0] - r[1], 0));
    return t.filter((x) => x < 0).length >= 2;
  }
  // Safety net: the engine state and the visible overlay must always agree,
  // otherwise the fight freezes with nothing to tap.
  watchdog() {
    const f = this.fight;
    const shown = this.q('.ovl').classList.contains('show');
    if (this.brk && f.state !== 'break') {
      this.brk = false;
      if (shown && this.ovlKind === 'corner') this.closeOvl();
    }
    if (f.state === 'break' && (!shown || this.ovlKind !== 'corner')) {
      this.paused = false;
      this.corner();
    }
    if (this.paused && !shown) this.paused = false;
    if (this.resultReady && (!shown || this.ovlKind !== 'result')) this.showResult();
  }
  tutTrack(inp) {
    if (Math.abs(inp.mx) > 0.3) this.tut.move = 1;
  }

  corner() {
    this.brk = true;
    const f = this.fight;
    const A = f.a, R = f.lastRound;
    const tot = f.cards.map((c) => c.reduce((s, r) => [s[0] + r[0], s[1] + r[1]], [0, 0]));
    const lead = tot.reduce((s, t) => s + Math.sign(t[0] - t[1]), 0);
    let advice;
    if (A.head < A.headMax * 0.4) advice = 'Du bist schwer getroffen. Halt die Deckung hoch, klammere, wenn er kommt.';
    else if (A.sta < 40) advice = 'Du bist platt. Weniger Schläge, mehr Jab – spar dir die Luft.';
    else if (f.b.body < 55) advice = 'Sein Körper baut ab! Bleib am Körper – ein Leberhaken kann ihn fällen.';
    else if (f.b.cuts > 1.5) advice = 'Er blutet. Zielen auf das Auge – vielleicht stoppt der Arzt.';
    else if (lead < 0) advice = 'Du liegst hinten. Du brauchst klare, harte Treffer – oder den K.o.';
    else if (lead > 0) advice = 'Du führst. Bleib clever, kein unnötiges Risiko.';
    else advice = 'Völlig offen. Gewinn die nächste Runde deutlich.';
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    this.instr = this.instr || 'none';
    const instrBtns = Object.entries(INSTR)
      .map(([k, v]) => `<button class="chip ${this.instr === k ? 'sel' : ''}" data-a="instr" data-v="${k}"><b>${v.n}</b>${v.d ? `<small>${v.d}</small>` : ''}</button>`)
      .join('');
    const leadTxt = lead > 0 ? 'Trainer: du liegst vorne' : lead < 0 ? 'Trainer: du liegst hinten' : 'Trainer: völlig offen';
    const B = f.b;
    const rc = f.cards.map((c) => c[c.length - 1]).filter(Boolean);
    const keyOf = (r) => r[0] + ':' + r[1];
    const freq = {};
    rc.forEach((r) => (freq[keyOf(r)] = (freq[keyOf(r)] || 0) + 1));
    const main = rc.length ? rc.slice().sort((x, y) => freq[keyOf(y)] - freq[keyOf(x)])[0] : [10, 10];
    const won = main[0] > main[1] ? 'a' : main[1] > main[0] ? 'b' : '';
    const row = (label, va, vb, na, nb, hi = true) => {
      const ca = na > nb ? (hi ? 'up' : 'dn') : '', cb = nb > na ? (hi ? 'up' : 'dn') : '';
      return `<div class="rrow"><b class="${ca}">${va}</b><span>${label}</span><b class="${cb}">${vb}</b></div>`;
    };
    const hp = (x) => Math.round(x.head);
    this.openOvl(`
      <div class="rhead">
        <div class="rside ${won === 'a' ? 'won' : ''}"><img class="rface" alt="" src="${this.head('a')}"><b>${esc(this.meta.aName)}</b><small>${this.mir ? 'Blaue' : 'Rote'} Ecke</small></div>
        <div class="rmid">
          <span>Runde ${f.round}</span>
          <b class="rsc"><i class="${won === 'a' ? 'w' : ''}">${main[0]}</i>:<i class="${won === 'b' ? 'w' : ''}">${main[1]}</i></b>
          <small>${rc.map((r) => `${r[0]}–${r[1]}`).join(' · ')}</small>
          <small class="rnote">3 Punktrichter</small>
        </div>
        <div class="rside b ${won === 'b' ? 'won' : ''}"><img class="rface" alt="" src="${this.head('b')}"><b>${esc(this.meta.bName)}</b><small>${this.mir ? 'Rote' : 'Blaue'} Ecke</small></div>
      </div>
      <div class="rtab">
        ${row('Treffer', `${R.a.landed}/${R.a.thrown}`, `${R.b.landed}/${R.b.thrown}`, R.a.landed, R.b.landed)}
        ${row('Trefferquote', pct(R.a.landed, R.a.thrown) + ' %', pct(R.b.landed, R.b.thrown) + ' %', pct(R.a.landed, R.a.thrown), pct(R.b.landed, R.b.thrown))}
        ${row('Kraftschläge', `${R.a.pLanded}/${R.a.pThrown}`, `${R.b.pLanded}/${R.b.pThrown}`, R.a.pLanded, R.b.pLanded)}
        ${row('Körpertreffer', R.a.body, R.b.body, R.a.body, R.b.body)}
        ${R.a.kd || R.b.kd ? row('Niederschläge', R.a.kd, R.b.kd, R.a.kd, R.b.kd) : ''}
        ${f.round > 1 ? row('Treffer gesamt', `${A.st.landed}/${A.st.thrown}`, `${B.st.landed}/${B.st.thrown}`, A.st.landed, B.st.landed) : ''}
        ${row('Kopf', hp(A) + ` <small>/${Math.round(A.headMax)}</small>`, hp(B) + ` <small>/${Math.round(B.headMax)}</small>`, A.head, B.head)}
        ${row('Ausdauer', Math.round(A.sta), Math.round(B.sta), A.sta, B.sta)}
      </div>
      <p class="coach">„${esc(advice)}“ <small class="mute">${leadTxt}</small></p>
      ${A.cuts > 0.3 ? `<p class="warnline">Cut: Stufe ${A.cuts.toFixed(1)} – ab 4,6 bricht der Arzt in der Pause ab, ab 5 kann er schon in der Runde kommen. ${this.meta.cutName || 'Der Cutman'} arbeitet daran.</p>` : ''}
      ${A.swell > 3 ? '<p class="warnline">Dein Auge schwillt zu. Ab Stufe 6 bricht der Ringarzt ab, ab etwa 5 schaut er in der Runde nach.</p>' : ''}
      ${Object.keys(A.fx).filter((k) => A.fx[k]).map((k) => `<p class="warnline">${FRACTURES[k].n}: ${FRACTURES[k].d}.</p>`).join('')}
      ${Object.values(A.fx).some(Boolean) ? `<p class="mute small">Der Ringarzt schaut sich das an. Er bricht nur ab, wenn du zusätzlich schwer bearbeitet bist: 2+ Niederschläge (jetzt ${A.kdTotal}), Körperbalken fast leer oder sehr viel Dauerschaden.</p>` : ''}
      <h3>Anweisung für die nächste Runde</h3>
      <div class="chips">${instrBtns}</div>
      ${this.net ? `<p class="netcd">Runde ${f.round + 1} beginnt in <b>${Math.max(0, Math.ceil((this.real.cfg.breakT || 12) - this.real.stateT))}</b> s – deine Anweisung gilt automatisch.</p><p class="towelrow"><button class="linkbtn" data-a="towel">Aufgeben …</button></p>` : `<div class="row">
        <button class="btn" data-a="next">Runde ${f.round + 1} starten</button>
      </div>`}
      ${!this.net && this.meta.career ? '<p class="towelrow"><button class="linkbtn" data-a="towel">Handtuch werfen …</button></p>' : ''}`, 'corner');
  }

  done() {
    this.doneShown = true;
    const r = this.fight.result;
    if (this.meta.title && r.winner && !this.net) {
      // title fight: both in the middle, the referee raises the winner's hand, the belt goes up
      setTimeout(() => this.startCeremony(), 1500);
      return;
    }
    crowd(0.12);
    setMusicIntensity(0.25);
    setTimeout(() => {
      this.resultReady = true;
      this.showResult();
    }, 1800);
  }
  startCeremony() {
    const f = this.fight, r = f.result;
    const W = r.winner === 'a' ? f.a : f.b, L = W === f.a ? f.b : f.a;
    // a defence keeps the title with the champion; in a title fight the challenger who wins is "the new"
    const keep = this.meta.kind === 'defense' || this.meta.defend ? W === f.a : W === f.b;
    this.cer = { t: 0, W, L, keep, step: -1 };
    this.pose = { a: 'relax0', b: 'relax0' };
    for (const F of [f.a, f.b]) {
      // the cutmen cleaned them up a bit – swollen and marked, but not covered in blood anymore
      F.cuts = Math.min(F.cuts, 1.2);
      F.down = false;
      F.stun = 0;
      F.act = null;
      F.hitT = 0;
      F.dodge = null;
      F.block = 0;
      F.flash = 0;
    }
    this.bloodFlash = 0;
    this.controls.setVisible(false);
    this.hud.classList.add('cer');
    setMusicIntensity(0.6);
  }
  cerTick(dt) {
    const C = this.cer, f = this.fight, m = this.meta;
    C.t += dt;
    const at = (t) => C.t >= t && C.step < t && ((C.step = t), true);
    const wx = C.W === f.a ? -0.95 : 0.95;
    const sideOf = (F) => (F === f.a ? 'a' : 'b');
    for (const [F, tx] of [[C.W, wx], [C.L, -wx]]) {
      const d = tx - F.x;
      F.x += d * Math.min(1, dt * 2.4);
      F.face = tx < 0 ? 1 : -1;
      const moving = Math.abs(d) > 0.06;
      this.pose[sideOf(F)] = moving ? (Math.floor(C.t * 6) % 2 ? 'rwalk0' : 'rwalk1') : F === C.W && C.t > 2.6 ? 'win' : Math.floor(C.t * 2 + (F === C.W ? 0 : 0.5)) % 2 ? 'relax0' : 'relax1';
    }
    this.stage.focusX = 0;
    const refFace = wx < 0 ? -1 : 1;
    if (at(0.2)) this.refShow(true, 0, 'relax0', refFace, 0.3);
    if (at(1.1)) annCall(C.keep ? 'an_still' : 'an_new');
    if (at(2.6)) {
      this.refShow(true, wx * 0.42, 'refup', refFace, 0.3);
      const wn = C.W === f.a ? m.aName : m.bName;
      this.bigName(wn, '', C.W === f.a ? 'red' : 'blue', C.keep ? 'UND IMMER NOCH WELTMEISTER' : 'NEUER WELTMEISTER');
      sfx.applause && sfx.applause(1);
      crowd(1);
      this.stage.env.excite(5);
      this.flash(0.35, '#fff6d0');
    }
    if (at(4.0)) {
      // the belt goes up above his head
      const sp = C.W === f.a ? this.sa : this.sb;
      const [x] = sp.headPos();
      const c = this.stage.camera, r = this.stage.renderer.domElement.getBoundingClientRect();
      const v = c.position.clone().set(x, 2.42, 2).project(c);
      let nx = (v.x + 1) / 2;
      if (this.mir) nx = 1 - nx;
      const ny = (v.y + 1) / 2;
      const img = this.q('.cerbelt');
      img.src = beltIcon(m.org || 'WBF', 4);
      img.style.left = r.left + nx * r.width + 'px';
      img.style.top = r.top + (1 - ny) * r.height + 'px';
      img.classList.add('show');
      this.stage.env.excite(5);
      const [hx, hy] = sp.headPos();
      this.stage.fx.burst(hx, hy + 0.6, 24, '#ffd34d', 2.4, 2.2);
      this.stage.fx.burst(hx, hy + 0.6, 14, '#ffffff', 2, 2);
      crowd(1);
    }
    if (C.t > 7.4 || (C.skip && C.t > 1.2)) {
      this.cer = null;
      this.pose = null;
      this.refShow(false);
      this.q('.cerbelt').classList.remove('show');
      this.hud.classList.remove('cer');
      this.resultReady = true;
      this.showResult();
    }
  }
  showResult() {
    const r = this.fight.result;
    const win = r.winner === 'a';
    const draw = !r.winner;
    {
      const methodTxt = { KO: 'K.o.', TKO: 'Technischer K.o.', UD: 'Einstimmige Punktentscheidung', SD: 'Geteilte Punktentscheidung', MD: 'Mehrheitsentscheidung', Unentschieden: 'Unentschieden', Abbruch: 'Abbruch' }[r.method] || r.method;
      const cards = r.cards && r.cards.length && !this.cfg.street && (r.method === 'UD' || r.method === 'SD' || r.method === 'MD' || r.method === 'Unentschieden')
        ? `<p class="cards">${r.cards.map((c) => `${c[0]}–${c[1]}`).join(' · ')}</p>` : '';
      this.openOvl(`
        <h2 class="${win ? 'win' : draw ? '' : 'loss'}">${win ? 'SIEG' : draw ? 'UNENTSCHIEDEN' : 'NIEDERLAGE'}</h2>
        <p class="method">${methodTxt}${r.method === 'KO' || r.method === 'TKO' ? ` · Runde ${r.round}, ${fmtTime(r.time)}` : ''}</p>
        ${r.note ? `<p class="coach">${esc(r.note)}</p>` : ''}
        ${cards}
        <div class="cstats">
          <div><span>Du: Treffer</span><b>${r.stats.a.landed}/${r.stats.a.thrown}</b></div>
          <div><span>Gegner</span><b>${r.stats.b.landed}/${r.stats.b.thrown}</b></div>
          <div><span>Niederschläge</span><b>${r.stats.a.kd} : ${r.stats.b.kd}</b></div>
          <div><span>Körpertreffer</span><b>${r.stats.a.body} : ${r.stats.b.body}</b></div>
        </div>
        <div class="row"><button class="btn" data-a="finish">Weiter</button></div>`, 'result');
    }
  }

  // blood smeared over the screen with cuts, a dark eye with swelling, wobble + blinking when hurt
  screenFx() {
    const a = this.fight.a;
    const t = this.fight.t;
    const human = !this.fight.ai.a;
    this.bloodFlash = Math.max(0, (this.bloodFlash || 0) - 0.02);
    const blood = human ? Math.min(0.92, (a.cuts / 4.6) * 0.85 + this.bloodFlash) : 0;
    this.q('.bloodfx').style.opacity = blood.toFixed(2);
    this.q('.swellfx').style.opacity = human ? Math.min(0.9, Math.max(0, (a.swell - 2) / 4)).toFixed(2) : 0;
    const cv = this.stage.renderer.domElement;
    const stunned = human && a.stun > 0 && !a.down;
    const lowHead = human && !a.down && a.head < a.headMax * 0.25;
    const sf = this.q('.stunfx');
    if (stunned) {
      const k = Math.min(1, a.stun);
      cv.style.transform = this.mir + `rotate(${(Math.sin(t * 5) * 1.6 * k).toFixed(2)}deg) translate(${(Math.sin(t * 3.3) * 7 * k).toFixed(1)}px, ${(Math.cos(t * 4.1) * 5 * k).toFixed(1)}px) scale(1.04)`;
      sf.style.opacity = (0.35 + 0.35 * Math.abs(Math.sin(t * 9))).toFixed(2);
      this.fxOn = true;
    } else if (lowHead) {
      if (this.fxOn) {
        cv.style.transform = this.mir;
        cv.style.filter = '';
        this.fxOn = false;
      }
      sf.style.opacity = (0.15 + 0.2 * Math.max(0, Math.sin(t * 7.5))).toFixed(2);
    } else {
      if (this.fxOn) {
        cv.style.transform = this.mir;
        cv.style.filter = '';
        this.fxOn = false;
      }
      sf.style.opacity = 0;
    }
  }

  destroy() {
    if (this.dlg) this.dlg.close();
    this.dlg = null;
    const cv = this.stage.renderer.domElement;
    cv.style.transform = '';
    cv.style.filter = '';
    if (this.session) this.session.close();
    this.controls.destroy();
    this.hud.removeEventListener('click', this.onClick);
    document.removeEventListener('visibilitychange', this.onVis);
    (this.timers || []).forEach(clearTimeout);
    this.hud.innerHTML = '';
    this.hud.classList.remove('show', 'scripted');
    stopScene();
    this.stage.zoomTarget = 1;
  }
}

// procedural blood-smear overlay (generated once)
let bloodURL = null;
function bloodImage() {
  if (bloodURL) return bloodURL;
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 700;
  const g = c.getContext('2d');
  const vg = g.createRadialGradient(200, 350, 120, 200, 350, 420);
  vg.addColorStop(0, 'rgba(120,0,10,0)');
  vg.addColorStop(0.6, 'rgba(120,0,10,0.35)');
  vg.addColorStop(1, 'rgba(70,0,6,0.92)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 400, 700);
  const drop = (x, y, r) => {
    g.fillStyle = `rgba(${130 + Math.random() * 50 | 0},0,${10 + Math.random() * 12 | 0},${0.55 + Math.random() * 0.35})`;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * 7, d = r * (1.2 + Math.random() * 1.6);
      g.beginPath();
      g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.1 + Math.random() * 0.25), 0, 7);
      g.fill();
    }
  };
  for (let i = 0; i < 22; i++) {
    const edge = Math.random();
    const x = edge < 0.5 ? (Math.random() < 0.5 ? Math.random() * 80 : 320 + Math.random() * 80) : Math.random() * 400;
    const y = edge < 0.5 ? Math.random() * 700 : Math.random() < 0.5 ? Math.random() * 120 : 580 + Math.random() * 120;
    drop(x, y, 6 + Math.random() * 22);
  }
  // runs from the top edge
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * 400, len = 60 + Math.random() * 220, w = 3 + Math.random() * 7;
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, 'rgba(150,0,12,0.85)');
    gr.addColorStop(1, 'rgba(150,0,12,0)');
    g.fillStyle = gr;
    g.fillRect(x, 0, w, len);
    g.beginPath();
    g.arc(x + w / 2, len * 0.85, w * 0.8, 0, 7);
    g.fill();
  }
  bloodURL = c.toDataURL();
  return bloodURL;
}

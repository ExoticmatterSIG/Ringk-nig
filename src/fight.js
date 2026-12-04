// Fight engine: pure logic, no rendering. Runs at a fixed timestep.
// Damage model grounded in research:
//  - KO risk scales with ROTATIONAL head acceleration -> hooks/uppercuts to the jaw carry the highest KO factor.
//  - Punching into an incoming punch (counter) multiplies impact.
//  - Accumulated damage lowers the max "consciousness" reserve (can't fully recover).
//  - Liver shots: body hooks can trigger a DELAYED vasovagal shutdown -> fighter collapses a moment later, hard to beat the count.
//  - Balance goes first with concussion -> "stun" (wobbly legs, slow, guard drops) before a knockdown.
//  - Cuts (most common pro injury) and swelling -> doctor stoppage. Hand fractures from hard head shots, worse bare-knuckle.
import { clamp } from './util.js';

// ---- determinism (needed for online rollback): every random number comes from the fight's own seeded
// generator, and no engine-dependent maths (sin/pow) is used inside the simulation ----
let RS = null; // rng state of the fight that is currently being stepped
function rnd() {
  if (!RS) return Math.random();
  // mulberry32: integer-only, identical on every JS engine
  let t = (RS.s = (RS.s + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rand = (a, b) => a + rnd() * (b - a);
const chance = (p) => rnd() < p;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const TAU = 6.283185307179586;
// sine from + - * / only (Taylor to x^9 after range reduction), accurate to ~0.007
export function dsin(x) {
  x -= TAU * Math.floor((x + Math.PI) / TAU);
  const x2 = x * x;
  return x * (1 - (x2 / 6) * (1 - (x2 / 20) * (1 - (x2 / 42) * (1 - x2 / 72))));
}
import { STYLES, SIGS } from './data.js';

export const PUNCH = {
  jab: { arm: 'f', base: 1.9, sta: 3, w: 0.11, a: 0.06, r: 0.17, range: 1.62, rot: 0.45, kind: 'straight', pose: 'jab', n: 'Jab' },
  cross: { arm: 'b', base: 3.7, sta: 6, w: 0.19, a: 0.07, r: 0.26, range: 1.74, rot: 0.95, kind: 'straight', pose: 'cross', n: 'Gerade' },
  hook: { arm: 'f', base: 4.3, sta: 7.5, w: 0.22, a: 0.08, r: 0.3, range: 1.34, rot: 1.6, kind: 'hook', pose: 'hook', n: 'Haken' },
  upper: { arm: 'b', base: 4.8, sta: 8.5, w: 0.25, a: 0.08, r: 0.34, range: 1.2, rot: 1.42, kind: 'upper', pose: 'upper', n: 'Aufwärtshaken' },
};
const MIN_DIST = 0.95, RING = 4.6;

export const INSTR = {
  none: { n: 'Keine Anweisung' },
  pressure: { n: 'Druck machen', d: '+Schlagkraft, mehr Punkte für Aggressivität, offener' },
  distance: { n: 'Auf Distanz boxen', d: 'Weniger Schaden kassieren, Jab-Punkte zählen mehr' },
  body: { n: 'Körper bearbeiten', d: '+25 % Körperschaden, Leberhaken wahrscheinlicher' },
  counter: { n: 'Kontern', d: 'Konter-Fenster länger und härter' },
};

class Fighter {
  constructor(def, side) {
    this.def = def;
    this.s = def.stats;
    this.side = side;
    this.face = -side;
    this.x = side * 1.9;
    this.head = this.headMax = def.headStart ?? 100;
    this.body = 100;
    this.staMax = def.staMax ?? 100;
    this.sta = this.staMax;
    this.act = null;
    this.queue = null;
    this.block = 0;
    this.dodge = null;
    this.dodgeCd = 0;
    this.stun = 0;
    this.hitT = 0;
    this.hitKind = 'head';
    this.counterWin = 0;
    this.guardBreak = 0;
    this.chain = { n: 0, bonus: 0, t: -9 }; // combo: landed punches in a row
    this.ctrSrc = null;
    this.ctrSure = false;
    this.guard = 100; // blue guard meter: blocks drain it, at 0 the guard breaks
    this.guardIdle = 9;
    this.cuts = 0;
    this.swell = 0;
    this.down = false;
    this.downT = 0;
    this.kdRound = 0;
    this.kdTotal = 0;
    this.liver = 0;
    this.clinch = 0;
    this.lastHit = 9;
    this.lastThrow = 9;
    this.unans = [];
    this.handHurt = def.handHurt ? 1 : 0;
    // fractures picked up in this fight: nose, jaw, orbit (eye socket), rib
    this.fx = { nose: 0, jaw: 0, orbit: 0, rib: 0, skull: 0, ...(def.fx0 || {}) }; // old fractures that haven't healed carry over
    this.stance = def.stance || 'orth';
    this.sig = (def.sig || []).filter((k) => SIGS[k]);
    this.moveIn = 0;
    this.crouch = false;
    this.walk = 0;
    this.flash = 0;
    this.instr = 'none';
    this.getup = 0;
    this.st = blankStats();
    this.rs = blankStats();
    this.clinches = 0;
    this.lowest = 100;
    this.stood = false;
    this.cutOpen = false;
  }
}
// chance to miss because of blood in the eyes (cuts) or an eye swollen shut
export function visionLoss(f) {
  return clamp((f.cuts - 1.5) * 0.12, 0, 0.3) + clamp((f.swell - 3) * 0.08, 0, 0.25) + (f.fx && f.fx.orbit ? 0.18 : 0);
}
// stat helpers: every value matters for player and AI alike
const iqF = (f) => (f.s.iq - 50) / 50; // -1 .. +1
export const FRACTURES = {
  nose: { n: 'Nasenbruch', d: 'Atmung behindert: Ausdauer erholt sich 30 % langsamer' },
  jaw: { n: 'Kieferbruch', d: 'Kinn deutlich schwächer: Niederschläge kommen leichter' },
  orbit: { n: 'Augenhöhlenbruch', d: 'Doppelbilder: Schläge gehen öfter daneben, Defensive schwächer' },
  rib: { n: 'Rippenbruch', d: 'Jeder Schlag schmerzt: weniger Wucht, langsamer, Körpertreffer tun mehr weh' },
  skull: { n: 'Schädelfraktur', d: 'Lebensgefahr: Der Ringarzt muss abbrechen' },
};
function blankStats() {
  return { thrown: 0, landed: 0, pThrown: 0, pLanded: 0, body: 0, dmg: 0, kd: 0, dodges: 0, blocks: 0, fwd: 0, score: 0 };
}

export class Fight {
  // cfg: {a, b, rounds, roundTime, street, amateur, human:bool, diff:'leicht'|'normal'|'schwer'|'legende'|'dummy', threeKD}
  constructor(cfg) {
    this.cfg = cfg;
    this.rng = { s: (cfg.seed != null ? cfg.seed : Math.floor(Math.random() * 4294967296)) >>> 0 };
    RS = this.rng;
    this.a = new Fighter(cfg.a, -1);
    this.b = new Fighter(cfg.b, 1);
    this.a.opp = this.b;
    this.b.opp = this.a;
    this.round = 1;
    this.rounds = cfg.street ? 1 : cfg.rounds;
    this.roundTime = cfg.street ? 240 : cfg.roundTime;
    this.time = this.roundTime;
    this.state = 'intro';
    this.stateT = 0;
    this.t = 0;
    this.events = [];
    this.cards = [[], [], []];
    this.result = null;
    this.count = 0;
    this.downF = null;
    this.ai = {
      a: cfg.human ? null : new AI(this, this.a, this.b, cfg.aiDiffA || 'normal'),
      b: cfg.humanB ? null : new AI(this, this.b, this.a, cfg.diff || 'normal'),
    };
    if (cfg.introT) this.introT = cfg.introT;
    this.judges = [rand(-0.12, 0.12), rand(-0.12, 0.12), rand(-0.12, 0.12)];
  }
  emit(type, d = {}) {
    this.events.push({ type, ...d });
  }
  start() {
    this.state = 'fight';
    this.emit('bell', { n: 1 });
  }
  step(dt, input, inputB) {
    RS = this.rng;
    this.t += dt;
    this.stateT += dt;
    const { a, b } = this;
    for (const f of [a, b]) {
      f.flash = Math.max(0, f.flash - dt * 6);
      if (f.down) f.downT += dt;
    }
    if (this.state === 'intro') {
      if (this.stateT > (this.introT || 1.2)) this.start();
      return;
    }
    // online: give-up and the corner instruction travel as inputs, so both machines agree
    if (this.cfg.net) {
      for (const [f, inp] of [[a, input], [b, inputB]]) {
        if (inp && inp.instr) f.netInstr = inp.instr;
        if (inp && inp.towel && (this.state === 'fight' || this.state === 'break')) {
          this.state = 'fight';
          this.stop(f, 'towel');
          return;
        }
      }
      // round breaks run on a fixed clock instead of a "next" button
      if (this.state === 'break' && this.stateT >= (this.cfg.breakT || 12)) {
        this.corner(a.netInstr || 'none', 0.45, 0.45, b.netInstr || 'none');
        if (!this.doctorCheck()) this.nextRound(2.1);
        return;
      }
    }
    if (this.state === 'count') return this.stepCount(dt, input, inputB);
    if (this.state === 'over' || this.state === 'break' || this.state === 'ended') return;
    if (this.state === 'koanim') {
      if (this.stateT > 2.2) this.finish(this.pending);
      return;
    }
    if (this.state === 'doctor') return this.stepDoctor();

    this.time -= dt;
    for (const f of [a, b]) this.tick(f, dt);
    if (this.state !== 'fight') return;
    if (this.cfg.headbutt) this.headbuttTick(dt);

    // controls
    if (input && !this.ai.a) this.applyInput(a, input);
    else if (this.ai.a) this.ai.a.update(dt);
    if (this.ai.b) this.ai.b.update(dt);
    else if (inputB) this.applyInput(b, inputB);

    // facing always toward the opponent (sides can swap after a pivot)
    for (const f of [a, b]) {
      if (f.pivot) continue;
      const dx = f.opp.x - f.x;
      if (Math.abs(dx) > 0.05) f.face = dx > 0 ? 1 : -1;
    }
    // movement
    for (const f of [a, b]) {
      if (f.pivot) {
        const P = f.pivot;
        P.t += dt;
        const k = Math.min(1, P.t / P.dur);
        const q = -2 * k + 2;
        const e = k < 0.5 ? 2 * k * k : 1 - (q * q) / 2;
        f.x = P.x0 + (P.x1 - P.x0) * e;
        f.depth = dsin(k * Math.PI);
        f.walk += dt * 3;
        if (k >= 1) {
          f.pivot = null;
          f.depth = 0;
          f.face = f.opp.x >= f.x ? 1 : -1;
          f.opp.face = -f.face;
          f.counterWin = Math.max(f.counterWin, 0.6);
          f.ctrSrc = 'dodge';
          f.ctrSure = true;
          f.opp.turnT = 0.32;
          this.emit('pivotDone', { f });
        }
        continue;
      }
      let sp = 1.72 + f.s.spd * 0.0075;
      // tired legs: full speed above 60 stamina, down to 60 % when empty
      const legs = 0.6 + 0.4 * clamp(f.sta / 60, 0, 1);
      sp *= legs;
      // backing up is slower than stepping in, so the chaser can cut the ring off
      if (f.moveIn < 0) sp *= 0.9;
      if (f.stun > 0) sp *= 0.5;
      if (f.block) sp *= 0.55;
      if (f.crouch) sp *= 0.7;
      if (f.act || f.clinch > 0 || f.hitT > 0 || f.down) sp = 0;
      let vx = f.moveIn * sp * f.face;
      if (f.dodge && f.dodge.kind === 'back') vx = -f.face * 4.2 * legs * Math.max(0, 1 - f.dodge.t / 0.22);
      if (f.stun > 0) vx += dsin(this.t * 7 + f.side) * 0.35;
      f.x += vx * dt;
      f.walk += Math.abs(vx) * dt;
      if (f.moveIn > 0.3 && f.lastHit > 1 && f.rs.landed > 0) f.rs.fwd += dt;
      if (f.act && f.act.phase === 'a' && f.act.lunge) f.x += f.face * 0.5 * dt;
    }
    // separation & ropes (works whichever side each fighter is on)
    if (!a.pivot && !b.pivot) {
      const L = a.x <= b.x ? a : b, R = L === a ? b : a;
      const d = R.x - L.x;
      if (d < MIN_DIST) {
        const push = (MIN_DIST - d) / 2;
        L.x -= push;
        R.x += push;
      }
      L.x = clamp(L.x, -RING, RING - MIN_DIST);
      R.x = clamp(R.x, L.x + MIN_DIST, RING);
      if (R.x - L.x < MIN_DIST) L.x = R.x - MIN_DIST;
    } else for (const f of [a, b]) f.x = clamp(f.x, -RING, RING);

    // clinch break by referee
    if (a.clinch > 0 || b.clinch > 0) {
      const c = Math.max(a.clinch, b.clinch);
      if (c <= 0.05) {
        a.clinch = b.clinch = 0;
        a.x -= a.face * 0.35;
        b.x -= b.face * 0.35;
        this.emit('break');
      }
    }

    if (this.time <= 0) this.endRound();
  }

  tick(f, dt) {
    const o = f.opp;
    f.lastHit += dt;
    f.lastThrow += dt;
    f.stun = Math.max(0, f.stun - dt);
    f.hitT = Math.max(0, f.hitT - dt);
    f.dodgeCd = Math.max(0, f.dodgeCd - dt);
    f.counterWin = Math.max(0, f.counterWin - dt);
    if (f.guardBreak > 0) {
      f.guardBreak = Math.max(0, f.guardBreak - dt);
      f.guard = f.guardBreak > 0 ? 0 : 35;
    }
    f.guardIdle += dt;
    if (f.guardBreak <= 0 && f.guardIdle > 0.5 && f.guard < 100) f.guard = Math.min(100, f.guard + (f.block ? 5 : 20) * (0.45 + f.sta / 180) * dt);
    f.clinch = Math.max(0, f.clinch - dt);
    f.turnT = Math.max(0, (f.turnT || 0) - dt);
    if (f.dodge) {
      f.dodge.t += dt;
      if (f.dodge.t > f.dodge.dur) f.dodge = null;
    }
    if (f.liver > 0) {
      f.liver -= dt;
      if (f.liver <= 0 && !f.down) {
        f.liverDown = true;
        this.knockdown(f, 'liver');
        return;
      }
    }
    // punches
    if (f.act) {
      const A = f.act;
      A.t += dt;
      if (A.phase === 'w' && A.t >= A.dw) {
        A.phase = 'a';
        A.t = 0;
        this.resolve(f, o, A);
      } else if (A.phase === 'a' && A.t >= A.da) {
        A.phase = 'r';
        A.t = 0;
      } else if (A.phase === 'r' && A.t >= A.dr) {
        f.act = null;
      }
    }
    // buffered press: fire it the moment nothing blocks any more (too old = dropped, never fired late)
    if (f.queue && !f.act) {
      if (this.t - (f.queue.t ?? this.t) > 0.45) f.queue = null;
      else if (!f.dodge && !f.pivot && f.hitT <= 0.08 && !(f.turnT > 0) && f.clinch <= 0 && !f.down) {
        const q = f.queue;
        f.queue = null;
        this.punch(f, q.type, q.tgt);
      }
    }
    // regen
    const bodyF = 0.4 + (f.body / 100) * 0.6;
    if (!f.act || f.act.phase === 'r') f.sta = Math.min(f.staMax, f.sta + (4 + f.s.sta * 0.07) * bodyF * dt * (f.block ? 0.8 : 1) * (f.fx.nose ? 0.7 : 1) * (f.head < f.headMax * 0.25 ? 1 + ((f.def.perks || {}).secondWind || 0) : 1));
    if (f.lastHit > 1.6) f.head = Math.min(f.headMax, f.head + (0.12 + f.s.heart * 0.002) * dt);
    f.body = Math.min(100, f.body + 0.12 * dt);
    // unanswered-punches window
    f.unans = f.unans.filter((t) => this.t - t < 3.2);
  }

  applyInput(f, inp) {
    f.moveIn = inp.mx * f.face;
    f.crouch = !!inp.down;
    f.block = inp.block ? (inp.down ? 2 : 1) : 0;
    if (f.act) f.block = 0;
    if (inp.dodge) {
      const rel = inp.mx * f.face;
      if (rel > 0.45) {
        if (!this.doPivot(f)) this.doDodge(f, 'slip');
      }
      else this.doDodge(f, rel < -0.45 ? 'back' : inp.down ? 'duck' : 'slip');
    }
    if (inp.clinch) this.doClinch(f);
    if (inp.punch) this.punch(f, inp.punch, inp.down ? 'body' : 'head');
  }

  punch(f, type, tgt = 'head') {
    if (this.state !== 'fight' || f.down) return;
    if (f.clinch > 0) return;
    if (f.act || f.dodge || f.pivot || f.hitT > 0.08 || f.turnT > 0) {
      // input buffer: the newest press waits and fires as soon as the fighter is free again
      f.queue = { type, tgt, t: this.t };
      return;
    }
    const p = PUNCH[type];
    // hand speed: full effect on recovery, under half on the windup (otherwise the faster man always lands first)
    const hs = 1.19 - f.s.spd * 0.0038;
    const tired = (f.sta < 20 ? 1.25 : f.sta < 40 ? 1.1 : 1) * (f.stun > 0 ? 1.3 : 1) * (this.cfg.street ? 1.05 : 1) * (f.fx.rib ? 1.12 : 1);
    const spdF = hs * tired;
    const weak = f.sta < p.sta * 0.6;
    f.act = {
      type, tgt, p, phase: 'w', t: 0,
      dw: p.w * (1 + (hs - 1) * 0.45) * tired, da: p.a, dr: p.r * spdF * (1 - ((f.def.perks || {}).spd || 0)),
      weak, counter: f.counterWin > 0, lunge: p.kind === 'straight',
    };
    if (f.act.counter) {
      f.act.dw *= 0.8;
      f.act.src = f.ctrSrc;
      // first punch after slipping a power shot: lands if you're close enough
      f.act.sure = f.ctrSure;
      f.ctrSure = false;
    }
    f.block = 0;
    f.sta = Math.max(0, f.sta - p.sta * (1 - ((f.def.perks || {}).sta || 0)));
    f.st.thrown++;
    f.rs.thrown++;
    if (type !== 'jab') {
      f.st.pThrown++;
      f.rs.pThrown++;
    }
    f.lastThrow = 0;
    f.unans = [];
    this.emit('swing', { f, pt: type });
  }

  doDodge(f, kind) {
    if (this.state !== 'fight' || f.down || f.act || f.dodgeCd > 0 || f.clinch > 0 || f.stun > 0.4) return;
    if (f.sta < 4) return;
    if (f.pivot) return;
    f.dodge = { kind, t: 0, dur: (kind === 'back' ? 0.32 : 0.38) * (0.88 + f.s.ref * 0.0025) };
    f.dodgeCd = f.dodgeCdMax = 0.5 * (1 - ((f.def.perks || {}).dodgeCd || 0));
    f.sta -= kind === 'back' ? 4 : 3;
    this.emit('dodgeStart', { f, kind });
  }

  // Step/pivot around the opponent to escape ropes and corners.
  doPivot(f) {
    const o = f.opp;
    if (this.state !== 'fight' || f.down || f.act || f.pivot || f.clinch > 0 || f.dodgeCd > 0 || f.stun > 0.4) return false;
    if (f.sta < 12 || Math.abs(o.x - f.x) > 1.6) return false;
    const x1 = o.x + f.face * 1.05;
    if (Math.abs(x1) > RING) {
      this.emit('pivotFail', { f });
      f.dodgeCd = 0.3;
      return false;
    }
    // a fresh, faster fighter slips out; repeated escapes get read and cut off
    f.pivots = (f.pivots || []).filter((t) => this.t - t < 10);
    const pChance = clamp(0.95 + (f.s.spd - o.s.spd) * 0.006 + (f.s.ref - o.s.iq) * 0.003 - f.pivots.length * 0.2 - (f.sta < 35 ? 0.2 : 0) - (f.head < f.headMax * 0.35 ? 0.15 : 0), 0.15, 0.95);
    f.pivots.push(this.t);
    f.sta -= 9;
    f.dodgeCd = f.dodgeCdMax = 1.3;
    if (!chance(pChance)) {
      // cut off: stuck in front of him for a moment
      f.dodge = null;
      f.block = 0;
      f.turnT = Math.max(f.turnT || 0, 0.15);
      o.counterWin = Math.max(o.counterWin, 0.35);
      this.emit('pivotFail', { f, cut: true });
      return true;
    }
    f.pivot = { t: 0, dur: 0.44, x0: f.x, x1 };
    f.block = 0;
    f.dodge = null;
    this.emit('pivot', { f });
    return true;
  }

  doClinch(f) {
    const o = f.opp;
    if (this.state !== 'fight' || f.down || f.act || Math.abs(o.x - f.x) > 1.2 || f.clinch > 0) return;
    if (this.t - (f.lastClinch ?? -99) < 5) return;
    f.lastClinch = this.t;
    const dur = 1.3 + rnd() * 0.6;
    f.clinch = o.clinch = dur;
    o.act = null;
    o.queue = null;
    f.clinches++;
    f.head = Math.min(f.headMax, f.head + 3);
    f.sta = Math.min(f.staMax, f.sta + 5);
    f.stun = Math.max(0, f.stun - 0.6);
    if (f.clinches > 3) {
      f.rs.score -= 1.5;
      this.emit('warn', { f });
    }
    this.emit('clinch', { f });
  }

  resolve(att, def, A) {
    const p = A.p;
    const body = A.tgt === 'body';
    const dist = Math.abs(def.x - att.x);
    const range = p.range - (body ? 0.06 : 0) + (att.def.reach || 0);
    const sure = A.sure && !def.down && dist <= range + 0.3;
    A.sureHit = sure;
    if (!sure && (dist > range || def.down)) {
      att.sta = Math.max(0, att.sta - p.sta * 0.35);
      att.chain.n = 0;
      A.whiffed = true;
      this.emit('whiff', { att, def, A, why: def.down ? 'down' : 'range', over: dist - range });
      return;
    }
    // blood in the eye / swollen shut: the attacker can't see the target and misses
    const blind = visionLoss(att);
    if (!sure && blind > 0 && chance(blind)) {
      att.chain.n = 0;
      att.sta = Math.max(0, att.sta - p.sta * 0.35);
      A.whiffed = true;
      this.emit('blindMiss', { att, def, A });
      return;
    }
    // evasion
    if (!sure && def.pivot && def.pivot.t < def.pivot.dur - 0.04) {
      att.chain.n = 0;
      att.sta = Math.max(0, att.sta - p.sta * 0.35);
      def.st.dodges++;
      def.rs.dodges++;
      A.whiffed = true;
      this.emit('whiff', { att, def, A, why: 'pivot' });
      return;
    }
    if (!sure && def.dodge && def.dodge.t > 0.02 && def.dodge.t < def.dodge.dur - 0.05) {
      const k = def.dodge.kind;
      let avoided = false, punished = false;
      if (k === 'back') avoided = true;
      else if (k === 'slip') avoided = !body && p.kind !== 'upper';
      else if (k === 'duck') {
        if (p.kind === 'upper' && !body) punished = true;
        else avoided = !body;
      }
      if (avoided) {
        def.counterWin = (def.instr === 'counter' ? 0.95 : 0.7) * (0.85 + def.s.ref * 0.003) + ((def.def.perks || {}).ctr || 0);
        def.ctrSrc = 'dodge';
        def.ctrSure = A.type !== 'jab';
        att.chain.n = 0;
        A.dr += 0.1; // missed: the attacker needs a moment longer to reset
        def.st.dodges++;
        def.rs.dodges++;
        att.sta = Math.max(0, att.sta - p.sta * 0.35);
        A.whiffed = true;
        this.emit('dodge', { att, def, A, kind: k });
        return;
      }
      if (punished) A.punish = true;
    }
    // damage
    const pw = 0.55 + att.s.pow * 0.009;
    const staF = 0.55 + 0.45 * clamp((att.sta / att.staMax) * 1.25, 0, 1);
    let counter = def.act && def.act.phase !== 'r' ? 1.45 : 1;
    // counters: after slipping a punch hit harder than after blocking one
    if (A.counter) counter *= (A.src === 'dodge' ? (att.instr === 'counter' ? 1.55 : 1.4) : att.instr === 'counter' ? 1.32 : 1.2) + iqF(att) * 0.08;
    // combo: every punch landed in a row adds a little (jab +1.2 %, power punch +2.5-3 %, max +12 %)
    if (this.t - att.chain.t > 1.3) att.chain.n = 0;
    if (!att.chain.n) att.chain.bonus = 0;
    const comboF = 1 + att.chain.bonus;
    if (A.punish) counter *= 1.3;
    const close = p.kind === 'straight' && dist < 1.0 ? 0.7 : 1;
    const glove = this.cfg.street ? 1.3 : this.cfg.amateur ? 0.85 : 1;
    const hand = att.handHurt ? 0.7 : 1;
    let instrF = 1;
    if (att.instr === 'pressure') instrF *= 1.08;
    if (att.instr === 'body' && body) instrF *= 1.25;
    if (def.instr === 'distance') instrF *= 0.9;
    if (def.instr === 'pressure') instrF *= 1.06;
    // signature punch of this fighter
    let sigF = 1;
    A.sig = null;
    for (const k of att.sig) {
      const S = SIGS[k];
      if (S.p !== A.type || (S.body && !body) || (S.head && body) || (S.counter && counter <= 1.01)) continue;
      sigF = S.mul;
      A.sig = k;
    }
    // orthodox vs southpaw: the rear-hand straight finds its way through more easily
    const openSt = (att.stance !== def.stance && A.type === 'cross' ? 1.06 : 1) * (att.fx.rib ? 0.88 : 1);
    const pkA = att.def.perks || {}, pkD = def.def.perks || {};
    const perkF = (1 + (pkA.dmg || 0) + (A.type === 'hook' || A.type === 'upper' ? pkA.hook || 0 : 0) + (def.stun > 0 ? pkA.finisher || 0 : 0)) * (body ? 1 : 1 - (pkD.chin || 0));
    const dmg = p.base * pw * staF * counter * comboF * close * glove * hand * instrF * sigF * openSt * perkF * (A.weak ? 0.5 : 1) * rand(0.85, 1.15) * (this.cfg.dmgMul || 1) * 0.74;

    // block
    if (!sure && def.block && def.guardBreak <= 0 && !def.act && def.stun <= 0.3) {
      let mult = 0;
      if (def.block === 1 && !body) mult = p.kind === 'upper' ? 0.45 : 0.12;
      if (def.block === 2 && body) mult = 0.2;
      if (mult) {
        def.head -= dmg * mult * 0.6;
        def.sta = Math.max(0, def.sta - p.base * 0.3);
        def.st.blocks++;
        def.rs.blocks++;
        def.guard -= p.base * (p.kind === 'upper' ? 3.1 : 2.6) * (0.75 + att.s.pow * 0.005) * (A.weak ? 0.6 : 1);
        def.guardIdle = 0;
        // blocking a power punch opens a counter; a blocked jab does not
        att.chain.n = 0;
        if (A.type !== 'jab') {
          def.counterWin = Math.max(def.counterWin, 0.55);
          def.ctrSrc = 'block';
          def.ctrSure = false;
          A.dr += 0.07;
        }
        if (mult > 0.3) def.stun = Math.max(def.stun, 0.12);
        if (def.guard <= 0 || def.sta < 4) {
          def.guard = 0;
          def.guardBreak = 1.1;
          def.block = 0;
          this.emit('guardbreak', { f: def });
        }
        this.emit('block', { att, def, A, dmg: dmg * mult });
        att.rs.score += 0.1;
        return;
      }
    }

    // landed
    att.st.landed++;
    att.rs.landed++;
    A.combo = att.chain.n + 1;
    A.comboF = comboF;
    att.chain.n++;
    att.chain.bonus = Math.min(0.12, att.chain.bonus + (A.type === 'jab' ? 0.012 : A.type === 'cross' ? 0.025 : 0.03));
    att.chain.t = this.t;
    def.chain.n = 0;
    if (A.type !== 'jab') {
      att.st.pLanded++;
      att.rs.pLanded++;
    }
    att.st.dmg += dmg;
    att.rs.dmg += dmg;
    const jabPts = att.instr === 'distance' ? 1.25 : 1;
    att.rs.score += ((A.type === 'jab' ? jabPts : 2) * (body ? 1.1 : 1) + dmg * 0.18) * (1 + iqF(att) * 0.05);
    def.lastHit = 0;
    def.flash = 1;
    def.hitT = (p.kind === 'upper' && !body ? 0.34 : 0.22) + dmg * 0.01;
    def.hitKind = body ? 'body' : p.kind === 'upper' ? 'up' : p.kind === 'hook' ? 'side' : 'head';
    if (def.act && def.act.phase === 'w') {
      def.act = null;
      def.queue = null;
    }
    if (def.dodge) def.dodge = null;
    if (def.lastThrow > 1.2 && (def.stun > 0 || def.head < def.headMax * 0.35)) def.unans.push(this.t);

    let big = false, cut = false;
    if (!body) {
      const chinF = 1.28 - (def.s.chin - (def.fx.jaw ? 14 : 0)) * 0.0056;
      const defF = (1 - (def.s.def - (def.fx.orbit ? 10 : 0)) * 0.0015) * (1.06 - def.s.ref * 0.0012);
      const hd = dmg * chinF * defF * (def.stun > 0 ? 1.15 : 1);
      def.head -= hd;
      def.taken = (def.taken || 0) + hd;
      def.headMax = Math.max(22, def.headMax - hd * 0.2);
      def.lowest = Math.min(def.lowest, def.head);
      // swelling / cuts (bare knuckle cuts far more often; amateur headgear far less)
      def.swell += hd * 0.011;
      const cutBase = this.cfg.street ? 0.05 : this.cfg.amateur ? 0.004 : 0.012;
      const cutRes = 1 - ((def.def.perks || {}).cutRes || 0);
      if (p.kind !== 'upper' && dmg > 2.8 && chance(cutBase * (dmg / 4.5) * (1 + iqF(att) * 0.35) * cutRes)) {
        cut = true;
        def.cuts = Math.max(def.cuts + 0.6, 1);
        def.cutOpen = true;
      } else if (def.cuts > 0) def.cuts += hd * 0.022 * cutRes;
      // the referee calls the ring doctor to look at a bad cut or a closing eye mid-round
      const docLvl = def.cuts >= 6 || def.swell >= 6 ? 2 : def.cuts >= 5 || def.swell >= 5.2 ? 1 : 0;
      if (docLvl > (def.docCalls || 0) && !this.cfg.street && !this.cfg.amateur) this.docPending = def;
      // knockout impulse ~ rotational acceleration
      const imp = dmg * p.rot * (def.sta < 25 ? 1.12 : 1) * (A.punish ? 1.15 : 1);
      const T = 4.6 + (def.s.chin - (def.fx.jaw ? 14 : 0)) * 0.08 + (def.head / Math.max(def.headMax, 1)) * 3.4 - def.kdTotal * 0.6 - (def.def.chinMalus || 0) * 0.45 - iqF(att) * 0.45;
      // fractures: nose from straight shots, jaw from hooks/uppercuts, eye socket when the eye is already swollen
      const fr = (this.cfg.street ? 2.5 : this.cfg.amateur ? 0.35 : 1) * (dmg / 4.5);
      if (!def.fx.nose && p.kind === 'straight' && dmg > 3 && chance(0.0032 * fr * (1 + (1 - def.head / 100)))) this.fracture(def, 'nose');
      else if (!def.fx.jaw && p.kind !== 'straight' && dmg > 4 && chance(0.0042 * fr * (def.stun > 0 ? 1.8 : 1) * (1 + iqF(att) * 0.3))) this.fracture(def, 'jaw');
      else if (!def.fx.orbit && (p.kind === 'hook' || (p.kind === 'straight' && dmg > 4)) && def.swell > 1.2 && chance((p.kind === 'hook' ? 0.007 : 0.003) * fr * (1 + def.swell * 0.15))) this.fracture(def, 'orbit');
      // very rare: a skull fracture from a huge shot on an already hurt fighter
      else if (!def.fx.skull && dmg > 5.5 && (def.stun > 0 || def.head < def.headMax * 0.3) && chance(0.004 * fr)) this.fracture(def, 'skull');
      if (def.head <= 0) {
        this.emit('hit', { att, def, A, dmg, body, counter: counter > 1.01, big: true, cut });
        this.knockdown(def, 'head');
        return;
      }
      if (imp > T && chance(clamp((imp - T) / 4 + 0.15, 0, 0.9))) {
        this.emit('hit', { att, def, A, dmg, body, counter: counter > 1.01, big: true, cut });
        this.knockdown(def, 'flash');
        return;
      }
      if (imp > T * 0.62) {
        // the emptier the red bar, the longer the legs stay wobbly – a window to follow up
        const hurt = 1 - clamp(def.head / 100, 0, 1);
        def.stun = Math.max(def.stun, (0.6 + (imp / T) * 1.3) * (1 + hurt * 1.2) + ((att.def.perks || {}).stunX || 0));
        big = true;
        this.emit('stun', { f: def });
      }
      // hand injury on hard head shots
      if (A.type !== 'jab' && !att.handHurt && chance((this.cfg.street ? 0.012 : 0.0012) * (dmg / 4.5))) {
        att.handHurt = 1;
        this.emit('hand', { f: att });
      }
    } else {
      const bd = dmg * 1.25 * (1 - def.s.def * 0.001) * (def.fx.rib ? 1.3 : 1);
      if (!def.fx.rib && (p.kind === 'hook' || p.kind === 'upper' || bd > 4) && def.body < 80 && chance(0.07 * (bd / 4.5) * (1.6 - def.body / 100) * (this.cfg.street ? 2 : this.cfg.amateur ? 0.4 : 1))) this.fracture(def, 'rib');
      def.body -= bd;
      def.sta = Math.max(0, def.sta - bd * 0.55);
      def.head -= bd * 0.12;
      att.st.body++;
      if ((p.kind === 'hook' || p.kind === 'upper') && def.liver <= 0) {
        let pl = def.body > 72 ? 0 : clamp((bd * (1.6 - def.body / 100) * 2.2 - 9) / 70, 0, 0.08) * (counter > 1.01 ? 1.5 : 1);
        if (att.instr === 'body') pl *= 1.3;
        if (A.sig === 'liver') pl *= 1.7;
        if (chance(pl)) {
          def.liver = rand(0.5, 1.1);
          this.emit('liver', { att, def });
        }
      }
      if (def.body <= 0 && def.liver <= 0) def.liver = 0.4;
    }
    this.emit('hit', { att, def, A, dmg, body, counter: counter > 1.01, big, cut });
    if (this.cfg.street && this.state === 'fight') this.streetLimit(def);
    if (this.docPending && this.state === 'fight') {
      const f = this.docPending;
      this.docPending = null;
      this.callDoctor(f);
      return;
    }
    // referee stoppage: hurt & not fighting back. A fighter who hasn't been down gets one more chance,
    // in title fights one more again; the referee steps in visibly before he waves it off.
    if (!this.cfg.street && def.unans.length) {
      const need = 4 + (def.kdTotal > 0 ? 0 : 1) + (this.cfg.title ? 1 : 0);
      if (def.unans.length >= need) this.stop(def, 'ref');
      else if (def.unans.length === need - 1 && def.refWarnT !== this.round) {
        def.refWarnT = this.round;
        this.emit('refwarn', { f: def });
      }
    }
  }

  // street: no doctor, no referee. Only when several injuries come together does a fighter give up or collapse.
  streetLimit(f) {
    const sev = this.fxCount(f) + (f.fx.skull ? 1.5 : 0) + (f.cuts >= 4.5 ? 1 : 0) + (f.swell >= 5 ? 1 : 0) + (f.headMax < 40 ? 1 : 0);
    if (sev < 3 || f.down || !chance(0.22)) return;
    if (!this.isHuman(f) && chance(0.5)) {
      this.emit('giveup', { f });
      this.stop(f, 'giveup');
    } else this.knockdown(f, 'collapse');
  }
  knockdown(f, cause) {
    const o = f.opp;
    f.down = true;
    f.downT = 0;
    f.act = null;
    f.queue = null;
    f.dodge = null;
    f.clinch = o.clinch = 0;
    f.block = 0;
    f.kdRound++;
    f.kdTotal++;
    f.getup = 0;
    f.stood = false;
    f.downCause = cause;
    f.liver = 0;
    o.st.kd++;
    o.rs.kd++;
    o.act = null;
    o.queue = null;
    this.downF = f;
    this.count = 0;
    this.countT = -1.0;
    this.state = 'count';
    this.stateT = 0;
    // recovery potential
    let R = 0.25 + f.s.heart * 0.006 + f.s.chin * 0.003 - (f.kdTotal - 1) * 0.12 - (f.def.chinMalus || 0) * 0.02;
    R += (f.headMax - 70) * 0.008;
    if (cause === 'liver') R -= 0.33;
    if (cause === 'flash') R += 0.25;
    if (f.head < -15) R -= 0.5;
    if (f.head < -30 || cause === 'collapse') R = -1;
    f.R = clamp(R, -1, 1.2);
    const threeKD = !this.cfg.street && this.cfg.threeKD !== false && f.kdRound >= 3;
    f.getupAt = 99;
    f.aiPlan = null;
    f.gPeak = 0;
    if (!this.isHuman(f)) {
      if (f.R > 0 && chance(clamp(f.R * 0.95 + 0.05, 0, 0.97))) f.getupAt = clamp(Math.round(9 - f.R * 6 + rand(-1, 1.5)), 3, 9);
      f.aiPlan = this.getupPlan(f);
    }
    this.emit('knockdown', { f, cause });
    if (threeKD) {
      this.pending = { winner: o, method: 'TKO', note: 'Drei Niederschläge in einer Runde' };
      this.state = 'koanim';
      this.stateT = 0;
      this.emit('ko', { f, method: 'TKO' });
    }
  }

  // AI fighters don't just pop up at a fixed count: they push up, sometimes slump back, and some never make it.
  // The plan is a curve of the get-up meter over the count (drawn from the fight's seeded random numbers).
  getupPlan(f) {
    const at = f.getupAt;
    const lim = this.cfg.street ? 5 : 10;
    if (at < 99) {
      const pts = [[0, 0], [at * rand(0.45, 0.6), rand(45, 72)]];
      if (at >= 4 && chance(0.4)) pts.push([at * rand(0.66, 0.74), rand(18, 36)]);
      pts.push([at * 0.85, rand(70, 88)], [at, 100]);
      return { stand: true, at, pts };
    }
    const k = f.R > 0 ? 1 : 0.6;
    const t1 = rand(0.3, 0.6) * lim, p1 = rand(48, 92) * k;
    const t2 = t1 + rand(0.06, 0.12) * lim, t3 = Math.min(lim * 0.92, t2 + rand(0.18, 0.3) * lim);
    return { stand: false, at: 99, pts: [[0, 0], [t1, p1], [t2, rand(5, 22)], [t3, rand(30, Math.max(31, p1 * 0.9))], [lim, 0]] };
  }
  planAt(P, t) {
    const pts = P.pts;
    for (let i = 1; i < pts.length; i++)
      if (t <= pts[i][0]) {
        const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
        return v0 + (v1 - v0) * clamp((t - t0) / Math.max(0.001, t1 - t0), 0, 1);
      }
    return pts[pts.length - 1][1];
  }
  isHuman(f) {
    return f === this.a ? !this.ai.a : !this.ai.b;
  }
  stepCount(dt, input, inputB) {
    const f = this.downF;
    const street = this.cfg.street;
    const human = this.isHuman(f);
    if (f === this.b) input = inputB;
    if (f.stood) f.standT = (f.standT || 0) + dt;
    if (human && !f.stood) {
      if (input && input.mash) f.getup = Math.min(100, f.getup + this.getupPerTap(f) * input.mash);
      if (f.getup >= 99.5) {
        f.stood = true;
        f.standT = 0;
        f.getup = 100;
        this.emit('stood', { f });
      } else f.getup = Math.max(0, f.getup - this.getupDecay(f) * dt);
    }
    const interval = street ? 0.9 : 1.0;
    if (!human && !f.stood && f.aiPlan) {
      const g = this.planAt(f.aiPlan, this.count + this.countT / interval);
      // a slump: he was well on his way up and falls back down
      f.gPeak = Math.max(f.gPeak || 0, g);
      if (f.gPeak - g > 18) {
        f.gPeak = g;
        this.emit('slump', { f });
      }
      f.getup = g;
    }
    this.countT += dt;
    if (this.countT >= interval) {
      this.countT -= interval;
      this.count++;
      this.emit('count', { n: this.count, f });
      const limit = street ? 5 : 10;
      if (this.count >= limit && !f.stood) {
        this.pending = { winner: f.opp, method: 'KO', note: f.downCause === 'liver' ? 'Leberhaken' : '' };
        this.state = 'koanim';
        this.stateT = 0;
        this.emit('ko', { f, method: 'KO' });
        return;
      }
      if (!human && this.count >= f.getupAt && !f.stood) {
        f.stood = true;
        f.standT = 0;
        f.getup = 100;
      }
    }
    // resume only once the get-up animation (knee, push up) has played
    if (f.stood && f.standT >= 0.9 && (street || this.count >= 8)) this.resume(f);
  }
  // The more permanent damage (striped part of the head bar), the less each tap counts and the faster it drains.
  getupPerTap(f) {
    if (f.R < 0) return 1.5;
    return (2.6 + f.R * 9) * (0.45 + f.headMax / 180) * (1 + ((f.def.perks || {}).getup || 0));
  }
  getupDecay(f) {
    if (f.R < 0) return 70;
    return 26 + (100 - f.headMax) * 0.45 + (f.kdTotal - 1) * 6 + (f.downCause === 'liver' ? 14 : 0);
  }

  resume(f) {
    f.down = false;
    f.stood = false;
    const rec = 18 + f.s.heart * 0.22 + Math.max(0, f.R) * 10;
    f.head = clamp(Math.max(f.head, rec), 5, f.headMax);
    f.headMax = Math.max(22, f.headMax - 4);
    if (f.downCause === 'liver' || f.downCause === 'body') {
      f.body = Math.max(f.body, 30);
      f.sta = Math.max(f.sta, 30);
    }
    f.stun = 1.4 * (1 + (1 - clamp(f.head / 100, 0, 1)) * 0.8);
    f.x = clamp(f.x, -RING + 0.2, RING - 0.2);
    const o = f.opp;
    let ox = f.x + f.face * 2.2;
    if (Math.abs(ox) > RING) ox = f.x - f.face * 2.2;
    o.x = clamp(ox, -RING, RING);
    f.face = o.x >= f.x ? 1 : -1;
    o.face = -f.face;
    o.pivot = null;
    this.state = 'fight';
    this.stateT = 0;
    this.emit('resume', { f });
  }

  stop(f, why) {
    if (this.state !== 'fight' && this.state !== 'break') return;
    const notes = { ref: 'Ringrichter bricht ab – keine Gegenwehr mehr', doctor: 'Ringarzt bricht ab (Cut/Schwellung)', fracture: 'Ringarzt bricht ab (' + Object.keys(f.fx).filter((k) => f.fx[k]).map((k) => FRACTURES[k].n).join(', ') + ')', towel: 'Handtuch geworfen', corner: 'Ecke gibt auf', giveup: 'Gibt auf – zu schwer verletzt' };
    this.pending = { winner: f.opp, method: 'TKO', note: notes[why] || '' };
    f.stopped = true;
    this.state = 'koanim';
    this.stateT = 0;
    this.emit('stopped', { f, why });
  }

  endRound() {
    const { a, b } = this;
    this.emit('bell', { n: 2 });
    this.scoreRound();
    if (this.cfg.street) {
      // street: no rounds -> after time both exhausted, more damage wins
      const winner = a.st.dmg + a.st.kd * 20 >= b.st.dmg + b.st.kd * 20 ? a : b;
      return this.finish({ winner, method: 'Abbruch', note: 'Beide am Ende – Zuschauer entscheiden' });
    }
    if (this.round >= this.rounds) return this.decision();
    this.state = 'break';
    this.stateT = 0;
    this.emit('roundEnd', { round: this.round });
  }

  // brother duel: once he gets desperate he lowers his head again – like back then. Telegraphed for 0.7 s:
  // dodge or step away and it misses; block and it only grazes you. Either way the referee takes a point.
  headbuttTick(dt) {
    const { a, b } = this;
    const H = this.hb || (this.hb = { done: false, t: -1 });
    if (H.done) return;
    const dist = Math.abs(a.x - b.x);
    if (H.t < 0) {
      if (this.round < 3 || dist > 1.25 || a.down || b.down || b.act || b.clinch > 0 || b.stun > 0) return;
      const behind = b.head < a.head - 10 || this.round >= Math.ceil(this.cfg.rounds * 0.6);
      if (!chance(dt * (behind ? 0.16 : 0.04))) return;
      H.t = 0;
      this.emit('hbwind', { f: b });
      return;
    }
    H.t += dt;
    if (H.t < 0.7) return;
    H.done = true;
    b.rs.ded = (b.rs.ded || 0) + 1;
    if (a.dodge || dist > 1.4 || a.down) {
      this.emit('hbmiss', { f: b, def: a });
      return;
    }
    const blocked = !!a.block;
    a.head = Math.max(1, a.head - (blocked ? 5 : 15));
    if (!blocked) {
      a.cuts += 2;
      a.stun = Math.max(a.stun, 0.7);
    }
    a.hitT = 0.25;
    a.flash = 1;
    this.emit('hbhit', { f: b, def: a, blocked });
  }

  scoreRound() {
    const { a, b } = this;
    const sa = a.rs.score + a.rs.fwd * 0.25 + a.rs.dodges * 0.35 + a.rs.blocks * 0.05;
    const sb = b.rs.score + b.rs.fwd * 0.25 + b.rs.dodges * 0.35 + b.rs.blocks * 0.05;
    this.judges.forEach((bias, j) => {
      const na = sa * (1 + bias) * rand(0.88, 1.12) + rand(0, 0.8);
      const nb = sb * (1 - bias) * rand(0.88, 1.12) + rand(0, 0.8);
      let pa = 10, pb = 10;
      const hi = Math.max(na, nb), lo = Math.min(na, nb);
      if (hi - lo > Math.max(0.6, hi * 0.06)) {
        const dom = hi > lo * 2.4 && hi - lo > 10 ? 2 : 1;
        if (na > nb) pb -= dom;
        else pa -= dom;
      }
      pa -= a.rs.kd > 0 ? 0 : 0;
      pa -= b.rs.kd; // b scored knockdowns on a
      pb -= a.rs.kd;
      const top = Math.max(pa, pb);
      pa += 10 - top;
      pb += 10 - top;
      // point deductions (foul) come off after the round is scored
      pa -= a.rs.ded || 0;
      pb -= b.rs.ded || 0;
      this.cards[j].push([clamp(pa, 6, 10), clamp(pb, 6, 10)]);
    });
    this.lastRound = { a: { ...a.rs }, b: { ...b.rs } };
    a.rs = blankStats();
    b.rs = blankStats();
  }

  // between rounds: corner work
  corner(instrA, cutA = 0.35, cutB = 0.6, instrB = null) {
    RS = this.rng;
    const { a, b } = this;
    a.instr = instrA || 'none';
    b.instr = this.ai.b ? this.ai.b.cornerInstr() : instrB || 'none';
    for (const [f, cs] of [[a, cutA], [b, cutB]]) {
      f.head = Math.min(f.headMax, f.head + 16 + f.s.heart * 0.12);
      f.staMax = Math.max(55, f.staMax - (100 - f.s.sta) * 0.025);
      f.sta = Math.min(f.staMax, f.sta + 30 + f.s.sta * 0.25);
      f.body = Math.min(100, f.body + 6);
      f.cuts = Math.max(0, f.cuts - cs * 0.7);
      f.swell = Math.max(0, f.swell - cs * 0.45);
      f.stun = 0;
      f.kdRound = 0;
      f.clinches = 0;
      f.act = null;
      f.queue = null;
      f.dodge = null;
      f.unans = [];
    }
    a.x = -1.9;
    b.x = 1.9;
    a.face = 1;
    b.face = -1;
    a.pivot = b.pivot = null;
  }
  callDoctor(f) {
    f.docCalls = (f.docCalls || 0) + 1;
    for (const x of [this.a, this.b]) {
      x.act = null;
      x.queue = null;
      x.block = 0;
      x.dodge = null;
    }
    this.state = 'doctor';
    this.stateT = 0;
    this.docF = f;
    this.emit('doctor', { f, why: f.cuts >= 5 ? 'cut' : 'eye' });
  }
  // doctor decides after a short look: the worse the cut/eye and the more fractures, the likelier the stoppage
  stepDoctor() {
    if (this.stateT < 2.6) return;
    const f = this.docF;
    const sev = Math.max((f.cuts - 4.6) / 1.6, (f.swell - 4.8) / 1.6) + this.fxCount(f) * 0.15 + (f.fx.nose ? 0.1 : 0);
    const p = f.cuts >= 6.6 || f.swell >= 6.6 ? 1 : clamp(0.2 + sev * 0.5, 0.15, 0.95);
    this.state = 'fight';
    this.stateT = 0;
    if (chance(p)) this.stop(f, 'doctor');
    else this.emit('docOk', { f });
  }
  fracture(f, kind) {
    f.fx[kind] = 1;
    if (kind === 'rib') f.staMax = Math.max(50, f.staMax - 15);
    if (kind === 'nose') f.cuts = Math.max(f.cuts, 0.4); // nosebleed
    if (kind === 'orbit') f.swell = Math.max(f.swell, 3); // the eye closes up
    if (kind === 'jaw') f.headMax = Math.max(30, f.headMax - 6);
    if (kind === 'skull') {
      f.headMax = Math.max(20, f.headMax - 25);
      f.stun = Math.max(f.stun, 1.5);
    }
    this.emit('fracture', { f, kind });
    // a fractured skull ends it on the spot in the ring; on the street nobody stops anything (see streetLimit)
    if (kind === 'skull' && this.state === 'fight' && !this.cfg.street) this.stop(f, 'fracture');
  }
  fxCount(f) {
    return f.fx.nose + f.fx.jaw + f.fx.orbit + f.fx.rib + (f.fx.skull || 0);
  }
  // the ring doctor only stops a fight with a fracture when the fighter is badly worked over
  doctorCheck() {
    RS = this.rng;
    for (const f of [this.a, this.b]) {
      if (f.fx.skull) {
        this.state = 'fight';
        this.stop(f, 'fracture');
        return f;
      }
      const n = this.fxCount(f);
      const worked = f.kdTotal >= 2 || f.body <= 15 || f.headMax <= 42;
      const serious = f.fx.jaw || f.fx.orbit || f.fx.rib || n >= 2;
      if (n && worked && (f.kdTotal >= 3 || (serious && chance(0.5)))) {
        this.state = 'fight';
        this.stop(f, 'fracture');
        return f;
      }
      if (f.cuts >= 4.6 || f.swell >= 6) {
        this.state = 'fight';
        this.stop(f, 'doctor');
        return f;
      }
    }
    return null;
  }
  nextRound(delay = 0) {
    RS = this.rng;
    this.round++;
    this.time = this.roundTime;
    this.stateT = 0;
    if (delay > 0) {
      // ring card walks first, the bell rings after it
      this.state = 'intro';
      this.introT = delay;
      return;
    }
    this.state = 'fight';
    this.emit('bell', { n: 1 });
  }

  decision() {
    const tot = this.cards.map((c) => c.reduce((s, r) => [s[0] + r[0], s[1] + r[1]], [0, 0]));
    let wa = 0, wb = 0, dr = 0;
    for (const [x, y] of tot) x > y ? wa++ : y > x ? wb++ : dr++;
    let winner = null, method;
    if (wa >= 2 || wb >= 2) {
      winner = wa > wb ? this.a : this.b;
      const w = Math.max(wa, wb), l = Math.min(wa, wb);
      method = w === 3 ? 'UD' : l === 1 ? 'SD' : 'MD';
    } else method = 'Unentschieden';
    this.finish({ winner, method, cards: tot, note: '' });
  }

  finish(res) {
    this.state = 'over';
    this.stateT = 0;
    const { a, b } = this;
    const totals = this.cards.map((c) => c.reduce((s, r) => [s[0] + r[0], s[1] + r[1]], [0, 0]));
    this.result = {
      winner: res.winner === a ? 'a' : res.winner === b ? 'b' : null,
      method: res.method,
      note: res.note || '',
      round: this.round,
      time: this.roundTime - this.time,
      cards: res.cards || totals,
      stats: { a: a.st, b: b.st },
      a: snap(a),
      b: snap(b),
    };
    this.emit('over', { result: this.result });
  }
}
function snap(f) {
  return {
    head: f.head, headMax: f.headMax, taken: f.taken || 0, body: f.body, cuts: f.cuts, swell: f.swell, kdTotal: f.kdTotal,
    handHurt: f.handHurt, lowest: f.lowest, liverDown: !!f.liverDown, stopped: !!f.stopped, fx: Object.fromEntries(Object.entries(f.fx).map(([k, v]) => [k, v && !(f.def.fx0 || {})[k] ? 1 : 0])),
  };
}

// ---------- AI ----------
const DIFF = { dummy: 0.12, leicht: 0.55, normal: 0.85, schwer: 1.08, legende: 1.3 };
class AI {
  constructor(fight, me, opp, diff) {
    this.F = fight;
    this.me = me;
    this.o = opp;
    this.st = STYLES[me.def.style] || STYLES.allround;
    this.dm = DIFF[diff] ?? 0.85;
    this.dummy = diff === 'dummy';
    this.think = 0;
    this.combo = [];
    this.reacted = null;
    this.hold = 0;
    this.mx = 0;
    this.feint = 0;
  }
  cornerInstr() {
    const me = this.me;
    if (me.head < me.headMax * 0.4) return 'distance';
    if (this.st.body > 0.35) return 'body';
    if (this.st.counter > 0.6) return 'counter';
    return chance(0.5) ? 'pressure' : 'none';
  }
  update(dt) {
    const F = this.F, me = this.me, o = this.o;
    if (me.down || F.state !== 'fight') return;
    const s = me.s;
    const dist = Math.abs(o.x - me.x);
    const react = clamp((0.12 + s.ref * 0.005 + s.iq * 0.002) * this.dm * (1 - visionLoss(me) * 0.9), 0.03, 0.92);
    // reactive defense to an incoming windup
    if (o.act && o.act.phase === 'w' && this.reacted !== o.act) {
      this.reacted = o.act;
      const inRange = dist <= o.act.p.range + 0.15;
      if (inRange && !me.act && chance(react * (me.stun > 0 ? 0.3 : 1))) {
        this.pendDef = { t: clamp(0.24 - s.ref * 0.0018 - (this.dm - 0.85) * 0.12, 0.05, 0.3), body: o.act.tgt === 'body', kind: o.act.p.kind };
      }
    }
    if (this.pendDef) {
      this.pendDef.t -= dt;
      if (this.pendDef.t <= 0 && !me.act) {
        const P = this.pendDef;
        this.pendDef = null;
        const body = P.body;
        let dk = this.st.defense;
        if (dk === 'mix') dk = pick(['block', 'slip', 'back']);
        if (body) dk = chance(0.6) ? 'blockLow' : 'back';
        if ((dk === 'block' || dk === 'blockLow' || dk === 'duck') && me.guard < 22) dk = 'back';
        if (dk === 'block') {
          me.block = 1;
          this.hold = 0.45;
        } else if (dk === 'blockLow') {
          me.block = 2;
          this.hold = 0.45;
        } else if (dk === 'duck' && P.kind === 'upper') {
          me.block = 1;
          this.hold = 0.45;
        } else F.doDodge(me, dk === 'back' ? 'back' : dk === 'duck' ? 'duck' : 'slip');
      } else if (this.pendDef && this.pendDef.t < -0.25) this.pendDef = null;
    }
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0) me.block = 0;
    }
    // counter opportunity
    if (me.counterWin > 0 && !me.act && dist < 1.6 && chance(this.st.counter * this.dm * 0.25)) {
      me.block = 0;
      F.punch(me, dist < 1.2 ? pick(['hook', 'cross', 'upper']) : 'cross', 'head');
      return;
    }
    // drill mode (tutorial/prologue): throw a readable single shot on a steady beat so blocking/slipping can be practised
    if (this.feed && this.dummy) {
      this.feedT = (this.feedT ?? 0.8) - dt;
      if (this.feedT <= 0 && !me.act && me.hitT <= 0 && !me.stun && dist <= 1.75 && me.sta > 4) {
        this.feedT = rand(0.9, 1.35);
        me.block = 0;
        this.hold = 0;
        if (dist > PUNCH.jab.range + 0.05) {
          this.mx = 1;
          me.moveIn = 1;
          this.feedT = 0.15;
          return;
        }
        F.punch(me, chance(0.25) ? 'cross' : 'jab', 'head');
        return;
      }
    }
    // continue combos
    if (!me.act && this.combo.length && me.hitT <= 0) {
      const c = this.combo.shift();
      const body = c[0] === 'b' && c !== 'block';
      F.punch(me, body ? c.slice(1) : c, body ? 'body' : 'head');
      return;
    }
    this.think -= dt;
    if (this.think > 0) {
      me.moveIn = this.mx;
      return;
    }
    this.think = clamp(0.34 - s.iq * 0.0018, 0.12, 0.36) / Math.max(this.dm, 0.4) + rand(0, 0.08);
    const hurt = me.head < me.headMax * 0.3 || me.stun > 0;
    // only go for the finish with gas left in the tank, otherwise keep boxing smart
    const oHurt = (o.stun > 0 || o.head < o.headMax * 0.3) && me.sta > 35;
    const cornered = Math.abs(me.x) > 4.1 && Math.sign(me.x) === -me.face;
    if (cornered && dist < 1.5 && !me.act && chance((this.st.defense === 'back' || this.st.defense === 'slip' ? 0.45 : 0.25) * this.dm)) {
      if (F.doPivot(me)) return;
    }
    let want = this.st.range + rand(-0.15, 0.15);
    if (hurt && !cornered) want = 2.4;
    if (oHurt) want = Math.min(want, 1.1);
    if (this.dummy) want = 1.45;
    const diff = dist - want;
    this.mx = Math.abs(diff) < 0.12 ? (chance(0.3) ? rand(-0.5, 0.5) : 0) : clamp(diff * 2, -1, 1);
    if (me.sta < 15 && !oHurt) this.mx = Math.min(this.mx, -0.4);
    me.moveIn = this.mx;
    if (diff > 0.25 && (this.st.defense === 'block' || this.st.defense === 'duck') && !me.act && me.guard > 40 && chance(0.7)) {
      me.block = 1;
      this.hold = this.think + 0.05;
    }
    if (hurt) {
      if (dist < 1.05 && chance(0.35 * this.dm)) {
        F.doClinch(me);
        return;
      }
      if (chance(0.5)) {
        me.block = 1;
        this.hold = 0.5;
      }
      if (!cornered) return;
    }
    // attack decision (with stamina management)
    if (me.act || me.sta < 10) return;
    if (me.sta < 26 && !oHurt && !cornered) {
      this.mx = Math.min(this.mx, -0.3);
      me.moveIn = this.mx;
      return;
    }
    let aggr = this.st.aggr * (0.35 + (me.sta / me.staMax) * 0.65) * (oHurt ? 1.8 : 1) * (0.6 + this.dm * 0.45);
    if (me.instr === 'pressure') aggr *= 1.25;
    if (this.dummy) aggr *= 0.6;
    if (!chance(aggr)) return;
    const pool = this.st.combos.filter((c) => {
      const first = c[0][0] === 'b' ? c[0].slice(1) : c[0];
      return dist <= PUNCH[first].range + 0.05;
    });
    if (!pool.length) {
      if (dist < 1.9) this.mx = 1;
      return;
    }
    const sigP = new Set(me.sig.map((k) => SIGS[k].p));
    const favoured = pool.filter((c) => c.some((x) => sigP.has(x.replace(/^b/, ''))));
    let combo = (favoured.length && chance(0.3) ? pick(favoured) : pick(pool)).slice();
    // throw the money punch on its own now and then
    if (me.sig.length && chance(0.05)) {
      const k = pick(me.sig);
      const S = SIGS[k];
      if (dist <= PUNCH[S.p].range + 0.05) combo = [(S.body ? 'b' : '') + S.p];
    }
    if (me.sta < 45 && !oHurt) combo = chance(0.6) ? ['jab'] : combo.slice(0, 1);
    // sparring partner: single, readable shots so you can practise blocking and slipping
    if (this.dummy) combo = [pick(['jab', 'jab', 'cross', 'bjab'])];
    else if (oHurt && dist < 1.3) combo = pick([['hook', 'upper'], ['cross', 'hook'], ['upper', 'hook', 'cross']]);
    else if (chance(this.st.body * (me.instr === 'body' ? 1.5 : 1)) && combo.length > 1) combo[combo.length - 1] = 'b' + combo[combo.length - 1].replace(/^b/, '');
    me.block = 0;
    this.combo = combo;
    const c = this.combo.shift();
    const body = c[0] === 'b';
    F.punch(me, body ? c.slice(1) : c, body ? 'body' : 'head');
  }
}

// ---- rollback support: copy the whole simulation state in and out of a plain object ----
const SKIP_F = new Set(['cfg', 'ai', 'events', 'a', 'b']);
const SKIP_P = new Set(['def', 'opp']);
let CONST = null;
function constSet() {
  if (CONST) return CONST;
  CONST = new Set();
  for (const T of [PUNCH, INSTR, STYLES, SIGS, FRACTURES]) {
    CONST.add(T);
    for (const v of Object.values(T)) if (v && typeof v === 'object') CONST.add(v);
  }
  return CONST;
}
function cl(v, F) {
  if (v === null || typeof v !== 'object') return v;
  if (v === F.a) return { $f: 'a' };
  if (v === F.b) return { $f: 'b' };
  if (v === F.cfg || v === F.a.def || v === F.b.def || constSet().has(v)) return v;
  if (Array.isArray(v)) return v.map((x) => cl(x, F));
  const o = {};
  for (const k in v) o[k] = cl(v[k], F);
  return o;
}
function uncl(v, F) {
  if (v === null || typeof v !== 'object') return v;
  if (v.$f) return F[v.$f];
  if (v === F.cfg || v === F.a.def || v === F.b.def || constSet().has(v)) return v;
  if (Array.isArray(v)) return v.map((x) => uncl(x, F));
  const o = {};
  for (const k in v) o[k] = uncl(v[k], F);
  return o;
}
function copyIn(dst, src, skip, F) {
  for (const k of Object.keys(dst)) if (!skip.has(k) && !(k in src)) delete dst[k];
  for (const k in src) dst[k] = uncl(src[k], F);
}
Fight.prototype.snapshot = function () {
  const pick = (o, skip) => {
    const r = {};
    for (const k in o) if (!skip.has(k)) r[k] = cl(o[k], this);
    return r;
  };
  return { f: pick(this, SKIP_F), a: pick(this.a, SKIP_P), b: pick(this.b, SKIP_P) };
};
Fight.prototype.restore = function (S) {
  copyIn(this, S.f, SKIP_F, this);
  copyIn(this.a, S.a, SKIP_P, this);
  copyIn(this.b, S.b, SKIP_P, this);
  this.events.length = 0;
};
// small checksum of the numbers that matter, to notice if two machines drifted apart
Fight.prototype.hash = function () {
  let h = this.rng.s | 0;
  const mix = (x) => {
    const n = Math.round(x * 1000) | 0;
    h = Math.imul(h ^ n, 16777619) | 0;
  };
  for (const f of [this.a, this.b]) {
    mix(f.x); mix(f.head); mix(f.headMax); mix(f.body); mix(f.sta); mix(f.stun); mix(f.face);
  }
  mix(this.time);
  mix(this.round);
  return h >>> 0;
};

export function hashSnap(S) {
  let h = S.f.rng.s | 0;
  const mix = (x) => {
    const n = Math.round(x * 1000) | 0;
    h = Math.imul(h ^ n, 16777619) | 0;
  };
  for (const f of [S.a, S.b]) {
    mix(f.x); mix(f.head); mix(f.headMax); mix(f.body); mix(f.sta); mix(f.stun); mix(f.face);
  }
  mix(S.f.time);
  mix(S.f.round);
  return h >>> 0;
}

// Fast headless simulation (both fighters AI) for auto-sim
export function simulate(cfg) {
  const f = new Fight({ ...cfg, human: false, aiDiffA: 'normal' });
  f.start();
  const dt = 1 / 30;
  let guard = 0;
  while (f.state !== 'over' && guard++ < 200000) {
    if (f.state === 'break') {
      f.corner('none', cfg.cutmanA ?? 0.35, cfg.cutmanB ?? 0.6);
      if (!f.doctorCheck()) f.nextRound();
      continue;
    }
    f.step(dt, null);
    f.events.length = 0;
  }
  return f.result;
}

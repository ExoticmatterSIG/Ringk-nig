// Synthesized audio (WebAudio): punches, bell, crowd and gym ambience, light background music,
// plus an optional German referee count via speech synthesis.
// Signal flow: sfx / ambience / music buses -> master -> compressor -> speakers, with a shared room reverb.
//
// CREDITS (all CC0 1.0, public domain):
// - Crowd ambience, cheer, booing: Freesound "Stadium Crowd" by stomachache (#274516), "Crowd Cheer" by
//   FoolBoyMedia (#397434), "Booing Crowd" by NeoSpica (#504621), edits via github.com/theoreaves/football
// - Applause and gasp: Freesound by FOSSarts (#750566) and RadioCounseling (#635110), via github.com/Psalmuel01/street-football
// - Murmur, big/small cheer, group ooh, aww: Freesound by habbis92 (#206003), benfree (#130568), jessepash (#139973),
//   CHallSmith (#870650), phmiller42 (#124996), via github.com/minwoo19930301/phone-controller-games
// - Punch impacts: Kenney "Impact Sounds"; button sounds: Kenney "Interface Sounds" (www.kenney.nl)
// - Recorded bell, bone breaks, air whooshes: OpenGameArt CC0 packs ("Basic sound effects", "Deep bone crack/break SFX",
//   "Air woosh move", "25 sounds from Avalanche minigame"), via github.com/zuujis-cc0
// - "Knockout!" call: OpenGameArt CC0 "Game voice" pack, via github.com/zuujis-cc0
// - Referee count "one … ten": Kenney "Voiceover Pack (Fighter)" (www.kenney.nl), via github.com/Boyquotes/kenney-voiceover-for-godot
// - Ring announcer lines ("Ladies and gentlemen", "In the red corner" …): synthesised with the Piper voice
//   "norman" (en_US, trained on public-domain LibriVox recordings), run offline via sherpa-onnx
import { SND } from './sounds.gen.js';
let ctx = null, master = null, comp = null, noiseBuf = null, brownBuf = null, clapBuf = null;
let sfxBus = null, ambBus = null, musicBus = null, verb = null, verbIn = null, masterLP = null, punchBus = null;
export const audio = { on: true, voice: true, vib: true, music: true, amb: true };

const R = (a, b) => a + Math.random() * (b - a);

export function initAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 0.9;
      // master low-pass: wide open normally, closes for the muffled "dazed" effect
      masterLP = ctx.createBiquadFilter();
      masterLP.type = 'lowpass';
      masterLP.frequency.value = 20000;
      master.connect(masterLP).connect(comp);
      sfxBus = gainTo(master, 1);
      // punches go through a little saturation so they crack instead of thud
      const shaper = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 1023) * 2 - 1;
        curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6);
      }
      shaper.curve = curve;
      punchBus = ctx.createGain();
      punchBus.gain.value = 0.9;
      punchBus.connect(shaper).connect(sfxBus);
      ambBus = gainTo(master, 0);
      musicBus = gainTo(master, 0);
      verbIn = ctx.createGain();
      verb = ctx.createConvolver();
      verb.buffer = impulse(1.8);
      verbIn.connect(verb).connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      brownBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const b = brownBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < b.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        b[i] = last * 3.5;
      }
      clapBuf = makeApplause(3);
      loadSamples();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {
    ctx = null;
  }
}
const ok = () => ctx && audio.on;

// ---------- recorded samples ----------
const BUF = {};
const LEVEL = { crowd_loop: 3.2, cheer: 1.8, boo: 2.1, applause: 0.55, ooh: 0.6, murmur: 1.9, cheer_big: 0.7, cheer_small: 0.8, ooh2: 0.7, aww: 0.75 };
function b64(str) {
  const bin = atob(str);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}
// decode a few clips per frame instead of all at once: the first tap stays responsive on phones
function loadSamples() {
  const keys = Object.keys(SND).sort((a, b) => (/^ui_/.test(b) ? 1 : 0) - (/^ui_/.test(a) ? 1 : 0));
  const step = () => {
    for (const k of keys.splice(0, 4)) loadOne(k);
    if (keys.length) setTimeout(step, 16);
  };
  step();
}
function loadOne(k) {
  {
    try {
      const done = (buf) => {
        // skip the MP3 encoder's leading silence so short sounds start on time
        const d = buf.getChannelData(0);
        let i = 0;
        while (i < d.length && Math.abs(d[i]) < 0.003) i++;
        BUF[k] = { buf, off: k === 'crowd_loop' || k === 'murmur' ? 0 : Math.max(0, i - 8) / buf.sampleRate };
        if ((k === 'crowd_loop' || k === 'murmur') && scene.wantLoop) startCrowdLoop();
      };
      const pr = ctx.decodeAudioData(b64(SND[k]), done, () => {});
      if (pr && pr.catch) pr.catch(() => {});
    } catch (e) {}
  }
}
const has = (k) => !!BUF[k];
function play(k, o = {}) {
  const B = BUF[k];
  if (!B) return null;
  const t = ctx.currentTime + (o.t0 || 0);
  const src = ctx.createBufferSource();
  src.buffer = B.buf;
  src.playbackRate.value = o.rate || 1;
  const g = ctx.createGain();
  g.gain.value = (o.gain ?? 1) * (LEVEL[k] || 1);
  let n = src;
  if (o.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    n.connect(f);
    n = f;
  }
  if (o.hp) {
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = o.hp;
    n.connect(f);
    n = f;
  }
  n.connect(g);
  out(g, o.bus || sfxBus, o.wet ?? 0.12, o.pan || 0);
  src.start(t, B.off);
  return src;
}
const pickN = (base, n) => base + '_00' + Math.floor(Math.random() * n);

function gainTo(dest, v) {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(dest);
  return g;
}
// decaying noise burst as room impulse
function impulse(sec, decay = 3) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 40 ? i / 40 : 1);
  }
  return buf;
}
// many short hand claps baked into one buffer
function makeApplause(sec) {
  const sr = ctx.sampleRate, len = Math.floor(sr * sec);
  const buf = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let n = 0; n < sec * 90; n++) {
      const at = Math.floor(Math.random() * (len - sr * 0.03));
      const amp = R(0.15, 0.5) * Math.min(1, (at / len) * 6) * Math.min(1, ((len - at) / len) * 3);
      const L = Math.floor(sr * R(0.006, 0.014));
      for (let i = 0; i < L; i++) d[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (L * 0.3));
    }
  }
  return buf;
}

// route a node to a bus with some reverb
function out(node, bus = sfxBus, wet = 0.18, pan = 0) {
  let n = node;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    n.connect(p);
    n = p;
  }
  n.connect(bus);
  if (wet > 0) {
    const s = ctx.createGain();
    s.gain.value = wet;
    n.connect(s).connect(verbIn);
  }
}
function noise(dur, type, freq, q, gain, t0 = 0, sweepTo, o = {}) {
  const t = ctx.currentTime + t0;
  const s = ctx.createBufferSource();
  s.buffer = o.brown ? brownBuf : noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  const att = o.att || 0.002;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g);
  out(g, o.bus || sfxBus, o.wet ?? 0.15, o.pan || 0);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}
function tone(freq, dur, gain, type = 'sine', t0 = 0, to, o = {}) {
  const t = ctx.currentTime + t0;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + (o.att || 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = osc.connect(g);
  if (o.lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(o.lp, t);
    if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
    n = g.connect(f);
  }
  out(n, o.bus || sfxBus, o.wet ?? 0.12, o.pan || 0);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
// crowd voice: noise shaped by vowel formants ("oooh", "aaah")
function vowel(dur, f1, f2, gain, t0 = 0, rise = 1, bus = ambBus) {
  const t = ctx.currentTime + t0;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  [f1, f2].forEach((f, i) => {
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.setValueAtTime(f, t);
    b.frequency.linearRampToValueAtTime(f * rise, t + dur * 0.4);
    b.Q.value = i ? 7 : 5;
    s.connect(b).connect(g);
  });
  out(g, bus, 0.35);
  s.start(t, Math.random());
  s.stop(t + dur + 0.1);
}

// crowd reactions share one slot: never several cheers/oohs/boos stacked on top of each other
function react(gap = 3) {
  if (ctx.currentTime - (scene.lastReact || -99) < gap) return false;
  scene.lastReact = ctx.currentTime;
  return true;
}
export const sfx = {
  // leather on skin: a short slap, a low thump, a fleshy mid smack
  punch(power = 0.5, body = false, bare = false) {
    if (!ok()) return;
    const p = Math.min(1.4, power);
    const pan = R(-0.15, 0.15);
    if (has('punch_heavy_000')) {
      // layered like film foley: bright transient, leather slap (the "klatsch"), recorded body, sub thump
      const P = { pan, bus: punchBus, wet: 0.06 };
      noise(body ? 0.045 : 0.034, 'bandpass', (body ? 1200 : 2300) * R(0.9, 1.1), 0.9, (0.4 + p * 0.35) * (bare ? 1.25 : 1), 0, body ? 700 : 1500, { ...P, att: 0.001 });
      play(pickN(p > 0.75 ? 'punch_heavy' : 'punch_medium', 5), { gain: 0.45 + p * 0.4, rate: (body ? 0.82 : 1) * R(0.94, 1.06), lp: body ? 2500 : null, pan, wet: 0.08, bus: punchBus });
      if (p > 0.6) tone((body ? 55 : 75) * R(0.9, 1.1), 0.1 + p * 0.08, 0.2 + p * 0.25, 'sine', 0, 36, { pan });
      if (p > 1.35) sfx.ooh(Math.min(1, p - 0.8));
      return;
    }
    noise(0.022 + p * 0.02, 'bandpass', (body ? 1300 : 2600) * R(0.85, 1.15), 0.8, (0.45 + p * 0.45) * (bare ? 1.3 : 1), 0, body ? 700 : 1200, { pan });
    tone((body ? 62 : 92) * R(0.9, 1.1), 0.1 + p * 0.1, 0.5 + p * 0.45, 'sine', 0, 38, { pan });
    noise(0.05 + p * 0.06, 'lowpass', body ? 520 : 950, 0.7, 0.3 + p * 0.35, 0.004, null, { pan });
    if (body) noise(0.18, 'bandpass', 380, 1.2, 0.05 + p * 0.06, 0.02, 260, { att: 0.02 }); // breath forced out
    if (p > 1.25) sfx.ooh(Math.min(1, p - 0.8));
  },
  block() {
    if (!ok()) return;
    if (has('punch_light_000')) {
      play(pickN('punch_light', 5), { gain: 0.38, rate: R(0.72, 0.82), lp: 1400, wet: 0.08, bus: punchBus });
      return;
    }
    noise(0.045, 'bandpass', 650, 1.4, 0.4);
    tone(150, 0.06, 0.25, 'triangle', 0, 110);
  },
  // air of a punch plus the boxer's sharp exhale ("tss")
  swing(near = 1) {
    if (!ok()) return;
    if (has('rec_swing_0')) {
      play('rec_swing_' + Math.floor(Math.random() * 3), { gain: 0.32 * near, rate: R(0.9, 1.1), wet: 0.05 });
      return;
    }
    noise(0.1, 'bandpass', 520, 1.2, 0.05 * near, 0, 1500);
  },
  whoosh() {
    if (!ok()) return;
    if (has('rec_whoosh')) {
      play('rec_whoosh', { gain: 0.42, rate: R(1.05, 1.3), wet: 0.08, pan: R(-0.2, 0.2) });
      return;
    }
    noise(0.15, 'bandpass', 450, 1.3, 0.1, 0, 1900);
  },
  // boxing bell: inharmonic partials plus the strike
  bell(n = 1) {
    if (!ok()) return;
    if (has('rec_bell')) {
      // a real ring bell, struck n times with the hall's echo
      const wet = { stadium: 0.45, arena: 0.4, hall: 0.3, gym: 0.25, street: 0.15 }[scene.tier] ?? 0.3;
      for (let i = 0; i < n; i++) play('rec_bell', { gain: 0.9, t0: i * 0.3, wet, rate: R(0.99, 1.01) });
      return;
    }
    for (let i = 0; i < n; i++) {
      const t0 = i * 0.26;
      noise(0.015, 'highpass', 3000, 0.7, 0.3, t0, null, { wet: 0.25 });
      [[1, 2.4, 0.26], [2.32, 1.5, 0.12], [3.97, 1, 0.07], [5.25, 0.7, 0.05]].forEach(([m, d, g]) => tone(1050 * m, d, g, 'sine', t0, null, { wet: 0.35, att: 0.002 }));
    }
  },
  // button sounds: tap, open, close, back, confirm, error, toggle, notify
  ui(kind = 'tap') {
    if (!ok()) return;
    const map = { tap: 'ui_click_003', select: 'ui_select_002', open: 'ui_maximize_003', close: 'ui_minimize_003', back: 'ui_back_002', confirm: 'ui_confirmation_001', error: 'ui_error_004', toggle: 'ui_toggle_002', notify: 'ui_bong_001', cash: 'ui_confirmation_002', glass: 'ui_glass_002' };
    const k = map[kind] || map.tap;
    if (has(k)) play(k, { gain: kind === 'tap' ? 0.7 : 0.55, wet: 0.02 });
    else tone(520, 0.06, 0.12, 'square');
  },
  // dialogue text blip
  blip(p = 1) {
    if (!ok()) return;
    tone(420 * p + Math.random() * 40, 0.035, 0.035, 'square');
  },
  coin() {
    if (!ok()) return;
    tone(880, 0.08, 0.12, 'square');
    tone(1320, 0.12, 0.1, 'square', 0.07);
  },
  ooh(k = 0.6) {
    if (!ok() || !audio.amb || !scene.crowd || scene.tier === 'gym') return;
    // crowd reactions need a breather, otherwise every straight gets an "oooh"
    if (ctx.currentTime - (scene.lastOoh || -99) < 12 || !react(3)) return;
    scene.lastOoh = ctx.currentTime;
    const key = has('ooh2') && Math.random() < 0.5 ? 'ooh2' : 'ooh';
    if (has(key) && scene.tier !== 'gym') play(key, { gain: (0.25 + 0.75 * fill()) * k + 0.1, bus: ambBus, wet: 0.35, rate: R(0.9, 1.05) });
    else vowel(1.1, 420, 820, 0.25 * k * scene.crowd, 0, 1.15);
  },
  // spontaneous cheering, bigger with a fuller house
  cheer(k = 0.5) {
    if (!ok() || !audio.amb || !scene.crowd || scene.tier === 'gym') return;
    if (k < 0.8 && ctx.currentTime - (scene.lastCheer || -99) < 10) return;
    if (!react(k >= 0.8 ? 1.5 : 4)) return;
    scene.lastCheer = ctx.currentTime;
    const big = k > 0.8 && has('cheer_big');
    play(big ? 'cheer_big' : 'cheer_small', { gain: k * (0.2 + fill() * 0.9), bus: ambBus, wet: 0.35, rate: R(0.92, 1.06), pan: R(-0.3, 0.3) });
  },
  aww(k = 1) {
    if (!ok() || !audio.amb || !scene.crowd || scene.tier === 'gym' || !react(2)) return;
    play('aww', { gain: k * (0.2 + fill() * 0.8), bus: ambBus, wet: 0.35 });
  },
  boo(k = 1) {
    if (!ok() || !audio.amb || !scene.crowd || scene.tier === 'gym' || !react(4)) return;
    play('boo', { gain: k * scene.crowd, bus: ambBus, wet: 0.3 });
  },
  roar(k = 1) {
    if (!ok() || !audio.amb) return;
    if (scene.tier === 'gym') {
      // a few club members clapping at most, nothing when it's just sparring
      if ((scene.crowd || 0) >= 0.2 && k >= 1 && react(3)) sfx.applause(0.5);
      return;
    }
    const c = scene.crowd || 0.3;
    if (k < 1 && !react(2.5)) return;
    scene.lastReact = ctx.currentTime;
    if (has('cheer') && scene.tier !== 'gym') {
      // one roar; only a knockout-sized moment adds the big crowd on top
      play(k >= 1.4 && has('cheer_big') ? 'cheer_big' : 'cheer', { gain: Math.min(1.2, 0.5 * k) * (0.2 + fill() * 1.1), bus: ambBus, wet: 0.3, rate: R(0.95, 1.05) });
      return;
    }
    vowel(1.8 * k, 750, 1200, 0.3 * k * c, 0, 1.08);
    vowel(1.5 * k, 600, 1050, 0.22 * k * c, 0.08, 1.05);
    noise(1.6 * k, 'bandpass', 900, 0.5, 0.18 * k * c, 0, null, { bus: ambBus, att: 0.2, wet: 0.3 });
    if (k >= 1) sfx.applause(k * 0.8);
  },
  applause(k = 1) {
    if (!ok() || !audio.amb || !clapBuf) return;
    if (has('applause')) {
      if (scene.tier === 'gym' && (scene.crowd || 0) < 0.2) return;
      play('applause', { gain: k * (scene.tier === 'gym' ? 0.08 : 0.3 + (scene.crowd || 0.25)), bus: ambBus, wet: 0.3, rate: R(0.95, 1.05) });
      return;
    }
    const s = ctx.createBufferSource();
    s.buffer = clapBuf;
    const g = ctx.createGain();
    g.gain.value = 0.5 * k * (scene.crowd || 0.25);
    s.connect(g);
    out(g, ambBus, 0.3);
    s.start(ctx.currentTime, R(0, 0.3));
  },
  // bone giving way: a few dry cracks and a dull knock
  crack() {
    if (!ok()) return;
    if (has('rec_crack_0')) {
      play('rec_crack_' + Math.floor(Math.random() * 3), { gain: 0.85, rate: R(0.95, 1.08), wet: 0.12 });
      return;
    }
    for (let i = 0; i < 4; i++) noise(0.012, 'bandpass', R(2200, 3800), 2, 0.35 - i * 0.06, i * R(0.012, 0.022), null, { wet: 0.05 });
    tone(140, 0.09, 0.3, 'triangle', 0.005, 70);
  },
  // orchestral hit: timpani + brass chord (used for big moments)
  stinger(k = 1) {
    if (!ok()) return;
    tone(95, 0.9, 0.55 * k, 'sine', 0, 40, { wet: 0.5 });
    noise(0.5, 'lowpass', 400, 0.7, 0.3 * k, 0, null, { wet: 0.5 });
    horn(0, 50, 0.9, 0.09 * k);
  },
  thud(k = 1) {
    if (!ok()) return;
    tone(58, 0.45, 0.85 * k, 'sine', 0, 30);
    noise(0.32, 'lowpass', 380, 1, 0.6 * k);
    noise(0.08, 'bandpass', 1800, 1, 0.15 * k, 0.01); // canvas slap
  },
  // the corner shouting from ringside: recorded voice, a bit distant and from the left
  corner(k) {
    if (!ok() || !has('cs_' + k)) return;
    play('cs_' + k, { gain: 0.6, rate: R(0.96, 1.03), lp: 3800, pan: -0.45, wet: 0.22 });
  },
  // a body landing flat on the canvas: the bare skin slap from the prologue plus a dull floor boom
  fall() {
    if (!ok()) return;
    sfx.punch(0.8, true, true);
    tone(46, 0.5, 0.55, 'sine', 0.004, 28, { wet: 0.25 });
    noise(0.28, 'lowpass', 300, 1, 0.45, 0.01, null, { wet: 0.25 });
    if (has('punch_heavy_000')) play(pickN('punch_heavy', 5), { gain: 0.35, rate: 0.62, lp: 1200, wet: 0.2, bus: punchBus });
  },
};

// dazed: a faint high ringing while everything else goes muffled for a moment
let tinUntil = 0;
export function tinnitus(dur = 2) {
  if (!ok() || !masterLP) return;
  const t = ctx.currentTime;
  if (t < tinUntil - 0.5) return;
  tinUntil = t + dur;
  masterLP.frequency.cancelScheduledValues(t);
  masterLP.frequency.setValueAtTime(masterLP.frequency.value, t);
  masterLP.frequency.exponentialRampToValueAtTime(900, t + 0.06);
  masterLP.frequency.setValueAtTime(900, t + dur * 0.35);
  masterLP.frequency.exponentialRampToValueAtTime(20000, t + dur);
  for (const [f, g] of [[6900, 0.016], [7380, 0.008]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g, t + 0.08);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    // bypass the low-pass so the ring stays clear
    o.connect(gn).connect(comp);
    o.start(t);
    o.stop(t + dur + 0.7);
  }
}

// ---------- ambience ----------
const scene = { tier: null, crowd: 0, timer: null, loops: [], music: null, next: {}, intensity: 1 };
if (typeof window !== 'undefined' && window.__TEST) window.__aud = scene;

function loop(buf, type, freq, q, gain) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  s.connect(f).connect(g);
  out(g, ambBus, 0.25);
  s.start(0, Math.random() * 2);
  scene.loops.push({ s, g, base: gain });
  return g;
}

// tier: gym | hall | arena | stadium | street
export function startScene(tier, crowdLevel = 0.6) {
  initAudio();
  if (!ctx) return;
  stopScene();
  scene.tier = tier;
  scene.crowd = tier === 'gym' ? 0.12 : tier === 'street' ? 0.25 : crowdLevel;
  // fresh convolver per venue (Safari does not allow swapping the buffer)
  try {
    verbIn.disconnect();
    verb.disconnect();
  } catch (e) {}
  verb = ctx.createConvolver();
  verb.buffer = impulse({ gym: 1.3, hall: 1.7, arena: 2.4, stadium: 3, street: 0.9 }[tier] || 1.8, tier === 'stadium' ? 4 : 3);
  verbIn.connect(verb).connect(master);
  verbIn.gain.value = { gym: 1, hall: 0.9, arena: 0.8, stadium: 0.55, street: 0.5 }[tier] || 0.8;
  if (tier === 'gym') {
    loop(brownBuf, 'lowpass', 220, 0.5, 0.05); // ventilation / room tone
    scene.wantLoop = true;
    startMurmur();
  } else if (tier === 'street') {
    loop(brownBuf, 'lowpass', 140, 0.6, 0.1); // distant traffic rumble
    // people standing around and talking
    startMurmur();
    if (scene.murmur) scene.murmur.g.gain.setTargetAtTime(0.11 * LEVEL.murmur, ctx.currentTime, 1);
  } else {
    loop(noiseBuf, 'bandpass', 480, 0.6, 0.0); // fallback murmur until the recording is decoded
    loop(noiseBuf, 'bandpass', 1150, 0.9, 0.0);
    loop(brownBuf, 'lowpass', 300, 0.5, 0.03 * scene.crowd);
    scene.wantLoop = true;
    if (has('crowd_loop')) startCrowdLoop();
  }
  scene.next = { bag: 1, speed: 6, rope: 9, beep: 25, shout: 2, whistle: 6, swell: 1 };
  scene.timer = setInterval(ambTick, 100);
  crowd(0.25);
  setMix();
  if (tier !== 'street') playMusic(tier);
  else stopMusic();
}
// recorded stadium crowd, filtered smaller for halls
// how full the venue is: 0 (empty gym) .. 1 (sold-out stadium)
function fill() {
  return clamp01(scene.crowd || 0);
}
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
// people talking: a murmur bed that is there even before anything happens
function startMurmur() {
  if (scene.murmur || !scene.tier || !has('murmur')) return;
  const B = BUF.murmur;
  const src = ctx.createBufferSource();
  src.buffer = B.buf;
  src.loop = true;
  src.loopStart = 0.05;
  src.loopEnd = B.buf.duration - 0.05;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = scene.tier === 'gym' ? 1800 : 4500;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g);
  out(g, ambBus, scene.tier === 'gym' ? 0.5 : 0.3);
  src.start(0, R(0, 5));
  scene.murmur = { src, g };
}
function startCrowdLoop() {
  startMurmur();
  if (scene.crowdLoop || !scene.tier || scene.tier === 'gym' || scene.tier === 'street' || !has('crowd_loop')) return;
  const B = BUF.crowd_loop;
  const src = ctx.createBufferSource();
  src.buffer = B.buf;
  src.loop = true;
  src.loopStart = 0.06;
  src.loopEnd = B.buf.duration - 0.06;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = { hall: 2600, arena: 5000, stadium: 9000 }[scene.tier] || 4000;
  const g = ctx.createGain();
  g.gain.value = 0;
  src.connect(f).connect(g);
  out(g, ambBus, scene.tier === 'hall' ? 0.35 : 0.2);
  src.start(0, R(0.1, 3));
  scene.crowdLoop = { src, g };
  // the noise murmur steps back
  scene.loops.slice(0, 2).forEach((l) => l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5));
  crowd(crowdLvl || 0.25);
}
export function stopScene() {
  if (!ctx) return;
  scene.wantLoop = false;
  if (scene.murmur) {
    try {
      scene.murmur.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      scene.murmur.src.stop(ctx.currentTime + 1);
    } catch (e) {}
    scene.murmur = null;
  }
  if (scene.crowdLoop) {
    try {
      scene.crowdLoop.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      scene.crowdLoop.src.stop(ctx.currentTime + 1);
    } catch (e) {}
    scene.crowdLoop = null;
  }
  clearInterval(scene.timer);
  scene.timer = null;
  scene.loops.forEach((l) => {
    try {
      l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      l.s.stop(ctx.currentTime + 1);
    } catch (e) {}
  });
  scene.loops = [];
  stopMusic();
  scene.tier = null;
}
// menu music: same beat family, a touch calmer
export function lobbyMusic(on = true) {
  if (!ctx || scene.tier || (typeof document !== 'undefined' && document.body.classList.contains('fighting'))) return;
  if (!on) return stopMusic();
  if (scene.music && scene.music.key === 'lobby') return;
  scene.intensity = 0.8;
  playMusic('lobby');
  setMix();
}
// crowd excitement 0..1 (murmur loudness)
let crowdLvl = 0;
export function crowd(level) {
  if (!ctx) return;
  crowdLvl = level;
  const c = scene.crowd;
  const F = fill();
  // talking: always there, louder with more people, drowned out a bit when the place erupts
  if (scene.murmur) scene.murmur.g.gain.setTargetAtTime((scene.tier === 'gym' ? 0.035 + (scene.crowd || 0) * 0.08 : 0.15 + F * 0.75) * LEVEL.murmur * (1 - Math.min(0.4, level)), ctx.currentTime, 0.6);
  if (scene.crowdLoop) {
    scene.crowdLoop.g.gain.setTargetAtTime((0.12 + level * 2.4) * Math.pow(F, 1.5) * LEVEL.crowd_loop * 0.42, ctx.currentTime, 0.5);
    return;
  }
  if (scene.tier && scene.tier !== 'gym' && scene.tier !== 'street' && scene.loops.length >= 2) {
    scene.loops[0].g.gain.setTargetAtTime(level * c * 0.9, ctx.currentTime, 0.5);
    scene.loops[1].g.gain.setTargetAtTime(level * c * 0.35, ctx.currentTime, 0.5);
  }
}
export function setMusicIntensity(k) {
  scene.intensity = k;
}
export function setMix() {
  if (!ctx) return;
  const t = ctx.currentTime;
  sfxBus.gain.setTargetAtTime(audio.on ? 1 : 0, t, 0.05);
  ambBus.gain.setTargetAtTime(audio.on && audio.amb ? 1 : 0, t, 0.3);
  musicBus.gain.setTargetAtTime(audio.on && audio.music ? (scene.music && scene.music.key === 'lobby' ? 0.45 : 0.34) : 0, t, 0.3);
}

function ambTick() {
  if (!ctx || !scene.tier) return;
  const dt = 0.1, n = scene.next, T = scene.tier;
  for (const k in n) n[k] -= dt;
  if (T === 'gym') {
    if (n.bag <= 0) {
      // someone working the heavy bag: 1-4 thuds and a chain rattle
      const hits = 1 + Math.floor(Math.random() * 4), pan = R(-0.8, 0.8), v = R(0.12, 0.28);
      let t0 = 0;
      for (let i = 0; i < hits; i++) {
        if (has('punch_medium_000')) play(pickN('punch_medium', 5), { gain: v * 1.1, lp: 900, rate: R(0.7, 0.85), bus: ambBus, wet: 0.55, pan, t0 });
        else noise(0.12, 'lowpass', 260, 0.8, v, t0, null, { bus: ambBus, pan, wet: 0.5 });
        tone(70, 0.12, v * 0.8, 'sine', t0, 45, { bus: ambBus, pan, wet: 0.4 });
        noise(0.08, 'highpass', 6500, 0.6, v * 0.12, t0 + 0.03, null, { bus: ambBus, pan, wet: 0.3 });
        t0 += R(0.16, 0.34);
      }
      n.bag = R(3.5, 8);
    }
    if (n.speed <= 0) {
      // speed bag rhythm, a few seconds
      const pan = R(-0.7, 0.7);
      for (let i = 0; i < 24; i++) {
        const t0 = i * 0.115 + (i % 3 === 2 ? 0.02 : 0);
        noise(0.035, 'bandpass', 1700, 1.6, 0.09 * (i % 3 === 0 ? 1 : 0.6), t0, null, { bus: ambBus, pan, wet: 0.4 });
      }
      n.speed = R(22, 38);
    }
    if (n.rope <= 0) {
      const pan = R(-0.7, 0.7);
      for (let i = 0; i < 16; i++) {
        noise(0.05, 'bandpass', 900, 1.2, 0.03, i * 0.36, 2600, { bus: ambBus, pan, wet: 0.3 });
        noise(0.012, 'highpass', 3500, 0.7, 0.05, i * 0.36 + 0.05, null, { bus: ambBus, pan, wet: 0.3 });
      }
      n.rope = R(30, 55);
    }
    if (n.beep <= 0) {
      for (let i = 0; i < 3; i++) tone(1320, 0.12, 0.05, 'square', i * 0.22, null, { bus: ambBus, lp: 3000, wet: 0.5, pan: 0.6 });
      n.beep = R(35, 60);
    }
    return;
  }
  if (T === 'street') {
    // cars passing the backyard, now and then a horn
    if (n.shout <= 0) {
      carPass();
      n.shout = R(4, 10);
    }
    if (n.whistle <= 0) {
      if (Math.random() < 0.6) carHorn();
      n.whistle = R(22, 45);
    }
    return;
  }
  const c = scene.crowd;
  // the murmur breathes a little
  if (n.swell <= 0 && scene.crowdLoop) {
    scene.crowdLoop.g.gain.setTargetAtTime((0.12 + crowdLvl * R(2, 2.8)) * Math.pow(fill(), 1.5) * LEVEL.crowd_loop * 0.42, ctx.currentTime, 0.8);
    n.swell = R(0.8, 2);
    // the fuller the house, the more often someone starts cheering
    if (Math.random() < fill() * 0.06) sfx.cheer(R(0.25, 0.4));
  } else if (n.swell <= 0 && scene.loops[0]) {
    const k = crowdLvl * R(0.8, 1.25);
    scene.loops[0].g.gain.setTargetAtTime(k * c * 0.9, ctx.currentTime, 0.8);
    n.swell = R(0.8, 2);
  }
  if (n.shout <= 0 && !scene.crowdLoop) {
    shout(0.07 * c);
    n.shout = R(0.8, 3) / Math.max(0.3, c);
  }
  if ((T === 'arena' || T === 'stadium') && n.whistle <= 0) {
    const f = R(1700, 2400);
    tone(f, R(0.25, 0.6), 0.035 * c, 'sine', 0, f * R(1.05, 1.25), { bus: ambBus, wet: 0.5, pan: R(-0.9, 0.9) });
    n.whistle = R(4, 12);
  }
}
// a single voice somewhere in the crowd
function carPass() {
  const t = ctx.currentTime, d = R(2.4, 3.8), dir = Math.random() < 0.5 ? -1 : 1, v = R(0.14, 0.26);
  const s = ctx.createBufferSource();
  s.buffer = brownBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(240, t);
  f.frequency.linearRampToValueAtTime(700, t + d * 0.5);
  f.frequency.linearRampToValueAtTime(200, t + d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + d * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  const p = ctx.createStereoPanner();
  p.pan.setValueAtTime(-0.9 * dir, t);
  p.pan.linearRampToValueAtTime(0.9 * dir, t + d);
  s.connect(f).connect(g).connect(p);
  out(p, ambBus, 0.12);
  s.start(t, R(0, 1));
  s.stop(t + d + 0.1);
}
function carHorn() {
  const pan = R(-0.8, 0.8), two = Math.random() < 0.4;
  for (let i = 0; i < (two ? 2 : 1); i++) {
    tone(392, 0.32, 0.035, 'square', i * 0.42, null, { bus: ambBus, lp: 1100, wet: 0.45, pan });
    tone(494, 0.32, 0.03, 'square', i * 0.42, null, { bus: ambBus, lp: 1100, wet: 0.45, pan });
  }
}
function shout(v) {
  const f0 = R(130, 260), d = R(0.18, 0.4), pan = R(-0.9, 0.9);
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * R(0.8, 1.3), t + d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  const [a, b] = [[700, 1200], [500, 1600], [400, 900], [650, 1900]][Math.floor(Math.random() * 4)];
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
  f1.type = f2.type = 'bandpass';
  f1.frequency.value = a;
  f2.frequency.value = b;
  f1.Q.value = 4;
  f2.Q.value = 6;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2200;
  o.connect(f1).connect(g);
  o.connect(f2).connect(g);
  g.connect(lp);
  out(lp, ambBus, 0.6, pan);
  o.start(t);
  o.stop(t + d + 0.05);
}

// ---------- background music: dark boom-bap loop, quiet ----------
const SONGS = {
  lobby: { bpm: 90, root: 45, prog: [0, -4, 3, -2], lead: true },
  gym: { bpm: 112, root: 50, epic: 0.55 },
  hall: { bpm: 116, root: 50, epic: 0.75 },
  arena: { bpm: 120, root: 48, epic: 0.9 },
  stadium: { bpm: 124, root: 50, epic: 1 },
};
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
// exactly one music clock at any time
let musicTimer = null;
function playMusic(key) {
  stopMusic();
  const song = SONGS[key] || SONGS.hall;
  const step = 60 / song.bpm / 4;
  scene.music = { key, song, step, i: 0, at: ctx.currentTime + 0.3 };
  scene.music.timer = musicTimer = setInterval(() => {
    const m = scene.music;
    if (!m) return;
    if (m.at < ctx.currentTime - 0.2) m.at = ctx.currentTime + 0.05;
    while (m.at < ctx.currentTime + 0.25) {
      playStep(m.song, m.i, m.at - ctx.currentTime, m.step);
      m.i++;
      m.at += m.step;
    }
  }, 40);
}
function stopMusic() {
  if (scene.music) clearInterval(scene.music.timer);
  clearInterval(musicTimer);
  musicTimer = null;
  scene.music = null;
}
// brass stab: three detuned saws through a closing filter ("BRAAP")
function horn(t0, root, len, g = 0.05) {
  for (const iv of [0, 3, 7, 12]) for (const dt of [-8, 8]) {
    const t = ctx.currentTime + t0;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = midi(root + iv);
    o.detune.value = dt;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(700, t + len);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g / 4, t + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(gn);
    out(gn, musicBus, 0.18);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}
// party air horn: "bwaa bwaa bwaaaaa"
function airhorn(t0 = 0, k = 1) {
  const parts = [[0, 0.13], [0.19, 0.13], [0.38, 0.6]];
  for (const [at, len] of parts) {
    const t = ctx.currentTime + t0 + at;
    for (const f0 of [415, 437, 523]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f0 * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(f0, t + 0.04);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 0.8;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(0.045 * k, t + 0.015);
      gn.gain.setValueAtTime(0.045 * k, t + len - 0.03);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(bp).connect(gn);
      out(gn, musicBus, 0.3);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }
}
// aggressive half-time trap beat: distorted 808, claps, rolling hats, brass stabs, air horns
function playTrap(song, i, t0, step) {
  const s = i % 16, bar = Math.floor(i / 16) % 8, I = scene.intensity;
  const root = song.root + song.prog[bar % 4];
  const M = { bus: musicBus, wet: 0.06 };
  if (I > 0.3) {
    if (s === 0 || s === 7 || (s === 10 && bar % 2) || (s === 11 && !(bar % 2))) {
      tone(150, 0.22, 0.6, 'sine', t0, 40, M);
      noise(0.012, 'highpass', 2800, 0.7, 0.15, t0, null, M);
    }
    if (s === 8) {
      for (let k = 0; k < 3; k++) noise(0.05 + k * 0.03, 'bandpass', 1500, 0.9, 0.32 - k * 0.07, t0 + k * 0.011, null, M);
      tone(185, 0.07, 0.15, 'triangle', t0, 140, M);
    }
    const roll = bar % 4 === 3 && s >= 12;
    if (roll) for (let k = 0; k < 3; k++) noise(0.02, 'highpass', 8500, 0.7, 0.05, t0 + (k * step) / 3, null, M);
    else noise(0.025, 'highpass', 8000, 0.7, s % 4 === 0 ? 0.07 : s % 2 ? 0.03 : 0.05, t0, null, M);
  }
  // 808 bass with a slide into the next bar
  if (s === 0 || s === 10) {
    const len = step * (s === 0 ? 9 : 6);
    const next = song.root + song.prog[(bar + 1) % 4];
    tone(midi(root - 12), len, 0.5 * (I > 0.3 ? 1 : 0.6), 'sine', t0, s === 10 && bar % 2 ? midi(next - 12) : null, { ...M, att: 0.005 });
    tone(midi(root), len * 0.6, 0.06, 'sawtooth', t0, null, { ...M, lp: 500, lpTo: 150 });
  }
  // brass stabs
  if (song.horns && I > 0.5 && (bar % 2 === 0) && (s === 0 || s === 3 || (s === 6 && bar % 4 === 0))) horn(t0, root + 12, s === 6 ? 0.42 : 0.2, 0.05 * song.horns);
  // dark pad
  if (s === 0 && bar % 2 === 0) [12, 15, 19].forEach((iv) => tone(midi(root + iv), step * 30, 0.022, 'triangle', t0, null, { ...M, att: step * 6, lp: 1100, wet: 0.35 }));
  // air horn every 8 bars

}
// ---- epic orchestral fight theme: taiko, string ostinato, brass swells, choir, horn motif ----
// i – VI – III – VII in minor (Dm Bb F C), chord tones relative to the root
const EPIC_CH = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];
function strings(t0, note, len, g) {
  for (const dt of [-6, 6]) {
    const t = ctx.currentTime + t0;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = midi(note);
    o.detune.value = dt;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1700;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g / 2, t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f).connect(gn);
    out(gn, musicBus, 0.22);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}
function swell(t0, notes, len, g, cut = 2200, vowelF = null) {
  const t = ctx.currentTime + t0;
  for (const n of notes) for (const dt of [-9, 0, 9]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = midi(n);
    o.detune.value = dt;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(g / 3, t + len * 0.25);
    gn.gain.setValueAtTime(g / 3, t + len * 0.7);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
    if (vowelF) {
      // choir: vowel formants
      for (const [fq, q] of vowelF) {
        const b = ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = fq;
        b.Q.value = q;
        o.connect(b).connect(gn);
      }
    } else {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(500, t);
      f.frequency.exponentialRampToValueAtTime(cut, t + len * 0.4);
      o.connect(f).connect(gn);
    }
    out(gn, musicBus, 0.35);
    o.start(t);
    o.stop(t + len + 0.05);
  }
}
function taiko(t0, g, pitch = 1) {
  tone(92 * pitch, 0.55, g, 'sine', t0, 40, { bus: musicBus, wet: 0.45 });
  noise(0.12, 'lowpass', 380, 0.8, g * 0.6, t0, null, { bus: musicBus, wet: 0.45 });
}
function playEpic(song, i, t0, step) {
  const s = i % 16, bar = Math.floor(i / 16) % 8, I = scene.intensity, E = song.epic;
  const ch = EPIC_CH[bar % 4];
  const root = song.root;
  const barLen = step * 16;
  const M = { bus: musicBus, wet: 0.3 };
  // low strings / bass hold the chord root
  if (s === 0) tone(midi(root - 24 + ch[0]), barLen * 0.95, 0.12, 'sawtooth', t0, null, { ...M, lp: 380, att: 0.05 });
  if (I <= 0.3) {
    // between rounds: just a quiet string bed
    if (s === 0) swell(t0, ch.map((c) => root + c), barLen * 1.05, 0.025, 1200);
    return;
  }
  // string ostinato in 16ths: root, fifth, octave, fifth
  const pat = [0, 2, 1, 2];
  const tones = [root - 12 + ch[0], root - 12 + ch[1], root - 12 + ch[2]];
  const nn = s % 4 === 0 ? tones[0] : s % 4 === 2 ? tones[0] + 12 : tones[pat[s % 4]];
  strings(t0, nn, step * 0.9, 0.05 * (s % 4 === 0 ? 1.2 : 0.85));
  // brass swell on each chord, choir on top in big venues
  if (s === 0) {
    swell(t0, ch.map((c) => root + c), barLen * 0.98, 0.04 * E, 2400);
    if (E >= 0.75) swell(t0, ch.map((c) => root + 12 + c), barLen * 0.98, 0.03 * E, 0, [[750, 6], [1150, 8]]);
  }
  // heroic horn motif over the second half of the phrase
  if (bar >= 4 && [0, 6, 8, 12].includes(s)) {
    const mel = [[0, 7, 12, 10], [3, 7, 10, 12], [7, 3, 7, 15], [10, 7, 5, 2]][bar % 4];
    const k = [0, 6, 8, 12].indexOf(s);
    tone(midi(root + mel[k]), step * (k === 3 ? 4 : 2.4), 0.07 * E, 'triangle', t0, null, { ...M, lp: 1600, att: 0.03 });
    tone(midi(root + mel[k]), step * (k === 3 ? 4 : 2.4), 0.035 * E, 'sawtooth', t0, null, { ...M, lp: 1300, att: 0.04 });
  }
  // taiko drums and orchestral snare
  if ([0, 3, 8, 11].includes(s) || (bar % 4 === 3 && s >= 12)) taiko(t0, (s === 0 ? 0.55 : 0.38) * (0.6 + E * 0.4), bar % 4 === 3 && s >= 12 ? 1.25 - (s - 12) * 0.08 : 1);
  if (s === 4 || s === 12) noise(0.14, 'bandpass', 1800, 0.7, 0.13 * E, t0, 1100, M);
  // cymbal swell into every fourth bar, crash on the downbeat
  if (bar % 4 === 3 && s === 8) noise(barLen * 0.5, 'highpass', 4000, 0.7, 0.06 * E, t0, null, { ...M, att: barLen * 0.45 });
  if (bar % 4 === 0 && s === 0) noise(1.6, 'highpass', 3000, 0.7, 0.09 * E, t0, null, M);
}
function playStep(song, i, t0, step) {
  if (!audio.music || !audio.on) return;
  if (song.epic) return playEpic(song, i, t0, step);
  if (song.trap) return playTrap(song, i, t0, step);
  const s = i % 16, bar = Math.floor(i / 16) % 4, I = scene.intensity;
  const root = song.root + song.prog[bar];
  const M = { bus: musicBus, wet: 0.08 };
  const swing = s % 2 ? step * 0.12 : 0;
  if (I > 0.3) {
    if (s === 0 || s === 7 || s === 10) {
      tone(140, 0.28, 0.55, 'sine', t0, 42, M); // kick
      noise(0.01, 'highpass', 2500, 0.7, 0.12, t0, null, M);
    }
    if (s === 4 || s === 12) {
      noise(0.16, 'bandpass', 1900, 0.8, 0.32, t0, 900, M); // snare
      tone(200, 0.08, 0.2, 'triangle', t0, 150, M);
    }
    if (s % 2 === 0) noise(0.03, 'highpass', 8000, 0.7, s % 4 === 2 ? 0.09 : 0.05, t0 + swing, null, M);
    if (s === 14) noise(0.16, 'highpass', 7000, 0.7, 0.06, t0 + swing, null, M);
  }
  // bass
  if (s === 0 || s === 3 || s === 8 || s === 11 || (s === 14 && bar % 2)) {
    const n = s === 11 ? root + 7 : root;
    tone(midi(n), step * (s === 0 ? 3 : 2), 0.32, 'sawtooth', t0, null, { ...M, lp: 380, lpTo: 140 });
  }
  // pad (minor chord) once per bar
  if (s === 0) {
    [12, 15, 19].forEach((iv) => tone(midi(root + iv), step * 15, 0.035, 'triangle', t0, null, { ...M, att: step * 4, lp: 1400, wet: 0.3 }));
  }
  // sparse stab melody from the minor pentatonic
  if (song.lead && I > 0.5 && (s === 6 || s === 9 || s === 13) && Math.random() < 0.45) {
    const pent = [0, 3, 5, 7, 10, 12];
    const n = root + 24 + pent[Math.floor(Math.random() * pent.length)];
    tone(midi(n), step * 1.6, 0.05, 'square', t0 + swing, null, { ...M, lp: 1800, lpTo: 600, wet: 0.25 });
  }
}

const NUM = ['eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
// loud announcer call when the count is over
// ring announcer lines ("Ladies and gentlemen", "In the red corner", "And the new world champion" …)
export function annCall(k, gain = 1.4) {
  if (!ctx || !audio.on || !audio.voice || !has(k)) return 0;
  const T = scene.tier;
  play(k, { gain, wet: T === 'stadium' ? 0.5 : T === 'arena' ? 0.42 : 0.3 });
  return BUF[k].buf.duration;
}
export function knockoutCall() {
  if (!ctx || !audio.on || !audio.voice || !has('rec_ko')) return;
  const T = scene.tier;
  play('rec_ko', { gain: 1.6, t0: 0.15, wet: T === 'stadium' ? 0.5 : T === 'arena' ? 0.42 : T === 'street' ? 0.12 : 0.28 });
}
// big venues: the ring announcer calls every round ("Round three … Fight!")
export function roundCall(n, last) {
  if (!ctx || !audio.on || !audio.voice) return;
  const T = scene.tier;
  if (T !== 'arena' && T !== 'stadium') return;
  const wet = T === 'stadium' ? 0.5 : 0.42;
  const seq = last && n > 1 ? ['an_final'] : n <= 5 ? ['an_r' + n] : n <= 10 ? ['an_round', 'cnt_' + n] : ['an_round'];
  seq.push('an_fight');
  let t = 0.05;
  for (const k of seq) {
    if (!has(k)) continue;
    const B = BUF[k];
    play(k, { gain: 1.35, t0: t, wet });
    t += Math.max(0.35, B.buf.duration - B.off) + (k === 'an_round' ? 0.02 : 0.22);
  }
}
export function say(n) {
  if (!audio.on || !audio.voice) return;
  // the count: recorded male announcer voice, with the room's echo (stadium = lots, gym = little)
  if (typeof n === 'number' && ctx && has('cnt_' + n)) {
    const T = scene.tier;
    play('cnt_' + n, { gain: 1.25, wet: T === 'stadium' ? 0.55 : T === 'arena' ? 0.45 : T === 'hall' ? 0.35 : 0.2, rate: 0.97 });
    return;
  }
  try {
    const u = new SpeechSynthesisUtterance(typeof n === 'number' ? NUM[n - 1] : n);
    u.lang = 'de-DE';
    u.rate = 1.15;
    u.pitch = 0.8;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
export function vibrate(ms) {
  if (!audio.vib) return;
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch (e) {}
}

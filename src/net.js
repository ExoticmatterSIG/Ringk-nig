// Online 1-gegen-1: lobby code, peer-to-peer connection and rollback netcode.
// Both machines run the same deterministic fight (fight.js). Every frame each side sends its inputs;
// the remote input that hasn't arrived yet is predicted ("keeps doing the same"), and when the real one
// differs, the fight is rewound to that frame and re-simulated. Fighter A = host, B = guest.
import { Peer } from 'peerjs';
import { INSTR, hashSnap } from './fight.js';

export const NET_VERSION = 3;
const PREFIX = 'ringkoenig-v' + NET_VERSION + '-';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

// ---------------------------------------------------------------- transports
// A transport is { send(obj), onmsg: fn, onclose: fn, close() }.
function wrapConn(conn, peer) {
  const T = { onmsg: null, onclose: null, open: true };
  conn.on('data', (d) => T.onmsg && T.onmsg(d));
  const closed = () => {
    if (!T.open) return;
    T.open = false;
    T.onclose && T.onclose();
  };
  conn.on('close', closed);
  conn.on('error', closed);
  peer.on('disconnected', () => {
    // signalling lost does not kill an open data channel; try to reconnect quietly
    try { peer.reconnect(); } catch (e) {}
  });
  T.send = (o) => {
    if (T.open && conn.open) conn.send(o);
  };
  T.close = () => {
    T.open = false;
    try { conn.close(); } catch (e) {}
    try { peer.destroy(); } catch (e) {}
  };
  return T;
}

// Test transport: two tabs of the same browser talk over a BroadcastChannel, with fake lag / jitter / loss.
// Enabled with ?nettest in the URL, e.g. ?nettest&lag=80&jitter=30&loss=0.05
function localTransport(code, role, onReady, onError) {
  const q = new URLSearchParams(location.search);
  const lag = +(q.get('lag') || 0), jitter = +(q.get('jitter') || 0), loss = +(q.get('loss') || 0);
  const ch = new BroadcastChannel('rk-' + code);
  const me = role + Math.random().toString(36).slice(2, 7);
  const T = { onmsg: null, onclose: null, open: true };
  let other = null;
  ch.onmessage = (ev) => {
    const m = ev.data;
    if (m.to && m.to !== me) return;
    if (m.from === me) return;
    if (m.sys === 'hello' && role === 'host' && !other) {
      other = m.from;
      ch.postMessage({ sys: 'ok', from: me, to: other });
      onReady(T);
    } else if (m.sys === 'ok' && role === 'guest' && !other) {
      other = m.from;
      onReady(T);
    } else if (m.sys === 'bye') {
      T.open = false;
      T.onclose && T.onclose();
    } else if (m.d && other === m.from) T.onmsg && T.onmsg(m.d);
  };
  T.send = (d) => {
    if (!T.open || !other) return;
    if (loss && Math.random() < loss) return;
    const delay = lag / 2 + Math.random() * jitter;
    setTimeout(() => ch.postMessage({ from: me, to: other, d }), delay);
  };
  T.close = () => {
    if (T.open) ch.postMessage({ sys: 'bye', from: me, to: other });
    T.open = false;
    setTimeout(() => ch.close(), 50);
  };
  if (role === 'guest') {
    let tries = 0;
    const iv = setInterval(() => {
      if (other || !T.open) return clearInterval(iv);
      if (++tries > 40) {
        clearInterval(iv);
        onError('Keine Lobby mit diesem Code gefunden.');
        return;
      }
      ch.postMessage({ sys: 'hello', from: me });
    }, 250);
  }
  return { cancel: () => T.close() };
}

const PEER_ERR = {
  'unavailable-id': 'Dieser Code ist gerade belegt – bitte neu erstellen.',
  'peer-unavailable': 'Keine Lobby mit diesem Code gefunden.',
  network: 'Keine Verbindung zum Vermittlungsserver.',
  'server-error': 'Vermittlungsserver nicht erreichbar.',
  'socket-error': 'Vermittlungsserver nicht erreichbar.',
  'browser-incompatible': 'Dieser Browser unterstützt keine Direktverbindung (WebRTC).',
};
const errText = (e) => PEER_ERR[e && e.type] || 'Verbindung fehlgeschlagen.';

// host: open a lobby and wait for exactly one guest
export function hostLobby(code, onReady, onError) {
  if (new URLSearchParams(location.search).has('nettest')) return localTransport(code, 'host', onReady, onError);
  let done = false;
  const peer = new Peer(PREFIX + code, { debug: 0 });
  peer.on('connection', (conn) => {
    if (done) {
      conn.on('open', () => conn.close()); // max 2 players: the lobby is full
      return;
    }
    done = true;
    conn.on('open', () => onReady(wrapConn(conn, peer)));
  });
  peer.on('error', (e) => !done && onError(errText(e)));
  return { cancel: () => { try { peer.destroy(); } catch (e) {} } };
}
// guest: join a lobby by code
export function joinLobby(code, onReady, onError) {
  if (new URLSearchParams(location.search).has('nettest')) return localTransport(code, 'guest', onReady, onError);
  const peer = new Peer({ debug: 0 });
  let done = false;
  const to = setTimeout(() => !done && (onError('Keine Antwort von dieser Lobby.'), peer.destroy()), 15000);
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      done = true;
      clearTimeout(to);
      onReady(wrapConn(conn, peer));
    });
  });
  peer.on('error', (e) => {
    if (done) return;
    clearTimeout(to);
    onError(errText(e));
  });
  return { cancel: () => { clearTimeout(to); try { peer.destroy(); } catch (e) {} } };
}

// ---------------------------------------------------------------- input encoding
const PUNCHES = [null, 'jab', 'cross', 'hook', 'upper'];
const INSTRS = Object.keys(INSTR);
export function enc(i) {
  if (!i) return '0,0,0,0,0';
  const mx = Math.round(Math.max(-1, Math.min(1, i.mx || 0)) * 10);
  const bits = (i.down ? 1 : 0) | (i.block ? 2 : 0) | (i.dodge ? 4 : 0) | (i.clinch ? 8 : 0) | (i.towel ? 16 : 0);
  return `${mx},${bits},${Math.max(0, PUNCHES.indexOf(i.punch || null))},${Math.min(9, i.mash || 0)},${Math.max(0, INSTRS.indexOf(i.instr || 'none'))}`;
}
export function dec(s) {
  const [mx, bits, p, mash, ins] = s.split(',').map(Number);
  return { mx: mx / 10, down: !!(bits & 1), block: !!(bits & 2), dodge: !!(bits & 4), clinch: !!(bits & 8), towel: !!(bits & 16), punch: PUNCHES[p] || null, mash, instr: INSTRS[ins] || 'none' };
}
// prediction: the other player keeps holding what he held, but presses nothing new
function held(s) {
  const [mx, bits, , , ins] = s.split(',').map(Number);
  return `${mx},${bits & 3},0,0,${ins}`;
}
const NEUTRAL = '0,0,0,0,0';

// ---------------------------------------------------------------- rollback session
const DT = 1 / 60;
export class Rollback {
  constructor(fight, me, tr, opts = {}) {
    this.F = fight;
    this.me = me;
    this.tr = tr;
    this.delay = opts.delay ?? 2; // frames of input delay: fewer rollbacks, barely noticeable
    this.maxRoll = opts.maxRoll ?? 12; // never predict further than this (200 ms)
    this.frame = 0; // next frame to simulate
    this.loc = [];
    this.rem = [];
    this.pred = [];
    this.remMax = -1; // all remote inputs up to here are known
    this.remAck = -1; // remote has our inputs up to here
    this.remCur = 0; // remote's current frame (last we heard)
    this.remAdv = 0;
    this.snaps = new Map();
    this.emitted = new Map();
    this.rollFrom = null;
    this.out = []; // events for the view
    this.stallT = 0;
    this.waitTick = 0;
    this.rolls = 0;
    this.myHash = new Map();
    this.remHash = new Map();
    this.syncs = 0;
    this.hashNext = 60;
    this.lastSeen = performance.now();
    this.closed = false;
    tr.onmsg = (m) => this.msg(m);
  }
  side(x) {
    return x === this.F.a ? 'a' : x === this.F.b ? 'b' : '';
  }
  msg(m) {
    this.lastSeen = performance.now();
    if (m.t === 'i') {
      for (let k = 0; k < m.d.length; k++) {
        const f = m.f + k;
        if (f <= this.remMax || this.rem[f] != null) continue;
        this.rem[f] = m.d[k];
      }
      while (this.rem[this.remMax + 1] != null) {
        const f = ++this.remMax;
        if (f < this.frame && this.pred[f] !== this.rem[f]) this.rollFrom = this.rollFrom == null ? f : Math.min(this.rollFrom, f);
      }
      this.remAck = Math.max(this.remAck, m.ack);
      this.remCur = Math.max(this.remCur, m.cur);
      this.remAdv = m.adv;
    } else if (m.t === 'bye') {
      this.remoteLeft = true;
    } else if (m.t === 'h') {
      this.remHash.set(m.f, m.h);
      this.checkHash(m.f);
    } else if (m.t === 'sync' && this.me === 'b') {
      // the host's state wins: take it and replay our frames from there
      this.syncs++;
      this.snaps.set(m.f, m.s);
      if (m.f > this.frame) {
        this.F.restore(m.s);
        this.frame = m.f;
        this.rollFrom = null;
      } else this.rollFrom = this.rollFrom == null ? m.f : Math.min(this.rollFrom, m.f);
    }
  }
  inputFor(side, f) {
    if (side === this.me) return this.loc[f] || NEUTRAL;
    if (this.rem[f] != null) return this.rem[f];
    let k = Math.min(f - 1, this.remMax);
    const last = k >= 0 ? this.rem[k] : NEUTRAL;
    return (this.pred[f] = held(last || NEUTRAL));
  }
  simulate(f, replay) {
    const F = this.F;
    this.snaps.set(f, F.snapshot());
    const ia = this.inputFor('a', f), ib = this.inputFor('b', f);
    F.step(DT, dec(ia), dec(ib));
    // events: show each one once, even when a frame is simulated again after a rollback
    let seen = this.emitted.get(f);
    if (!seen) this.emitted.set(f, (seen = new Set()));
    for (const e of F.events) {
      const key = `${e.type}|${this.side(e.att)}|${this.side(e.def)}|${this.side(e.f)}|${e.n ?? ''}|${e.kind ?? ''}|${(e.A && e.A.type) || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      this.out.push(e);
    }
    F.events.length = 0;
  }
  // checksums of frames both sides know for sure (state after frame f = snapshot before f + 1)
  hashes() {
    const lim = Math.min(this.remMax, this.frame - 1);
    while (this.hashNext <= lim) {
      const S = this.snaps.get(this.hashNext + 1);
      if (!S) {
        this.hashNext += 60;
        continue;
      }
      const f = this.hashNext, h = hashSnap(S);
      this.myHash.set(f, h);
      this.tr.send({ t: 'h', f, h });
      this.checkHash(f);
      this.hashNext += 60;
    }
  }
  checkHash(f) {
    const a = this.myHash.get(f), b = this.remHash.get(f);
    if (a == null || b == null) return;
    this.myHash.delete(f);
    this.remHash.delete(f);
    if (a === b) return;
    // drifted apart: the host sends its state of the newest frame both sides have confirmed
    if (this.me === 'a') {
      const cf = Math.min(this.remMax, this.frame - 1) + 1;
      const s = this.snaps.get(cf);
      if (s) {
        this.syncs++;
        this.tr.send({ t: 'sync', f: cf, s: JSON.parse(JSON.stringify(s)) });
      }
    }
  }
  // one 1/60 s tick: record our input, fix mispredictions, advance one frame
  tick(inp) {
    if (this.closed) return 'closed';
    const lf = this.frame + this.delay;
    if (this.loc[lf] == null) this.loc[lf] = enc(inp);
    else if (inp && (inp.punch || inp.dodge || inp.clinch || inp.mash || inp.towel)) {
      // a press during a stall: carry it to the next free frame instead of losing it
      let g = lf;
      while (this.loc[g] != null) g++;
      this.loc[g] = enc(inp);
    }
    this.send();
    if (this.rollFrom != null) {
      const from = this.rollFrom;
      this.rollFrom = null;
      const S = this.snaps.get(from);
      if (S) {
        this.F.restore(S);
        this.rolls++;
        for (let f = from; f < this.frame; f++) this.simulate(f, true);
      }
    }
    // too far ahead of what we know from the other side: wait for him
    if (this.frame - this.remMax > this.maxRoll) {
      this.stallT += DT;
      return 'stall';
    }
    // gentle time sync: whoever runs ahead skips a frame now and then
    const adv = this.frame - this.remCur, diff = (adv - this.remAdv) / 2;
    if (diff >= 1.5 && ++this.waitTick % 8 === 0) return 'wait';
    this.stallT = 0;
    this.simulate(this.frame, false);
    this.frame++;
    this.hashes();
    // forget what can no longer be rolled back to
    const keep = Math.min(this.remMax, this.frame - 1) - 2;
    for (const k of this.snaps.keys()) if (k < keep) this.snaps.delete(k);
    for (const k of this.emitted.keys()) if (k < keep - 30) this.emitted.delete(k);
    return 'ok';
  }
  send() {
    const from = Math.max(this.remAck + 1, this.frame + this.delay - 20, 0);
    const to = this.frame + this.delay;
    const d = [];
    for (let f = from; f <= to; f++) d.push(this.loc[f] || NEUTRAL);
    this.tr.send({ t: 'i', f: from, d, ack: this.remMax, cur: this.frame, adv: this.frame - this.remCur });
  }
  takeEvents() {
    const o = this.out;
    this.out = [];
    return o;
  }
  get ping() {
    return Math.max(0, (this.frame - this.remMax) * 16.7);
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    try { this.tr.send({ t: 'bye' }); } catch (e) {}
    setTimeout(() => this.tr.close(), 100);
  }
}

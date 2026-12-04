// Career state + weekly simulation. No DOM in here.
import { clamp, rand, randi, pick, chance, eur, eurK, wpick } from './util.js';
import {
  STATS, STYLES, WEIGHTS, FIRST, LAST, NICKS, COUNTRIES, SKINS, HAIRS, HAIRCOLS, KITCOLS, ORGS,
  PERK_TREE, MANAGERS, TRAINERS, CUTMEN, PROMOTERS, SPONSORS, TRAINING, PROMOS, STREET_LOCS, STREET_TYPES, AMATEUR_TITLES, INJURIES, DIETS, GYMS, LUXURY, INVEST, ASSETS, GANGS, STYLE_SIGS, SIGS, STANCES, sigName, JOBS, CONTRACTS, OUTLETS, LEGENDS, BRO_NAMES,
} from './data.js';

export let S = null;
export const SAVE_KEY = 'ringkoenig_save_v1';
export function setS(s) {
  S = s;
  migrate();
}
// older saves: add housing and loans
// repair numbers that went NaN in older versions (new ranked fighters had no form value)
function sanitize() {
  const ok = (v) => typeof v === 'number' && isFinite(v);
  const P = S.pool || [];
  const good = P.filter((p) => ok(p.rating)).map((p) => p.rating).sort((a, b) => a - b);
  const med = good.length ? good[Math.floor(good.length / 2)] : 1300;
  P.forEach((p, i) => {
    if (!ok(p.rating)) p.rating = Math.round(med + (P.length / 2 - i) * 8);
    for (const k of ['form', 'inj', 'w', 'l', 'ko']) if (!ok(p[k])) p[k] = 0;
  });
  P.sort((a, b) => b.rating - a.rating);
  if (!ok(S.rating)) S.rating = Math.round(1000 + (S.rec.w || 0) * 40 - (S.rec.l || 0) * 25);
  if (!ok(S.fame)) S.fame = clamp(2 + (S.rec.w || 0) * 1.6 + (S.am ? S.am.w * 0.3 : 0), 0, 60);
  if (!ok(S.hype)) S.hype = 0;
  if (!ok(S.money)) S.money = 0;
  if (!ok(S.earnings)) S.earnings = 0;
  if (!ok(S.rep)) S.rep = 0;
  const fixOffer = (o) => {
    if (!o || !o.opp) return;
    if (!ok(o.opp.rating)) o.opp.rating = (P.find((p) => p.id === o.opp.id) || { rating: med }).rating;
    if (!ok(o.purse)) o.purse = S.amateur ? 100 : purseFor(o.opp, o.rounds, o.kind, o.short);
    if (!ok(o.ppv)) o.ppv = 0;
  };
  (S.offers || []).forEach(fixOffer);
  if (!S.flags) S.flags = {};
  if (!S.flags.purse2 && S.pool && S.pool.length && !S.amateur) {
    S.flags.purse2 = true;
    for (const o of S.offers || []) if (o.opp && o.venue) {
      o.purse = purseFor(o.opp, o.rounds, o.kind, o.short, o.venue);
      o.ppv = ppvFor(o.kind, o.opp);
    }
  }
  fixOffer(S.next);
  for (const h of S.history || []) if (h.net !== undefined && !ok(h.net)) h.net = 0;
}
// test build: the name "Matteo Seidel" gives maxed stats, maximum fame and wins every simulated fight
export const isGodName = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'matteo seidel';
export const isGod = () => !!(S && S.flags && S.flags.god);
function godTick() {
  if (!isGod()) return;
  for (const [k] of STATS) {
    S.boxer.stats[k] = 99;
    S.boxer.pot[k] = 99;
  }
  S.fame = 100;
}
function migrate() {
  if (!S) return;
  sanitize();
  if (S.boxer && isGodName(S.boxer.name)) (S.flags || (S.flags = {})).god = true;
  godTick();
  if (!S.bro) S.bro = pick(BRO_NAMES);
  for (const sp of S.sponsors || []) if (sp.since == null) sp.since = S.week;
  if (!S.feed) S.feed = [];
  if (!S.rv) S.rv = {};
  if (S.pool && S.pool.length) {
    worldMigrate();
    ensureBrother();
    // old saves made every loss a rival: keep only the two most recent feuds
    if (!S.flags.rivalCap) {
      S.flags.rivalCap = true;
      const norm = S.rivals.filter((id) => !byId(S.pool, id)?.bro);
      const keep = new Set(norm.slice(-2));
      S.rivals = S.rivals.filter((id) => byId(S.pool, id)?.bro || keep.has(id));
    }
  }
  if (!S.boxer.stance) S.boxer.stance = 'orth';
  if (!S.boxer.sig) S.boxer.sig = [STYLE_SIGS[S.boxer.style][0]];
  if (!S.home) S.home = S.boxer.age < 21 ? 'eltern' : 'wg';
  if (!S.loans) S.loans = [];
  if (!S.diet) S.diet = 'hold';
  if (!S.gym) S.gym = 'verein';
  if (S.boxer.brainPerm == null) S.boxer.brainPerm = S.boxer.brain * 0.5;
  if (!S.boxer.trainLog) S.boxer.trainLog = [];
  clampWeight();
  if (!S.items) S.items = [];
  if (!S.inv) S.inv = {};
  if (!S.assets) S.assets = [];
  if (!S.gangs) S.gangs = {};
  if (!S.gangOffers) S.gangOffers = [];
  if (S.gangHeat == null) S.gangHeat = 0;
  if (S.nextShow == null) S.nextShow = S.week + randi(26, 70);
}
export function save() {
  if (S) syncEvent();
  try {
    if (S) localStorage.setItem(SAVE_KEY, JSON.stringify(S));
  } catch (e) {}
}
export function loadSave() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
}
export function wipeSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
}

let uidN = 1;
const uid = () => 'f' + Date.now().toString(36) + (uidN++).toString(36);
export const byId = (arr, id) => arr.find((x) => x.id === id);
export const mgr = () => byId(MANAGERS, S.team.manager) || MANAGERS[0];
export const trainer = () => (S.team.trainer === 'none' ? NOTRAINER : byId(TRAINERS, S.team.trainer) || TRAINERS[0]);
export const cutman = () => byId(CUTMEN, S.team.cutman) || CUTMEN[0];
export const promoter = () => (S.team.promoter ? byId(PROMOTERS, S.team.promoter.id) : null);
export const dateLabel = (w = S.week) => `KW ${(w % 52) + 1} · ${2027 + Math.floor(w / 52)}`;
export const age = () => Math.floor(S.boxer.age);
export const proFights = () => S.rec.w + S.rec.l + S.rec.d;
export const recStr = (r = S.rec) => `${r.w}-${r.l}${r.d ? '-' + r.d : ''}`;

function log(t, kind = '') {
  S.log.unshift({ w: S.week, t, k: kind });
  if (S.log.length > 60) S.log.length = 60;
}
export { log as addLog };

// =====================================================================
// Messenger: events, sponsors, promoters and family write to you instead of pop-ups
// =====================================================================
function chat() {
  return S.chat || (S.chat = { th: {}, order: [], unread: {}, fresh: [] });
}
const hashStr = (t) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
const AV = ['#ff9f0a', '#30d158', '#0a84ff', '#bf5af2', '#ff375f', '#64d2ff', '#ffd60a', '#ac8e68'];
// prologue: the brother starts the career as a world champion
export function giveBrotherBelt() {
  const b = brother();
  if (!b) return null;
  let org = ORGS.find((o) => S.belts[o.id] === b.id);
  if (!org) {
    org = pick(ORGS);
    S.belts[org.id] = b.id;
    b.rating = Math.max(b.rating, S.pool[2].rating + 2);
    S.pool.sort((a, c) => c.rating - a.rating);
    S.story.obj = { ...b };
  }
  save();
  return org;
}
export function contact(k) {
  const [t, id] = k.split(':');
  const first = (n) => (n || '').split(' ')[0];
  let c;
  switch (t) {
    case 'coach': c = { n: trainer().n, sub: 'Trainer' }; break;
    case 'gang': { const g = GANGS.find((x) => x.id === id); c = { n: g ? g.n : 'Unbekannt', sub: S.gangM && S.gangM.id === id ? 'Deine Gang' : 'Milieu' }; break; }
    case 'gymboss': { const g = byId(GYMS, S.gymLeft || S.gym) || GYMS[0]; c = { n: g.n, sub: 'Gym-Leitung' }; break; }
    case 'excoach': { const x = byId(TRAINERS, id); c = { n: x ? x.n : 'Ex-Trainer', sub: 'Ehemaliger Trainer' }; break; }
    case 'manager': c = { n: mgr().n, sub: 'Manager' }; break;
    case 'mama': c = { n: 'Mama', sub: 'Familie' }; break;
    case 'papa': c = { n: 'Papa', sub: 'Familie' }; break;
    case 'bro': c = { n: 'Bro', sub: S.bro || 'Bester Kumpel' }; break;
    case 'bruder': c = { n: first(S.story?.obj?.name) || 'Bruder', sub: 'Bruder' }; break;
    case 'sp': { const x = byId(SPONSORS, id) || EGG_SP[id]; c = { n: x ? x.n : 'Sponsor', sub: x ? x.c : 'Sponsor' }; break; }
    case 'pr': { const x = byId(PROMOTERS, id); c = { n: x ? x.n : 'Promoter', sub: 'Promoter' }; break; }
    case 'rv': { const x = byId(S.pool, id); c = { n: x ? x.name : 'Rivale', sub: 'Rivale' }; break; }
    case 'partner': c = { n: S.flags.partner || 'Lea', sub: '❤️' }; break;
    case 'doc': c = { n: 'Dr. Albers', sub: 'Ringarzt' }; break;
    case 'tax': c = { n: 'Steuerkanzlei Pohl', sub: 'Steuerberater' }; break;
    case 'lawyer': c = { n: 'RA Dr. Weiß', sub: 'Anwalt' }; break;
    case 'school': c = { n: 'Gesamtschule Nord', sub: 'Frau Becker' }; break;
    case 'graf': c = { n: 'Der Graf', sub: 'Unterdrückte Nummer' }; break;
    case 'bank': c = { n: 'Stadtsparkasse', sub: 'Kundenservice' }; break;
    case 'cousin': c = { n: 'Cousin Ilyas', sub: 'Familie' }; break;
    case 'old': c = { n: 'Sascha', sub: 'Alter Freund' }; break;
    case 'nada': c = { n: 'NADA Kontrolle', sub: 'Anti-Doping' }; break;
    case 'press': c = { n: 'Redaktion Sport-Echo', sub: 'Presse' }; break;
    case 'gym': c = { n: 'Boxclub Eintracht', sub: 'Gruppe · 14 Mitglieder' }; break;
    default: c = { n: 'Unbekannte Nummer', sub: '+49 1 5 …' };
  }
  c.ini = c.n.replace(/[„“"]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  c.col = AV[Math.abs(hashStr(k)) % AV.length];
  return c;
}
export function postMsg(key, text, o = {}) {
  const c = chat();
  const th = c.th[key] || (c.th[key] = []);
  th.push({ t: text, w: S.week, me: !!o.me, sys: !!o.sys, ev: o.ev || null });
  if (th.length > 80) th.splice(0, th.length - 80);
  c.order = [key, ...c.order.filter((k) => k !== key)];
  if (!o.me && !o.sys) {
    c.unread[key] = (c.unread[key] || 0) + 1;
    if (!o.quiet) c.fresh.push({ key, t: text });
  }
}
export function takeFresh() {
  const c = chat();
  const f = c.fresh;
  c.fresh = [];
  return f;
}
export function chatData() {
  return chat();
}
export function readThread(key) {
  chat().unread[key] = 0;
  save();
}
export const isDealKey = (k) => /^(sp|pr):/.test(k);
export function unreadDeals() {
  const u = chat().unread;
  return Object.keys(u).filter(isDealKey).reduce((a, k) => a + (u[k] || 0), 0);
}
// sponsor and promoter mail, newest first
export function dealMail(n = 12) {
  const c = chat(), out = [];
  for (const k of Object.keys(c.th).filter(isDealKey)) for (const m of c.th[k]) if (!m.me && !m.sys) out.push({ k, ...m });
  return out.sort((a, b) => b.w - a.w).slice(0, n);
}
export function readDeals() {
  const u = chat().unread;
  for (const k of Object.keys(u)) if (isDealKey(k)) u[k] = 0;
  save();
}
export function unreadMsgs() {
  const u = chat().unread;
  return Object.keys(u).filter((k) => !isDealKey(k)).reduce((a, k) => a + (u[k] || 0), 0);
}
// a pending decision lives in S.event; it is posted once into the sender's chat
const STORY_FROM = { bro1: 'mama', bro2: 'bro', bro3: 'papa', bro4: 'manager', bro5: 'bruder', grafdemand: 'graf', debt: 'bank', move: 'mama' };
const STORY_DEF = { debt: -1, move: 0, grafdemand: 1 };
function syncEvent() {
  const ev = S.event;
  if (!ev || ev.posted) return;
  ev.posted = true;
  ev.w = S.week;
  ev.th = ev.from || STORY_FROM[ev.id] || 'unknown';
  if (ev.def == null && STORY_DEF[ev.id] != null) ev.def = STORY_DEF[ev.id] < 0 ? ev.o.length - 1 : STORY_DEF[ev.id];
  postMsg(ev.th, ev.msg || ev.t, { ev: ev.id });
}
function queueEvent(ev) {
  if (!S.event) S.event = ev;
  else (S.evQueue || (S.evQueue = [])).push(ev);
}
// unanswered messages expire: some decide themselves (illness, taxes), the rest just pass
function expireEvent() {
  const ev = S.event;
  if (!ev || !ev.posted) return;
  // contract offers (sponsors, promoters, scouts) stay on the table for up to 10 weeks
  const limit = ev.crit ? 2 : /^(sponsor|promoter|scoutSp|scoutPr)$/.test(ev.id) ? 10 : 3;
  if (S.week - ev.w < limit) return;
  if (ev.def != null) {
    const msg = resolveEvent(ev.def, true);
    if (msg) postMsg(ev.th, msg, { sys: true });
  } else {
    S.event = null;
    postMsg(ev.th, 'Keine Antwort – hat sich erledigt.', { sys: true });
    relEvent(ev, -1, true);
    if (S.evQueue && S.evQueue.length) S.event = S.evQueue.shift();
  }
}
// chat versions of the random events: [from, message, default answer if ignored]
const EVMSG = {
  doping: ['unknown', () => 'Hey, Rocco hier, aus dem Studio 💪 Hab „Vitamine“ für dich. Nicht nachweisbar, 12 Wochen Kur, 2.000 €. Bock?'],
  flu: ['coach', 'Du klingst furchtbar. Grippe geht rum, das halbe Gym hustet. Was machst du?', 0],
  fanmarket: ['mama', 'Der kleine Paul von nebenan hat dich im Supermarkt erkannt 😍 Er will unbedingt ein Autogramm auf seine Brotdose!'],
  gymrival: ['bro', () => `Ey ${firstName()}, der Neue im Gym labert vor allen, dass er dich wegboxt 😂 Harte Runden morgen?`],
  docu: ['manager', 'Ein Streamingdienst will eine Doku über dich drehen. Kamera auch im Trainingslager. Machen wir das?'],
  cardealer: ['manager', 'Autohaus Velten will dich für einen Werbespot im Lokalfernsehen. Interesse?'],
  love: ['partner', () => 'Hey 🙂 Das gestern war echt schön. Sehen wir uns heute wieder? Ich weiß, du hast eigentlich Training …'],
  breakup: ['partner', 'Du bist nie da. Und wenn, dann denkst du an den nächsten Kampf. Ich kann so nicht mehr.', 0],
  nutri: ['coach', 'Ich kenne eine richtig gute Ernährungsberaterin. Individueller Plan, 800 €. Würde dir helfen.'],
  bookie: ['unknown', 'Freund von einem Freund. 3.000 € bar, nur ein paar Infos über deine Form vor dem nächsten Kampf. Bleibt unter uns.'],
  school: ['school', 'Guten Tag, hier Frau Becker von der Gesamtschule Nord. Wir machen einen Projekttag gegen Gewalt – hätten Sie Zeit, vorbeizukommen?'],
  game: ['manager', 'Ein Spieleentwickler will dich als spielbaren Boxer in sein nächstes Game packen 🎮'],
  taxes: ['tax', 'Leider schlechte Nachrichten: Das Finanzamt fordert eine Nachzahlung für die letzten Jahre. Ich habe mich verrechnet. Es tut mir leid.', 0],
  blunder: ['manager', 'Gleich ist Live-Interview nach dem Training. Der Moderator wird dich auf die letzte Niederlage ansprechen. Wie reagierst du?'],
  camp: ['coach', 'Einladung nach Kuba 🇨🇺 Zwei Wochen mit Olympiatrainern. Flug und Unterkunft 2.500 €. Bist du dabei?'],
  cousin: ['cousin', 'Cuz!! Lass mich in dein Team, ich mach alles 🙏 300 € die Woche reichen mir.'],
  hater: ['bro', 'Hast du das Video von diesem Youtuber gesehen?? Der zerlegt deine Technik, 2 Mio. Aufrufe 😤'],
  champspar: ['manager', 'Ein amtierender Weltmeister will dich als Sparringspartner in seinem Camp. Riesenchance!'],
  casino: ['bro', 'Heute Abend Casino mit den Jungs? Nur bisschen Spaß 🎰'],
  random_test: ['nada', 'Unangekündigte Dopingkontrolle. Wir stehen vor Ihrer Tür.', 0],
  friend: ['old', 'Ich steck richtig in der Scheiße. Brauch 1.500 €. Du kriegst es zurück, ich schwör.'],
  talk: ['manager', 'Eine Late-Night-Talkshow will dich am Freitag als Gast. Machen?'],
  legend: ['bro', () => `Ey ${firstName()}!! ${S.legendNow} ist im Gym, komm vorbei!! 🥊 Er bietet dir eine Sparringswoche an.`],
  rival: ['bro', () => `Hast du gesehen, was ${byId(S.pool, S.rivals[0])?.name || 'dein Rivale'} über dich postet? 🤬`],
  news: ['mama', 'Du bist in der Zeitung!! Der Stadtanzeiger hat eine ganze Reportage über dich gebracht 🥹'],
  gym: ['coach', 'Eigenes Equipment – Ring, Säcke, Kraftraum – für 3.500 €. Würde sich lohnen, ehrlich.'],
  family: ['mama', 'Am Wochenende ist Familienfeier. Kommst du? Tante Ilse fragt schon nach dir.'],
  police: ['lawyer', 'Die Polizei ermittelt wegen der Straßenkämpfe gegen Sie. Ich kann Sie vertreten – 4.000 €.'],
  dinner: ['mama', () => `Sonntag Essen bei uns? Papa macht Rouladen 🍖 Und bring Hunger mit, ${firstName()}!`],
  brohang: ['bro', 'Heute Abend zocken bei mir? Pizza ist schon bestellt 🍕🎮'],
  date: ['partner', 'Heute Abend Kino? Du hast es versprochen 🍿'],
  coachx: ['coach', 'Bleib heute nach dem Training noch. Wir gehen deinen letzten Kampf Bild für Bild durch. Zwei Stunden.'],
  brain: ['doc', 'Ich muss offen mit Ihnen sein: Ihre neurologischen Werte werden schlechter. Jeder weitere Kopftreffer erhöht das Risiko für dauerhafte Hirnschäden (CTE). Bitte nehmen Sie das ernst.'],
  scam: ['unknown', () => `Guten Tag, Brandt hier, Vermögensberatung. Garantiert 20 % im Jahr, kein Risiko – meine anderen Sportler-Kunden sind begeistert 📈 Ich bräuchte ${eur(Math.round(S.money * 0.4 / 1000) * 1000)} von Ihnen.`],
};
const firstName = () => S.boxer.name.split(' ')[0];

// ---------- sponsors: quests, performance and inactivity ----------
const QUESTS = {
  win: { t: 'Gewinne deinen nächsten Kampf', mul: 4, fight: true },
  ko: { t: 'Gewinne deinen nächsten Kampf vorzeitig', mul: 8, fight: true },
  promo: { t: 'Mach in den nächsten 4 Wochen 2 Promo-Aktionen', mul: 2, need: 2, wk: 4 },
  clip: { t: 'Poste in den nächsten 3 Wochen einen Social-Media-Clip', mul: 1.5, need: 1, wk: 3, only: 'social' },
  active: { t: 'Steig in den nächsten 10 Wochen in den Ring', mul: 3, wk: 10, fight: true, any: true },
};
function spName(s) {
  return byId(SPONSORS, s.id)?.n || 'Sponsor';
}
function dropSponsor(s, why) {
  S.sponsors = S.sponsors.filter((x) => x !== s);
  postMsg('sp:' + s.id, why);
  log(`${spName(s)} beendet den Sponsorvertrag.`, 'bad');
}
function sponsorQuestWeek() {
  for (const s of S.sponsors.slice()) {
    const q = s.quest;
    if (!q) {
      if (S.week - (s.qLast ?? s.since ?? 0) >= 5 && chance(0.2)) {
        const types = Object.keys(QUESTS).filter((k) => !QUESTS[k].fight || S.next || k === 'active');
        const k = pick(types), Q = QUESTS[k];
        const bonus = Math.round((s.pay * Q.mul) / 50) * 50;
        s.quest = { k, n: 0, bonus, dl: Q.wk ? S.week + Q.wk : S.week + 14 };
        s.qLast = S.week;
        postMsg('sp:' + s.id, `Kleine Aktion für dich: ${Q.t}. Dafür gibt es ${eur(bonus)} extra. 🤝`);
      }
      continue;
    }
    if (S.week > q.dl) {
      const Q = QUESTS[q.k];
      s.quest = null;
      if (Q.fight && !Q.any) {
        postMsg('sp:' + s.id, 'Unsere Aktion ist ausgelaufen, ohne dass du geboxt hast. Schade.', { quiet: true });
        continue;
      }
      questFail(s, Q);
    }
  }
}
function questFail(s, Q) {
  s.strikes = (s.strikes || 0) + 1;
  if (s.strikes >= 2) dropSponsor(s, `Wir hatten Abmachungen, und zweimal hat es nicht geklappt. Wir beenden die Zusammenarbeit.`);
  else postMsg('sp:' + s.id, `Das mit „${Q.t}“ hat leider nicht geklappt. Das nächste Mal muss es sitzen.`);
}
function questDone(s) {
  const q = s.quest;
  S.money += q.bonus;
  s.quest = null;
  s.strikes = Math.max(0, (s.strikes || 0) - 1);
  postMsg('sp:' + s.id, `Stark! Aktion erfüllt – ${eur(q.bonus)} sind unterwegs. 🔥`);
  log(`Sponsorbonus von ${spName(s)}: ${eur(q.bonus)}.`, 'good');
}
// brands on the ring cards: your own sponsors first, then local businesses that fit the evening
export function eveningSponsors() {
  const own = S.sponsors.map((x) => byId(SPONSORS, x.id)?.n).filter(Boolean);
  const pool = SPONSORS.filter((x) => x.fame <= S.fame + 20 && !S.sponsors.some((y) => y.id === x.id)).map((x) => x.n);
  const out = [...own];
  while (out.length < 3 && pool.length) out.push(pool.splice(randi(0, pool.length - 1), 1)[0]);
  return out;
}
export function questText(s) {
  const q = s.quest;
  if (!q) return '';
  const Q = QUESTS[q.k];
  return `${Q.t}${Q.need ? ` (${q.n}/${Q.need})` : ''} – Bonus ${eur(q.bonus)}${Q.wk ? `, bis ${dateLabel(q.dl).split(' · ')[0]}` : ''}`;
}
export function sponsorPromo(promoId) {
  for (const s of S.sponsors.slice()) {
    const q = s.quest;
    if (!q) continue;
    const Q = QUESTS[q.k];
    if (Q.need && (!Q.only || Q.only === promoId)) {
      q.n++;
      if (q.n >= Q.need) questDone(s);
    }
  }
}
function sponsorFight(win, stop) {
  S.lossStreak = win ? 0 : (S.lossStreak || 0) + 1;
  for (const s of S.sponsors.slice()) {
    const q = s.quest;
    if (q && QUESTS[q.k].fight) {
      const ok = q.k === 'active' || (q.k === 'win' && win) || (q.k === 'ko' && win && stop);
      if (ok) questDone(s);
      else {
        s.quest = null;
        questFail(s, QUESTS[q.k]);
        if (!S.sponsors.includes(s)) continue;
      }
    }
    // bad runs scare sponsors off
    if (!win && S.lossStreak >= 3) dropSponsor(s, `Drei Niederlagen in Folge – das passt nicht mehr zu unserer Marke. Wir steigen aus.`);
    else if (!win && S.lossStreak === 2) {
      if (chance(0.35)) dropSponsor(s, `Zwei Niederlagen hintereinander. Wir müssen leider die Reißleine ziehen.`);
      else postMsg('sp:' + s.id, 'Zwei Niederlagen am Stück … Wir glauben noch an dich. Aber der nächste muss sitzen.');
    }
  }
}

// ---------- show fights: YouTubers, TV and galas invite you (no record, no ranking, big attention) ----------
const SHOW_HOSTS = [
  { id: 'yt', n: 'Creator Clash', by: 'Streamer „LukasLive“', venue: 'Creator Clash Arena', sub: 'LIVE AUF YOUTUBE', opp: 'influencer', fame: 12, mult: 1.2, win: 5, loss: 9 },
  { id: 'tv', n: 'Promi-Boxen – Die große Fight Night', by: 'Kanal 7', venue: 'TV-Studio Ossendorf', sub: 'LIVE IM TV', opp: 'celeb', fame: 18, mult: 1, win: 4, loss: 8 },
  { id: 'gala', n: 'Charity-Gala „Fäuste für Kinder“', by: 'Stiftung Kinderlachen', venue: 'Grand Hotel – Ballsaal', sub: 'CHARITY', opp: 'legend', fame: 25, mult: 0.35, win: 5, loss: 2 },
  { id: 'stream', n: 'Flux Fight Night', by: 'Flux Streaming', venue: 'Flux Dome', sub: 'STREAMING LIVE', opp: 'prospect', fame: 32, mult: 1.5, win: 3, loss: 4 },
  { id: 'legend', n: 'Legenden-Nacht', by: 'Ringkönig TV', venue: 'Großarena', sub: 'EXHIBITION', opp: 'legend', fame: 45, mult: 1.3, win: 3, loss: 5 },
];
const SHOW_OPP = {
  influencer: [['Kevin Krause', 'KevKing'], ['Jonas Lehner', 'JoLe'], ['Dario Vukić', 'DarioDoesIt'], ['Timo Brandt', 'TimoTV'], ['Can Öztürk', 'CanCrush']],
  celeb: [['Ozan Fly', 'Rapper'], ['Jannik Brandt', 'Schauspieler'], ['Marco Stein', 'Ex-Fußballprofi'], ['Rico Lange', 'Reality-Star'], ['DJ Malik', 'DJ']],
  legend: [['Viktor Brandmeier', 'Der alte Löwe'], ['Henry „Hammer“ Cole', 'Ex-Weltmeister'], ['Mustafa Erdem', 'Der Professor'], ['Rocky Bauer', 'Ex-Europameister']],
};
function showOpp(h) {
  if (h.opp === 'prospect') {
    const o = genFighter(S.rating + rand(-60, 40), S.boxer.wc);
    o.journey = true;
    return o;
  }
  const [name, nick] = pick(SHOW_OPP[h.opp]);
  const lvl = h.opp === 'legend' ? 58 : h.opp === 'celeb' ? 26 : 31;
  const o = genFighter(S.rating, S.boxer.wc);
  Object.assign(o, { id: 'show' + uid(), name, nick, journey: true, w: h.opp === 'legend' ? randi(38, 55) : randi(1, 5), l: h.opp === 'legend' ? randi(3, 9) : randi(0, 3), d: 0, ko: h.opp === 'legend' ? randi(20, 35) : randi(0, 3), age: h.opp === 'legend' ? randi(40, 46) : randi(23, 33), rating: 900 });
  for (const k in o.stats) o.stats[k] = clamp(lvl + randi(-6, 6), 15, 90);
  if (h.opp === 'legend') {
    o.stats.spd = Math.max(20, o.stats.spd - 15);
    o.stats.sta = Math.max(20, o.stats.sta - 12);
    o.stats.iq = Math.min(90, o.stats.iq + 18);
  }
  return o;
}
function showWeek() {
  if (S.amateur || S.next || S.retired || injuryActive() > 0 || S.fame < 12) return;
  if (S.week - (S.lastShow ?? -99) < 14 || (S.event && S.event.id === 'showinv')) return;
  if (!chance(0.07 + S.fame / 700)) return;
  const L = SHOW_HOSTS.filter((h) => S.fame >= h.fame);
  if (!L.length) return;
  const h = pick(L.slice(-3));
  const opp = showOpp(h);
  const purse = Math.round(((3000 + S.fame * S.fame * 25) * h.mult) / 500) * 500;
  S.lastShow = S.week;
  queueEvent({
    id: 'showinv', host: h.id, opp, purse, weeks: randi(4, 6), rounds: h.opp === 'prospect' ? 6 : 4,
    from: S.team.manager !== 'none' ? 'manager' : 'unknown',
    msg: `Anfrage von ${h.by}: Sie wollen dich bei „${h.n}“ – ${h.opp === 'influencer' ? 'gegen den YouTuber' : h.opp === 'celeb' ? 'gegen' : h.opp === 'legend' ? 'gegen die Legende' : 'gegen'} ${opp.name}${h.opp === 'influencer' || h.opp === 'celeb' ? ` („${opp.nick}“)` : ''}. Gage ${eur(purse)}, ${h.opp === 'prospect' ? 6 : 4} Runden. Zählt nicht für Bilanz und Rangliste.`,
    t: `Showkampf-Einladung: ${h.n} (${h.by}) gegen ${opp.name}. Gage ${eur(purse)}. Zählt nicht für Bilanz und Rangliste – aber verlieren wäre eine Blamage. Andere offene Angebote verfallen.`,
    o: ['Zusagen', 'Absagen'],
  });
}
function resolveShow(ev, i) {
  if (i !== 0) return 'Du sagst ab. Ernsthafte Kämpfe gehen vor.';
  if (S.next) return 'Du hast schon einen Kampf angesetzt.';
  const h = SHOW_HOSTS.find((x) => x.id === ev.host);
  const o = {
    id: uid(), opp: ev.opp, kind: 'show', rounds: ev.rounds, purse: ev.purse, ppv: 0, weeks: ev.weeks, short: false, expires: S.week + 2,
    venue: { n: h.venue, crowd: 1, tier: 'arena', banner: 'SHOWKAMPF', sub: h.sub }, org: null, hype: 0, bonus: 0, oppBoost: 0, host: h.n, showFame: h.win, showLoss: h.loss,
  };
  S.offers.push(o);
  acceptOffer(o.id);
  return `Zugesagt: ${h.n} in ${ev.weeks} Wochen.`;
}

// ---------- asking a brand yourself: one request at a time, the answer comes next week ----------
export const ASK_FAME = (x) => Math.max(2, x.fame - 3);
export function spAskState(x) {
  if (S.sponsors.some((y) => y.id === x.id)) return { st: 'partner' };
  if (S.spReq && S.spReq.id === x.id) return { st: 'pending' };
  if (!spOpen(x)) return { st: 'locked', t: 'Nur über ' + x.mgr.map((m) => byId(MANAGERS, m).n).join(' oder ') };
  if (S.fame < ASK_FAME(x)) return { st: 'locked', t: `Ab ${ASK_FAME(x)} Bekanntheit` };
  const last = (S.spAsk || {})[x.id];
  if (last != null && S.week - last < 10) return { st: 'wait', t: `Wieder ab ${dateLabel(last + 10).split(' · ')[0]}` };
  if (S.spReq) return { st: 'busy', t: 'Erst die laufende Anfrage abwarten' };
  return { st: 'ask', p: spAskChance(x) };
}
export function spAskChance(x) {
  const recent = (S.history || []).slice(0, 3);
  const wins = recent.filter((h) => h.res === 'S').length;
  let p = 0.3 + (S.fame - x.fame) / 25 + wins * 0.08 - (S.lossStreak || 0) * 0.12 + ((mgr().spons || 1) - 1) * 0.5;
  if (S.next) p += 0.08;
  return clamp(p, 0.08, 0.92);
}
export function requestSponsor(id) {
  const x = byId(SPONSORS, id);
  if (!x || spAskState(x).st !== 'ask') return '';
  S.spReq = { id, w: S.week, p: spAskChance(x) };
  (S.spAsk || (S.spAsk = {}))[id] = S.week;
  postMsg('sp:' + id, `Danke für Ihre Anfrage! Wir prüfen das intern und melden uns nächste Woche.`, { quiet: true });
  chat().unread['sp:' + id] = 0;
  save();
  return `Anfrage an ${x.n} ist raus. Antwort kommt nächste Woche.`;
}
function spRequestWeek() {
  const r = S.spReq;
  if (!r || S.week <= r.w) return;
  S.spReq = null;
  const x = byId(SPONSORS, r.id);
  if (!x || S.sponsors.some((y) => y.id === x.id)) return;
  if (chance(r.p) || isGod()) {
    const pay = Math.round((x.pay * (mgr().spons || 1) * 0.9) / 10) * 10;
    queueEvent({ id: 'scoutSp', sp: x.id, pay, from: 'sp:' + x.id, msg: `Gute Nachrichten zu Ihrer Anfrage: ${x.n} ist dabei! Unser Angebot: ${eur(pay)} pro Woche für ${x.wk} Wochen${x.clause ? (x.clause === 'street' ? ' (Klausel: keine illegalen Kämpfe)' : ' (Klausel: Kündigung bei K.o.-Niederlage)') : ''}.`, t: '', o: ['Unterschreiben', 'Ablehnen'] });
  } else postMsg('sp:' + x.id, `Danke für Ihr Interesse. Im Moment passt es für uns leider nicht – versuchen Sie es gern in ein paar Monaten wieder.`);
}

// ---------- scouts: promoters or sponsors sometimes watch a fight ----------
function scoutRoll() {
  const nx = S.next;
  if (!nx || nx.scoutRolled || nx.weeks > 1) return;
  nx.scoutRolled = true;
  if (!chance(S.team.promoter || S.amateur ? 0.12 : 0.2)) return;
  const have = new Set(S.sponsors.map((x) => x.id));
  const prom = !S.amateur && !S.team.promoter ? PROMOTERS.filter((p) => p.fame <= S.fame + 15) : [];
  const spon = SPONSORS.filter((x) => !have.has(x.id) && x.fame <= S.fame + 12 && x.fame >= S.fame - 25 && spOpen(x));
  let sc = null;
  if (prom.length && (chance(0.5) || !spon.length)) sc = { kind: 'pr', id: prom[prom.length - 1].id };
  else if (spon.length) sc = { kind: 'sp', id: pick(spon.slice(-4)).id };
  if (!sc) return;
  nx.scout = sc;
  const nm = sc.kind === 'pr' ? byId(PROMOTERS, sc.id).n : byId(SPONSORS, sc.id).n;
  postMsg(S.amateur ? 'coach' : 'manager', `Kleiner Tipp: Beim Kampf sitzt jemand von ${nm} in der ersten Reihe. Zeig, was du kannst! 👀`);
}
export function scoutName(nx) {
  if (!nx || !nx.scout) return null;
  return nx.scout.kind === 'pr' ? byId(PROMOTERS, nx.scout.id)?.n : byId(SPONSORS, nx.scout.id)?.n;
}
function scoutVerdict(nx, win, stop, dominant) {
  const sc = nx.scout;
  if (!sc) return;
  const great = win && (stop || dominant), ok = win;
  const key = sc.kind + ':' + sc.id;
  if (great || (ok && chance(0.5))) {
    if (sc.kind === 'sp') {
      const x = byId(SPONSORS, sc.id);
      const pay = Math.round((x.pay * (mgr().spons || 1) * (great ? 1.15 : 1)) / 10) * 10;
      queueEvent({ id: 'scoutSp', sp: x.id, pay, from: key, msg: `Wir saßen beim Kampf am Ring – beeindruckend! ${x.n} möchte dich als Markenbotschafter: ${eur(pay)} pro Woche für ${x.wk} Wochen${x.clause ? (x.clause === 'street' ? ' (Klausel: keine illegalen Kämpfe)' : ' (Klausel: Kündigung bei K.o.-Niederlage)') : ''}.`, t: '', o: ['Unterschreiben', 'Ablehnen'] });
    } else {
      const x = byId(PROMOTERS, sc.id);
      queueEvent({ id: 'scoutPr', pr: x.id, from: key, msg: `Starker Auftritt. ${x.n} bietet dir einen Vertrag: ${x.fights} Kämpfe, Gagen ×${x.purse.toFixed(2)}, Handgeld ${eur(x.bonus)}.`, t: '', o: ['Unterschreiben', 'Ablehnen'] });
    }
  } else postMsg(key, win ? 'Danke für den Abend. Für eine Zusammenarbeit reicht es uns noch nicht – wir behalten dich im Auge.' : 'Danke für den Abend. Das hat uns diesmal leider nicht überzeugt.');
}
function resolveScout(ev, i) {
  if (i !== 0) return 'Vielleicht ein anderes Mal.';
  if (ev.id === 'scoutSp') {
    const x = byId(SPONSORS, ev.sp);
    if (S.sponsors.some((y) => y.id === x.id)) return '';
    S.sponsors.push({ id: x.id, pay: ev.pay, left: x.wk, since: S.week });
    log(`Sponsorvertrag mit ${x.n}.`, 'good');
    return 'Deal! Willkommen im Team. 🤝';
  }
  const x = byId(PROMOTERS, ev.pr);
  if (S.team.promoter) return 'Du hast schon einen Promoter.';
  S.team.promoter = { id: x.id, left: x.fights };
  S.money += x.bonus;
  log(`Promotervertrag bei ${x.n}.`, 'good');
  return `Willkommen bei ${x.n}! Handgeld ${eur(x.bonus)} ist überwiesen.`;
}

// newspapers: every headline gets an outlet that fits its tone
export function outletFor(entry) {
  const k = entry.k || '';
  const fit = OUTLETS.filter((o) => o.kinds.includes(k));
  const L = fit.length ? fit : OUTLETS;
  return L[Math.abs(hashStr(entry.t + entry.w)) % L.length];
}

export function randomLook(bare = false) {
  return {
    skin: randi(0, SKINS.length - 1),
    hair: pick(HAIRS)[0],
    hairCol: pick(HAIRCOLS.slice(0, 5)),
    shorts: pick(KITCOLS),
    trim: pick(KITCOLS),
    gloves: pick(KITCOLS),
    beard: chance(0.28),
    stache: chance(0.12),
    tat: chance(0.3),
    bare,
    pants: bare ? pick(['#2d3e5c', '#3b3b3b', '#4a3a2a', '#1f2a44', '#5a5f66']) : null,
  };
}

export function genFighter(rating, wc, opts = {}) {
  const style = opts.style || pick(Object.keys(STYLES));
  const W = WEIGHTS[wc];
  const lvl = clamp(25 + ((rating - 700) / 1300) * 65, 18, 94);
  const stats = {};
  for (const [k] of STATS) {
    const b = (STYLES[style].bonus[k] || 0) + (k === 'pow' ? W.pow : k === 'spd' ? W.spd : k === 'chin' ? W.chin : 0);
    stats[k] = clamp(Math.round(lvl + rand(-8, 8) + b), 8, 99);
  }
  const w = Math.max(0, Math.round((rating - 820) / 38 + rand(0, 8)));
  return {
    id: uid(),
    name: pick(FIRST) + ' ' + pick(LAST),
    nick: pick(NICKS),
    country: pick(COUNTRIES)[0],
    style,
    stats,
    look: randomLook(!!opts.bare),
    ...rollTraits(style, rating),
    form: 0, inj: 0,
    age: randi(21, 34),
    rating: Math.round(rating),
    w,
    l: randi(0, Math.max(1, Math.round(w / 5))),
    d: chance(0.3) ? 1 : 0,
    ko: Math.round(w * rand(0.3, 0.8)),
  };
}

// stance (about 1 in 6 is a southpaw) and one or two signature punches that fit the style
export function rollTraits(style, rating = 1200, rnd = Math.random) {
  const opts = (STYLE_SIGS[style] || STYLE_SIGS.allround).slice();
  const take = () => opts.splice(Math.floor(rnd() * opts.length), 1)[0];
  const sig = [take()];
  if (opts.length && rnd() < 0.15 + clamp((rating - 900) / 2500, 0, 0.35)) sig.push(take());
  return { stance: rnd() < 0.17 ? 'south' : 'orth', sig };
}
// older saves: give stored opponents stable traits derived from their id
export function traits(o) {
  if (!o.stance || !o.sig) {
    let h = 2166136261;
    for (const ch of String(o.id || o.name)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
    Object.assign(o, rollTraits(o.style, o.rating || 1200, rnd));
  }
  return o;
}
export function traitText(o) {
  traits(o);
  return { stance: STANCES[o.stance].n, stanceD: STANCES[o.stance].d, sig: o.sig.map((k) => sigName(k, o.stance)), sigD: o.sig.map((k) => SIGS[k].d) };
}

export const POOL_N = 100;
function genPool(wc) {
  const pool = [];
  for (let i = 0; i < POOL_N; i++) pool.push(genFighter(1880 - i * 8.9 + rand(-5, 5), wc));
  pool.sort((a, b) => b.rating - a.rating);
  return pool;
}

export function newCareer(o) {
  const amateur = o.start === 'amateur';
  const W = WEIGHTS[o.wc];
  const base = amateur ? 33 : 42;
  const stats = {}, pot = {};
  const potBase = amateur ? 90 : 84;
  for (const [k] of STATS) {
    const b = (STYLES[o.style].bonus[k] || 0) + (k === 'pow' ? W.pow : k === 'spd' ? W.spd : k === 'chin' ? W.chin : 0);
    stats[k] = clamp(base + b + (o.points[k] || 0), 10, 99);
    pot[k] = clamp(potBase + b + randi(-4, 4) + (o.points[k] || 0) * 0.3, 40, 99);
  }
  const pool = genPool(o.wc);
  const belts = {};
  const top = pool.slice(0, 6).sort(() => Math.random() - 0.5);
  ORGS.forEach((org, i) => (belts[org.id] = top[i].id));
  S = {
    v: 1,
    week: 0,
    boxer: {
      name: o.name, nick: o.nick, country: o.country, wc: o.wc, style: o.style, look: o.look,
      stance: o.stance || 'orth', sig: o.sig && o.sig.length ? o.sig : [STYLE_SIGS[o.style][0]],
      stats, pot, age: amateur ? 18 : 21, energy: 100, morale: 70, brain: 0, brainPerm: 0, trainLog: [], kgOver: 1.5,
      injuries: [], susp: 0, doping: 0, ban: 0,
    },
    money: amateur ? 800 : 2500,
    fame: amateur ? 0 : 3,
    hype: 0,
    rep: 0,
    heat: 0,
    amateur,
    am: { w: 0, l: 0, titles: [] },
    rec: { w: 0, l: 0, d: 0, ko: 0, kod: 0 },
    rating: 850,
    team: { manager: amateur ? 'none' : 'kalle', trainer: 'jupp', cutman: 'none', promoter: null },
    sponsors: [],
    home: amateur ? 'eltern' : 'wg',
    diet: 'hold',
    gym: 'verein',
    loans: [],
    offers: [],
    next: null,
    street: [],
    streetWeek: -9,
    pool,
    belts,
    lastDefense: {},
    defenses: 0,
    history: [],
    log: [],
    rivals: [],
    flags: {},
    side: false,
    event: null,
    retired: false,
    earnings: 0,
    peakRank: 99,
  };
  log(amateur ? `${o.name} meldet sich im Boxclub an. Der Traum beginnt.` : `${o.name} unterschreibt die Profilizenz.`, 'big');
  migrate();
  const fn = o.name.split(' ')[0];
  postMsg('bro', `Yo ${fn}! Endlich wieder im Gym 💪 Wenn was ist, schreib mir.`, { quiet: true });
  postMsg('coach', amateur ? 'Montag 7 Uhr in der Halle. Sei pünktlich.' : 'Profi jetzt, hm? Dann trainieren wir auch wie Profis. Montag 7 Uhr.', { quiet: true });
  genOffers();
  genStreet();
  save();
  return S;
}

// ---------- ranking ----------
export function myRank() {
  const r = 1 + S.pool.filter((p) => p.rating > S.rating).length;
  return r <= S.pool.length && S.rating > S.pool[S.pool.length - 1].rating ? r : null;
}
export function rankOf(p) {
  // offers survive a reload as copies, so look the fighter up by id
  let i = S.pool.indexOf(p);
  if (i < 0 && p && p.id) i = S.pool.findIndex((x) => x.id === p.id);
  if (i < 0) return null;
  return i + 1 + (S.rating > p.rating && !S.amateur ? 1 : 0);
}
export const myBelts = () => ORGS.filter((o) => S.belts[o.id] === 'ME');
export const holderOf = (orgId) => (S.belts[orgId] === 'ME' ? null : byId(S.pool, S.belts[orgId]));
export const beltsOf = (p) => ORGS.filter((o) => S.belts[o.id] === p.id);

// ---------- money ----------
// 1 for the world's best, 0 at the bottom of the list; the top places are worth the most
const rankValue = (r) => 1 - Math.sqrt(clamp((r - 1) / Math.max(1, S.pool.length - 1), 0, 1));
// how many people a fighter puts in seats / in front of screens (0..100)
export function myDraw() {
  const r = myRank();
  const rk = r ? rankValue(r) * 25 : 0;
  return clamp(S.fame * 0.6 + rk + Math.min(S.rec.w, 20) * 0.5 + myBelts().length * 8, 0, 100);
}
export function oppDraw(opp) {
  if (!opp) return 0;
  const of = clamp((opp.rating - 900) / 11, 0, 100);
  const r = rankOf(opp);
  const rk = r ? rankValue(r) * 40 : 0;
  let d = of * 0.5 + rk + Math.min(opp.w || 0, 20) * 0.5 + (opp.id ? beltsOf(opp).length * 15 : 0) + (isRival(opp) ? 20 : 0);
  if (opp.journey) d *= 0.45;
  return clamp(d, 0, 100);
}
// the value of the whole fight: both names, mostly yours
export const eventDraw = (opp) => myDraw() * 0.65 + oppDraw(opp) * 0.35;
const TIER_PAY = { gym: 0.7, hall: 0.9, arena: 1, stadium: 1.3 };
// purse breakdown, so the offer can say why it pays what it pays
export function purseParts(opp, rounds, kind, short, venue) {
  const ev = eventDraw(opp);
  const star = Math.pow(1 + ev / 17, 1.9);
  const p = promoter();
  let mult = (1 + Math.max(0, mgr().q - 1) * 0.12) * (p ? p.purse : 0.85) * WEIGHTS[S.boxer.wc].money;
  const K = { title: 2.6, defense: 2.2, unify: 4, rematch: 1.6, brother: 2.4, showcase: 1.25 };
  mult *= K[kind] || 1;
  if (short) mult *= 1.5;
  if (S.gangDeal) mult *= 1.3;
  // a mismatch sells badly: TV and tickets pay for a real fight
  const gap = Math.abs(myOverall() - (opp && opp.stats ? oppOverall(opp) : myOverall()));
  const comp = kind === 'title' || kind === 'unify' || kind === 'defense' ? 1 : 1 - clamp((gap - 10) / 60, 0, 0.35);
  // first pro fights pay less, whatever the name
  const n = proFights();
  const exp = n >= 6 ? 1 : 0.75 + n * (0.25 / 6);
  const hype = 1 + (S.hype || 0) / 250;
  const tier = TIER_PAY[venue && venue.tier] || 1;
  // longer fights pay more, but the name on the poster matters more than the number of rounds
  const total = Math.max(400, Math.round(((900 + rounds * 170) * star * mult * comp * exp * hype * tier) / 50) * 50);
  return { total, ev, me: myDraw(), opp: oppDraw(opp), comp, exp, hype, tier };
}
export function purseFor(opp, rounds, kind, short, venue) {
  return purseParts(opp, rounds, kind, short, venue || venueFor(kind, opp)).total;
}
export function ppvFor(kind, opp) {
  if (S.fame < 55 || !['title', 'defense', 'unify', 'rematch', 'brother'].includes(kind)) return 0;
  return Math.round((Math.pow(S.fame - 50, 2.4) * 22 * (1 + S.hype / 100) * (kind === 'unify' ? 1.6 : 1) * (0.6 + oppDraw(opp) / 250)) / 100) * 100;
}

function venueFor(kind, opp) {
  if (S.amateur) return { n: pick(['Boxclub Eintracht', 'BC Nordstern – Vereinsabend', 'Gym am Hafen']), crowd: 0.3, tier: 'gym', banner: pick(['BOXCLUB EINTRACHT', 'BC NORDSTERN', 'GYM AM HAFEN']), sub: 'AMATEUR-TURNIER' };
  let f = S.fame;
  if (kind === 'showcase' && S.showMain) return { n: 'Großarena – Vorprogramm', crowd: 1, tier: 'arena', banner: 'WM-GALA', sub: S.showMain.toUpperCase() };
  if (kind === 'brother') return f > 45 ? { n: 'Olympiastadion', crowd: 1, tier: 'stadium', banner: 'BRUDERDUELL', sub: 'BLUT IST DICKER ALS WASSER' } : { n: 'Großarena', crowd: 1, tier: 'arena', banner: 'BRUDERDUELL', sub: 'LIVE IM TV' };
  if (kind === 'unify' || (kind === 'title' && f > 60)) return { n: 'Olympiastadion', crowd: 1, tier: 'stadium', banner: 'WELTMEISTERSCHAFT', sub: 'PAY-PER-VIEW' };
  if (kind === 'title' || kind === 'defense') return { n: 'Großarena', crowd: 1, tier: 'arena', banner: 'WM-KAMPF', sub: 'LIVE IM TV' };
  // a nobody across the ring does not fill an arena, however famous you are
  if (opp) f = Math.min(f, eventDraw(opp) + 12);
  if (f < 8) {
    const [n, theme] = pick([['Turnhalle am Kanal', 'kanal'], ['Eventhalle Kiez', 'kiez'], ['Zeltpalast', 'zelt']]);
    return { n, crowd: 0.45, tier: 'hall', theme, banner: 'KAMPFNACHT', sub: 'LÖWENHERZ' };
  }
  if (f < 30) {
    const [n, theme] = pick([['Stadthalle', 'stadthalle'], ['Messehalle 3', 'messe'], ['Sporthalle West', 'west']]);
    return { n, crowd: 0.7, tier: 'hall', theme, banner: 'BOXNACHT', sub: 'REGIONAL-TV' };
  }
  return { n: pick(['Arena am Fluss', 'Kongresshalle', 'Palast der Faust']), crowd: 0.9, tier: 'arena', banner: 'BOXGALA', sub: 'STREAMING LIVE' };
}

function roundsFor(kind) {
  if (S.amateur) return 3;
  if (kind === 'title' || kind === 'defense' || kind === 'unify') return 12;
  if (kind === 'brother') return 10;
  const n = proFights();
  const r = myRank();
  if (r && r <= 15) return 12;
  return n < 3 ? 4 : n < 6 ? 6 : n < 10 ? 8 : 10;
}

function mkOffer(opp, kind, extra = {}) {
  const short = !extra.noShort && !S.amateur && S.boxer.susp === 0 && !S.boxer.injuries.length && chance(0.12);
  const rounds = roundsFor(kind);
  const venue = venueFor(kind, opp);
  const purse = S.amateur ? 100 : purseFor(opp, rounds, kind, short, venue);
  const wk = short ? randi(1, 2) : Math.max(randi(S.amateur ? 2 : 4, S.amateur ? 4 : 9), S.boxer.susp + 2);
  return {
    id: uid(), opp, kind, rounds, purse, ppv: ppvFor(kind, opp), weeks: wk, short, expires: S.week + (short ? randi(1, 2) : randi(6, 10)),
    venue, org: extra.org || null, hype: 0, bonus: 0, oppBoost: 0,
  };
}

export function genOffers() {
  if (S.next || S.retired) return;
  S.offers = S.offers.filter((o) => o.expires > S.week);
  if (S.amateur) {
    while (S.offers.length < 3) {
      const o = genFighter(S.rating + rand(-90, 70), S.boxer.wc);
      o.amateur = true;
      o.w = randi(0, 20);
      o.l = randi(0, 10);
      o.ko = 0;
      S.offers.push(mkOffer(o, 'amateur', { noShort: true }));
    }
    return;
  }
  const M = mgr();
  const n = 1 + Math.ceil(M.q / 2) + (S.team.promoter ? 1 : 0);
  const r = myRank();
  let guard = 0;
  while (S.offers.length < n && guard++ < 20) {
    const used = new Set(S.offers.map((o) => o.opp.id));
    const mine = myBelts();
    // every 1-2 years: undercard spot on a big world-title card -> big exposure
    if (proFights() >= 2 && S.week >= (S.nextShow ?? 0) && !S.offers.some((o) => o.kind === 'showcase')) {
      const champs = ORGS.map((o) => holderOf(o.id)).filter(Boolean);
      const A = champs.length ? pick(champs) : S.pool[0];
      const B = S.pool.find((p) => p !== A && !beltsOf(p).length) || S.pool[1];
      S.showMain = `${A.name.split(' ').pop()} vs. ${B.name.split(' ').pop()}`;
      const opp = r ? S.pool[clamp(r - 1 + randi(-4, 4), 0, S.pool.length - 1)] : genFighter(S.rating + rand(-80, 80), S.boxer.wc);
      if (!opp.id || used.has(opp.id) || opp === A || opp === B) opp.journey = !r;
      S.nextShow = S.week + randi(52, 104);
      const off = mkOffer(opp, 'showcase', { noShort: true });
      off.expires = S.week + 4;
      off.main = S.showMain;
      S.offers.push(off);
      log(`Einladung: Vorkampf bei der WM-Gala ${S.showMain}.`, 'big');
      continue;
    }
    // champion paths
    if (mine.length && chance(0.45)) {
      const other = ORGS.filter((o) => S.belts[o.id] !== 'ME' && holderOf(o.id));
      if (other.length && S.fame >= 40 && chance(0.4)) {
        const org = pick(other);
        const h = holderOf(org.id);
        if (!used.has(h.id)) {
          S.offers.push(mkOffer(h, 'unify', { org: org.id, noShort: true }));
          continue;
        }
      }
      const cont = S.pool.filter((p) => !beltsOf(p).length && !used.has(p.id)).slice(0, 6);
      if (cont.length) {
        S.offers.push(mkOffer(pick(cont), 'defense', { org: pick(mine).id, noShort: true }));
        continue;
      }
    }
    if (S.flags.titleFavor && r) {
      const orgs = ORGS.filter((o) => S.belts[o.id] !== 'ME' && holderOf(o.id) && !used.has(holderOf(o.id).id));
      if (orgs.length) {
        const org = pick(orgs);
        S.flags.titleFavor = false;
        S.offers.push(mkOffer(holderOf(org.id), 'title', { org: org.id, noShort: true }));
        continue;
      }
    }
    // title shots: the better the manager, a bit earlier and more often (no manager: top 5, 55 %; best: top 11, 70 %)
    if (r && r <= 5 + M.q + (M.q >= 5 ? 1 : 0) && chance(0.55 + M.q * 0.03)) {
      const orgs = ORGS.filter((o) => S.belts[o.id] !== 'ME' && holderOf(o.id) && !used.has(holderOf(o.id).id));
      if (orgs.length) {
        const org = pick(orgs);
        S.offers.push(mkOffer(holderOf(org.id), 'title', { org: org.id, noShort: true }));
        continue;
      }
    }
    if (S.rivals.length && chance(0.15)) {
      const rv = byId(S.pool, pick(S.rivals));
      if (rv && !rv.bro && !rv.inj && !used.has(rv.id)) {
        S.offers.push(mkOffer(rv, 'rematch'));
        continue;
      }
    }
    let opp;
    if (r) {
      // good managers find higher-ranked opponents: step-ups come more often
      const idx = clamp(r - 1 + randi(-13 - M.q, 6 - Math.floor(M.q / 2)), 0, S.pool.length - 1);
      opp = S.pool[idx];
      if (beltsOf(opp).length) opp = S.pool[clamp(idx + 3, 0, S.pool.length - 1)];
    } else if (chance(0.22 + mgr().q * 0.05)) {
      opp = S.pool[randi(S.pool.length - 6, S.pool.length - 1)];
    } else {
      opp = genFighter(S.rating + rand(-170, 90), S.boxer.wc);
      opp.journey = true;
    }
    if (used.has(opp.id) || opp.inj > 0 || opp.bro) continue;
    const kind = opp.rating > S.rating + 55 ? 'stepup' : opp.rating < S.rating - 55 ? 'tuneup' : 'regular';
    S.offers.push(mkOffer(opp, kind));
  }
}

export const KIND = {
  amateur: 'Amateurkampf', showcase: 'Vorkampf bei WM-Gala', regular: 'Prüfstein', tuneup: 'Aufbaukampf', stepup: 'Aufstiegskampf',
  title: 'WM-Titelkampf', defense: 'Titelverteidigung', unify: 'Vereinigungskampf', rematch: 'Rückkampf', brother: 'Bruderduell', show: 'Showkampf',
};

export function acceptOffer(id) {
  const o = byId(S.offers, id);
  if (!o) return;
  S.next = o;
  S.offers = [];
  S.hype = Math.max(S.hype, o.kind === 'title' || o.kind === 'unify' ? 30 : 5);
  if (S.grafOwed && !S.amateur) {
    S.grafOwed = false;
    S.fix = { gang: 'graf', round: randi(2, Math.min(6, o.rounds)), pay: Math.round(o.purse * 0.8), title: false, opp: o.opp.id };
  }
  log(`Kampf vereinbart: ${o.opp.name} (${KIND[o.kind]}) in ${o.weeks} Wochen, ${o.venue.n}.`, 'fight');
  save();
}
export function declineOffer(id) {
  S.offers = S.offers.filter((o) => o.id !== id);
  save();
}
export function cancelFight() {
  if (!S.next) return;
  if (S.fix) {
    gangRel(S.fix.gang).anger += 1;
    S.fix = null;
  }
  log(`Kampf gegen ${S.next.opp.name} abgesagt. Promoter und Fans sind verärgert.`, 'bad');
  S.fame = Math.max(0, S.fame - 3);
  S.morale -= 5;
  if (S.team.promoter) S.team.promoter.angry = (S.team.promoter.angry || 0) + 1;
  S.next = null;
  genOffers();
  save();
}

// ---------- weekly actions ----------
function ageF() {
  const a = S.boxer.age;
  return a < 24 ? 1.15 : a < 29 ? 1 : a < 33 ? 0.7 : 0.4;
}
export function injuryActive() {
  return S.boxer.injuries.reduce((m, i) => Math.max(m, i.wk), 0);
}
function addInjury(key, mult = 1) {
  const I = INJURIES[key];
  const wk = Math.round(randi(I.wk[0], I.wk[1]) * mult);
  const ex = S.boxer.injuries.find((i) => i.key === key);
  if (ex) ex.wk = Math.max(ex.wk, wk);
  else S.boxer.injuries.push({ key, n: I.n, wk });
  return `${I.n} (${wk} Wochen)`;
}

export function canTrain(T) {
  // no gym sessions on a negative balance: earn money or take out a loan first
  if (S.team.trainer === 'none') return 'Kein Trainer – stell in der Team-App einen ein';
  if (S.money < 0) return 'Konto im Minus – erst jobben, kämpfen oder einen Kredit aufnehmen';
  if (injuryActive() > 0) return `Verletzt (${injuryActive()} Wo.): nur Ruhewoche oder Reha`;
  if (T.risk && S.boxer.susp > 0) return `Medizinische Sperre (${S.boxer.susp} Wo.): kein Sparring`;
  return S.boxer.energy >= T.en ? null : `Zu erschöpft (braucht ${T.en} Energie)`;
}
// expected gains of one session (same factors as doTraining, no randomness, nothing changed)
export function trainForecast(id) {
  const T = byId(TRAINING, id);
  const B = S.boxer, tr = trainer(), G = gym(), D = diet();
  const energyF = B.energy < 25 ? 0.45 : B.energy < 45 ? 0.75 : 1;
  const moraleF = 0.75 + (B.morale / 100) * 0.4;
  const injF = injuryActive() ? 0.5 : 1;
  const L = B.trainLog || [];
  const same = (L[0] === id ? 1 : 0) + (L[0] === id && L[1] === id ? 1 : 0);
  const monoF = [1, 0.7, 0.45][same];
  const gymF = (S.flags.gym ? 1.1 : 1) * G.mult;
  // amateurs without fights can't train themselves into monsters: experience unlocks progress
  const amN = (S.am?.w || 0) + (S.am?.l || 0);
  const amF = (S.amateur ? 0.55 + 0.09 * Math.min(amN, 5) : 1) * (B.susp > 0 ? 0.5 : 1); // medical suspension: only light work
  const st0 = B.st0 || (B.st0 = { ...B.stats });
  return Object.entries(T.g).map(([k, g]) => {
    const room = Math.pow(clamp((B.pot[k] - B.stats[k]) / 30, 0.03, 1), 1.3);
    const foc = tr.focus.includes(k) ? 1.3 : 1;
    const dietF = D.id === 'bulk' ? (k === 'pow' || k === 'chin' ? 1.15 : k === 'spd' ? 0.9 : 1) : 1;
    const staF = k === 'sta' && G.sta ? G.sta : 1;
    const capF = S.amateur && B.stats[k] >= (st0[k] || 0) + 6 + amN * 3 ? 0.15 : 1;
    return [STATS.find((s) => s[0] === k)[1], g * 0.62 * tr.mult * foc * ageF() * room * energyF * moraleF * injF * gymF * dietF * staF * monoF * amF * capF, same];
  });
}
export function doTraining(id) {
  const T = byId(TRAINING, id);
  const B = S.boxer;
  if (canTrain(T)) return [canTrain(T) + (S.money < 0 ? '.' : '. Gönn dir eine Ruhewoche.')];
  const tr = trainer();
  S.lastCoach = S.week;
  S.lastTrain = S.week;
  rel('coach', T.risk ? 3 : 2);
  const msgs = [];
  const energyF = B.energy < 25 ? 0.45 : B.energy < 45 ? 0.75 : 1;
  const moraleF = 0.75 + (B.morale / 100) * 0.4;
  const injF = injuryActive() ? 0.5 : 1;
  const G = gym(), D = diet();
  const L = B.trainLog || (B.trainLog = []);
  const same = (L[0] === id ? 1 : 0) + (L[0] === id && L[1] === id ? 1 : 0);
  const monoF = [1, 0.7, 0.45][same];
  L.unshift(id);
  L.length = Math.min(L.length, 3);
  const gymF = (S.flags.gym ? 1.1 : 1) * G.mult;
  // amateurs without fights can't train themselves into monsters: experience unlocks progress
  const amN = (S.am?.w || 0) + (S.am?.l || 0);
  const amF = (S.amateur ? 0.55 + 0.09 * Math.min(amN, 5) : 1) * (B.susp > 0 ? 0.5 : 1); // medical suspension: only light work
  const st0 = B.st0 || (B.st0 = { ...B.stats });
  const gains = [];
  for (const [k, g] of Object.entries(T.g)) {
    const room = Math.pow(clamp((B.pot[k] - B.stats[k]) / 30, 0.03, 1), 1.3);
    const foc = tr.focus.includes(k) ? 1.3 : 1;
    const dietF = D.id === 'bulk' ? (k === 'pow' || k === 'chin' ? 1.15 : k === 'spd' ? 0.9 : 1) : 1;
    const staF = k === 'sta' && G.sta ? G.sta : 1;
    const capF = S.amateur && B.stats[k] >= (st0[k] || 0) + 6 + amN * 3 ? 0.15 : 1;
    const d = g * 0.62 * tr.mult * foc * ageF() * room * energyF * moraleF * injF * gymF * dietF * staF * monoF * amF * capF * rand(0.8, 1.2);
    B.stats[k] = clamp(B.stats[k] + d, 1, 99);
    if (d >= 0.05) gains.push(`${STATS.find((s) => s[0] === k)[1]} +${d.toLocaleString('de-DE', { maximumFractionDigits: 1 })}`);
  }
  B.energy = Math.max(0, B.energy - T.en);
  B.kgOver += slowCut(T.kg || 0);
  clampWeight();
  msgs.push(`${T.n}: ${gains.join(', ') || 'kaum Fortschritt'}. Gewicht ${kgS(T.kg || 0)}.`);
  if (same) msgs.push(same === 1 ? 'Zweimal dasselbe Training: Der Körper gewöhnt sich, Wirkung −30 %.' : 'Dreimal dasselbe: Wirkung −55 %. Wechsel die Einheiten ab.');
  let risk = (0.012 + (B.energy < 25 ? 0.07 : 0) + (T.risk ? 0.035 : 0)) * G.inj;
  if (chance(risk)) {
    const key = T.risk ? pick(['cut', 'concussion', 'rib', 'nose']) : pick(['strain', 'wrist', 'shoulder', 'rib']);
    msgs.push('Trainingsverletzung: ' + addInjury(key));
    if (key === 'concussion') addBrain(2);
  }
  if (T.risk) addBrain(0.1);
  return msgs;
}
export function doRest() {
  const B = S.boxer;
  S.lastCoach = S.week;
  B.energy = Math.min(100, B.energy + 45);
  B.morale = Math.min(100, B.morale + 5);
  B.kgOver += WKG.rest;
  B.injuries.forEach((i) => (i.wk = Math.max(0, i.wk - 1)));
  return [`Ruhewoche: Energie und Moral erholen sich, Verletzungen heilen schneller. Gewicht ${kgS(WKG.rest)}.`];
}
export function doJob() {
  const B = S.boxer;
  if (injuryActive() > 0) return ['Verletzt – erst auskurieren.'];
  if (B.energy < 18) return ['Zu erschöpft für den Nebenjob.'];
  const pay = S.fame > 30 ? 0 : 450;
  if (!pay) return ['Als bekannter Boxer jobbst du nicht mehr auf dem Bau.'];
  S.money += pay;
  B.energy = Math.max(0, B.energy - 18);
  B.morale = Math.max(0, B.morale - 3);
  B.kgOver += WKG.job;
  return [`Nebenjob (Lagerhalle): +${eur(pay)}. Müde, aber die Miete ist bezahlt. Gewicht ${kgS(WKG.job)}.`];
}

export function doPromo(id) {
  const P = byId(PROMOS, id);
  const B = S.boxer;
  const msgs = [];
  if (S.side) return ['Diese Woche hast du schon eine Promo-Aktion gemacht.'];
  if (P.needFight && !S.next) return ['Dafür brauchst du einen angesetzten Kampf.'];
  if (P.maxWeeks && S.next && S.next.weeks > P.maxWeeks) return [`Pressekonferenzen gibt es erst ${P.maxWeeks} Wochen vor dem Kampf.`];
  if (P.cost && !canPay(P.cost)) return ['Nicht genug Geld – auch der Dispo reicht nicht.'];
  S.side = true;
  sponsorPromo(id);
  B.energy = Math.max(0, B.energy - P.en);
  const spons = mgr().spons || 1;
  switch (id) {
    case 'social': {
      const viral = chance(0.1);
      const g = promoFame((viral ? 1.6 : rand(0.1, 0.4)) * spons);
      if (!g) msgs.push(NOHYPE);
      else if (viral) msgs.push(`Dein Clip geht viral! +${g.toFixed(1)} Bekanntheit.`);
      else msgs.push(`Clip gepostet. +${g.toFixed(1)} Bekanntheit.`);
      break;
    }
    case 'trash': {
      S.hype = Math.min(100, S.hype + 15);
      promoFame(0.6);
      S.next.oppBoost = (S.next.oppBoost || 0) + 2;
      if (chance(0.25)) {
        B.morale -= 8;
        S.fame -= 1;
        msgs.push('Shitstorm! Deine Sprüche gingen zu weit. Moral −8.');
      } else msgs.push(`Die Fans lieben das Duell. Hype +15. ${S.next.opp.name} ist jetzt extra motiviert.`);
      break;
    }
    case 'press': {
      S.hype = Math.min(100, S.hype + 20);
      promoFame(0.5);
      S.next.bonus = Math.min(0.2, (S.next.bonus || 0) + 0.06);
      msgs.push('Face-off vor 40 Kameras. Hype +20, Gage +6 %.');
      break;
    }
    case 'podcast': {
      const g = promoFame(0.4);
      B.morale = Math.min(100, B.morale + 5);
      msgs.push(`Ehrliches Gespräch über deinen Weg. ${g ? '+' + g.toFixed(1) + ' Bekanntheit, ' : ''}Moral +5.`);
      break;
    }
      break;
    case 'charity':
      S.money -= P.cost;
      promoFame(0.5);
      B.morale = Math.min(100, B.morale + 8);
      msgs.push('Die Kids feiern dich. Moral +8, +1,2 Bekanntheit.');
      break;
    case 'party':
      B.morale = Math.min(100, B.morale + 15);
      B.kgOver += WKG.party;
      if (chance(0.2)) {
        if (chance(0.5)) promoFame(0.5);
        else S.fame -= 2;
        msgs.push('Fotos vom Abend landen in der Presse … Gemischte Reaktionen.');
      } else msgs.push('Lange Nacht. Moral +15, Energie −25, +1 kg.');
      break;
  }
  S.fame = clamp(S.fame, 0, 100);
  save();
  return msgs;
}

export function fameCap() {
  const titles = S.history.filter((h) => (h.kind === 'title' || h.kind === 'unify') && h.res === 'S').length;
  return 5 + S.rec.w * 2.5 + S.am.titles.length * 2 + titles * 12 + S.defenses * 3;
}
function promoFame(g) {
  // without fights, promo barely moves the needle
  const idle = idleWeeks();
  if (idle > 8) g *= idle > 20 ? 0.15 : 0.35;
  const cap = fameCap();
  if (S.fame >= cap) return 0;
  const add = Math.min(g, cap - S.fame);
  S.fame += add;
  return add;
}
const NOHYPE = 'Ohne Erfolge im Ring verpufft der Hype – gewinne Kämpfe, dann wächst auch die Bekanntheit.';

// ---------- team ----------
export function canHire(kind, item) {
  if (kind === 'trainer' && coachBanned(item.id)) return `Will nicht mehr (${coachBanned(item.id)} Wo.)`;
  if (S.fame < (item.fame || 0)) return `Ab ${item.fame} Bekanntheit`;
  if (S.money < 0 && item.id !== 'none' && item.id !== 'jupp' && (item.wk || item.cut || item.sign)) return 'Konto im Minus – niemand arbeitet umsonst';
  if (item.sign && !canPay(item.sign)) return `Handgeld ${eur(item.sign)}`;
  if (kind === 'manager' && S.amateur && item.id !== 'none') return 'Erst als Profi';
  return null;
}
export function hire(kind, id) {
  const list = { manager: MANAGERS, trainer: TRAINERS, cutman: CUTMEN }[kind];
  const it = byId(list, id);
  if (canHire(kind, it)) return;
  if (it.sign) S.money -= it.sign;
  S.team[kind] = id;
  if (kind === 'trainer') {
    relInit().coach = 60;
    relInit().low.coach = 0;
    S.lastCoach = S.week;
  }
  log(`Neu im Team: ${it.n}.`, 'team');
  save();
}

// ---------- street ----------
export function genStreet() {
  S.streetWeek = S.week;
  S.street = [];
  for (let i = 0; i < 3; i++) {
    const t = pick(STREET_TYPES);
    const opp = genFighter(clamp(S.rating + rand(-120, 160), 760, 1900), S.boxer.wc, { style: t.style, bare: true });
    opp.type = t.n;
    opp.nick = pick(['Der Türke', 'Narbe', 'Hammerhand', 'Knochenbrecher', 'Der Russe', 'Schatten', 'Ratte', 'Bulle', 'Kralle', 'Zahnlos']);
    const stake = clamp(Math.round(((150 + S.rep * 60 + S.fame * 30) * rand(0.6, 1.4)) / 50) * 50, 100, 25000);
    S.street.push({ id: uid(), opp, stake, risk: rand(0.05, 0.2), loc: pick(STREET_LOCS) });
  }
}

// ---------- fighter defs for the engine ----------
export function playerDef(street = false) {
  const B = S.boxer;
  const st = { ...B.stats };
  if (B.doping > 0) for (const k in st) st[k] = Math.min(99, st[k] + 4);
  const hurt = injuryActive() > 0;
  if (hurt) for (const k in st) st[k] = Math.max(5, st[k] - 6);
  if (B.age > 32) {
    st.spd -= (B.age - 32) * 1.2;
    st.ref -= (B.age - 32) * 1.2;
  }
  // slower reactions with accumulated brain damage
  st.ref = Math.max(5, st.ref - B.brain * 0.08);
  st.spd = Math.max(5, st.spd - B.brain * 0.04);
  let staMax = 100;
  if (B.energy < 45) staMax -= (45 - B.energy) * 0.6;
  if (B.kgOver > 0.05 && WEIGHTS[B.wc].kg && !street) staMax -= 8;
  // far below the limit: you give away size and strength
  // too light for the class: less power, weaker chin, less gas
  if (!street) {
    const m = underweightMalus();
    if (m.u > 0) {
      st.pow = Math.max(5, st.pow - m.pow);
      st.chin = Math.max(5, st.chin - m.chin);
      st.sta = Math.max(5, st.sta - m.sta);
      st.heart = Math.max(5, st.heart - m.heart);
    }
  }
  // fighting with an injury that hasn't healed: realistic weak spots
  const INJ_MALUS = { jaw: { chin: 12 }, orbital: { def: 8, ref: 6 }, ribfx: { sta: 8, pow: 4 }, rib: { sta: 4 }, nose: { sta: 4 }, skull: { chin: 20, ref: 8 }, concussion: { chin: 8, ref: 4 }, shoulder: { pow: 6, spd: 3 }, wrist: { pow: 4 }, strain: { spd: 4 }, hand: { pow: 3 } };
  const fx0 = {};
  for (const i of B.injuries) {
    if (!(i.wk > 0)) continue;
    for (const [k, d] of Object.entries(INJ_MALUS[i.key] || {})) st[k] = Math.max(5, st[k] - d);
    const fk = { jaw: 'jaw', orbital: 'orbit', ribfx: 'rib', nose: 'nose' }[i.key];
    if (fk) fx0[fk] = 1;
  }
  const corner = cornerMalus(street);
  if (corner.mult < 1) for (const k in st) st[k] = Math.max(5, st[k] * corner.mult);
  return {
    fx0,
    perks: perkBonuses(),
    name: B.name,
    style: B.style,
    stance: B.stance,
    sig: B.sig,
    stats: st,
    look: street ? { ...B.look, bare: true, pants: '#2d3e5c' } : B.look,
    staMax: clamp(staMax, 55, 100),
    chinMalus: B.brain / 20,
    handHurt: B.injuries.some((i) => i.key === 'hand' && i.wk > 0),
  };
}
// no trainer: no plan, no corner between rounds; no cutman in long fights: nobody handles swelling and cuts
export function cornerMalus(street = false) {
  if (street || S.amateur && S.team.trainer !== 'none') return { mult: 1, lines: [] };
  const lines = [];
  let mult = 1;
  if (S.team.trainer === 'none') {
    mult *= 0.86;
    lines.push('Ohne Trainer: alle Werte −14 %');
  }
  const rounds = S.next ? S.next.rounds : 0;
  if (!S.amateur && S.team.cutman === 'none' && rounds >= 8) {
    mult *= 0.95;
    lines.push('Ohne Cutman (ab 8 Runden): alle Werte −5 %');
  }
  return { mult, lines };
}
export function oppDef(o, boost = 0) {
  const st = { ...o.stats };
  if (boost) for (const k in st) st[k] = Math.min(99, st[k] + boost);
  traits(o);
  return { name: o.name, style: o.style, stats: st, look: o.look, stance: o.stance, sig: o.sig };
}
export function oppOverall(o) {
  return Math.round(STATS.reduce((s, [k]) => s + o.stats[k], 0) / STATS.length);
}
export function myOverall() {
  return Math.round(STATS.reduce((s, [k]) => s + S.boxer.stats[k], 0) / STATS.length);
}

// ---------- fight results ----------
// what an offer means for your world ranking: rank after a win / after a loss (points decision, no stoppage)
export function rankPreview(o) {
  if (S.amateur || !o || !o.opp || o.kind === 'show') return null;
  const k = proFights() < 15 ? 56 : 42;
  const at = (rt) => {
    const r = 1 + S.pool.filter((p) => p.id !== o.opp.id && p.rating > rt).length;
    return rt > S.pool[S.pool.length - 1].rating && r <= S.pool.length ? r : null;
  };
  let up = elo(S.rating, o.opp.rating, 1, k);
  up *= 1 + mgr().q * 0.04;
  const down = elo(S.rating, o.opp.rating, 0, k);
  return { now: myRank(), win: at(S.rating + up), loss: at(S.rating + down) };
}
function elo(ra, rb, score, k) {
  const e = 1 / (1 + Math.pow(10, (rb - ra) / 400));
  return k * (score - e);
}

const kg = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Current body weight vs. class limit (heavyweight has no upper limit).
export function weightInfo() {
  const B = S.boxer;
  const W = WEIGHTS[B.wc];
  if (!W.kg) {
    const cur = 104 + B.kgOver;
    const light = underweight() > 0;
    return { cur, limit: null, over: false, light, txt: `${kg(cur)} kg`, sub: light ? 'zu leicht fürs Schwergewicht – dir fehlt Masse' : 'Schwergewicht: kein Limit' };
  }
  const cur = W.kg + B.kgOver;
  const over = B.kgOver > 0.05;
  const diff = Math.abs(B.kgOver);
  const light = underweight() > 0;
  return {
    cur, limit: W.kg, over, light,
    txt: `${kg(cur)} / ${kg(W.kg)} kg`,
    sub: over ? `${kg(diff)} kg zu schwer` : light ? `${kg(diff)} kg unter Limit – zu leicht, dir fehlt Kraft` : diff < 0.05 ? 'genau am Limit' : `${kg(diff)} kg Luft`,
  };
}
export function weighIn() {
  const w = weightInfo();
  if (w.light) return { ok: true, txt: `Waage: ${w.txt} – Limit locker geschafft, aber du bist zu leicht: Im Kampf fehlen dir Wucht, Kinn und Ausdauer.` };
  if (!w.limit) return { ok: true, txt: `Waage: ${w.txt} – im Schwergewicht gibt es kein Limit.` };
  if (w.over)
    return { ok: false, txt: S.amateur ? `Waage: ${w.txt} – ${w.sub}! Du musst über Nacht abkochen und gehst geschwächt in den Ring.` : `Waage: ${w.txt} – ${w.sub}! 20 % der Gage gehen an den Gegner, du gehst geschwächt in den Ring.` };
  return { ok: true, txt: `Waage: ${w.txt} – Limit geschafft (${w.sub}).` };
}

function injuriesFromFight(res, mult = 1) {
  const a = res.a, out = [];
  const fx = a.fx || {};
  // fractures from the fight itself
  if (fx.nose) out.push(addInjury('nose'));
  if (fx.jaw) out.push(addInjury('jaw'));
  if (fx.orbit) out.push(addInjury('orbital'));
  if (fx.rib) out.push(addInjury('ribfx'));
  if (fx.skull) {
    out.push(addInjury('skull'));
    addBrain(6);
  }
  if (a.cuts > 1 && chance(0.7)) out.push(addInjury('cut', mult));
  if (a.handHurt) out.push(addInjury('hand', mult));
  if (!fx.orbit && a.swell > 4.5 && chance(0.25 * mult)) out.push(addInjury('orbital'));
  else if (!fx.nose && a.swell > 3 && chance(0.2 * mult)) out.push(addInjury('nose'));
  if (!fx.rib && a.body < 25 && chance(0.4)) out.push(addInjury('rib'));
  if ((res.winner === 'b' && (res.method === 'KO' || res.method === 'TKO') && !a.stopped) || a.lowest < -10) out.push(addInjury('concussion'));
  return out;
}

export function applyFight(res) {
  const nx = S.next;
  const B = S.boxer;
  const opp = nx.opp;
  const win = res.winner === 'a', loss = res.winner === 'b', draw = !res.winner;
  const stop = res.method === 'KO' || res.method === 'TKO';
  const rep = { win, loss, draw, method: res.method, round: res.round, time: res.time, cards: res.cards, rounds: nx.rounds, opp, kind: nx.kind, lines: [], money: [], injuries: [], fame0: S.fame, rank0: myRank(), amateur: S.amateur };
  // doping test
  if (B.doping > 0 && !S.amateur && chance(0.35)) {
    rep.nc = true;
    B.ban = 52;
    B.susp = Math.max(B.susp, 52);
    S.fame = Math.max(0, S.fame - 25);
    S.sponsors = [];
    rep.lines.push('POSITIVER DOPINGTEST. Ergebnis annulliert (No Contest), 12 Monate Sperre, alle Sponsoren weg.');
    log('Dopingskandal! 12 Monate Sperre.', 'bad');
  }
  if (!rep.nc) {
    if (S.amateur) {
      if (win) S.am.w++;
      else if (loss) S.am.l++;
      const t = AMATEUR_TITLES.find((t) => S.am.w >= t.w && !S.am.titles.includes(t.n));
      if (t) {
        S.am.titles.push(t.n);
        S.fame += t.fame;
        rep.lines.push(`Titel gewonnen: ${t.n}!`);
        log(`Amateur-Titel: ${t.n}.`, 'big');
      }
    } else if (nx.kind !== 'show') {
      if (win) S.rec.w++;
      else if (loss) S.rec.l++;
      else S.rec.d++;
      if (win && stop) S.rec.ko++;
      if (loss && stop) S.rec.kod++;
    }
    // rating (exhibitions don't count)
    const k = (S.amateur ? 32 : proFights() < 15 ? 56 : 42) + (stop ? 8 : 0);
    let d = nx.kind === 'show' ? 0 : elo(S.rating, opp.rating, win ? 1 : draw ? 0.5 : 0, k);
    // a well-connected manager sells every win harder to the sanctioning bodies (up to +20 % ranking points)
    if (d > 0 && !S.amateur) d *= 1 + mgr().q * 0.04;
    S.rating = Math.round(S.rating + d);
    const po = nx.kind === 'show' ? null : byId(S.pool, opp.id);
    if (po) {
      po.rating = Math.round(po.rating - d * 0.8);
      if (win) po.l++;
      else if (loss) po.w++;
    }
    S.pool.sort((a, b) => b.rating - a.rating);
    // fame
    const p = promoter();
    let fg;
    if (win) fg = 1 + clamp((opp.rating - S.rating) / 120, 0, 2.5) + (stop ? 0.8 : 0) + (p ? p.exp : 0) * 0.4 + S.hype / 40 + (['title', 'unify'].includes(nx.kind) ? 8 : nx.kind === 'defense' ? 3 : 0);
    else if (loss) fg = -(2 + (stop ? 2 : 0)) + (res.method === 'SD' ? 1.5 : 0);
    else fg = 0.5;
    if (nx.kind === 'showcase') {
      fg += win ? 5 + (stop ? 2 : 0) : 1.5;
      rep.lines.push(win ? `Vor ${S.showMain ? 'dem WM-Kampf ' + S.showMain : 'dem Hauptkampf'} gesehen von Millionen: Bekanntheit stark gestiegen.` : 'Immerhin haben dich Millionen gesehen.');
    }
    if (nx.kind === 'show') {
      fg = win ? (nx.showFame || 3) + (stop ? 1 : 0) : loss ? -(nx.showLoss || 5) : 0.5;
      rep.lines.push(win ? `Showkampf bei „${nx.host}“ gewonnen – zählt nicht für Bilanz und Rangliste, aber alle reden über dich.` : loss ? `Blamage bei „${nx.host}“: Das Netz lacht über dich.` : `Unentschieden bei „${nx.host}“.`);
      if (loss) B.morale = Math.max(0, B.morale - 10);
    }
    if (S.amateur) fg *= 0.45;
    S.fame = clamp(S.fame + fg, 0, 100);
    // belts
    if (nx.org && win && (nx.kind === 'title' || nx.kind === 'unify' || (nx.kind === 'brother' && !nx.broDefend))) {
      for (const o of ORGS) if (S.belts[o.id] === opp.id) S.belts[o.id] = 'ME';
      if (nx.kind === 'title' || nx.kind === 'brother') S.belts[nx.org] = 'ME';
      const names = myBelts().map((o) => o.id).join(', ');
      rep.lines.push(`NEUER WELTMEISTER! Gürtel: ${names}.`);
      log(`${B.name} ist Weltmeister (${names})!`, 'big');
      if (myBelts().length === ORGS.length) {
        rep.lines.push('UNANGEFOCHTENER WELTMEISTER – alle vier Gürtel!');
        S.flags.undisputed = true;
        log('Unangefochtener Champion aller vier Verbände!', 'big');
      }
      for (const o of myBelts()) S.lastDefense[o.id] = S.week;
    } else if (nx.kind === 'brother' && nx.broDefend && loss && nx.org) {
      S.belts[nx.org] = opp.id;
      rep.lines.push(`Titel verloren – dein Bruder ist neuer ${nx.org}-Champion.`);
    } else if (nx.kind === 'defense') {
      if (win || draw) {
        S.defenses++;
        S.lastDefense[nx.org] = S.week;
        rep.lines.push('Titel erfolgreich verteidigt.');
      } else {
        S.belts[nx.org] = opp.id;
        rep.lines.push(`Titel verloren – ${opp.name} ist neuer ${nx.org}-Champion.`);
        log(`Gürtel (${nx.org}) an ${opp.name} verloren.`, 'bad');
      }
    } else if (nx.kind === 'unify' && loss) {
      for (const o of myBelts()) {
        S.belts[o.id] = opp.id;
      }
      rep.lines.push('Vereinigungskampf verloren – alle Gürtel weg.');
    }
    // rivals are special: close or bitter fights only sometimes turn into a feud
    if (nx.kind === 'brother') storyFight(win, rep, res);
    else if (isRival(opp)) {
      const d = rivalData(opp.id);
      if (win) d.wins++;
      else d.losses++;
      if (win && d.wins >= 2) {
        endRivalry(opp);
        rep.lines.push(`Zweiter Sieg gegen ${opp.name} – die Rivalität ist erledigt.`);
      } else if (win) post(opp.name, pick(['Glückstreffer. Rückkampf. Sofort.', 'Der Ringrichter war gekauft. Jeder hat es gesehen.', 'Das war nicht das Ende.']), 'rival', { h: handle(opp) });
      else post(opp.name, `Wie ich gesagt habe. ${myHandle()} gehört mir. 💤`, 'rival', { h: handle(opp) });
    } else if (!opp.journey && !opp.amateur && (res.method === 'SD' || res.method === 'MD' || (loss && chance(0.5))) && chance(0.4)) {
      if (addRival(opp, win ? `Geraubt! Jeder hat gesehen, dass ich gewonnen habe. ${myHandle()}, Rückkampf!` : `${myHandle()} war nie in meiner Liga. Wer will, kann das nochmal haben.`)) rep.lines.push(`${opp.name} ist jetzt dein Rivale. Rückkämpfe bringen mehr Geld.`);
    }
  }
  // money
  if (S.amateur) {
    S.money += 100;
    rep.money.push(['Aufwandsentschädigung', 100]);
    rep.net = 100;
  } else {
    let gross = nx.purse * (1 + (nx.bonus || 0));
    const wi = nx.weighMiss;
    const ppv = rep.nc ? 0 : nx.ppv * (1 + S.hype / 200);
    rep.money.push([nx.bonus ? `Gage (inkl. +${Math.round(nx.bonus * 100)} % Pressekonferenz)` : 'Gage', gross]);
    if (wi) {
      rep.money.push(['Gewichtsstrafe (20 % an den Gegner)', -gross * 0.2]);
      gross *= 0.8;
    }
    if (ppv) rep.money.push(['PPV-Beteiligung', ppv]);
    const tot = gross + ppv;
    const M = mgr(), T = trainer(), C = cutman();
    const ded = [];
    if (M.cut) ded.push([`Manager ${M.n} (${M.cut * 100} %)`, -tot * M.cut]);
    ded.push([`Trainer ${T.n} (${Math.round(T.cut * 100)} %)`, -tot * T.cut]);
    if (S.gangDeal) ded.push(['„Der Graf“ (20 %)', -tot * 0.2]);
    if (gym().cut) ded.push([`Gym ${gym().n} (${Math.round(gym().cut * 100)} %)`, -tot * gym().cut]);
    if (C.cut) ded.push([`Cutman ${C.n} (${C.cut * 100} %)`, -tot * C.cut]);
    if (nx.org) ded.push(['Verbandsgebühr (3 %)', -tot * 0.03]);
    ded.push(['Sparring & Camp', -Math.min(tot * 0.08, 400 + nx.rounds * 150 * (1 + S.fame / 20))]);
    const pre = tot + ded.reduce((s, d) => s + d[1], 0);
    const tax = pre > 0 ? -pre * (pre > 200000 ? 0.42 : pre > 30000 ? 0.32 : 0.18) : 0;
    ded.push(['Steuern (vereinfacht)', tax]);
    rep.money.push(...ded);
    const net = pre + tax;
    rep.net = net;
    S.money += net;
    S.earnings += net;
  }
  // body
  rep.injuries = injuriesFromFight(res);
  const brainAdd = (res.a.taken * 0.0042 + (loss && stop ? 3 : 0) + res.a.kdTotal * 0.7) * (S.amateur ? 0.25 : 1);
  addBrain(brainAdd);
  B.energy = Math.max(0, B.energy - 30);
  B.morale = clamp(B.morale + (win ? 12 : loss ? -15 : 0), 0, 100);
  B.kgOver += WKG.fight;
  // suspension (based on US commission rules: KO 60 days, TKO 30 days, 14/28-day rest)
  let susp = res.round <= 8 ? 2 : 4;
  if (loss && res.method === 'KO') susp = Math.max(susp, 9);
  if (loss && res.method === 'TKO') susp = Math.max(susp, 5);
  if (rep.injuries.some((x) => x.startsWith('Platzwunde'))) susp = Math.max(susp, 5);
  if (S.amateur) susp = Math.min(susp, 3);
  B.susp = Math.max(B.susp, susp);
  rep.susp = B.susp;
  rep.medical = (loss && stop) || rep.injuries.length > 0;
  if (rep.amateur) {
    rep.amRec = `${S.am.w}-${S.am.l}`;
    const nt = AMATEUR_TITLES.find((t) => !S.am.titles.includes(t.n));
    if (nt) rep.nextTitle = `${nt.n} bei ${nt.w} Siegen`;
  }
  rep.brainAdd = brainAdd;
  if (S.gangDeal && !S.amateur) {
    if (--S.gangDeal.left <= 0) {
      rep.lines.push('Der Deal mit dem Grafen ist ausgelaufen.');
      S.gangDeal = null;
    } else if (chance(0.25) && !S.event) {
      S.event = { id: 'grafdemand', crit: true, msg: 'Beim nächsten Kampf gehst du zu Boden. Ich sag dir, wann. Wer zu mir gehört, sagt nicht Nein.', t: 'Der Graf ruft an: „Beim nächsten Kampf gehst du zu Boden. Ich sag dir, wann.“ Wer zu ihm gehört, sagt nicht Nein.', o: ['Mitspielen', 'Ablehnen – auf eigene Gefahr'], keys: ['graf:yes', 'graf:no'] };
    }
  }
  // promoter contract
  if (S.team.promoter && !S.amateur) {
    S.team.promoter.left--;
    if (S.team.promoter.left <= 0) {
      rep.lines.push(`Der Vertrag mit ${promoter().n} ist erfüllt.`);
      S.team.promoter = null;
    }
  }
  // sponsors judge the result, a scout in the crowd may make an offer
  if (!rep.nc) {
    sponsorFight(win, stop);
    const cards = (res.cards || []).map((c) => c.reduce((x, r) => x + r[0] - r[1], 0));
    scoutVerdict(nx, win, stop, cards.length && cards.every((d) => d >= 4));
  }
  // sponsor clauses
  if (loss && res.method === 'KO') {
    const lost = S.sponsors.filter((s) => byId(SPONSORS, s.id).clause === 'ko');
    if (lost.length) {
      S.sponsors = S.sponsors.filter((s) => !lost.includes(s));
      rep.lines.push(`Sponsor gekündigt (K.o.-Klausel): ${lost.map((s) => byId(SPONSORS, s.id).n).join(', ')}.`);
    }
  }
  S.history.unshift({ w: S.week, opp: opp.name, res: rep.nc ? 'NC' : win ? 'S' : loss ? 'N' : 'U', method: res.method, round: res.round, kind: nx.kind, am: S.amateur, net: rep.net || 0 });
  archiveFight(res, { opp: opp.name, nick: opp.nick, oppRec: `${opp.w}-${opp.l}`, res: S.history[0].res, kind: nx.kind, am: S.amateur, net: rep.net || 0, venue: nx.venue && nx.venue.n, org: nx.org || null, rounds: nx.rounds, inj: rep.injuries.slice() });
  log(`${rep.nc ? 'No Contest' : win ? 'Sieg' : loss ? 'Niederlage' : 'Unentschieden'} gegen ${opp.name} (${res.method}${stop ? ', R' + res.round : ''}).`, win ? 'good' : loss ? 'bad' : '');
  S.hype = 0;
  S.next = null;
  S.lastFight = S.week;
  S.lastCoach = S.week;
  S.lastTrain = S.week;
  S.gymBan = {};
  S.gymWarn = false;
  godTick();
  rep.rank1 = myRank();
  if (rep.rank1) S.peakRank = Math.min(S.peakRank, rep.rank1);
  rep.fame1 = S.fame;
  checkForced(rep);
  genOffers();
  save();
  return rep;
}

// feed and chats forget what is older than 10 weeks, so they don't overflow
function pruneOld() {
  const cut = S.week - 10;
  if (S.feed) S.feed = S.feed.filter((p) => p.w >= cut);
  const c = chat(), ev = S.event;
  for (const k of Object.keys(c.th)) {
    const keep = c.th[k].filter((m) => m.w >= cut || (ev && ev.posted && ev.th === k && m.ev === ev.id));
    if (keep.length) c.th[k] = keep;
    else {
      delete c.th[k];
      delete c.unread[k];
    }
  }
  c.order = c.order.filter((k) => c.th[k]);
}
// every fight with its numbers, for the archive in the fights app
function archiveFight(res, o) {
  const A = (S.archive || (S.archive = []));
  const pickSt = (x) => (x ? { thrown: x.thrown, landed: x.landed, pThrown: x.pThrown, pLanded: x.pLanded, body: x.body, kd: x.kd, dodges: x.dodges, blocks: x.blocks } : null);
  A.unshift({ id: uid(), w: S.week, method: res.method, round: res.round, time: res.time, note: res.note || '', cards: res.cards || null, st: res.stats ? { a: pickSt(res.stats.a), b: pickSt(res.stats.b) } : null, kd: [res.a ? res.a.kdTotal : 0, res.b ? res.b.kdTotal : 0], ...o });
  if (A.length > 150) A.length = 150;
}
export function archive() {
  if (S.archive) return S.archive;
  // older careers: rebuild what the history still knows
  return S.history.map((h, i) => ({ id: 'h' + i, ...h }));
}
export function canTurnPro() {
  const n = S.am.w + S.am.l;
  if (n < 3) return `Erst ${3 - n} ${3 - n === 1 ? 'weiterer Amateurkampf' : 'weitere Amateurkämpfe'}`;
  if (S.am.w < 2) return `Erst ${2 - S.am.w} ${2 - S.am.w === 1 ? 'weiterer Sieg' : 'weitere Siege'}`;
  return null;
}
export function turnPro() {
  if (canTurnPro()) return;
  S.amateur = false;
  const bonus = S.am.w * 0.6 + S.am.titles.length * 2;
  S.fame = clamp(S.fame + bonus, 0, 100);
  S.rating = 850 + S.am.w * 5;
  S.team.manager = 'kalle';
  S.offers = [];
  log(`${S.boxer.name} wird Profi! Amateurbilanz ${S.am.w}-${S.am.l}.`, 'big');
  genOffers();
  save();
}

// ---------- street perks: a skill tree of dirty tricks ----------
const perkState = () => {
  const P = S.perks || (S.perks = { pts: 0, nodes: {}, ms: {}, got: 0 });
  if (!P.nodes) P.nodes = {};
  // the first version had 7 bars with levels: refund everything spent there
  if (P.lv) {
    const C0 = [1, 2, 3, 5, 8];
    for (const k in P.lv) for (let i = 0; i < P.lv[k]; i++) P.pts += C0[i];
    delete P.lv;
  }
  return P;
};
export function perkTree() {
  const P = perkState();
  return PERK_TREE.map((br) => {
    let open = true;
    const nodes = br.nodes.map((n) => {
      const own = !!P.nodes[n.id];
      const st = own ? 'own' : open ? (P.pts >= n.cost ? 'buy' : 'next') : 'lock';
      if (!own) open = false;
      return { ...n, st };
    });
    return { ...br, nodes };
  });
}
export const perkPoints = () => perkState().pts;
export function perkBonuses() {
  const P = perkState(), o = {};
  for (const br of PERK_TREE) for (const n of br.nodes) if (P.nodes[n.id]) for (const k in n.eff) o[k] = (o[k] || 0) + n.eff[k];
  return o;
}
export function buyPerk(id) {
  const P = perkState();
  for (const br of perkTree())
    for (const n of br.nodes)
      if (n.id === id) {
        if (n.st !== 'buy') return '';
        P.pts -= n.cost;
        P.nodes[id] = S.week;
        save();
        return `${n.n}: ${n.d}`;
      }
  return '';
}
function perkGain(n, why, rep) {
  const P = perkState();
  P.pts += n;
  P.got += n;
  rep.lines.push(`+${n} Perk-Punkt${n > 1 ? 'e' : ''}${why ? ' (' + why + ')' : ''}.`);
}
// missions on the street that pay extra perk points, once each
function perkMissions(win, stop, off, rep) {
  const P = perkState(), M = P.ms;
  const sw = (P.sw = (P.sw || 0) + (win ? 1 : 0));
  const once = (k, n, why) => {
    if (M[k]) return;
    M[k] = true;
    perkGain(n, why, rep);
  };
  if (win) once('first', 1, 'erster Sieg auf der Straße');
  if (win && stop) once('firstko', 1, 'erster K.o. auf der Straße');
  if (sw >= 5) once('w5', 1, '5 Straßensiege');
  if (sw >= 10) once('w10', 2, '10 Straßensiege');
  if (sw >= 25) once('w25', 3, '25 Straßensiege');
  if (S.rep >= 50) once('rep50', 2, 'Straßenruf 50');
  if (S.flags.streetKing) once('king', 3, 'König der Hinterhöfe');
  if (win && off.rival) once('rival', 2, 'Rivale auf der Straße besiegt');
}
export function applyStreet(res, off) {
  rel('coach', -6); // coaches hate street fights
  const B = S.boxer;
  const win = res.winner === 'a';
  const stop = res.method === 'KO' || res.method === 'TKO';
  const rep = { win, method: res.method, opp: off.opp, lines: [], injuries: [] };
  const pk = perkBonuses();
  if (win) {
    const gain = Math.round(off.stake * (1 + (pk.stake || 0)));
    S.money += gain;
    const rg = Math.round((6 + (stop ? 4 : 0)) * (1 + (pk.rep || 0)));
    S.rep = clamp(S.rep + rg, 0, 100);
    rep.lines.push(`Du kassierst ${eur(gain)}. Respekt auf der Straße +${rg}.`);
    S.fame = Math.min(100, S.fame + (stop ? 1 : 0.5));
    if (chance(stop ? 0.3 : 0.18)) {
      S.fame = Math.min(100, S.fame + 3);
      rep.lines.push('Ein Handyvideo geht viral. +3 Bekanntheit.');
    }
  } else {
    S.money -= off.stake;
    S.rep = clamp(S.rep - 3, 0, 100);
    rep.lines.push(`Einsatz verloren: −${eur(off.stake)}.`);
  }
  if (S.rep >= 100 && !S.flags.streetKing && win) {
    S.flags.streetKing = true;
    rep.lines.push('Du bist jetzt „König der Hinterhöfe“ – die Unterwelt kennt deinen Namen.');
    log('König der Hinterhöfe!', 'big');
  }
  if (off.rival) rivalStreetResult(off, win, rep);
  perkGain(1, '', rep);
  perkMissions(win, stop, off, rep);
  // bare knuckles: noticeably more injuries than with gloves
  rep.injuries = injuriesFromFight(res, 1.3);
  addBrain(res.a.taken * 0.008 + (!win && stop ? 3 : 0) + res.a.kdTotal * 1);
  B.energy = Math.max(0, B.energy - 30);
  S.heat += 18;
  if (chance((off.risk + S.heat / 400) * (1 - (pk.heat || 0)))) {
    S.money -= 1500;
    rep.lines.push('POLIZEI! Razzia nach dem Kampf. Bußgeld 1.500 €.');
    if (!S.amateur) {
      B.susp = Math.max(B.susp, 8);
      S.fame = Math.max(0, S.fame - 6);
      const lost = S.sponsors.filter((s) => byId(SPONSORS, s.id).clause === 'street');
      S.sponsors = S.sponsors.filter((s) => !lost.includes(s));
      rep.lines.push('Die Boxkommission sperrt dich 8 Wochen. Bekanntheit −6.' + (lost.length ? ' Sponsor gekündigt.' : ''));
    } else rep.lines.push('Der Verband verwarnt dich.');
    log('Bei illegalem Straßenkampf erwischt.', 'bad');
    if (S.home === 'eltern') {
      rep.lines.push('Die Polizei hat bei deinen Eltern geklingelt. Du fliegst raus.');
      kickOut();
    }
  } else if (S.home === 'eltern' && chance(0.35)) {
    if (!S.flags.parentWarn) {
      S.flags.parentWarn = true;
      B.morale = Math.max(0, B.morale - 5);
      rep.lines.push('Deine Mutter sieht die Blutergüsse: „Noch einmal so was, und du ziehst aus.“');
    } else {
      rep.lines.push('Deine Eltern haben genug von den Straßenkämpfen. Du fliegst raus.');
      kickOut();
    }
  }
  log(`Straßenkampf (${off.loc}): ${win ? 'Sieg' : 'Niederlage'} gegen „${off.opp.nick}“.`, win ? 'good' : 'bad');
  archiveFight(res, { opp: off.opp.name, nick: off.opp.nick, oppRec: off.opp.type || '', res: win ? 'S' : 'N', kind: off.id === '__club' ? 'club' : 'street', street: true, venue: off.loc, net: win ? off.stake || 0 : -(off.stake || 0), rounds: 1, inj: rep.injuries.slice() });
  S.street = S.street.filter((s) => s.id !== off.id);
  godTick();
  checkForced(rep);
  save();
  return rep;
}

// ---------- end of week ----------
// monthly report: snapshot every 4 weeks, compare with the previous one
function monthSnap() {
  const B = S.boxer;
  return { week: S.week, money: S.money, fame: S.fame, rank: myRank(), rec: { ...S.rec }, am: { w: S.am?.w || 0, l: S.am?.l || 0 }, stats: { ...B.stats }, earnings: S.earnings || 0, kg: B.kgOver || 0 };
}
function monthReport() {
  const o = S.mSnap, n = monthSnap(), B = S.boxer;
  const sd = STATS.map(([k, nm]) => [nm, n.stats[k] - o.stats[k]]).filter(([, d]) => Math.abs(d) >= 0.1).sort((a, b) => b[1] - a[1]);
  const fights = S.amateur ? n.am.w + n.am.l - o.am.w - o.am.l : n.rec.w + n.rec.l + n.rec.d - o.rec.w - o.rec.l - o.rec.d;
  const wins = S.amateur ? n.am.w - o.am.w : n.rec.w - o.rec.w;
  return {
    m: Math.round(S.week / 4), money: n.money - o.money, moneyNow: n.money, fame: n.fame - o.fame, rankOld: o.rank, rankNew: n.rank,
    fights, wins, earned: n.earnings - o.earnings, stats: sd, energy: Math.round(B.energy), injuries: B.injuries.map((i) => i.n), weight: weightInfo().txt,
    loans: (S.loans || []).reduce((x, l) => x + (l.rest || 0), 0),
  };
}
// apps unlock step by step so a new career isn't 18 icons at once
const APP_RULES = {
  rang: () => !S.amateur || (S.am?.w || 0) + (S.am?.l || 0) >= 1,
  team: () => !S.amateur || (S.am?.w || 0) + (S.am?.l || 0) >= 1,
  news: () => S.week >= 2,
  promo: () => !S.amateur && (S.fame >= 3 || !!S.next),
  sponsor: () => S.fame >= 2 || S.sponsors.length > 0 || !S.amateur,
  wohnen: () => S.week >= 3,
  strasse: () => S.week >= 4 || S.rep > 0 || !!S.rivalCall,
  shop: () => S.money >= 8000 || S.fame >= 10,
  boerse: () => S.money >= 15000,
};
export const LOCKABLE = Object.keys(APP_RULES);
export function appsUpdate() {
  if (!S.apps) {
    // existing careers: everything already open, nothing marked new
    const old = S.week > 8;
    S.apps = { on: {}, fresh: {} };
    for (const k of LOCKABLE) if (old || APP_RULES[k]()) S.apps.on[k] = true;
  }
  const added = [];
  for (const k of LOCKABLE)
    if (!S.apps.on[k] && APP_RULES[k]()) {
      S.apps.on[k] = true;
      S.apps.fresh[k] = true;
      added.push(k);
    }
  return added;
}
export function appOn(id) {
  return !LOCKABLE.includes(id) || !!(S.apps && S.apps.on[id]);
}
export function appFresh(id) {
  return !!(S.apps && S.apps.fresh[id]);
}
export function appSeen(id) {
  if (S.apps && S.apps.fresh[id]) {
    delete S.apps.fresh[id];
    save();
  }
}
// the latest report stays available in the calendar app; 'fresh' until opened
export function lastMonthReport() {
  return S.monthReport || null;
}
export function seeMonthReport() {
  if (S.monthReport && !S.monthReport.seen) {
    S.monthReport.seen = true;
    save();
  }
}
export function endWeek() {
  migrate();
  expireEvent();
  if (!S.mSnap) S.mSnap = monthSnap();
  const B = S.boxer;
  const out = [];
  S.week++;
  S.side = false;
  B.age += 1 / 52;
  B.energy = clamp(B.energy + 12 + diet().energy + gym().rec, 0, 100);
  B.morale = clamp(B.morale + diet().morale, 0, 100);
  B.injuries.forEach((i) => (i.wk = Math.max(0, i.wk - 1)));
  const healed = B.injuries.filter((i) => i.wk === 0);
  if (healed.length) out.push('Verheilt: ' + healed.map((i) => i.n).join(', ') + '.');
  B.injuries = B.injuries.filter((i) => i.wk > 0);
  B.susp = Math.max(0, B.susp - 1);
  B.ban = Math.max(0, B.ban - 1);
  B.doping = Math.max(0, B.doping - 1);
  B.kgOver += slowCut(diet().kg);
  clampWeight();
  const uw = underweight();
  if (uw > 0) {
    B.energy = Math.max(0, B.energy - 6 * uw);
    B.morale = Math.max(0, B.morale - uw);
  }
  S.heat = Math.max(0, S.heat - 2);
  // decline with age & accumulated brain damage
  if (B.age > 31) {
    const k = (B.age - 30) * 0.02;
    B.stats.spd = Math.max(5, B.stats.spd - k);
    B.stats.ref = Math.max(5, B.stats.ref - k);
    B.stats.sta = Math.max(5, B.stats.sta - k * 0.6);
  }
  if (B.brain > 40) B.stats.chin = Math.max(5, B.stats.chin - (B.brain - 40) * 0.002);
  // brain: the acute part slowly heals when you stay out of fights, the permanent part stays
  if (S.lastFight == null || S.week - S.lastFight > 3) B.brain = Math.max(B.brainPerm || 0, B.brain - 0.12);
  // money
  financeWeek(out);
  if (S.flags.cousin) S.money -= 300;
  wealthWeek(out);
  gangWeek(out);
  spRequestWeek();
  showWeek();
  let spon = 0;
  for (const s of S.sponsors) {
    spon += s.pay;
    s.left--;
  }
  const ended = S.sponsors.filter((s) => s.left <= 0);
  if (ended.length) out.push('Sponsorvertrag ausgelaufen: ' + ended.map((s) => byId(SPONSORS, s.id).n).join(', ') + '.');
  S.sponsors = S.sponsors.filter((s) => s.left > 0);
  S.money += spon;
  debtCheck(out);
  // out of the ring = out of mind: fame fades after ~2 months without a fight
  const idle = idleWeeks();
  if (idle > 8) S.fame = Math.max(0, S.fame - (0.2 + S.fame * 0.015) * (S.next ? 0.5 : 1));
  if (S.sponsors.length && !B.injuries.length && !S.next) {
    for (const sp of S.sponsors.slice())
      if (S.week - Math.max(S.lastFight ?? -999, sp.since ?? S.week) > 20) dropSponsor(sp, 'Über 20 Wochen ohne Kampf – laut Vertrag ist hier Schluss. Alles Gute.');
  }
  if (!S.next) S.hype = Math.max(0, S.hype - 3);
  B.morale = clamp(B.morale + (B.morale < 50 ? 1 : -0.5), 0, 100);
  // next fight countdown
  if (S.next) {
    S.next.weeks--;
    if (S.next.weeks <= 0) S.next.weeks = 0;
  }
  // belts: stripped if inactive
  for (const o of myBelts()) {
    if (S.week - (S.lastDefense[o.id] ?? S.week) > 44 && !(S.next && S.next.org === o.id)) {
      S.belts[o.id] = S.pool.find((p) => !beltsOf(p).length).id;
      out.push(`Der ${o.id} hat dir den Titel aberkannt – keine Pflichtverteidigung.`);
      log(`${o.id}-Titel aberkannt.`, 'bad');
    }
  }
  worldWeek(out);
  livingWorldWeek(out);
  eggsWeek();
  relWeek();
  pruneOld();
  genOffers();
  if (S.week - S.streetWeek >= 2) genStreet();
  sponsorQuestWeek();
  scoutRoll();
  if (!S.event && chance(0.16)) S.event = rollEvent();
  // invitations from the people around you: they compete with training for your energy
  if (!S.event && chance(0.12)) S.event = rollEvent(['dinner', 'brohang', 'date', 'coachx']);
  checkForced({ lines: out });
  if (S.week - S.mSnap.week >= 4) {
    S.monthReport = monthReport();
    S.mSnap = monthSnap();
  }
  godTick();
  save();
  return out;
}

function worldWeek(out) {
  const P = S.pool;
  for (let n = 0; n < Math.max(2, Math.round(P.length / 20)); n++) {
    const i = randi(0, P.length - 2);
    const j = clamp(i + randi(1, 4), 0, P.length - 1);
    const A = P[i], Bf = P[j];
    if (A.inj || Bf.inj || (S.next && (S.next.opp.id === A.id || S.next.opp.id === Bf.id))) continue;
    const e = 1 / (1 + Math.pow(10, (Bf.rating - A.rating) / 400));
    const aw = Math.random() < e;
    const d = 32 * ((aw ? 1 : 0) - e);
    A.rating = Math.round(A.rating + d);
    Bf.rating = Math.round(Bf.rating - d);
    const W = aw ? A : Bf, L = aw ? Bf : A;
    W.w++;
    L.l++;
    if (chance(0.55)) W.ko++;
    // belts only change hands in real title fights (titleWorld)
  }
  P.sort((a, b) => b.rating - a.rating);
  // the world keeps developing: young fighters improve, old ones fade
  if (S.week % 13 === 0) {
    for (const f of P) {
      if (S.next && S.next.opp.id === f.id) continue;
      const keys = Object.keys(f.stats);
      if (f.age <= 27) {
        f.rating += randi(2, 9);
        for (let i = 0; i < 2; i++) {
          const k = pick(keys);
          f.stats[k] = Math.min(97, f.stats[k] + 1);
        }
      } else if (f.age >= 32) {
        f.rating -= randi(3, 12);
        f.stats.spd = Math.max(10, f.stats.spd - 1);
        f.stats.ref = Math.max(10, f.stats.ref - 1);
      }
    }
    P.sort((a, b) => b.rating - a.rating);
  }
  if (S.week % 52 === 0) {
    for (let i = 0; i < P.length; i++) {
      P[i].age++;
      if (P[i].age > 37 || (P[i].age > 33 && chance(0.15))) {
        const old = P[i];
        if (old.bro || beltsOf(old).length || S.next?.opp.id === old.id) continue;
        const np = genFighter(rand(1020, 1180), S.boxer.wc);
        np.age = randi(20, 24);
        P[i] = np;
        log(`${old.name} tritt zurück. Neues Talent: ${np.name}.`, 'world');
      }
    }
    P.sort((a, b) => b.rating - a.rating);
    out.push(`Ein neues Jahr: Du bist jetzt ${age()}.`);
  }
}

function checkForced(rep) {
  const B = S.boxer;
  if (B.brain >= 95 && !S.retired) {
    S.forced = 'Die Ärzte verweigern dir die Lizenz. Neurologische Schäden – Karriereende.';
  } else if (B.age >= 42 && !S.retired) {
    S.forced = 'Mit 42 verlängert keine Kommission mehr deine Lizenz.';
  }
}

export function legacy() {
  const r = S.rec;
  const titles = S.history.filter((h) => (h.kind === 'title' || h.kind === 'unify') && h.res === 'S').length;
  let L = r.w * 2 + r.ko - r.l * 1.5 + titles * 15 + S.defenses * 4 + (S.flags.undisputed ? 30 : 0) + S.fame / 2 + (S.flags.streetKing ? 5 : 0) + S.am.titles.length * 2;
  return Math.max(0, Math.round(L));
}
export function retire() {
  S.retired = true;
  log(`${S.boxer.name} beendet die Karriere.`, 'big');
  save();
}

// ---------- events ----------
const EVENTS = [
  {
    id: 'doping', w: 0.5, cd: 60, when: () => !S.amateur && S.fame > 8 && S.boxer.doping === 0,
    t: 'Ein Typ aus dem Fitnessstudio bietet dir „Vitamine“ an. Angeblich nicht nachweisbar, 12 Wochen Kur, 2.000 €.',
    o: [
      ['Annehmen', () => {
        if (S.money < 2000) return 'Du hast das Geld nicht.';
        S.money -= 2000;
        S.boxer.doping = 12;
        return 'Du fühlst dich stärker. Aber bei jedem Kampf kann der Test kommen …';
      }],
      ['Ablehnen', () => {
        S.boxer.morale += 4;
        return 'Sauber bleiben. Moral +4.';
      }],
    ],
  },
  {
    id: 'flu', w: 1, cd: 30,
    when: () => true,
    t: 'Grippe. Fieber, Gliederschmerzen – das ganze Gym hustet.',
    o: [
      ['Auskurieren', () => {
        S.boxer.energy = Math.max(0, S.boxer.energy - 30);
        S.boxer.kgOver -= 1;
        return 'Eine Woche im Bett. Energie −30, Gewicht −1 kg.';
      }],
      ['Trotzdem trainieren', () => {
        S.boxer.energy = Math.max(0, S.boxer.energy - 15);
        if (chance(0.35)) return 'Verschleppt: ' + addInjury('strain') + '.';
        return 'Du ziehst durch. Energie −15, aber nichts passiert.';
      }],
    ],
  },
  {
    id: 'fanmarket', w: 0.8, cd: 30, when: () => S.fame > 10,
    t: 'Im Supermarkt erkennt dich ein kleiner Junge und will ein Autogramm auf seine Brotdose.',
    o: [['Unterschreiben und Foto machen', () => {
      S.boxer.morale = Math.min(100, S.boxer.morale + 6);
      promoFame(0.3);
      return 'Das Foto landet bei Instagram. Moral +6.';
    }]],
  },
  {
    id: 'gymrival', w: 1, cd: 26, when: () => true,
    t: 'Ein großmäuliger Neuer im Gym fordert dich vor allen zum harten Sparring heraus.',
    o: [
      ['Zeig ihm, wer hier der Chef ist', () => {
        const won = chance(0.5 + (myOverall() - 45) / 100);
        addBrain(0.5);
        S.boxer.energy = Math.max(0, S.boxer.energy - 15);
        if (won) {
          S.boxer.morale = Math.min(100, S.boxer.morale + 8);
          S.boxer.stats.heart = Math.min(99, S.boxer.stats.heart + 1);
          return 'Nach zwei Runden ist er ruhig. Moral +8, Herz +1.';
        }
        S.boxer.morale = Math.max(0, S.boxer.morale - 8);
        return 'Er war besser, als er aussah. Moral −8.';
      }],
      ['Ignorieren', () => 'Du trainierst weiter. Er redet weiter.'],
    ],
  },
  {
    id: 'docu', w: 0.6, cd: 60, max: 2, when: () => S.fame > 25 && !S.amateur && idleWeeks() <= 20,
    t: 'Ein Streamingdienst will eine Doku über dein Leben drehen – inklusive Kamera im Trainingslager.',
    o: [
      ['Zusagen', () => {
        const pay = Math.round((5000 + S.fame * 500) / 1000) * 1000;
        S.money += pay;
        promoFame(2.5);
        S.boxer.energy = Math.max(0, S.boxer.energy - 10);
        return `Gage ${eur(pay)}. Mehr Fans, weniger Ruhe.`;
      }],
      ['Absagen', () => 'Dein Camp bleibt privat.'],
    ],
  },
  {
    id: 'cardealer', w: 0.8, cd: 40, when: () => S.fame > 6 && S.fame < 40,
    t: 'Ein Autohaus aus der Stadt möchte dich für einen Werbespot im Lokalfernsehen.',
    o: [
      ['Drehen', () => {
        const pay = Math.round((800 + S.fame * 120) / 100) * 100;
        S.money += pay;
        promoFame(0.5);
        return `Ein Tag Dreh, ${eur(pay)} Gage.`;
      }],
      ['Kein Interesse', () => 'Du konzentrierst dich aufs Boxen.'],
    ],
  },
  {
    id: 'love', w: 0.6, cd: 52, max: 3, when: () => true,
    t: 'Du hast jemanden kennengelernt. Ihr seht euch ständig – auch an Trainingsabenden.',
    o: [
      ['Volle Kraft in die Beziehung', () => {
        S.boxer.morale = Math.min(100, S.boxer.morale + 15);
        S.boxer.energy = Math.max(0, S.boxer.energy - 10);
        S.flags.relation = true;
        return 'Du schwebst. Moral +15.';
      }],
      ['Erst die Karriere', () => {
        S.boxer.morale = Math.max(0, S.boxer.morale - 4);
        return 'Disziplin. Aber manchmal fragst du dich, ob es richtig war.';
      }],
    ],
  },
  {
    id: 'breakup', w: 0.5, cd: 40, when: () => !!S.flags.relation && (S.rel?.partner ?? 60) < 40,
    t: '„Du bist nie da, und wenn, dann denkst du an den nächsten Kampf.“ Deine Beziehung ist am Ende.',
    o: [['Es tut weh', () => {
      S.flags.relation = false;
      S.flags.partner = null;
      S.boxer.morale = Math.max(0, S.boxer.morale - 15);
      return 'Moral −15. Das Training ist jetzt dein Ventil.';
    }]],
  },
  {
    id: 'nutri', w: 0.7, cd: 40, when: () => S.money > 1500,
    t: 'Eine Ernährungsberaterin bietet dir einen individuellen Plan an. 800 €.',
    o: [
      ['Buchen', () => {
        S.money -= 800;
        S.boxer.kgOver -= 1.2;
        S.boxer.energy = Math.min(100, S.boxer.energy + 10);
        return 'Gewicht −1,2 kg, mehr Energie.';
      }],
      ['Nein danke', () => 'Du isst weiter, was Papa Jupp empfiehlt: Nudeln.'],
    ],
  },
  {
    id: 'bookie', w: 0.5, cd: 52, when: () => !S.amateur && S.fame > 10,
    t: 'Ein Mann aus einem Wettbüro will „nur ein paar Infos“ über deine Form vor dem nächsten Kampf. 3.000 € bar.',
    o: [
      ['Infos verkaufen', () => {
        S.money += 3000;
        S.gangHeat += 8;
        if (chance(0.2)) {
          S.fame = Math.max(0, S.fame - 6);
          return 'Ein Journalist bekommt Wind davon. 3.000 € kassiert, Bekanntheit −6.';
        }
        return '3.000 € in der Jackentasche. Ganz sauber war das nicht.';
      }],
      ['Rauswerfen', () => {
        S.boxer.morale = Math.min(100, S.boxer.morale + 3);
        return 'Du lässt dich nicht kaufen.';
      }],
    ],
  },
  {
    id: 'school', w: 0.7, cd: 40, when: () => S.fame > 5,
    t: 'Eine Schule aus deinem alten Viertel lädt dich zu einem Projekttag gegen Gewalt ein.',
    o: [
      ['Hingehen', () => {
        S.boxer.morale = Math.min(100, S.boxer.morale + 8);
        S.boxer.energy = Math.max(0, S.boxer.energy - 5);
        promoFame(0.6);
        return 'Die Kids hängen an deinen Lippen. Moral +8.';
      }],
      ['Keine Zeit', () => 'Vielleicht nächstes Jahr.'],
    ],
  },
  {
    id: 'game', w: 0.4, cd: 80, max: 1, when: () => S.fame > 45,
    t: 'Ein Spieleentwickler will dich als spielbaren Boxer in sein nächstes Boxspiel aufnehmen.',
    o: [['Lizenz verkaufen', () => {
      const pay = Math.round((20000 + S.fame * 2000) / 1000) * 1000;
      S.money += pay;
      promoFame(2);
      return `Lizenzgebühr: ${eur(pay)}. Jetzt kannst du dich selbst spielen.`;
    }]],
  },
  {
    id: 'taxes', w: 0.6, cd: 52, when: () => S.earnings > 100000,
    t: 'Post vom Finanzamt: Nachzahlung für die letzten Jahre. Dein Steuerberater hat sich verrechnet.',
    o: [['Zahlen', () => {
      const amt = Math.round((S.earnings * rand(0.03, 0.07)) / 100) * 100;
      S.money -= amt;
      return `Nachzahlung: ${eur(amt)}.`;
    }]],
  },
  {
    id: 'blunder', w: 0.6, cd: 40, when: () => S.fame > 15,
    t: 'Live-Interview nach dem Training. Der Moderator provoziert dich mit Fragen über deine letzte Niederlage.',
    o: [
      ['Ruhig bleiben', () => {
        promoFame(0.5);
        return 'Souverän. Kommentatoren loben deine Reife.';
      }],
      ['Kontern', () => {
        if (chance(0.5)) {
          promoFame(1.5);
          S.hype = Math.min(100, S.hype + 8);
          return 'Dein Spruch wird zum Meme. Hype +8.';
        }
        S.fame = Math.max(0, S.fame - 2);
        return 'Das ging nach hinten los. Bekanntheit −2.';
      }],
    ],
  },
  {
    id: 'camp', w: 0.6, cd: 52, when: () => S.money > 3000,
    t: 'Einladung in ein Trainingslager in Kuba: zwei Wochen mit Olympiatrainern. Flug und Unterkunft 2.500 €.',
    o: [
      ['Fliegen', () => {
        S.money -= 2500;
        const keys = ['spd', 'def', 'iq', 'ref', 'sta'];
        const k1 = pick(keys), k2 = pick(keys);
        S.boxer.stats[k1] = Math.min(99, S.boxer.stats[k1] + 1.5);
        S.boxer.stats[k2] = Math.min(99, S.boxer.stats[k2] + 1);
        S.boxer.energy = Math.max(0, S.boxer.energy - 15);
        const n = (k) => STATS.find((x) => x[0] === k)[1];
        return `Harte Schule: ${n(k1)} +1,5, ${n(k2)} +1.`;
      }],
      ['Zu teuer', () => 'Du bleibst im heimischen Gym.'],
    ],
  },
  {
    id: 'cousin', w: 0.5, cd: 80, max: 1, when: () => !S.amateur && S.money > 5000,
    t: 'Dein Cousin will unbedingt in dein Team – als „Assistent“. 300 € die Woche, Ahnung hat er keine.',
    o: [
      ['Einstellen', () => {
        S.flags.cousin = true;
        S.boxer.morale = Math.min(100, S.boxer.morale + 10);
        return 'Familie hält zusammen. Moral +10 (und 300 €/Woche, die du dir selbst abziehen musst).';
      }],
      ['Ablehnen', () => {
        S.boxer.morale = Math.max(0, S.boxer.morale - 6);
        return 'Beim nächsten Familienfest ist die Stimmung kühl. Moral −6.';
      }],
    ],
  },
  {
    id: 'hater', w: 0.6, cd: 30, when: () => S.fame > 20,
    t: 'Ein Youtuber zerlegt in einem Video deine Technik. Zwei Millionen Aufrufe.',
    o: [
      ['Antwortvideo drehen', () => {
        promoFame(1);
        S.boxer.morale = Math.max(0, S.boxer.morale - 3);
        return 'Die Kommentare sind gespalten, aber alle reden über dich.';
      }],
      ['Nicht lesen, trainieren', () => {
        S.boxer.morale = Math.max(0, S.boxer.morale - 5);
        return 'Es nagt trotzdem. Moral −5.';
      }],
    ],
  },
  {
    id: 'champspar', w: 0.4, cd: 78, max: 2, when: () => S.fame > 30 && !S.amateur,
    t: 'Ein amtierender Weltmeister einer anderen Gewichtsklasse lädt dich als Sparringspartner in sein Camp ein.',
    o: [
      ['Annehmen', () => {
        S.boxer.stats.iq = Math.min(99, S.boxer.stats.iq + 2);
        S.boxer.stats.def = Math.min(99, S.boxer.stats.def + 1);
        S.boxer.energy = Math.max(0, S.boxer.energy - 20);
        addBrain(1);
        promoFame(1);
        return 'Du lernst auf höchstem Niveau. Boxverstand +2, Defensive +1.';
      }],
      ['Absagen', () => 'Du willst dir nicht in die Karten schauen lassen.'],
    ],
  },
  {
    id: 'casino', w: 0.5, cd: 40, when: () => S.money > 4000 && !S.amateur,
    t: 'Nach dem Training wollen die Jungs ins Casino. „Nur ein bisschen Spaß.“',
    o: [
      ['Mitgehen und 2.000 € setzen', () => {
        if (chance(0.45)) {
          S.money += 2000;
          return 'Glück gehabt: +2.000 €. Das ist der gefährlichste Ausgang.';
        }
        S.money -= 2000;
        return '−2.000 €. Das Haus gewinnt immer.';
      }],
      ['Nach Hause gehen', () => 'Du schläfst. Dein Konto auch.'],
    ],
  },
  {
    id: 'random_test', w: 0.6, cd: 26, when: () => !S.amateur && S.boxer.doping > 0,
    t: 'Klingeln um 6 Uhr morgens: unangekündigte Dopingkontrolle.',
    o: [['Becher nehmen', () => {
      if (chance(0.6)) {
        S.boxer.ban = 52;
        S.boxer.susp = Math.max(S.boxer.susp, 52);
        S.fame = Math.max(0, S.fame - 25);
        S.sponsors = [];
        S.boxer.doping = 0;
        log('Positive Trainingskontrolle – 12 Monate Sperre.', 'bad');
        return 'POSITIV. 12 Monate Sperre, alle Sponsoren weg.';
      }
      return 'Negativ. Diesmal.';
    }]],
  },
  {
    id: 'scam', when: () => S.money > 150000 && !S.scam && !S.flags.scammed,
    t: () => `Ein Finanzberater mit teurem Anzug: „Garantiert 20 % im Jahr, kein Risiko. Meine anderen Sportler-Kunden sind begeistert.“ Er möchte ${eur(Math.round(S.money * 0.4 / 1000) * 1000)}.`,
    o: [
      ['Investieren', () => {
        const amt = Math.round((S.money * 0.4) / 1000) * 1000;
        S.money -= amt;
        S.scam = { amount: amt, at: S.week + randi(8, 20) };
        S.flags.scammed = true;
        return 'Er schickt dir jede Woche schöne Kontoauszüge.';
      }],
      ['Ablehnen', () => {
        S.flags.scammed = true;
        return 'Garantierte 20 % gibt es nicht. Gute Entscheidung.';
      }],
    ],
  },
  {
    id: 'friend', w: 0.6, cd: 52, max: 2, when: () => S.money > 2500,
    t: 'Ein alter Freund aus dem Viertel steckt in Schwierigkeiten und braucht 1.500 €.',
    o: [
      ['Helfen', () => {
        S.money -= 1500;
        S.boxer.morale += 6;
        return 'Er wird es dir nie vergessen. Moral +6.';
      }],
      ['Nein sagen', () => {
        S.boxer.morale -= 6;
        return 'Fühlt sich nicht gut an. Moral −6.';
      }],
    ],
  },
  {
    id: 'talk', w: 0.8, cd: 30, when: () => S.fame > 15 && idleWeeks() <= 20,
    t: 'Einladung in eine Late-Night-Talkshow.',
    o: [
      ['Hingehen', () => {
        const g = promoFame(2);
        S.boxer.energy -= 10;
        return g ? `Du bist witzig und sympathisch. +${g.toFixed(1)} Bekanntheit.` : 'Nett, aber ohne große Siege interessiert es kaum jemanden.';
      }],
      ['Absagen', () => 'Fokus aufs Training.'],
    ],
  },
  {
    id: 'legend', w: 0.5, cd: 78, max: 2, when: () => true,
    t: 'Ein ehemaliger Champion besucht dein Gym und bietet eine Sparringswoche an.',
    o: [
      ['Mitmachen', () => {
        S.boxer.stats.iq = Math.min(99, S.boxer.stats.iq + 1.5);
        S.boxer.stats.ref = Math.min(99, S.boxer.stats.ref + 1);
        S.boxer.energy -= 15;
        addBrain(0.5);
        return 'Er zeigt dir Tricks, die in keinem Buch stehen. Boxverstand +1,5, Reflexe +1.';
      }],
      ['Lieber nicht', () => 'Vielleicht ein anderes Mal.'],
    ],
  },
  {
    id: 'rival', w: 0.8, cd: 20, when: () => S.rivals.length > 0,
    t: () => `Dein Rivale ${byId(S.pool, S.rivals[0])?.name || 'von damals'} macht sich online über dich lustig.`,
    o: [
      ['Zurückschießen', () => {
        promoFame(1);
        S.hype += 10;
        return 'Das Netz liebt die Fehde. Hype +10.';
      }],
      ['Ignorieren', () => {
        S.boxer.morale -= 3;
        return 'Du schluckst es runter. Moral −3.';
      }],
    ],
  },
  {
    id: 'news', w: 0.7, cd: 40, when: () => !S.amateur,
    t: 'Die Lokalzeitung bringt eine Reportage über deinen Weg vom Hinterhof-Gym nach oben.',
    o: [['Schön', () => {
      const g = promoFame(1.2);
      return g ? `+${g.toFixed(1)} Bekanntheit.` : 'Nette Geschichte.';
    }]],
  },
  {
    id: 'gym', w: 0.5, max: 1, when: () => !S.flags.gym && S.money > 4000,
    t: 'Du könntest dir eigenes Trainingsequipment (Ring, Säcke, Kraftraum) für 3.500 € zulegen.',
    o: [
      ['Kaufen', () => {
        S.money -= 3500;
        S.flags.gym = true;
        return 'Ab jetzt +10 % Trainingseffekt.';
      }],
      ['Nein', () => 'Das Vereinsgym reicht.'],
    ],
  },
  // ---- small invitations: going costs energy, saying no costs the relationship ----
  {
    id: 'dinner', w: 1, cd: 7, when: () => S.home !== 'eltern' || chance(0.5),
    t: 'Mama lädt zum Sonntagsessen ein.',
    o: [
      ['Komme gern', () => {
        S.boxer.energy -= 8;
        S.boxer.morale += 4;
        S.boxer.kgOver += 0.4;
        return 'Rouladen, Klöße, Fragen nach der Freundin. Energie −8, Moral +4, Gewicht +0,4 kg.';
      }],
      ['Keine Zeit, Training', () => 'Mama schreibt nur noch „Ok.“.'],
    ],
  },
  {
    id: 'brohang', w: 1, cd: 6, when: () => true,
    t: 'Dein bester Kumpel will heute Abend zocken, Pizza ist schon bestellt.',
    o: [
      ['Bin dabei', () => {
        S.boxer.energy -= 8;
        S.boxer.morale += 5;
        return 'Bis zwei Uhr nachts. Energie −8, Moral +5.';
      }],
      ['Muss früh ins Bett', () => '„Langweiler.“ 🙄'],
    ],
  },
  {
    id: 'date', w: 1.2, cd: 5, when: () => !!S.flags.relation,
    t: 'Deine Freundin will heute Abend ins Kino – du hattest es versprochen.',
    o: [
      ['Klar, ich hol dich ab', () => {
        S.boxer.energy -= 7;
        S.boxer.morale += 6;
        return 'Popcorn, schlechter Film, guter Abend. Energie −7, Moral +6.';
      }],
      ['Training geht vor', () => 'Sie liest die Nachricht und antwortet nicht.'],
    ],
  },
  {
    id: 'coachx', w: 1, cd: 6, when: () => S.team.trainer !== 'none',
    t: 'Dein Trainer will nach dem Training noch zwei Stunden Videoanalyse machen.',
    o: [
      ['Ich bleib', () => {
        S.boxer.energy -= 6;
        S.boxer.stats.iq = Math.min(99, S.boxer.stats.iq + 0.6);
        return 'Ihr geht jede Runde Bild für Bild durch. Boxverstand +0,6, Energie −6.';
      }],
      ['Heute nicht', () => 'Er nickt nur. Gefallen hat es ihm nicht.'],
    ],
  },
  {
    id: 'family', w: 0.7, cd: 30, when: () => true,
    t: 'Familienfeier am Wochenende. Deine Mutter fragt, ob du kommst.',
    o: [
      ['Hinfahren', () => {
        S.boxer.morale += 8;
        S.boxer.energy += 15;
        S.boxer.kgOver += 0.8;
        return 'Gutes Essen, gute Gespräche. Moral +8, Gewicht +0,8 kg.';
      }],
      ['Trainieren', () => {
        S.boxer.morale -= 5;
        return 'Disziplin. Aber das schlechte Gewissen bleibt. Moral −5.';
      }],
    ],
  },
  {
    id: 'police', when: () => S.heat > 30,
    t: 'Die Polizei ermittelt wegen illegaler Straßenkämpfe. Ein Anwalt kostet 4.000 €.',
    o: [
      ['Anwalt nehmen', () => {
        S.money -= 4000;
        S.heat = 0;
        return 'Verfahren eingestellt.';
      }],
      ['Aussitzen', () => {
        if (chance(0.5)) {
          S.money -= 2500;
          S.fame = Math.max(0, S.fame - 4);
          S.heat = 10;
          return 'Strafbefehl über 2.500 € – und die Presse weiß es. Bekanntheit −4.';
        }
        S.heat = 15;
        return 'Glück gehabt. Diesmal.';
      }],
    ],
  },
  {
    id: 'brain', when: () => S.boxer.brain > 60 && !S.flags.brainWarn,
    t: 'Der Ringarzt schaut dich lange an: Deine neurologischen Werte verschlechtern sich. Wiederholte Kopftreffer erhöhen das Risiko für dauerhafte Hirnschäden (CTE).',
    o: [
      ['Verstanden', () => {
        S.flags.brainWarn = true;
        return 'Ab 95 % verlierst du die Lizenz.';
      }],
    ],
  },
  {
    id: 'sponsor', cd: 14, when: () => eligibleSponsor() != null && idleWeeks() <= 12 && chance(clamp(S.fame / 60, 0.12, 0.7)),
    t: () => `${eligibleSponsor().n} möchte dich als Markenbotschafter: ${eur(Math.round(eligibleSponsor().pay * (mgr().spons || 1)))} pro Woche für ${eligibleSponsor().wk} Wochen${eligibleSponsor().clause ? (eligibleSponsor().clause === 'street' ? ' (Klausel: keine illegalen Kämpfe)' : ' (Klausel: Kündigung bei K.o.-Niederlage)') : ''}.`,
    o: [
      ['Unterschreiben', () => {
        const sp = eligibleSponsor();
        S.sponsors.push({ id: sp.id, pay: Math.round(sp.pay * (mgr().spons || 1)), left: sp.wk, since: S.week });
        log(`Sponsorvertrag mit ${sp.n}.`, 'good');
        return 'Deal!';
      }],
      ['Ablehnen', () => 'Vielleicht kommt was Besseres.'],
    ],
  },
  {
    id: 'promoter', cd: 8, when: () => !S.amateur && !S.team.promoter && eligiblePromoter() != null && S.rec.w >= 2 && idleWeeks() <= 16,
    t: () => {
      const p = eligiblePromoter();
      return `${p.n} bietet dir einen Vertrag: ${p.fights} Kämpfe, Gagen ×${p.purse.toFixed(2)}, Handgeld ${eur(p.bonus)}. ${p.d}`;
    },
    o: [
      ['Unterschreiben', () => {
        const p = eligiblePromoter();
        S.team.promoter = { id: p.id, left: p.fights };
        S.money += p.bonus;
        log(`Promotervertrag bei ${p.n}.`, 'good');
        return `Willkommen bei ${p.n}!`;
      }],
      ['Ablehnen', () => 'Du bleibst unabhängig – vorerst.'],
    ],
  },
];
// exclusive brands only talk to you through certain managers
export const spOpen = (x) => !x.mgr || x.mgr.includes(S.team.manager);
function eligibleSponsor() {
  const have = new Set(S.sponsors.map((s) => s.id));
  const l = SPONSORS.filter((s) => S.fame >= s.fame && !have.has(s.id) && spOpen(s));
  if (!l.length) return null;
  if (S.spOffer && l.some((x) => x.id === S.spOffer)) return byId(SPONSORS, S.spOffer);
  const top = l.slice().sort((a, b) => b.fame - a.fame).slice(0, 4);
  S.spOffer = pick(top).id;
  return byId(SPONSORS, S.spOffer);
}
function eligiblePromoter() {
  const l = PROMOTERS.filter((p) => S.fame >= p.fame);
  return l.length ? l[l.length - 1] : null;
}
// events have cooldowns (cd, weeks), a per-career maximum (max) and weights (w); the last one never repeats directly
function eventReady(e) {
  const L = (S.evLog || (S.evLog = {}))[e.id];
  if (L && e.max && L.n >= e.max) return false;
  if (L && S.week - L.last < (e.cd ?? 26)) return false;
  if (S.lastEvent === e.id) return false;
  if (EVMSG[e.id] && EVMSG[e.id][0] === 'coach' && S.team.trainer === 'none') return false;
  return e.when();
}
function rollEvent(only = null) {
  const pri = only ? [] : EVENTS.filter((e) => (e.id === 'promoter' || e.id === 'sponsor' || e.id === 'brain') && eventReady(e));
  const pool = only ? EVENTS.filter((e) => only.includes(e.id) && eventReady(e)) : pri.length && chance(0.6) ? pri : EVENTS.filter(eventReady);
  if (!pool.length) return null;
  const e = wpick(pool.map((x) => [x, x.w ?? 1]));
  const L = S.evLog[e.id] || (S.evLog[e.id] = { n: 0, last: 0 });
  L.n++;
  L.last = S.week;
  S.lastEvent = e.id;
  if (e.id === 'legend') S.legendNow = pick(LEGENDS);
  if (e.id === 'love') S.flags.partner = pick(['Lea', 'Mia', 'Sarah', 'Nina', 'Julia', 'Lena', 'Aylin', 'Sophie']);
  const t = typeof e.t === 'function' ? e.t() : e.t;
  const m = EVMSG[e.id] || [];
  const from = e.id === 'sponsor' ? 'sp:' + eligibleSponsor().id : e.id === 'promoter' ? 'pr:' + eligiblePromoter().id : m[0];
  const msg = e.id === 'sponsor' ? `Hallo ${firstName()}! ${t}` : typeof m[1] === 'function' ? m[1]() : m[1];
  return { id: e.id, t, o: e.o.map((x) => x[0]), from, msg, def: m[2] };
}
export function resolveEvent(i, auto = false) {
  const ev = S.event;
  if (!ev) return '';
  S.event = null;
  if (ev.th && !auto) postMsg(ev.th, ev.o[i], { me: true });
  let msg = '';
  if (ev.crit) msg = resolveCritical(ev, ev.keys[i]);
  else if (ev.id === 'scoutSp' || ev.id === 'scoutPr') msg = resolveScout(ev, i);
  else if (ev.id === 'showinv') msg = resolveShow(ev, i);
  else if (/^bro\d/.test(ev.id)) msg = resolveStory(ev.id, i);
  else {
    const def = EVENTS.find((e) => e.id === ev.id);
    msg = def ? def.o[i][1]() : '';
  }
  relEvent(ev, i, auto);
  S.boxer.morale = clamp(S.boxer.morale, 0, 100);
  S.boxer.energy = clamp(S.boxer.energy, 0, 100);
  S.fame = clamp(S.fame, 0, 100);
  if (ev.th && msg && !auto) postMsg(ev.th, msg, { sys: true });
  if (ev.id === 'sponsor') S.spOffer = null;
  if (!S.event && S.evQueue && S.evQueue.length) S.event = S.evQueue.shift();
  save();
  return msg;
}

// ---------- housing, overdraft & loans ----------
// rent is per month (as people think about it), charged weekly
export const HOMES = [
  { id: 'eltern', n: 'Bei den Eltern', d: 'Keine Miete. Geht bis 20 – und nur, solange du keinen Ärger machst.', rent: 0, food: 45, mood: 0 },
  { id: 'wg', n: 'WG-Zimmer', d: 'Billig und laut. Die Mitbewohner klauen deinen Proteinshake.', rent: 480, food: 140, mood: 0 },
  { id: 'wohnung', n: 'Eigene Wohnung', d: 'Zwei Zimmer, Ruhe zum Regenerieren. Moral +0,4 pro Woche.', rent: 950, food: 160, mood: 0.4 },
  { id: 'loft', n: 'Loft in der Stadt', d: 'Dachterrasse, eigener Kraftraum. Moral +0,8 pro Woche.', rent: 2400, food: 220, mood: 0.8, fame: 25 },
  { id: 'villa', n: 'Villa mit Gym', d: 'Pool, Heimkino, Ring im Keller. Moral +1,5 pro Woche.', rent: 9000, food: 400, mood: 1.5, fame: 55 },
];
export const DISPO = 2500;
const DISPO_RATE = 0.12;
export const perWeek = (monthly) => (monthly * 12) / 52;
export const home = () => byId(HOMES, S.home) || HOMES[1];
export const LOANS = {
  bank: { n: 'Bankkredit', rate: 0.09, weeks: 52 },
  family: { n: 'Darlehen der Eltern', rate: 0, weeks: 26 },
  shark: { n: 'Kredithai „Onkel Dragan“', rate: 0.4, weeks: 26 },
};
function loanPay(type, amount) {
  const L = LOANS[type], r = L.rate / 52, n = L.weeks;
  return r ? (amount * r) / (1 - Math.pow(1 + r, -n)) : amount / n;
}
export function loanRate(type, amount) {
  return loanPay(type, amount);
}
export function loanDesc(type, amount) {
  const L = LOANS[type];
  return `${eur(amount)} · ${L.rate ? Math.round(L.rate * 100) + ' % Zinsen' : 'zinsfrei'} · ${eur(loanPay(type, amount))} pro Woche, ${L.weeks} Wochen`;
}
export function weeklyCosts() {
  const H = home(), T = trainer();
  const items = [[H.id === 'eltern' ? 'Miete (wohnst bei den Eltern)' : `Miete ${H.n} (${eur(H.rent)}/Monat)`, -perWeek(H.rent)], [`Essen & Alltag (${diet().n})`, -H.food * diet().food], [`Gym-Beitrag ${gym().n}`, -gym().fee]];
  if (T.wk) items.push([`Trainer-Fixum ${T.n}`, -T.wk]);
  for (const l of S.loans) items.push([`Rate ${l.n}`, -l.pay]);
  const up = S.items.reduce((x, o) => x + LUXURY.find((l) => l.id === o.id).upkeep, 0);
  if (up) items.push(['Unterhalt Luxus', -up]);
  const inc = S.assets.reduce((x, o) => x + assetIncome(o), 0);
  if (inc) items.push(['Erträge aus Besitz', inc]);
  if (S.gangJob) items.push(['Türsteher-Job', S.gangJob.pay]);
  if (S.flags.cousin) items.push(['Cousin als „Assistent“', -300]);
  if (S.money < 0) items.push(['Dispozinsen (12 % p. a.)', (S.money * DISPO_RATE) / 52]);
  const spon = S.sponsors.reduce((x, y) => x + y.pay, 0);
  if (spon) items.push(['Sponsoren', spon]);
  return items;
}
export function canMove(h) {
  if (h.id === S.home) return 'Hier wohnst du';
  if (h.id === 'eltern') return S.flags.kickedOut ? 'Rausgeworfen' : S.boxer.age >= 21 ? 'Ab 21 vorbei' : null;
  if (h.fame && S.fame < h.fame) return `Ab ${h.fame} Bekanntheit`;
  if (S.money - h.rent * 2 < -DISPO) return `Kaution ${eur(h.rent * 2)} fehlt`;
  return null;
}
export function moveTo(id, forced = false) {
  const h = byId(HOMES, id);
  if (!h || (!forced && canMove(h))) return '';
  const dep = h.id === 'eltern' ? 0 : h.rent * 2;
  S.money -= dep;
  S.home = id;
  log(`Umzug: ${h.n}${dep ? ` (Kaution ${eur(dep)})` : ''}.`, 'team');
  save();
  return `Neues Zuhause: ${h.n}.${dep ? ` Kaution: ${eur(dep)}.` : ''}`;
}
export function bankLimit() {
  if (S.flags.schufa) return 0;
  const income = (!S.amateur && proFights() > 0) || S.sponsors.length > 0;
  if (!income) return 0;
  const open = S.loans.filter((l) => l.type === 'bank').reduce((x, l) => x + l.rest, 0);
  return Math.max(0, Math.floor((5000 + S.fame * 1500 + S.rec.w * 500 - open) / 500) * 500);
}
export function takeLoan(type, amount) {
  const L = LOANS[type];
  S.loans.push({ id: uid(), type, n: L.n, rest: amount, rate: L.rate, pay: Math.round(loanPay(type, amount) * 100) / 100, left: L.weeks });
  S.money += amount;
  if (type === 'family') S.flags.familyLoan = true;
  log(`${L.n}: ${eur(amount)} aufgenommen.`, 'bad');
  save();
  return `${L.n} über ${eur(amount)} aufgenommen. Rate: ${eur(loanPay(type, amount))} pro Woche.`;
}
export function payOff(id) {
  const l = byId(S.loans, id);
  if (!l) return '';
  if (S.money - l.rest < -DISPO) return 'Dafür reicht dein Geld nicht.';
  S.money -= l.rest;
  S.loans = S.loans.filter((x) => x !== l);
  log(`${l.n} vorzeitig abgelöst.`, 'good');
  save();
  return `${l.n} abgelöst (${eur(l.rest)}).`;
}
function financeWeek(out) {
  const B = S.boxer, H = home();
  S.money -= perWeek(H.rent) + H.food * diet().food + trainer().wk + gym().fee;
  if (H.mood) B.morale = Math.min(100, B.morale + H.mood);
  for (const l of S.loans) {
    const interest = (l.rest * l.rate) / 52;
    const pay = Math.min(l.pay, l.rest + interest);
    l.rest = Math.max(0, l.rest + interest - pay);
    l.left--;
    S.money -= pay;
  }
  const done = S.loans.filter((l) => l.rest < 1 || l.left <= 0);
  for (const l of done) {
    S.money -= l.rest;
    out.push(`${l.n} komplett abbezahlt.`);
  }
  S.loans = S.loans.filter((l) => !done.includes(l));
  if (S.money < 0) S.money += (S.money * DISPO_RATE) / 52;
  autoCredit(out);
  if (S.home === 'eltern' && B.age >= 21) critical(moveEvent('age'));
}
function debtCheck(out) {
  const B = S.boxer;
  staffWeek(out);
  if (S.money < 0) B.morale = Math.max(0, B.morale - 1.5);
  if (S.event && S.event.id === 'mustloan') return;
  if (S.money >= -DISPO) {
    S.flags.overWeeks = 0;
    return;
  }
  S.flags.overWeeks = (S.flags.overWeeks || 0) + 1;
  B.morale = Math.max(0, B.morale - 6);
  if (S.loans.some((l) => l.type === 'shark') && chance(0.4)) {
    const inj = addInjury(pick(['rib', 'hand', 'nose']));
    const l = S.loans.find((x) => x.type === 'shark');
    l.rest *= 1.1;
    out.push(`Onkel Dragans Leute haben dich besucht: ${inj}. Die Schuld wächst um 10 %.`);
    log('Geldeintreiber vor der Tür.', 'bad');
  }
  if (S.flags.overWeeks >= 4 && !S.flags.schufa) {
    S.flags.schufa = true;
    out.push('Die Bank kündigt dein Konto: negativer Schufa-Eintrag. Keine Bankkredite mehr.');
    log('Schufa-Eintrag.', 'bad');
  }
  critical(debtEvent());
}
// weeks in the red: people who work for you want to be paid
function staffQuit(th, msg, t, posted) {
  const ev = { id: 'staffquit', crit: true, def: 0, from: th, msg, t, o: ['Verstanden'], keys: ['ok'] };
  // the coach already said it in his own chat
  if (posted) Object.assign(ev, { posted: true, w: S.week, th });
  critical(ev, true);
}
function staffWeek(out) {
  const B = S.boxer;
  S.flags.minusWeeks = S.money < 0 ? (S.flags.minusWeeks || 0) + 1 : 0;
  const w = S.flags.minusWeeks;
  if (!w) return;
  const T = trainer();
  if (w === 3 && T.id !== 'none' && T.wk) postMsg('coach', `Mein Fixum ist seit drei Wochen nicht gekommen. Ich mach das nicht ewig umsonst – kümmer dich drum.`);
  if (w === 5 && T.id !== 'none' && T.wk) {
    coachLeaves('Du kannst mich nicht bezahlen, also bin ich weg. Melde dich, wenn dein Konto wieder im Plus ist.', 8, 8);
    staffQuit('excoach:' + T.id, `${T.n}: Du kannst mich nicht bezahlen, also bin ich weg.`, `${T.n} kündigt: Seit fünf Wochen ist dein Konto im Minus, sein Fixum bleibt aus. Ohne Trainer kannst du nicht trainieren, und im Kampf fehlt dir die Ecke: alle Werte −14 %.`, true);
    out.push(`${T.n} hat gekündigt.`);
  }
  if (w === 7 && S.team.cutman !== 'none') {
    const c = byId(CUTMEN, S.team.cutman);
    S.team.cutman = 'none';
    log(`${c.n} kündigt – kein Geld.`, 'bad');
    B.morale = Math.max(0, B.morale - 5);
    staffQuit('unknown', `${c.n}: Ich arbeite nicht für jemanden, der seine Rechnungen nicht zahlt.`, `${c.n} kündigt: Dein Konto ist seit sieben Wochen im Minus. Ohne Cutman bluten Cuts länger, und ab 8 Runden fehlen dir im Kampf 5 % auf alle Werte.`);
    out.push(`${c.n} hat gekündigt.`);
  }
  if (w === 9 && S.team.manager !== 'none') {
    const m = mgr();
    S.team.manager = 'none';
    log(`${m.n} kündigt – kein Geld.`, 'bad');
    B.morale = Math.max(0, B.morale - 5);
    staffQuit('manager', `${m.n}: Ich kann dich nicht mehr vertreten, solange du pleite bist.`, `${m.n} kündigt: Neun Wochen im Minus. Ohne Manager verhandelst du selbst – weniger und schlechtere Angebote.`);
    out.push(`${m.n} hat gekündigt.`);
  }
  // even the club coach gives up after three months of nothing
  if (w === 12 && T.id === 'jupp') {
    coachLeaves('Junge, ich mach das seit Monaten für nix. So geht das nicht. Ich bin raus.', 8, 6);
    staffQuit('excoach:' + T.id, `${T.n}: Ich mach das seit Monaten für nix. Ich bin raus.`, `${T.n} hört auf: Dein Konto ist seit zwölf Wochen im Minus. Ohne Trainer kannst du nicht trainieren, und im Kampf fehlt dir die Ecke: alle Werte −14 %.`, true);
    out.push(`${T.n} hat aufgehört.`);
  }
}
function critical(ev, queue) {
  if (queue && S.event) {
    (S.evQueue || (S.evQueue = [])).push(ev);
    return;
  }
  if (S.event && S.event.crit) return;
  if (S.event) (S.evQueue || (S.evQueue = [])).unshift(S.event);
  S.event = ev;
}
function kickOut() {
  S.flags.kickedOut = true;
  S.boxer.morale = Math.max(0, S.boxer.morale - 15);
  log('Bei den Eltern rausgeflogen.', 'bad');
  S.event = moveEvent('kick');
}
function moveEvent(reason) {
  const opts = ['wg', 'wohnung'].map((id) => byId(HOMES, id));
  return {
    id: 'move', crit: true,
    msg: reason === 'kick'
      ? 'Wir haben lange geredet, Papa und ich. Es geht so nicht weiter: Du musst ausziehen, und zwar jetzt. Ab sofort zahlst du Miete – die Kaution (2 Monatsmieten) ist gleich fällig. 💔'
      : `Schatz, du bist jetzt ${age()}. Papa und ich finden, es ist Zeit für die eigenen vier Wände 🏠 Die Kaution (2 Monatsmieten) ist gleich fällig. Wo willst du hin?`,
    t: reason === 'kick'
      ? 'Deine Eltern haben genug: Du musst sofort ausziehen. Ab jetzt zahlst du Miete, und die Kaution (2 Monatsmieten) ist sofort fällig.'
      : `Du bist ${age()}. Deine Eltern finden, es ist Zeit für die eigenen vier Wände. Ab jetzt zahlst du Miete, und die Kaution (2 Monatsmieten) ist sofort fällig.`,
    o: opts.map((h) => `${h.n}: ${eur(h.rent)} pro Monat, Kaution ${eur(h.rent * 2)}`),
    keys: opts.map((h) => 'move:' + h.id),
  };
}
function debtEvent() {
  const opts = [];
  const bl = bankLimit();
  if (bl >= 1000) opts.push(['bank', Math.min(bl, Math.max(3000, Math.ceil((-S.money + 2000) / 500) * 500))]);
  if (S.home === 'eltern' && !S.flags.familyLoan) opts.push(['family', 2000]);
  if (S.loans.filter((l) => l.type === 'shark').length < 2) opts.push(['shark', 8000]);
  const why = bl >= 1000 ? '' : S.flags.schufa ? ' Die Bank gibt dir nichts mehr (Schufa).' : ' Einen Bankkredit bekommst du nicht: kein regelmäßiges Einkommen (Profikämpfe oder Sponsoren).';
  return {
    id: 'debt', crit: true,
    msg: `Guten Tag, Ihr Konto steht bei ${eur(S.money)}. Mehr als ${eur(DISPO)} Dispo können wir Ihnen nicht einräumen. Bitte gleichen Sie aus – nach 4 Wochen über dem Limit erfolgt ein Schufa-Eintrag.${bl >= 1000 ? ' Gern beraten wir Sie zu einem Ratenkredit.' : S.flags.schufa ? '' : ' Ohne regelmäßiges Einkommen können wir Ihnen leider keinen Kredit anbieten.'}`,
    t: `Dein Konto steht bei ${eur(S.money)}. Mehr als ${eur(DISPO)} Dispo gibt dir die Bank nicht. Jede Woche über dem Limit drückt die Moral, nach 4 Wochen droht ein Schufa-Eintrag.${why}`,
    o: [...opts.map(([t, a]) => `${LOANS[t].n}: ${loanDesc(t, a)}`), 'Erst mal nichts tun'],
    keys: [...opts.map(([t, a]) => `loan:${t}:${a}`), 'none'],
  };
}
function resolveCritical(ev, key) {
  if (!key || key === 'none') return 'Du hoffst auf den nächsten Zahltag.';
  const [kind, a, b] = key.split(':');
  if (kind === 'move') return moveTo(a, true);
  if (kind === 'loan') return takeLoan(a, +b);
  if (kind === 'graf') {
    if (a === 'yes') {
      S.grafOwed = true;
      return 'Du hast zugesagt. Sobald dein nächster Kampf steht, meldet er sich mit der Runde.';
    }
    gangRel('graf').anger += 2;
    S.gangDeal = null;
    return 'Du hast dem Grafen abgesagt. Der Deal ist geplatzt – und er vergisst nichts.';
  }
  return '';
}

// ---------- weight, nutrition, gyms, weight classes ----------
// kg per action (shown on the buttons)
export const WKG = { rest: 0.3, job: -0.1, party: 1, fight: 2 };
export const kgS = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';
export const diet = () => DIETS.find((d) => d.id === S.diet) || DIETS[1];
export const NOGYM = { id: 'none', n: 'Kein Gym', d: 'Park, Treppenhaus, Keller. Kein Sparring, kein Ring.', fee: 0, cut: 0, mult: 0.6, inj: 1.2, rec: 0, fame: 0 };
export const gym = () => (S.gym === 'none' ? NOGYM : GYMS.find((g) => g.id === S.gym) || GYMS[0]);
export function setDiet(id) {
  if (!DIETS.find((d) => d.id === id)) return '';
  S.diet = id;
  save();
  const d = diet();
  return `Ernährung: ${d.n} (${kgS(d.kg)} pro Woche).`;
}
export function canJoinGym(g) {
  if (g.id === S.gym) return 'Dein Gym';
  if (S.gymBan && S.gymBan[g.id]) return 'Hausverbot bis zum nächsten Kampf';
  if (g.pro && S.amateur) return 'Nur für Profis';
  if (S.fame < g.fame) return `Ab ${g.fame} Bekanntheit`;
  if (S.money - g.fee * 4 < -DISPO) return `${eur(g.fee * 4)} Aufnahme fehlt`;
  return null;
}
export function joinGym(id) {
  const g = GYMS.find((x) => x.id === id);
  if (!g || canJoinGym(g)) return '';
  S.money -= g.fee * 4;
  S.gym = id;
  S.gymSince = S.week;
  S.gymWarn = false;
  log(`Neues Gym: ${g.n}.`, 'team');
  save();
  return `Neues Gym: ${g.n}. Aufnahmegebühr: ${eur(g.fee * 4)}.`;
}
// expected weight on fight night if nothing else changes
export function weightForecast() {
  const w = weightInfo();
  if (!w.limit || !S.next) return null;
  const weeks = S.next.weeks;
  const est = S.boxer.kgOver + diet().kg * weeks;
  return { weeks, est, ok: est <= 0.05 };
}
export function canChangeClass(dir) {
  const to = S.boxer.wc + dir;
  if (to < 0 || to >= WEIGHTS.length) return 'Keine Klasse mehr';
  if (S.next) return 'Erst nach dem angesetzten Kampf';
  if (S.lastClassChange != null && S.week - S.lastClassChange < 26) return `Wieder in ${26 - (S.week - S.lastClassChange)} Wo.`;
  return null;
}
export function changeClass(dir) {
  if (canChangeClass(dir)) return '';
  const B = S.boxer;
  const from = WEIGHTS[B.wc], to = WEIGHTS[B.wc + dir];
  const body = (from.kg || 104) + B.kgOver;
  B.wc += dir;
  B.kgOver = body - (to.kg || 104);
  for (const k of ['pow', 'spd', 'chin']) {
    const d = (to[k] || 0) - (from[k] || 0);
    B.stats[k] = clamp(B.stats[k] + d, 5, 99);
    B.pot[k] = clamp(B.pot[k] + d, 20, 99);
  }
  const lost = myBelts();
  S.pool = genPool(B.wc);
  const belts = {};
  const top = S.pool.slice(0, 6).sort(() => Math.random() - 0.5);
  ORGS.forEach((org, i) => (belts[org.id] = top[i].id));
  S.belts = belts;
  S.rivals = [];
  S.rating = Math.round(S.rating - 80);
  S.offers = [];
  S.lastClassChange = S.week;
  log(`Wechsel ins ${to.n}${lost.length ? ' – Gürtel niedergelegt' : ''}.`, 'big');
  genOffers();
  save();
  const parts = [`Willkommen im ${to.n}. Gewicht jetzt ${weightInfo().txt}.`];
  if (lost.length) parts.push(`Deine Gürtel (${lost.map((o) => o.id).join(', ')}) sind frei geworden.`);
  parts.push(dir > 0 ? 'Gegner sind größer: Schlagkraft und Kinn steigen, Schnelligkeit sinkt.' : 'Gegner sind kleiner und schneller: Du wirst schneller, verlierst aber Wucht und Kinn.');
  return parts.join(' ');
}

// ---------- brain health ----------
// About a third of every brain injury is permanent; the rest can heal with time and rehab.
function addBrain(x) {
  const B = S.boxer;
  B.brain = clamp(B.brain + x, 0, 100);
  B.brainPerm = clamp((B.brainPerm || 0) + x * 0.35, 0, B.brain);
}
export const REHA_COST = 600;
export function doReha() {
  const B = S.boxer;
  const heal = Math.min(2.5, B.brain - (B.brainPerm || 0));
  S.money -= REHA_COST;
  B.brain -= heal;
  B.energy = Math.min(100, B.energy + 25);
  B.morale = Math.min(100, B.morale + 3);
  B.kgOver += WKG.rest;
  return [heal > 0.05 ? `Neuro-Reha: Hirnschäden −${heal.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %. Kosten ${eur(REHA_COST)}.` : `Neuro-Reha bringt nichts mehr: Der Rest (${Math.round(B.brainPerm)} %) ist dauerhaft.`];
}
export function brainEffects() {
  const B = S.boxer;
  // chinMalus (brain/20) lowers the KO threshold by 0.45 per point; one chin point = 0.08 -> brain * 0.28 chin points
  return { chin: B.brain * 0.28, ref: B.brain * 0.08, spd: B.brain * 0.04, perm: B.brainPerm || 0 };
}

// ---------- luxury, investments, assets ----------
function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const lux = (id) => LUXURY.find((x) => x.id === id);
export const owns = (id) => S.items.some((x) => x.id === id);
export function canBuyLux(it) {
  if (owns(it.id)) return 'Besitzt du';
  if (S.money - it.price < 0) return `Fehlt ${eur(it.price - S.money)}`;
  return null;
}
export function buyLux(id) {
  const it = lux(id);
  if (!it || canBuyLux(it)) return '';
  S.money -= it.price;
  S.items.push({ id, paid: it.price, w: S.week });
  const g = promoFame(it.fame);
  if (it.once) S.boxer.morale = Math.min(100, S.boxer.morale + it.once);
  log(`Gekauft: ${it.n}${it.price ? ' für ' + eur(it.price) : ''}.`, 'team');
  save();
  return `${it.n} gehört dir.${g ? ` Bekanntheit +${g.toLocaleString('de-DE', { maximumFractionDigits: 1 })}.` : it.fame ? ' Ohne große Siege beeindruckt das kaum jemanden.' : ''}${it.upkeep ? ` Laufende Kosten: ${eur(it.upkeep)} pro Woche.` : ''}`;
}
export function sellLux(id) {
  const o = S.items.find((x) => x.id === id);
  if (!o) return '';
  const it = lux(id);
  const val = Math.round(o.paid * it.resale);
  S.money += val;
  S.items = S.items.filter((x) => x !== o);
  save();
  return val ? `${it.n} verkauft für ${eur(val)}.` : `${it.n} aufgelöst.`;
}
export const invVal = () => Object.values(S.inv).reduce((a, b) => a + b, 0);
export function invest(id, amount) {
  const I = INVEST.find((x) => x.id === id);
  amount = Math.min(amount, Math.max(0, S.money));
  if (!I || amount < 100) return 'Nicht genug Geld auf dem Konto.';
  S.money -= amount;
  S.inv[id] = (S.inv[id] || 0) + amount * (1 - I.fee);
  save();
  return `${eur(amount)} in ${I.n} angelegt${I.fee ? ` (Gebühr ${eur(amount * I.fee)})` : ''}.`;
}
export function divest(id, share = 1) {
  const I = INVEST.find((x) => x.id === id);
  const v = (S.inv[id] || 0) * share;
  if (!I || v < 1) return '';
  S.inv[id] -= v;
  if (S.inv[id] < 1) delete S.inv[id];
  const net = v * (1 - I.fee);
  S.money += net;
  save();
  return `${I.n}: ${eur(net)} aufs Konto.`;
}
export function canBuyAsset(a) {
  if (S.assets.some((x) => x.id === a.id)) return 'Besitzt du';
  if (a.fame && S.fame < a.fame) return `Ab ${a.fame} Bekanntheit`;
  if (S.money < a.price) return `Fehlt ${eur(a.price - S.money)}`;
  return null;
}
export function buyAsset(id) {
  const a = ASSETS.find((x) => x.id === id);
  if (!a || canBuyAsset(a)) return '';
  S.money -= a.price;
  const failsAt = a.fail && chance(a.fail) ? S.week + randi(10, 45) : null;
  S.assets.push({ id, value: a.price, failsAt, failed: false });
  log(`Investition: ${a.n} (${eur(a.price)}).`, 'team');
  save();
  return `${a.n} gekauft.`;
}
export function assetIncome(o) {
  const a = ASSETS.find((x) => x.id === o.id);
  if (o.failed) return 0;
  return a.income + (a.perFame || 0) * S.fame;
}
export function sellAsset(id) {
  const o = S.assets.find((x) => x.id === id);
  if (!o) return '';
  const a = ASSETS.find((x) => x.id === id);
  const net = o.value * (1 - a.fee);
  S.money += net;
  S.assets = S.assets.filter((x) => x !== o);
  save();
  return `${a.n} verkauft: ${eur(net)} nach Gebühren.`;
}
const assetName = (o) => (o ? (ASSETS.find((x) => x.id === o.id) || { n: 'deinen Laden' }).n : 'deinen Laden');
export function netWorth() {
  const items = S.items.reduce((s, o) => s + o.paid * lux(o.id).resale, 0);
  const assets = S.assets.reduce((s, o) => s + o.value, 0);
  const debt = S.loans.reduce((s, l) => s + l.rest, 0);
  return S.money + invVal() + items + assets - debt - (S.scam ? 0 : 0);
}
function wealthWeek(out) {
  const B = S.boxer;
  for (const o of S.items) {
    const it = lux(o.id);
    S.money -= it.upkeep;
    if (it.mood) B.morale = Math.min(100, B.morale + it.mood);
    if (it.energy) B.energy = Math.min(100, B.energy + it.energy);
    if (it.crash && chance(it.crash)) out.push('Motorradunfall: ' + addInjury(pick(['shoulder', 'wrist', 'rib'])) + '.');
  }
  for (const [id, v] of Object.entries(S.inv)) {
    const I = INVEST.find((x) => x.id === id);
    S.inv[id] = v * Math.exp((I.mu - (I.sigma * I.sigma) / 2) / 52 + (I.sigma / Math.sqrt(52)) * gauss());
  }
  for (const o of S.assets) {
    const a = ASSETS.find((x) => x.id === o.id);
    if (o.failsAt && !o.failed && S.week >= o.failsAt) {
      o.failed = true;
      o.value = a.price * 0.1;
      out.push(`${a.n} ist pleite. Übrig bleibt kaum etwas.`);
      log(`${a.n} gescheitert.`, 'bad');
    }
    if (!o.failed) {
      S.money += assetIncome(o);
      o.value *= 1 + a.growth / 52;
    }
    if (a.mood) B.morale = Math.min(100, B.morale + a.mood);
  }
  // the "guaranteed returns" advisor
  if (S.scam && S.week >= S.scam.at) {
    out.push(`Der Finanzberater ist verschwunden. Das „garantierte“ Investment war ein Schneeballsystem: ${eur(S.scam.amount)} sind weg.`);
    log('Betrogen: Schneeballsystem.', 'bad');
    S.boxer.morale = Math.max(0, S.boxer.morale - 15);
    S.scam = null;
  }
}

// ---------- underworld ----------
export const gangRel = (id) => S.gangs[id] || (S.gangs[id] = { favor: 0, anger: 0 });
const gname = (id) => GANGS.find((g) => g.id === id).n;
export const gangName = gname;
const gdat = (id) => GANGS.find((g) => g.id === id).dat;
export const gangDat = gdat;
// ---- membership: one crew of your own, its rivals become yours ----
export const JOINABLE = ['eisen', 'hafen'];
export const myGang = () => S.gangM || null;
export const enemyOf = (id) => (id === 'eisen' ? 'hafen' : 'eisen');
export function canJoinGang(id) {
  if (!JOINABLE.includes(id)) return 'Nimmt keine Mitglieder';
  if (S.gangM) return S.gangM.id === id ? 'Du gehörst dazu' : 'Du gehörst schon zu einer anderen Gang';
  if (S.rep < 25) return 'Ab Straßenruf 25';
  if (gangRel(id).anger > 0) return 'Die sind sauer auf dich';
  if ((S.gangKick || {})[id] && S.week < S.gangKick[id]) return 'Hat dich rausgeworfen';
  return null;
}
export function joinGang(id) {
  if (canJoinGang(id)) return '';
  S.gangM = { id, rel: 55, since: S.week, low: false };
  gangRel(enemyOf(id)).anger += 0.3;
  postMsg('gang:' + id, `Willkommen in der Familie. Ab jetzt bist du einer von uns. ${gname(enemyOf(id))} wird das nicht gefallen – halt die Augen offen. 🤝`);
  log(`${S.boxer.name} schließt sich ${gdat(id)} an.`, 'street');
  genGangOffers();
  save();
  return `Du gehörst jetzt zu ${gdat(id)}. ${gname(enemyOf(id))} sind ab sofort deine Feinde.`;
}
export function leaveGang() {
  const m = S.gangM;
  if (!m) return '';
  S.gangM = null;
  gangRel(m.id).anger += 1;
  postMsg('gang:' + m.id, 'Einfach so gehen? Das vergessen wir nicht.');
  save();
  return `Du bist raus bei ${gdat(m.id)}. Die sind jetzt sauer.`;
}
function gangLove(id, d) {
  const m = S.gangM;
  if (m && m.id === id) m.rel = clamp(m.rel + d, 0, 100);
}
function gangMemberWeek(out) {
  const m = S.gangM;
  if (!m) return;
  m.rel = clamp(m.rel - 1.5, 0, 100);
  if (S.gangJob && S.gangJob.gang === m.id) m.rel = clamp(m.rel + 2, 0, 100);
  if (m.rel < 30 && !m.low) {
    m.low = true;
    postMsg('gang:' + m.id, 'Man sieht dich nicht mehr. Wer zu uns gehört, zeigt sich. Letzte Warnung.');
  } else if (m.rel >= 45) m.low = false;
  // the rival crew tries its luck now and then; the stronger your standing, the better you're protected
  const en = enemyOf(m.id);
  if (chance(0.035 * (m.rel < 40 ? 1.8 : 1))) {
    if (chance(0.5) && S.money > 500) {
      const loss = Math.round(clamp(S.money * 0.12, 400, 15000) / 50) * 50;
      S.money -= loss;
      out.push(`Überfall! Leute von ${gdat(en)} nehmen dir ${eur(loss)} ab.`);
      log(`Überfall durch ${gname(en)}.`, 'street');
    } else {
      out.push(`Hinterhalt von ${gdat(en)}: ${addInjury(pick(['rib', 'nose', 'cut', 'hand']))}.`);
      S.boxer.morale = Math.max(0, S.boxer.morale - 6);
    }
  }
  if (m.rel <= 0) {
    S.gangM = null;
    (S.gangKick || (S.gangKick = {}))[m.id] = S.week + 52;
    gangRel(m.id).anger += 1;
    const take = S.money > 0 ? Math.round(clamp(S.money * 0.25, 1000, 30000) / 100) * 100 : 0;
    S.money -= take;
    postMsg('gang:' + m.id, `Du bist raus. Und weil du uns so viel Ärger gemacht hast, nehmen wir uns, was uns zusteht.${take ? ` ${eur(take)}.` : ''}`);
    out.push(`${gname(m.id)} werfen dich raus${take ? ` und holen sich ${eur(take)}` : ''}.`);
    log(`Rauswurf bei ${gdat(m.id)}.`, 'street');
  }
}
export function genGangOffers() {
  S.gangWeek = S.week;
  const o = [];
  const r = S.rep, nx = S.next;
  const add = (x) => o.push({ id: uid(), ...x });
  if (r >= 20) add({ gang: 'eisen', type: 'tuer', weeks: randi(6, 10), pay: Math.round((500 + r * 8) / 50) * 50, t: 'Türsteher im „Club Kessel“', d: 'Jedes Wochenende an der Tür. Energie −10 pro Woche, gelegentlich Schlägereien.' });
  if (r >= 30) add({ gang: pick(['eisen', 'hafen']), type: 'bodyguard', pay: Math.round((1500 + r * 60) / 100) * 100, t: 'Bodyguard für eine Nacht', d: 'Einen „Geschäftsmann“ zu einem Treffen begleiten.' });
  if (r >= 45) add({ gang: 'eisen', type: 'inkasso', pay: Math.round((3000 + r * 120) / 100) * 100, t: 'Schulden eintreiben', d: 'Jemand schuldet dem Club Geld. Du sollst „mit ihm reden“. Hohes Polizeirisiko.' });
  if (r >= 45) add({ gang: pick(['eisen', 'hafen']), type: 'clubfight', pay: Math.round((5000 + r * 150) / 500) * 500, t: 'Clubhaus-Kampf gegen den Champion der Konkurrenz', d: 'Ohne Handschuhe, vor beiden Banden. Sieg bringt Geld und Ansehen, Niederlage kränkt die Ehre.' });
  if (r >= 60 && !S.amateur && nx && nx.weeks >= 1 && !S.fix && nx.kind !== 'amateur')
    add({ gang: 'hafen', type: 'fix', round: randi(2, Math.min(6, nx.rounds)), pay: Math.round((nx.purse * 1.2 + 8000) / 500) * 500, t: `Gegen ${nx.opp.name} in Runde ${'X'} zu Boden gehen`, d: 'Das Syndikat hat viel Geld auf deinen Gegner gesetzt. Absprachen werden von der Kommission hart bestraft.' });
  if (r >= 70 && !S.amateur && myRank() && myRank() > 3 && nx && nx.weeks >= 1 && !S.fix && !S.flags.titleFavor)
    add({ gang: 'graf', type: 'fixtitle', round: randi(3, Math.min(7, nx.rounds)), pay: 0, t: 'Verlieren für einen WM-Kampf', d: 'Leg dich gegen deinen nächsten Gegner hin. Danach sorgt der Graf dafür, dass du einen Titelkampf bekommst.' });
  if (r >= 75 && S.fame >= 20 && !S.amateur && !S.gangDeal)
    add({ gang: 'graf', type: 'deal', pay: Math.round((20000 + S.fame * 1500) / 1000) * 1000, t: 'Management-Deal mit dem Grafen', d: 'Handgeld plus 30 % höhere Gagen für 5 Kämpfe. Er nimmt 20 %, und wer zu ihm gehört, sagt nicht Nein.' });
  const M = S.gangM;
  if (M) {
    // your crew sends you into turf fights against the rivals: this is the big money on the street
    const en = enemyOf(M.id);
    const n = r >= 50 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const pay = Math.round(((2500 + r * 220 + S.fame * 120) * rand(0.8, 1.35) * (i ? 1.6 : 1)) / 500) * 500;
      add({ gang: M.id, type: 'gangfight', pay, t: i ? `Revierkampf gegen den besten Mann von ${gdat(en)}` : `Revierkampf gegen einen Schläger von ${gdat(en)}`, d: 'Ohne Handschuhe, im Hinterhof, beide Gangs schauen zu. Sieg bringt viel Geld und Ansehen in der Gang – eine Niederlage blamiert sie.', boss: !!i });
    }
    for (const x of o) if (x.gang !== M.id && x.gang !== 'graf') x.gang = M.id;
  }
  for (const x of o) if (x.round) x.t = x.t.replace('X', x.round);
  const gf = o.filter((x) => x.type === 'gangfight');
  const rest = o.filter((x) => x.type !== 'gangfight' && gangRel(x.gang).anger < 2).sort(() => Math.random() - 0.5);
  S.gangOffers = [...gf, ...rest].slice(0, gf.length + 3);
}
export function acceptGang(id) {
  const o = S.gangOffers.find((x) => x.id === id);
  if (!o) return { msgs: [] };
  S.gangOffers = S.gangOffers.filter((x) => x !== o);
  const rel = gangRel(o.gang);
  const B = S.boxer;
  const msgs = [];
  gangLove(o.gang, { tuer: 6, bodyguard: 7, inkasso: 10, fix: 8, deal: 0, fixtitle: 0 }[o.type] || 0);
  if (o.type === 'tuer') {
    S.gangJob = { gang: o.gang, left: o.weeks, pay: o.pay };
    msgs.push(`Ab jetzt stehst du für ${gdat(o.gang)} an der Tür: ${eur(o.pay)} pro Woche, ${o.weeks} Wochen.`);
  } else if (o.type === 'bodyguard') {
    S.money += o.pay;
    S.gangHeat += 6;
    rel.favor += 1;
    msgs.push(`Ruhige Nacht. ${eur(o.pay)} bar auf die Hand.`);
    if (chance(0.12)) msgs.push('Doch es gab Ärger: ' + addInjury(pick(['cut', 'hand', 'rib'])) + '.');
    return { msgs, week: true };
  } else if (o.type === 'inkasso') {
    S.money += o.pay;
    S.rep = clamp(S.rep + 5, 0, 100);
    S.heat += 25;
    S.gangHeat += 15;
    rel.favor += 2;
    B.morale = Math.max(0, B.morale - 5);
    msgs.push(`Der Mann hat bezahlt. ${eur(o.pay)} für dich. Gut fühlt es sich nicht an.`);
    if (chance(0.2 + S.heat / 400)) {
      S.money -= 5000;
      msgs.push('Anzeige wegen Nötigung! Geldstrafe 5.000 €.');
      if (!S.amateur) {
        B.susp = Math.max(B.susp, 12);
        S.fame = Math.max(0, S.fame - 10);
        msgs.push('Die Boxkommission sperrt dich 12 Wochen. Bekanntheit −10.');
      }
      if (S.home === 'eltern') {
        msgs.push('Deine Eltern werfen dich raus.');
        kickOut();
      }
      log('Anzeige wegen Inkasso.', 'bad');
    }
    return { msgs, week: true };
  } else if (o.type === 'clubfight' || o.type === 'gangfight') {
    return { msgs: [], fight: o };
  } else if (o.type === 'fix' || o.type === 'fixtitle') {
    S.fix = { gang: o.gang, round: o.round, pay: o.pay, title: o.type === 'fixtitle', opp: S.next.opp.id };
    msgs.push(o.type === 'fix' ? `Abgemacht: Runde ${o.round}, du gehst zu Boden. ${eur(o.pay)} nach dem Kampf.` : `Abgemacht: Runde ${o.round}, du gehst zu Boden. Danach bekommst du deinen WM-Kampf.`);
  } else if (o.type === 'deal') {
    S.money += o.pay;
    S.gangDeal = { left: 5 };
    S.gangHeat += 20;
    msgs.push(`Der Graf managt dich jetzt. ${eur(o.pay)} Handgeld. Gagen +30 %, er nimmt 20 %.`);
    log('Management-Deal mit dem Grafen.', 'bad');
  }
  save();
  return { msgs };
}
export function declineGang(id) {
  const o = S.gangOffers.find((x) => x.id === id);
  if (!o) return '';
  S.gangOffers = S.gangOffers.filter((x) => x !== o);
  gangLove(o.gang, o.type === 'gangfight' ? -6 : -3);
  if (o.type === 'fix' || o.type === 'fixtitle' || o.type === 'deal') {
    gangRel(o.gang).anger += 0.5;
    save();
    return `Bei ${gdat(o.gang)} nimmt man dein Nein zur Kenntnis. Freundlich war der Blick nicht.`;
  }
  save();
  return 'Abgelehnt.';
}
export function applyClubFight(res, o) {
  const rel = gangRel(o.gang);
  const r = applyStreet(res, { id: '__club', opp: res.oppObj || { nick: 'Champion', type: 'Bandenchampion' }, stake: 0, risk: 0.08, loc: 'Clubhaus' });
  const turf = o.type === 'gangfight';
  if (res.winner === 'a') {
    S.money += o.pay;
    rel.favor += 2;
    S.rep = clamp(S.rep + (turf ? 5 : 4), 0, 100);
    gangLove(o.gang, turf ? 14 : 8);
    if (turf) gangRel(enemyOf(o.gang)).anger += 0.25;
    r.lines.unshift(`Bei ${gdat(o.gang)} wird gefeiert. ${eur(o.pay)} für den Sieg.`);
    if (turf) postMsg('gang:' + o.gang, pick(['Das war Werbung für uns. Respekt. 💰', 'Der Hof gehört uns. Gut gemacht.', 'So kennen wir dich. Nächste Woche gibt es mehr davon.']));
  } else {
    rel.favor -= 1;
    if (!turf) rel.anger += 0.5;
    gangLove(o.gang, turf ? -10 : -4);
    r.lines.unshift(`Für ${gdat(o.gang)} ist das eine Blamage. Das merken sie sich.`);
  }
  S.gangHeat += 8;
  save();
  return r;
}
export function peacePrice(id) {
  return Math.round((gangRel(id).anger * 12000) / 1000) * 1000;
}
export function buyPeace(id) {
  const p = peacePrice(id);
  if (S.money < p) return 'Dafür reicht dein Geld nicht.';
  S.money -= p;
  gangRel(id).anger = 0;
  save();
  return `Du zahlst ${eur(p)}. Ab jetzt hast du Ruhe vor ${gdat(id)}.`;
}
// called by the UI before a fight when a fix is active: keep (simulated loss) or break it
export function settleFix(kept, res) {
  const f = S.fix;
  if (!f) return { lines: [] };
  S.fix = null;
  const rel = gangRel(f.gang);
  const lines = [];
  if (kept) {
    rel.favor += 3;
    gangLove(f.gang, 12);
    S.gangHeat += 20;
    if (f.title) {
      S.flags.titleFavor = true;
      lines.push('Der Graf hält Wort: Dein WM-Kampf wird vorbereitet.');
    } else {
      S.money += f.pay;
      lines.push(`Das Syndikat zahlt: ${eur(f.pay)} in einer Sporttasche.`);
    }
    if (chance(0.18)) {
      S.boxer.susp = Math.max(S.boxer.susp, 26);
      S.fame = Math.max(0, S.fame - 15);
      lines.push('Die Kommission riecht die Absprache: Börse einbehalten, 6 Monate Sperre, Bekanntheit −15.');
      log('Verdacht auf Kampfabsprache – gesperrt.', 'bad');
      return { lines, withhold: true };
    }
    log('Kampf abgesprochen.', 'bad');
  } else if (res && res.winner === 'a') {
    rel.anger += 3;
    lines.push(`Du hast die Absprache gebrochen und gewonnen. Bei ${gdat(f.gang)} hat man viel Geld verloren – das wird Folgen haben.`);
    log('Absprache gebrochen.', 'bad');
  } else {
    rel.anger += 0.5;
    lines.push(`Du hast die Absprache gebrochen, aber trotzdem verloren. Von ${gdat(f.gang)} gibt es kein Geld.`);
  }
  return { lines };
}
function gangWeek(out) {
  const B = S.boxer;
  if (S.gangJob) {
    const j = S.gangJob;
    S.money += j.pay;
    B.energy = Math.max(0, B.energy - 10);
    S.heat += 2;
    S.gangHeat += 1.5;
    S.rep = clamp(S.rep + 0.5, 0, 100);
    gangRel(j.gang).favor += 0.2;
    if (chance(0.1)) out.push('Schlägerei an der Tür' + (chance(0.35) ? ': ' + addInjury(pick(['cut', 'hand', 'rib'])) : ', du bleibst unverletzt') + '.');
    if (--j.left <= 0) {
      out.push('Dein Türsteher-Job ist vorbei.');
      S.gangJob = null;
    }
  }
  for (const g of GANGS) {
    const rel = gangRel(g.id);
    if (rel.anger > 0 && chance(0.12 + rel.anger * 0.06)) {
      const car = S.items.find((o) => ['auto', 'hyper', 'bike'].includes(o.id));
      const roll = Math.random();
      if (car && roll < 0.3) {
        S.items = S.items.filter((o) => o !== car);
        out.push(`Dein ${lux(car.id).n} brennt vor der Haustür. Eine Botschaft von ${g.dat}.`);
      } else if (roll < 0.7) {
        out.push(`Leute von ${g.dat} besuchen dich: ${addInjury(pick(['rib', 'nose', 'hand', 'cut']))}.`);
        B.morale = Math.max(0, B.morale - 10);
      } else {
        const dem = Math.round((5000 + rel.anger * 4000) / 500) * 500;
        S.money -= dem;
        out.push(`Leute von ${g.dat} „leihen“ sich ${eur(dem)} von dir.`);
      }
      rel.anger = Math.max(0, rel.anger - 0.5);
    }
    rel.anger = Math.max(0, rel.anger - 0.01);
  }
  gangMemberWeek(out);
  // investigations follow underworld ties
  S.gangHeat = Math.max(0, S.gangHeat - 0.5);
  if (S.gangHeat > 20 && chance(S.gangHeat / 900)) {
    S.money -= 8000;
    out.push('Ermittlungen gegen das Milieu: Hausdurchsuchung bei dir. Anwalt und Strafe kosten 8.000 €.');
    if (!S.amateur) {
      B.susp = Math.max(B.susp, 8);
      S.fame = Math.max(0, S.fame - 8);
      S.sponsors = S.sponsors.filter((s) => !SPONSORS.find((x) => x.id === s.id).clause);
    }
    S.gangHeat *= 0.5;
    log('Hausdurchsuchung.', 'bad');
  }
  if (S.week - (S.gangWeek ?? -9) >= 3) genGangOffers();
}

export function idleWeeks() {
  return S.week - (S.lastFight ?? -999);
}

// ---------- body-weight corridor ----------
function refKg() {
  return WEIGHTS[S.boxer.wc].kg || 104;
}
// you can't get lighter than 90 % of your class limit
export function weightFloor() {
  return -refKg() * 0.1;
}
function clampWeight() {
  const B = S.boxer;
  B.kgOver = clamp(B.kgOver, weightFloor(), refKg() * 0.2);
}
// losing weight gets harder the further you are below the limit
function slowCut(d) {
  const B = S.boxer;
  if (d >= 0 || B.kgOver > -2) return d;
  return d * clamp(1 + (B.kgOver + 2) / 5, 0.1, 1);
}
// 0 = inside the healthy corridor, 1 = at the floor
export function underweight() {
  const B = S.boxer;
  const tol = WEIGHTS[B.wc].kg ? 2.5 : 8;
  const span = -weightFloor() - tol;
  return clamp((-B.kgOver - tol) / span, 0, 1);
}
export function underweightMalus() {
  const u = underweight();
  return { u, pow: Math.round(18 * u), chin: Math.round(16 * u), sta: Math.round(10 * u), heart: Math.round(6 * u) };
}

// older saves stored venues without a tier
export function venueLook(v) {
  if (v.tier) return v;
  const n = v.n || '';
  const map = { 'Turnhalle am Kanal': 'kanal', 'Eventhalle Kiez': 'kiez', Zeltpalast: 'zelt', Stadthalle: 'stadthalle', 'Messehalle 3': 'messe', 'Sporthalle West': 'west' };
  if (S.amateur) return { ...v, tier: 'gym' };
  if (map[n]) return { ...v, tier: 'hall', theme: map[n] };
  if (n === 'Olympiastadion') return { ...v, tier: 'stadium' };
  return { ...v, tier: 'arena' };
}

// =====================================================================
// living world: form, injuries, rotating titles · rivals · social feed · brother story
// =====================================================================
const lastName = (n) => String(n || '').trim().split(/\s+/).pop();
export const handle = (p) => '@' + (p.nick || p.name).toLowerCase().replace(/[^a-zäöüß0-9]+/g, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').slice(0, 16);
export function myHandle() {
  return handle({ name: S.boxer.name, nick: S.boxer.nick });
}
export function post(from, text, kind = 'fan', extra = {}) {
  if (!S.feed) S.feed = [];
  S.feed.unshift({ w: S.week, from, t: text, k: kind, likes: Math.round(rand(3, 40) * (1 + S.fame / 8) * (kind === 'bro' || kind === 'rival' ? 3 : 1)), ...extra });
  if (S.feed.length > 70) S.feed.length = 70;
}
export function unreadFeed() {
  return (S.feed || []).filter((p) => p.w > (S.feedSeen ?? -1)).length;
}
export function markFeedSeen() {
  S.feedSeen = S.week;
  save();
}

// ---- world ----
function worldMigrate() {
  if (S.pool.length < POOL_N) {
    S.pool.sort((a, b) => b.rating - a.rating);
    let r = S.pool[S.pool.length - 1].rating;
    while (S.pool.length < POOL_N) {
      r -= rand(6, 11);
      S.pool.push(genFighter(r, S.boxer.wc));
    }
  }
  for (const p of S.pool) {
    if (p.inj === undefined) p.inj = 0;
    if (p.form === undefined) p.form = 0;
    if (p.prev === undefined) p.prev = S.pool.indexOf(p) + 1;
  }
  // nobody should sit on several belts: hand the extra ones to other top-5 fighters
  for (const p of S.pool) {
    const bl = beltsOf(p);
    for (const o of bl.slice(1)) {
      const nb = S.pool.slice(0, 6).find((q) => q !== p && !beltsOf(q).length);
      if (nb) S.belts[o.id] = nb.id;
    }
  }
}
export function trendOf(p) {
  const r = S.pool.indexOf(p) + 1;
  return (p.prev || r) - r;
}
function worldDynamics(out) {
  const P = S.pool;
  for (const p of P) {
    if (p.inj > 0) {
      p.inj--;
      if (p.inj === 0 && chance(0.3)) post(p.name, pick(['Zurück im Gym. Wer hat mich vermisst? 🥊', 'Verletzung auskuriert. Jetzt wird abgerechnet.', 'Comeback. Die Liste wird sich wundern.']), 'pro', { h: handle(p) });
    }
  }
  // extra fights so the ranking keeps moving
  for (let n = 0; n < 2; n++) {
    const i = randi(0, P.length - 2);
    const j = clamp(i + randi(1, 5), 0, P.length - 1);
    const A = P[i], Bf = P[j];
    if (A.inj || Bf.inj || (S.next && (S.next.opp.id === A.id || S.next.opp.id === Bf.id))) continue;
    const e = 1 / (1 + Math.pow(10, (Bf.rating - A.rating - ((A.form || 0) - (Bf.form || 0)) * 12) / 400));
    const aw = Math.random() < e;
    const d = 30 * ((aw ? 1 : 0) - e);
    A.rating = Math.round(A.rating + d);
    Bf.rating = Math.round(Bf.rating - d);
    const W = aw ? A : Bf, L = aw ? Bf : A;
    W.w++;
    L.l++;
    W.form = clamp((W.form || 0) + 1, -3, 3);
    L.form = clamp((L.form || 0) - 1, -3, 3);
    if (chance(0.5)) {
      W.ko++;
      L.inj = randi(3, 10); // stopped -> out for a while
    }
    if (!aw && j - i >= 3 && i < 15) {
      log(`Überraschung: ${Bf.name} schlägt ${A.name}.`, 'world');
      post('Boxwelt News', `ÜBERRASCHUNG! ${Bf.name} (#${j + 1}) schlägt ${A.name} (#${i + 1}).`, 'news');
    }
  }
  // breakthroughs, slumps, suspensions
  if (S.week % 4 === 0) {
    for (const p of P) {
      if (p.bro) continue;
      if (p.age <= 25 && p.form >= 2 && chance(0.2)) {
        p.rating += randi(30, 60);
        const k = pick(Object.keys(p.stats));
        p.stats[k] = Math.min(97, p.stats[k] + 2);
        log(`${p.name} ist der Aufsteiger des Monats.`, 'world');
        post('Boxwelt News', `Shootingstar: ${p.name} (${p.age} J.) ist nicht zu stoppen. Neuer Trainer, neue Härte.`, 'news');
      } else if (p.form <= -2 && chance(0.15)) {
        p.rating -= randi(15, 35);
        post('Boxwelt News', `Krise bei ${p.name}: Trainer weg, Form weg.`, 'news');
      } else if (S.pool.indexOf(p) < 20 && chance(0.004)) {
        p.inj = 26;
        p.rating -= 40;
        log(`${p.name} wegen Doping für ein halbes Jahr gesperrt.`, 'world');
        post('Boxwelt News', `SKANDAL: ${p.name} positiv getestet – 6 Monate Sperre.`, 'news');
      }
      p.form = Math.round((p.form || 0) * 0.7);
    }
    P.sort((a, b) => b.rating - a.rating);
    for (const p of P) p.prev = P.indexOf(p) + 1;
  }
}
// each sanctioning body defends its title against top-5 contenders, so belts move around
function titleWorld(out) {
  const P = S.pool;
  for (const o of ORGS) {
    if (S.belts[o.id] === 'ME') continue;
    const ch = holderOf(o.id);
    // a champion holding several belts vacates the extra ones now and then
    if (ch && beltsOf(ch).length > 1 && chance(0.1)) {
      const nb = P.slice(0, 6).find((q) => q !== ch && !q.inj && !beltsOf(q).length);
      if (nb) {
        S.belts[o.id] = nb.id;
        log(`${ch.name} legt den ${o.id}-Titel nieder. ${nb.name} gewinnt den vakanten Gürtel.`, 'world');
        continue;
      }
    }
    const champOut = !ch || P.indexOf(ch) > 9;
    if (!champOut && !chance(1 / 16)) continue;
    if (ch && (ch.inj > 0 || (S.next && S.next.opp.id === ch.id))) continue;
    const cont = P.slice(0, 6).filter((p) => p !== ch && !p.inj && !beltsOf(p).length && !(S.next && S.next.opp.id === p.id));
    if (!cont.length) continue;
    const c = pick(cont);
    if (!ch) {
      S.belts[o.id] = c.id;
      continue;
    }
    const e = 1 / (1 + Math.pow(10, (c.rating - ch.rating - 25 - ((ch.form || 0) - (c.form || 0)) * 12) / 400));
    if (Math.random() < e) {
      ch.w++;
      c.l++;
      ch.form = clamp((ch.form || 0) + 1, -3, 3);
      c.form = clamp((c.form || 0) - 1, -3, 3);
      ch.rating += 6;
      c.rating -= 6;
    } else {
      c.w++;
      ch.l++;
      c.ko += chance(0.5) ? 1 : 0;
      c.rating += 18;
      ch.rating -= 18;
      c.form = clamp((c.form || 0) + 2, -3, 3);
      ch.form = clamp((ch.form || 0) - 1, -3, 3);
      S.belts[o.id] = c.id;
      log(`${c.name} entthront ${ch.name} – neuer ${o.id}-Weltmeister.`, 'world');
      post('Boxwelt News', `NEUER CHAMPION! ${c.name} holt den ${o.id}-Gürtel von ${ch.name}.`, 'news');
      post(c.name, pick(['Ich hab’s euch gesagt. 🏆', 'Weltmeister. Schreibt es euch auf.', 'Für meine Familie. Für meine Straße.']), 'pro', { h: handle(c) });
    }
  }
  P.sort((a, b) => b.rating - a.rating);
}

// ---- rivals ----
export const rivalData = (id) => (S.rv || (S.rv = {}))[id] || (S.rv[id] = { since: S.week, wins: 0, losses: 0 });
export function isRival(p) {
  return p && S.rivals.includes(p.id);
}
export function addRival(p, why) {
  if (!p || !p.id || p.journey || p.amateur || isRival(p)) return false;
  const normal = S.rivals.filter((id) => !byId(S.pool, id)?.bro);
  if (normal.length >= 2) return false;
  S.rivals.push(p.id);
  rivalData(p.id);
  log(`${p.name} ist jetzt dein Rivale.`, 'bad');
  post(p.name, why || `${myHandle()} hat Glück gehabt. Beim nächsten Mal schlaf ich dich ein.`, 'rival', { h: handle(p) });
  return true;
}
function endRivalry(p, text) {
  S.rivals = S.rivals.filter((x) => x !== p.id);
  log(text || `Rivalität mit ${p.name} beigelegt.`, 'good');
}
const RIVAL_POSTS = [
  (me) => `Hab mir das letzte Video von ${me} angesehen. Läuft rum wie ein Postbote. 😂`,
  (me) => `${me} redet viel. Im Ring ist das anders, Kleiner.`,
  (me) => `Jeder weiß, wer der Bessere ist. Nur ${me} noch nicht.`,
  (me) => `Sparring heute: 8 Runden. Und ${me}? Liegt wahrscheinlich auf der Couch.`,
  (me) => `${me}, die Rechnung ist noch offen. Du weißt, wo du mich findest.`,
];
function rivalWeek(out) {
  for (const id of S.rivals.slice()) {
    const p = byId(S.pool, id);
    if (!p) {
      S.rivals = S.rivals.filter((x) => x !== id);
      continue;
    }
    if (p.bro) continue;
    if (chance(0.1)) {
      const last = S.feed.find((x) => x.from === p.name);
      let t = pick(RIVAL_POSTS)(myHandle());
      if (last && last.t === t) t = pick(RIVAL_POSTS)(myHandle());
      post(p.name, t, 'rival', { h: handle(p) });
      S.hype = Math.min(100, S.hype + 1);
    }
    // street challenge
    if (!S.rivalCall && !p.inj && !S.amateur && chance(0.035) && !(S.next && S.next.weeks <= 1)) {
      const opp = { ...p, look: { ...p.look, bare: true, pants: '#2d3e5c' }, type: 'Dein Rivale' };
      // the stake grows with what you own – and if you don't show up, it costs you something
      const nw = Math.max(0, netWorth());
      const stake = Math.round(clamp(Math.max(rand(800, 2500), nw * rand(0.012, 0.03)), 800, 250000) / 50) * 50;
      const th = [['rumor', 3]];
      if (S.money > 15000) th.push(['rob', 2]);
      if (S.assets.some((a) => !a.failed)) th.push(['asset', 2]);
      const threat = wpick(th);
      S.rivalCall = { id: uid(), rival: p.id, opp, stake, threat, risk: 0.12, loc: pick(STREET_LOCS), until: S.week + 2 };
      const tt = { rumor: 'Kommst du nicht, kriegt das ganze Netz das Video, wie du kneifst.', rob: 'Kommst du nicht, holen wir uns das Geld eben anders. Du weißt ja, wo deine Wohnung ist – wir auch.', asset: `Schönes Geschäft übrigens, ${assetName(S.assets.find((a) => !a.failed))}. Wäre schade, wenn da nachts was passiert.` }[threat];
      post(p.name, `${myHandle()} – ${S.rivalCall.loc}, diese Woche. Ohne Handschuhe, ohne Ringrichter. Oder hast du Schiss? 🎥`, 'rival', { h: handle(p) });
      postMsg('rv:' + p.id, `${S.rivalCall.loc}, diese Woche. Ohne Handschuhe. ${eur(stake)} Einsatz. ${tt} Antwort in der Straße-App.`);
    }
  }
  if (S.rivalCall && S.week > S.rivalCall.until) {
    const rc = S.rivalCall;
    const p = byId(S.pool, rc.rival);
    if (p) post(p.name, `Wie erwartet: ${myHandle()} ist nicht aufgetaucht. 🐔`, 'rival', { h: handle(p) });
    S.boxer.morale = Math.max(0, S.boxer.morale - 3);
    S.rivalCall = null;
    // the threat comes true
    if (rc.threat === 'rumor') {
      const d = Math.min(S.fame, randi(4, 8));
      S.fame -= d;
      post('Boxwelt News', `Video aufgetaucht: ${S.boxer.name} kneift vor ${p ? p.name : 'seinem Rivalen'}. Die Kommentare sind gnadenlos.`, 'news');
      out.push(`Du bist nicht angetreten: Das Video geht viral. Bekanntheit −${d}.`);
    } else if (rc.threat === 'rob') {
      const loss = Math.round(clamp(S.money * rand(0.02, 0.05), 3000, 60000) / 100) * 100;
      S.money -= loss;
      log(`Einbruch in deine Wohnung: ${eur(loss)} weg.`, 'bad');
      out.push(`Einbruch in deine Wohnung, während du schläfst: ${eur(loss)} weg. Die Polizei findet nichts.`);
    } else if (rc.threat === 'asset') {
      const a = S.assets.find((x) => !x.failed);
      if (a) {
        const loss = Math.round(a.value * rand(0.15, 0.3));
        a.value -= loss;
        log(`${assetName(a)} verwüstet – Schaden ${eur(loss)}.`, 'bad');
        out.push(`Nachts verwüstet jemand ${assetName(a)}. Schaden ${eur(loss)}. Die Kamera war „zufällig“ aus.`);
      }
    }
  }
  // a hungry prospect near you calls you out
  const r = myRank();
  if (r && r < 35 && chance(0.02)) {
    const near = S.pool.filter((p) => Math.abs(S.pool.indexOf(p) + 1 - r) <= 4 && p.age <= 27 && !isRival(p) && !p.bro);
    if (near.length) addRival(pick(near), `Ich will ${myHandle()}. Jeder Promoter weiß Bescheid. Unterschreib, wenn du dich traust.`);
  }
}
// result of the rival's street challenge (called from applyStreet)
function rivalStreetResult(off, win, rep) {
  const p = byId(S.pool, off.rival);
  S.rivalCall = null;
  if (!p) return;
  const d = rivalData(p.id);
  if (win) {
    d.wins++;
    p.inj = 20;
    p.rating -= 35;
    p.form = -2;
    S.hype = Math.min(100, S.hype + 6);
    rep.lines.push(`${p.name} muss ins Krankenhaus – 20 Wochen verletzt.`);
    log(`${p.name} nach Straßenkampf 20 Wochen verletzt.`, 'world');
    post('Boxwelt News', `${p.name} nach Schlägerei 20 Wochen außer Gefecht. Gerüchte: ${S.boxer.name} war beteiligt.`, 'news');
    if (S.next && S.next.opp.id === p.id) {
      rep.lines.push('Euer angesetzter Kampf fällt aus.');
      S.next = null;
    }
    S.offers = S.offers.filter((o) => o.opp.id !== p.id);
  } else {
    d.losses++;
    S.boxer.morale = Math.max(0, S.boxer.morale - 8);
    S.hype = Math.max(0, S.hype - 4);
    post(p.name, `Hier ist das Video. ${myHandle()} auf dem Asphalt. Mehr gibt’s nicht zu sagen. 📼`, 'rival', { h: handle(p) });
  }
}

// ---- brother story ----
export function brother() {
  return S.story && byId(S.pool, S.story.bro);
}
function ensureBrother() {
  if (S.story) {
    // weight-class change rebuilt the pool: bring him back
    if (!brother() && S.story.obj) {
      const b = { ...S.story.obj, rating: Math.max(S.pool[3].rating, S.story.obj.rating) };
      S.pool.pop();
      S.pool.push(b);
      S.pool.sort((a, c) => c.rating - a.rating);
      if (S.story.stage < 5 && !S.rivals.includes(b.id)) S.rivals.push(b.id);
    }
    return;
  }
  const ln = lastName(S.boxer.name);
  let b = S.pool.find((p) => lastName(p.name) === ln);
  if (!b) {
    b = S.pool[randi(0, 3)];
    b.name = b.name.split(' ')[0] + ' ' + ln;
  }
  b.bro = true;
  b.age = Math.max(b.age, Math.round(S.boxer.age) + randi(3, 5));
  b.nick = 'Der Prinz';
  if (S.pool.indexOf(b) > 4) b.rating = S.pool[2].rating + 5;
  S.pool.sort((a, c) => c.rating - a.rating);
  if (!S.rivals.includes(b.id)) S.rivals.push(b.id);
  S.story = { bro: b.id, stage: 0, obj: { ...b }, fights: 0 };
}
const BRO_POSTS = [
  'Neues Auto, neue Uhr. Wer hart arbeitet, wird belohnt. 🏎️',
  'Manche Leute aus meiner alten Gegend schreiben mir jetzt. Komisch, vorher hat keiner angerufen.',
  'Familie ist, wer da ist, wenn du gewinnst.',
  'Penthouse-Blick. Die alte Siedlung sieht von hier oben ganz klein aus.',
  'Trainingslager in Dubai. Ihr da draußen: weiterträumen. ☀️',
];
function storyWeek(out) {
  ensureBrother();
  const b = brother();
  if (!b) return;
  S.story.obj = { ...b };
  const st = S.story;
  const r = myRank();
  const bn = b.name.split(' ')[0];
  if (chance(0.08)) {
    const good = ['Zuhause bei Mama. Wie früher. 🍲', `Sparring mit meinem kleinen Bruder ${myHandle()}. Der hat Hände!`, 'Vergesst nie, wo ihr herkommt.'];
    post(b.name, pick(st.reconciled ? good : st.stage >= 5 ? ['Kein Kommentar.', 'Ich arbeite an mir.'] : BRO_POSTS), 'bro', { h: handle(b) });
  }
  // story beats queue behind other messages instead of waiting for an empty inbox
  if ((S.event && /^bro/.test(S.event.id)) || (S.evQueue || []).some((e) => /^bro/.test(e.id))) return;
  if (st.stage === 0) {
    st.stage = 1;
    queueEvent(st.prologue ? { id: 'bro1', t: `Mama ruft an. „${bn} war wieder im Fernsehen. Nummer ${S.pool.indexOf(b) + 1} der Welt.“ Sie schweigt kurz. „Er hat nie gefragt, wie es deinem Auge geht.“ Du fährst mit dem Daumen über die Narbe. Der Kopfstoß nach dem Gong. Seitdem kein Wort.`, o: ['„Ich erinnere ihn daran. Im Ring.“', 'Auflegen und trainieren'], msg: `${bn} war wieder im Fernsehen. Nummer ${S.pool.indexOf(b) + 1} der Welt. Er hat nicht ein einziges Mal gefragt, wie es deinem Auge geht. Seit dem Kopfstoß kein Wort. 😔` } : { id: 'bro1', t: `Mama ruft an. „${bn} war wieder im Fernsehen. Nummer ${S.pool.indexOf(b) + 1} der Welt. Seit er Geld hat, kommt er nicht mal mehr zu meinem Geburtstag. Er hat vergessen, wo er herkommt.“ Du siehst sein Poster an der Bushaltestelle.`, o: ['„Ich erinnere ihn daran. Im Ring.“', 'Auflegen und trainieren'], msg: `${bn} war wieder im Fernsehen. Nummer ${S.pool.indexOf(b) + 1} der Welt. Seit er Geld hat, kommt er nicht mal mehr zu meinem Geburtstag. Er hat vergessen, wo er herkommt. 😔` });
  } else if (st.stage === 1 && !S.amateur && proFights() >= 3) {
    st.stage = 2;
    post(b.name, `Ein Reporter fragt nach meinem „kleinen Bruder“. Ich hab keinen kleinen Bruder im Boxen.`, 'bro', { h: handle(b) });
    queueEvent({ id: 'bro2', t: `${bn} hat in einem Interview behauptet, er hätte keinen Bruder im Boxen. Das Video hat 400.000 Aufrufe.`, o: ['Öffentlich antworten', 'Schweigen – Taten statt Worte'], msg: `Alter, hast du das Interview gesehen?? ${bn} sagt, er hat keinen Bruder im Boxen 🤨 400.000 Aufrufe. Antwortest du da drauf?` });
  } else if (st.stage === 2 && r && r <= 25) {
    st.stage = 3;
    post(b.name, `Seh ich jetzt auch in der Rangliste: ${myHandle()}. Soll erstmal seine Miete selbst zahlen.`, 'bro', { h: handle(b) });
    queueEvent({ id: 'bro3', t: `Du bist in den Top 25. ${bn} lacht in einer Pressekonferenz über dich. Papa schickt dir eine Nachricht: „Ich bin stolz auf dich. Auf einen von euch beiden.“`, o: ['Ihn herausfordern', 'Weiter hocharbeiten'], msg: `Top 25. Ich hab's gesehen. ${bn} hat heute in der Pressekonferenz über dich gelacht. Ich bin stolz auf dich, Junge. Auf einen von euch beiden.` });
  } else if (st.stage === 3 && ((r && (r <= 12 || S.fame >= 50)) || myBelts().length) && !S.next) {
    st.stage = 4;
    out.push(`Das Angebot ist da: Bruderduell gegen ${b.name}!`);
    S.offers.unshift(brotherOffer(b));
    queueEvent({ id: 'bro4', t: `Der Promoter ruft an: „Bruder gegen Bruder. Das ganze Land will das sehen.“ ${bn} hat schon unterschrieben – und meint, du würdest dich nicht trauen.`, o: ['Ich bin bereit'], msg: `Bruder gegen Bruder. Das ganze Land will das sehen. ${bn} hat schon unterschrieben – und erzählt rum, du würdest dich nicht trauen. Ich brauch deine Antwort.` });
  } else if (st.stage === 4 && !S.next && !S.offers.some((o) => o.kind === 'brother') && chance(st.rematch ? 0.5 : 0.04)) {
    // declined, expired or he wants the rematch: it comes back
    st.rematch = false;
    S.offers.unshift(brotherOffer(b));
    out.push(`Neues Angebot: Bruderduell gegen ${b.name}.`);
  }
}
// the brother duel is always for a world title: he holds one when the time comes (or he challenges for yours)
function brotherOffer(b) {
  let org = null, defend = false;
  const his = beltsOf(b);
  if (his.length) org = his[0].id;
  else {
    const free = ORGS.filter((o) => S.belts[o.id] !== 'ME');
    if (free.length) {
      const o = pick(free);
      const prev = holderOf(o.id);
      S.belts[o.id] = b.id;
      b.rating = Math.max(b.rating, S.pool[1].rating + 5);
      S.pool.sort((x, y) => y.rating - x.rating);
      log(`${b.name} holt sich den ${o.id}-Titel${prev ? ' gegen ' + prev.name : ''}.`, 'big');
      post(b.name, `${o.id}-Weltmeister. Wer will als Nächstes? 👑`, 'bro', { h: handle(b) });
      org = o.id;
    } else {
      org = pick(myBelts()).id;
      defend = true;
    }
  }
  const off = mkOffer(b, 'brother', { noShort: true, org });
  off.rounds = 12;
  off.broDefend = defend;
  off.expires = S.week + 6;
  return off;
}
// called from applyFight for the brother fight
function storyFight(win, rep, res = {}) {
  const b = brother();
  if (!b) return;
  const st = S.story;
  st.fights++;
  // how close was it? split/majority decisions, draws or a narrow card count as close
  const cards = res.cards || [];
  const margin = cards.length ? cards.reduce((a, [x, y]) => a + Math.abs(x - y), 0) / cards.length : 9;
  const close = !res.winner || res.method === 'SD' || res.method === 'MD' || ((res.method === 'UD') && margin <= 2);
  if (close) {
    st.stage = 4;
    st.rematch = true;
    postMsg('bruder', win
      ? 'Glückwunsch. Aber das war knapp, und das weißt du. Die Punktrichter haben dir geholfen. Ich will den Rückkampf – gleiche Bühne, gleiches Publikum. Das bist du mir schuldig.'
      : 'Knapp gewonnen ist auch gewonnen. Aber ganz ehrlich: So hat mich noch keiner gefordert. Ich will das nochmal – und diesmal so, dass es keiner diskutiert. Rückkampf.');
    if (win) {
      S.fame = Math.min(100, S.fame + 5);
      rep.lines.push(`Du hast ${b.name} knapp geschlagen. Er fordert sofort den Rückkampf.`);
    } else rep.lines.push(`${b.name} gewinnt knapp. Er will den Rückkampf – du auch.`);
    return;
  }
  if (win) {
    postMsg('bruder', 'Ich hab die ganze Nacht wachgelegen. Ich hätte nie gedacht, dass du mich mal überholst. Und ich hatte all die Jahre Gewissensbisse wegen damals – genau deshalb hab ich mich nie gemeldet. Ich konnte dir nicht in die Augen sehen. Es tut mir leid, Kleiner.');
  } else {
    postMsg('bruder', 'War doch klar. Du warst mit 17 zu langsam, und du bist es heute noch. Grüß Mama von mir. 👑');
  }
  if (win) {
    st.stage = 5;
    S.rivals = S.rivals.filter((x) => x !== b.id);
    S.fame = Math.min(100, S.fame + 8);
    rep.lines.push(`Du hast ${b.name} geschlagen. Die ganze Siedlung feiert.`);
    if (S.event) (S.evQueue || (S.evQueue = [])).unshift(S.event);
    S.event = { id: 'bro5', t: `In der Kabine klopft es. ${b.name.split(' ')[0]} steht da, das Auge zugeschwollen. „Ich hab vergessen, wer mich großgezogen hat. Du nicht.“`, o: ['Umarmen – Familie ist Familie', 'Wortlos gehen'], msg: `Ich steh vor deiner Kabine. Mach bitte auf. Ich hab vergessen, wer mich großgezogen hat. Du nicht.` };
  } else {
    post(b.name, `Kleiner Bruder, große Klappe. Jetzt weiß jeder, wer der König in der Familie ist. 👑`, 'bro', { h: handle(b) });
    rep.lines.push(`${b.name} hat dich geschlagen. Aber das letzte Wort ist noch nicht gesprochen.`);
    st.stage = 4;
  }
}
// story choices (resolveEvent hook)
function resolveStory(id, i) {
  const B = S.boxer, b = brother();
  const bn = b ? b.name.split(' ')[0] : 'Er';
  if (id === 'bro1') {
    B.morale = Math.min(100, B.morale + (i ? 3 : 8));
    return i ? 'Kein Wort mehr. Nur Training.' : 'Das Ziel ist klar. Moral +8.';
  }
  if (id === 'bro2') {
    if (i === 0) {
      S.hype = Math.min(100, S.hype + 8);
      promoFame(1.5);
      post(S.boxer.name, `${handle(b)} Du hast einen Bruder. Und der kommt dich holen.`, 'me', { h: myHandle() });
      return 'Dein Post geht viral. Hype +8.';
    }
    B.morale = Math.min(100, B.morale + 4);
    return 'Du schweigst. Moral +4.';
  }
  if (id === 'bro3') {
    if (i === 0) {
      S.hype = Math.min(100, S.hype + 10);
      post(S.boxer.name, `${handle(b)} Jederzeit. Jeder Ort. Ich warte.`, 'me', { h: myHandle() });
      return `${bn} antwortet nicht. Noch nicht. Hype +10.`;
    }
    B.stats.heart = Math.min(99, B.stats.heart + 1);
    return 'Du bleibst ruhig. Herz +1.';
  }
  if (id === 'bro4') return 'Das Angebot liegt in der Kämpfe-App.';
  if (id === 'bro5') {
    if (i === 0) {
      B.morale = 100;
      post(b ? b.name : 'Bruder', `Ich war ein Idiot. Mein kleiner Bruder hat mich daran erinnert, wo wir herkommen. Respekt ${myHandle()} ❤️`, 'bro', { h: b ? handle(b) : '@bruder' });
      S.story.reconciled = true;
      return 'Ihr fahrt zusammen zu Mama. Moral auf 100.';
    }
    S.fame = Math.min(100, S.fame + 3);
    return 'Du lässt ihn stehen. Die Presse liebt die Szene. Bekanntheit +3.';
  }
  return '';
}
// fans react to your fights and fame
function fanWeek() {
  if (S.fame > 3 && chance(0.15 + S.fame / 300)) {
    const names = ['boxfan_99', 'ringside_ruhrpott', 'kiezkid', 'oma_hilde_boxt', 'jab_jonas', 'sportgeek', 'hammerhand_hh'];
    post('@' + pick(names), pick([`${myHandle()} bester Mann! 🔥`, `Wann kämpft ${myHandle()} endlich wieder?`, `Hab ${S.boxer.name} beim Bäcker gesehen. Kleiner als im TV.`, `${myHandle()} hat Herz. Das sieht man.`, `Ehrlich, ${myHandle()} wird überschätzt.`]), 'fan');
  }
}
export function livingWorldWeek(out) {
  worldDynamics(out);
  titleWorld(out);
  if (!S.amateur || S.week > 2) storyWeek(out);
  rivalWeek(out);
  fanWeek();
  S.offers = S.offers.filter((o) => !(o.opp.inj > 0));
}
export { worldMigrate, rivalStreetResult, storyFight, resolveStory };

// =====================================================================
// side jobs with multi-week contracts
// =====================================================================
export function jobBlock(J) {
  const B = S.boxer;
  if (S.forced) return 'Karriere vorbei';
  if (S.fame > 30 && !['gym', 'sparring'].includes(J.id)) return 'Zu bekannt dafür';
  if (J.req) {
    if (J.req.fame && S.fame < J.req.fame) return `Ab Bekanntheit ${J.req.fame}`;
    if (J.req.rep && S.rep < J.req.rep) return `Ab Straßenruf ${J.req.rep}`;
    if (J.req.overall && myOverall() < J.req.overall) return `Ab Stärke ${J.req.overall}`;
  }
  if (B.injuries.some((i) => i.wk > 0)) return 'Verletzt – erst auskurieren';
  if (B.energy < J.en) return 'Zu erschöpft';
  return null;
}
// longest contract that still ends before fight week
export function maxContractWeeks() {
  return S.next ? Math.max(0, S.next.weeks) : 99;
}
export function contractPay(J, weeks) {
  const f = (CONTRACTS.find((c) => c[0] === weeks) || CONTRACTS[0])[1];
  return Math.round(J.pay * f);
}
export function startContract(id, weeks) {
  const J = JOBS.find((j) => j.id === id);
  if (!J || jobBlock(J) || weeks > maxContractWeeks()) return null;
  S.contract = { id, n: J.n, weeks, left: weeks, pay: contractPay(J, weeks), earned: 0 };
  return S.contract;
}
// one week of the running contract; returns { msg, stop }
export function workWeek() {
  const c = S.contract;
  if (!c) return { stop: true };
  const J = JOBS.find((j) => j.id === c.id);
  const B = S.boxer;
  if (injuryActive() > 0) {
    S.contract = null;
    return { stop: true, msg: `${J.n}: verletzt und krankgeschrieben – Vertrag nach ${c.weeks - c.left} von ${c.weeks} Wochen beendet. Ausgezahlt: ${eur(c.earned)}.` };
  }
  if (B.energy < J.en) {
    S.contract = null;
    return { stop: true, msg: `${J.n}: zu erschöpft – Vertrag nach ${c.weeks - c.left} von ${c.weeks} Wochen beendet. Ausgezahlt: ${eur(c.earned)}.` };
  }
  S.money += c.pay;
  c.earned += c.pay;
  c.left--;
  B.energy = Math.max(0, B.energy - J.en);
  B.morale = clamp(B.morale + (J.mood || 0), 0, 100);
  B.kgOver += J.kg || 0;
  let extra = '';
  if (J.stat && chance(0.35)) {
    B.stats[J.stat] = Math.min(B.pot[J.stat] || 99, B.stats[J.stat] + 0.3);
    extra = J.stat === 'iq' ? ' Du hast dir ein paar Tricks abgeschaut.' : ' Die Deckung wird besser.';
  }
  if (J.inj && chance(J.inj)) {
    const inj = addInjury(pick(['hand', 'rib', 'cut']));
    extra += ` Arbeitsunfall: ${inj}.`;
  }
  if (c.left <= 0) {
    S.contract = null;
    return { stop: true, msg: `${J.n}: Vertrag erfüllt – ${c.weeks} ${c.weeks === 1 ? 'Woche' : 'Wochen'}, insgesamt ${eur(c.earned)}.${extra}` };
  }
  return { stop: false, msg: extra.trim() };
}
export function quitContract() {
  const c = S.contract;
  if (!c) return '';
  S.contract = null;
  S.boxer.morale = Math.max(0, S.boxer.morale - 2);
  return `${c.n} gekündigt. Bisher verdient: ${eur(c.earned)}.`;
}

// =====================================================================
// bank: the overdraft is used automatically; beyond it the bank converts the rest into an instalment loan
// =====================================================================
export function canPay(x) {
  return S.money - x >= -DISPO;
}
function lenderOpts(need) {
  const opts = [];
  const bl = bankLimit();
  if (bl >= 1000) opts.push(['bank', Math.min(bl, Math.max(need, 1000))]);
  if (!S.flags.familyLoan && !S.flags.kickedOut) opts.push(['family', 2000]);
  if (S.loans.filter((l) => l.type === 'shark').length < 2) opts.push(['shark', Math.max(8000, need)]);
  return opts;
}
// overdraft used up: you MUST take a loan now (a popup with lenders, no "do nothing")
function autoCredit(out) {
  if (S.money >= -DISPO) return;
  if (S.event && S.event.id === 'mustloan') return;
  const need = Math.ceil((-DISPO - S.money + 500) / 500) * 500;
  const opts = lenderOpts(need);
  if (!opts.length) return; // nobody lends anymore: debtCheck takes over
  const bl = bankLimit();
  const why = bl >= 1000 ? '' : S.flags.schufa ? ' Die Bank gibt dir nichts mehr (Schufa).' : ' Die Bank gibt dir keinen Kredit: kein regelmäßiges Einkommen.';
  critical({
    id: 'mustloan', crit: true, def: 0, from: 'bank',
    msg: `Ihr Konto steht bei ${eur(S.money)}, der Dispo von ${eur(DISPO)} ist ausgereizt. Rechnungen und Miete laufen weiter – Sie müssen jetzt einen Kredit aufnehmen.`,
    t: `Dein Konto steht bei ${eur(S.money)}, der Dispo (${eur(DISPO)}) ist komplett ausgereizt. Miete, Essen und Raten laufen weiter: Du musst jetzt Geld besorgen und einen Kredit aufnehmen.${why}`,
    o: opts.map(([t, a]) => `${LOANS[t].n}: ${loanDesc(t, a)}`),
    keys: opts.map(([t, a]) => `loan:${t}:${a}`),
  });
  out.push('Dispo ausgereizt – du musst einen Kredit aufnehmen.');
}
export { autoCredit };

// =====================================================================
// Easter eggs: rare nods to real boxing history, spread over ~10 years.
// Each career draws roughly half of them at random weeks, so finding one feels like a win.
// =====================================================================
const EGG_N = (k) => (S.eggs.st[k] || (S.eggs.st[k] = {}));
const free = (p) => p && !p.bro && !p.inj && !(S.next && S.next.opp.id === p.id) && !S.rivals.includes(p.id);
const poolPick = (lo, hi, f = () => true) => {
  const L = S.pool.slice(lo, hi).filter((p) => free(p) && f(p));
  return L.length ? pick(L) : null;
};
const byPid = (id) => S.pool.find((p) => p.id === id);
function eggNews(id, t, kind = 'world') {
  log(t, kind);
  S.log[0].egg = id;
}
function eggFound(id) {
  if (!S.eggs.found.some((x) => x.id === id)) S.eggs.found.push({ id, w: S.week });
}
const later = (k, a, b) => (EGG_N(k).at = S.week + randi(a, b));
// brands that only ever write once (curiosities in the sponsoring inbox)
const EGG_SP = {
  egggrill: { n: 'GrillKönig Kontaktgrills', c: 'Abteilung Prominente' },
  eggtattoo: { n: 'LuckyStar Online-Casino', c: 'Guerilla-Marketing' },
  eggmuesli: { n: 'Champion-Flakes', c: 'Packungsdesign' },
  egggold: { n: 'Juwelier Goldzahn', c: 'Inhaber persönlich' },
};
export const EGGS = [
  { id: 'biss', n: 'Der Ohrbiss', lo: 40, hi: 220, run() {
    const s = EGG_N('biss');
    if (!s.step) {
      const p = poolPick(2, 18);
      if (!p) return false;
      p.name = pick(['Marvin', 'Darnell', 'Andre', 'Kelvin', 'Ray']) + ' Tyson';
      p.nick = 'Iron';
      p.style = 'pressure';
      s.p = p.id; s.step = 1; later('biss', 18, 40);
      post(p.name, 'Ich hab einen Plan. Bis mir jemand auf die Nase haut. 🥊', 'pro', { h: handle(p) });
      return 'wait';
    }
    const p = byPid(s.p);
    if (!p) return true;
    if (s.step === 1 && S.week >= s.at) {
      const o = poolPick(0, 25, (q) => q !== p) || { name: 'seinem Gegner' };
      eggNews('biss', `Skandal-Nacht: ${p.name} beißt ${o.name} in der dritten Runde ein Stück Ohr ab. Disqualifikation, Lizenz für ein Jahr weg.`, 'bad');
      p.inj = 52; p.susp = true;
      if (o.name !== 'seinem Gegner') post(o.name, 'Für alle, die fragen: Ich hab noch zwei Ohren. Eins davon nur noch zu 90 %. 🦻', 'pro', { h: handle(o) });
      postMsg('bro', `Alter. Hast du das mit ${p.name.split(' ')[0]} Tyson gesehen?? Der hat dem echt ins OHR GEBISSEN 😳🦻`);
      s.step = 2; later('biss', 40, 60);
      eggFound('biss');
      return 'wait';
    }
    if (s.step === 2 && S.week >= s.at) {
      post(p.name, 'Ein Jahr weg. Hab Tauben gezüchtet. Jetzt bin ich zurück. 🕊️', 'pro', { h: handle(p) });
      return true;
    }
    return 'wait';
  } },
  { id: 'fanman', n: 'Der Propellermann', lo: 30, hi: 400, run() {
    const a = poolPick(0, 6), b = poolPick(0, 10, (q) => q !== a);
    if (!a || !b) return false;
    eggNews('fanman', `Wahnsinn unter freiem Himmel: Ein Gleitschirmflieger mit Propeller stürzt in Runde 7 von ${a.name} gegen ${b.name} in die Seile. 21 Minuten Unterbrechung.`);
    postMsg('bro', 'Da fliegt einfach so ein Typ mit nem PROPELLER auf dem Rücken in den Ring 😂 Ich kann nicht mehr');
    return true;
  } },
  { id: 'muell', n: 'Der Gürtel im Mülleimer', lo: 60, hi: 420, run() {
    const org = ORGS.find((o) => { const h = holderOf(o.id); return h && free(h); });
    if (!org) return false;
    const h = holderOf(org.id);
    const nb = S.pool.slice(0, 8).find((q) => q !== h && free(q) && !beltsOf(q).length);
    if (!nb) return false;
    S.belts[org.id] = nb.id;
    eggNews('muell', `Pressekonferenz in London: ${h.name} wirft den ${org.id}-Gürtel in den Mülleimer, statt gegen ${nb.name} anzutreten. Der ${org.id} gibt den Titel an ${nb.name}.`);
    post(h.name, `Wenn ${nb.name.split(' ')[0]} den Gürtel will, soll er ihn aus dem Müll holen. 🗑️`, 'pro', { h: handle(h) });
    post(nb.name, 'Hab ihn rausgeholt. Riecht ein bisschen nach Döner. Gehört trotzdem mir. 🏆', 'pro', { h: handle(nb) });
    return true;
  } },
  { id: 'grill', n: 'Der Grillmeister', lo: 150, hi: 500, run() {
    const p = poolPick(8, 30);
    if (!p) return false;
    p.name = 'Georg Vormann';
    p.nick = 'Big George';
    p.age = 45;
    eggNews('grill', `Mit 45 Jahren und in denselben roten Shorts wie vor 20 Jahren: Georg Vormann schlägt einen 26-Jährigen in Runde 10 k.o. – ältester Sieger dieser Klasse.`);
    post(p.name, 'Meine fünf Söhne heißen übrigens alle Georg. Und mein neuer Kontaktgrill ist ab Montag im Handel. 🍔', 'pro', { h: handle(p) });
    p.rating += 60;
    S.pool.sort((a, b) => b.rating - a.rating);
    return true;
  } },
  { id: 'baer', n: 'Der Bär vom Jahrmarkt', lo: 20, hi: 360, run() {
    eggNews('baer', 'Kurioses vom Jahrmarkt: Ein ehemaliger Profi, genannt „der Bluter“, boxt gegen einen 500-Kilo-Bären. Der Bär wirft ihn aus dem Ring. Zweimal.', '');
    postMsg('manager', 'Kurze Frage, nicht lachen: Ein Veranstalter aus Australien bietet 5.000 € für einen Showkampf gegen ein Känguru. Ich hab abgesagt. Kängurus hauen hart.');
    return true;
  } },
  { id: 'kostuem', n: 'Das Ritterkostüm', lo: 80, hi: 480, run() {
    const p = poolPick(0, 10);
    if (!p) return false;
    p.l++;
    eggNews('kostuem', `${p.name} erklärt seine Niederlage: Das Einlaufkostüm mit Helm und Batterien habe 20 Kilo gewogen, seine Beine seien „schon nach Runde 3 tot“ gewesen.`);
    postMsg('coach', 'Nur damit das klar ist: Du läufst in Shorts und Bademantel ein. Keine Ritterrüstung. Keine Batterien. 😐');
    return true;
  } },
  { id: 'pie', n: 'Das Ständchen', lo: 30, hi: 460, run() {
    const p = poolPick(0, 8);
    if (!p) return false;
    eggNews('pie', `Nach seinem größten Sieg schnappt sich ${p.name} das Mikro und singt im Ring eine Rockballade für seine Frau. Das halbe Stadion singt mit, die andere Hälfte flieht.`);
    postMsg('bro', 'Versprich mir eins: Wenn du Weltmeister wirst, singst du NICHT. 🎤🙅');
    return true;
  } },
  { id: 'showkampf', n: 'Showkampf im Fernsehen', lo: 50, hi: 520, run() {
    eggNews('showkampf', 'Quotenrekord am Samstagabend: Ein TV-Entertainer fordert eine Box-Weltmeisterin heraus und verliert. Nasenbein gebrochen, er will trotzdem eine Revanche.', 'big');
    postMsg('bro', 'Haha der Moderator hat sich die Nase brechen lassen und will NOCHMAL 😂 Respekt eigentlich');
    return true;
  } },
  { id: 'kiefer', n: 'Der Kiefer', lo: 40, hi: 400, run() {
    const p = poolPick(0, 15);
    if (!p) return false;
    p.nick = 'King';
    p.w++;
    eggNews('kiefer', `${p.name} gewinnt nach Punkten – mit einem in Runde 4 doppelt gebrochenen Kiefer. Acht Runden hat er so weitergeboxt. 22 Schrauben, zwei Titanplatten.`, 'good');
    postMsg('coach', `Hast du ${p.name} gesehen? Acht Runden mit gebrochenem Kiefer. Mach das bitte nie nach. Aber merk dir, was Herz heißt.`);
    return true;
  } },
  { id: 'schach', n: 'Schachboxen', lo: 60, hi: 520, run() {
    const p = poolPick(15, 40) || { name: 'Ein Profi aus Berlin' };
    eggNews('schach', `Neuer Trendsport aus Berlin: Schachboxen. ${p.name} gewinnt seinen ersten Kampf durch Matt in Runde 7.`, '');
    return true;
  } },
  { id: 'seil', n: 'Rope-a-dope', lo: 10, hi: 200, run() {
    postMsg('coach', 'Hab gestern eine alte Kassette geschaut: Kinshasa, 1974. Der eine lehnt sich acht Runden in die Seile und lässt den anderen sich müde schlagen. Dann bumm. Merk dir das. Mach es nicht nach.');
    return true;
  } },
  { id: 'treppe', n: 'Die Treppe', lo: 0, hi: 520, when: () => { const k = S.week % 52; return k >= 48 || k <= 2; }, run() {
    postMsg('coach', 'Heute Lauftraining: die große Treppe am Rathaus, oben die Arme hoch. Und nein, keine rohen Eier zum Frühstück. Wir sind nicht im Film. 🥚🎺');
    return true;
  } },
  { id: 'youtuber', n: 'Der Influencer', lo: 100, hi: 520, when: () => !S.amateur && S.fame >= 10, run() {
    postMsg('manager', 'Ein Influencer mit 20 Millionen Followern will gegen dich boxen. Das Geld wäre absurd. Der Mann hat 4 Profikämpfe. Ich sag mal … wir denken drüber nach. 🤡💸');
    post('@boxgamer_xtreme', `Ich mach ${myHandle()} in Runde 2 fertig. Link in Bio. 🔥`, 'fan');
    return true;
  } },
  { id: 'zahl', n: 'Der lange Count', lo: 60, hi: 460, run() {
    const a = poolPick(0, 12), b = poolPick(12, 40, (q) => q !== a);
    if (!a || !b) return false;
    b.rating = Math.max(b.rating, a.rating + 10);
    b.w++; a.l++;
    S.pool.sort((x, y) => y.rating - x.rating);
    eggNews('zahl', `Sensation: Außenseiter ${b.name} (Quote 42:1) schlägt ${a.name} k.o. Das Lager des Verlierers protestiert: Der Ringrichter habe in Runde 8 zu langsam gezählt.`, 'big');
    postMsg('bro', '42 zu 1!! Hätte ich mal 10 € gesetzt 😩');
    return true;
  } },
  { id: 'fuenfzig', n: 'Fünfzig und null', lo: 120, hi: 520, run() {
    const p = poolPick(0, 6);
    if (!p) return false;
    p.w = 49; p.l = 0; p.d = 0;
    eggNews('fuenfzig', `${p.name} steht bei 49-0 und will den 50. Sieg gegen … einen Käfigkämpfer, der noch nie geboxt hat. Die Pay-per-View-Rekorde wackeln.`);
    post(p.name, 'TMT. The Money Team. 50-0 kommt. 💰💰💰', 'pro', { h: handle(p) });
    return true;
  } },
  { id: 'buergermeister', n: 'Der Bürgermeister', lo: 200, hi: 520, run() {
    eggNews('buergermeister', 'Vom Ring ins Rathaus: Ein ehemaliger Schwergewichts-Weltmeister mit Doktortitel wird Bürgermeister seiner Heimatstadt. Spitzname bleibt: „Dr. Eisenfaust“.');
    return true;
  } },
  { id: 'senator', n: 'Sänger und Senator', lo: 150, hi: 520, run() {
    const p = poolPick(0, 20);
    if (!p) return false;
    eggNews('senator', `${p.name} veröffentlicht ein Gesangsalbum und kandidiert für den Senat. Trainiert wird zwischen zwei Sitzungen.`);
    return true;
  } },
  { id: 'automat', n: 'Der Spielautomat', lo: 5, hi: 300, run() {
    postMsg('bro', 'Bin in der Spielhalle am Bahnhof hängen geblieben. Da steht son alter Automat: kleiner grüner Boxer gegen lauter Riesen. Bin bis zum letzten gekommen, der haut dich mit EINEM Schlag um. 3 Stunden, 14 Euro. 🕹️');
    return true;
  } },
  // --- sponsoring inbox ---
  { id: 'kontaktgrill', n: 'Der Kontaktgrill', lo: 60, hi: 520, when: () => S.fame >= 8, run() {
    postMsg('sp:egggrill', 'Ein Schwergewichtler mit Glatze hat mit unserem Konkurrenzprodukt mehr verdient als mit allen Kämpfen zusammen. Wir suchen so jemanden. Honorar: ein Grill. Und Ruhm. Hauptsächlich der Grill. 🍔');
    return true;
  } },
  { id: 'tattoo', n: 'Das Rücken-Tattoo', lo: 80, hi: 520, when: () => !S.amateur && S.fame >= 20, run() {
    postMsg('sp:eggtattoo', 'Vorschlag: Sie tragen beim nächsten Kampf unsere Webadresse als Henna-Tattoo auf dem Rücken. Das hat schon mal ein Weltmeister gemacht, der Verband hat getobt, die Klicks waren unbezahlbar. Waschbar nach 3 Wochen. 🎰');
    return true;
  } },
  { id: 'muesli', n: 'Die Müslipackung', lo: 40, hi: 520, when: () => S.fame >= 15, run() {
    postMsg('sp:eggmuesli', 'In Amerika kommen Champions auf die Frühstücksflocken-Packung. Wir hätten da noch Platz zwischen Maskottchen und Nährwerttabelle. Sie müssten nur einmal sehr ernst in eine Schüssel gucken. 🥣');
    return true;
  } },
  { id: 'goldzahn', n: 'Der goldene Mundschutz', lo: 100, hi: 520, when: () => myBelts().length > 0 || S.fame >= 40, run() {
    postMsg('sp:egggold', 'Ein Weltmeister braucht einen Mundschutz aus 24 Karat mit eingesetzten Steinen. Der Ringarzt wird ihn verbieten. Darum geht es nicht. Es geht ums Foto. 💎');
    return true;
  } },
  // --- news ---
  { id: 'phantom', n: 'Der Phantomschlag', lo: 30, hi: 480, run() {
    const a = poolPick(0, 20), b = poolPick(0, 30, (q) => q !== a);
    if (!a || !b) return false;
    b.l++; a.w++;
    eggNews('phantom', `Runde 1, Minute 2: ${b.name} geht zu Boden – und kaum jemand in der Halle hat den Schlag gesehen. Die Fotografen streiten, ob ${a.name} überhaupt getroffen hat.`);
    postMsg('bro', 'Ich hab das 20 Mal in Zeitlupe angeschaut. Ich seh den Schlag nicht. Siehst du den Schlag?? 👻');
    return true;
  } },
  { id: 'hitze', n: 'Die Hitzeschlacht', lo: 60, hi: 520, run() {
    const a = poolPick(0, 10), b = poolPick(0, 15, (q) => q !== a);
    if (!a || !b) return false;
    eggNews('hitze', `Kampf in einer Halle ohne Klimaanlage, 40 Grad am Ring: ${a.name} und ${b.name} prügeln sich 14 Runden lang, dann wirft eine Ecke das Handtuch. Beide sagen hinterher, sie seien „dem Tod so nah gewesen wie nie“.`);
    return true;
  } },
  { id: 'nomas', n: 'Nicht mehr', lo: 40, hi: 520, run() {
    const a = poolPick(0, 12), b = poolPick(0, 20, (q) => q !== a);
    if (!a || !b) return false;
    b.l++; a.w++;
    eggNews('nomas', `Rätsel in Runde 8: ${b.name} dreht sich mitten im Kampf weg, winkt ab und sagt nur „Nicht mehr“. Später spricht er von Magenkrämpfen. ${a.name} hatte ihn vorher stundenlang verspottet.`);
    postMsg('coach', 'Wenn du jemals im Ring „nicht mehr“ sagst, dann wegen eines gebrochenen Knochens. Nicht wegen Gelaber. Verstanden?');
    return true;
  } },
  { id: 'sekunden', n: '91 Sekunden', lo: 60, hi: 520, run() {
    const a = poolPick(0, 5), b = poolPick(0, 15, (q) => q !== a);
    if (!a || !b) return false;
    eggNews('sekunden', `Teuerste Minute der Geschichte: ${a.name} braucht 91 Sekunden gegen ${b.name}. Wer zu spät zum Bier aufgestanden ist, hat alles verpasst.`, 'big');
    postMsg('bro', 'Hab mir extra ein Ticket gekauft. War auf dem Klo. Als ich zurück war, war es vorbei. 91 SEKUNDEN 😭');
    return true;
  } },
  { id: 'comeback', n: 'Der Gentleman kommt zurück', lo: 150, hi: 520, run() {
    eggNews('comeback', 'Nach zehn Jahren Pause steigt ein Ex-Weltmeister mit Krawatten-Image noch einmal in den Ring – gegen genau den Mann, gegen den er damals seinen einzigen Kampf verloren hat. Er gewinnt. Dann hört er endgültig auf.', 'good');
    return true;
  } },
  // --- messages ---
  { id: 'schmeling', n: 'Zwei Freunde', lo: 20, hi: 400, run() {
    postMsg('coach', 'Kennst du die Geschichte vom Deutschen und dem Amerikaner aus den Dreißigern? Zwei Kämpfe, die halbe Welt hat Politik draus gemacht. Und danach waren sie Freunde fürs Leben – der eine hat sogar beim Begräbnis des anderen geholfen. Respekt hört nicht beim Gong auf.');
    return true;
  } },
  { id: 'brueder', n: 'Der Schwur', lo: 30, hi: 300, when: () => !!brother(), run() {
    postMsg('mama', 'Hab im Fernsehen zwei Brüder aus der Ukraine gesehen, beide Weltmeister im Schwergewicht. Die haben ihrer Mutter versprochen, nie gegeneinander zu boxen. Nie. 🥺 Nur so als Gedanke.');
    return true;
  } },
  { id: 'cadillac', n: 'Der pinke Cadillac', lo: 60, hi: 520, when: () => S.money > 50000, run() {
    postMsg('coach', 'Ein Weltmeister aus Harlem fuhr einen pinken Cadillac, hatte Friseure, Schneider, eine eigene Bar. Und stand trotzdem jeden Morgen um fünf auf der Straße zum Laufen. Kauf dir, was du willst. Aber steh um fünf auf.');
    return true;
  } },
  { id: 'tauben', n: 'Der Taubenzüchter', lo: 100, hi: 520, run() {
    postMsg('bro', 'Wusstest du, dass der gefährlichste Schwergewichtler aller Zeiten Tauben züchtet? Der hat als Kind schon Tauben auf dem Dach gehabt. Ich glaub, ich hol mir auch welche. 🕊️');
    return true;
  } },
  { id: 'frisur', n: 'Starkstrom-Frisur', lo: 80, hi: 520, when: () => !S.amateur, run() {
    postMsg('unknown:king', 'Hier spricht ein Promoter mit sehr hoher Frisur. Ich mache dich größer als den Fernsehturm. Only in Germany! Ruf zurück. ⚡');
    return true;
  } },
];
const EGGS_V1 = ['biss', 'fanman', 'muell', 'grill', 'baer', 'kostuem', 'pie', 'showkampf', 'kiefer', 'schach', 'seil', 'treppe', 'youtuber', 'zahl', 'fuenfzig', 'buergermeister', 'senator', 'automat', 'frisur'];
export function eggsWeek() {
  if (!S.eggs) {
    S.eggs = { plan: {}, found: [], st: {}, rolled: EGGS.map((e) => e.id) };
    for (const e of EGGS) if (chance(0.5)) S.eggs.plan[e.id] = randi(e.lo, e.hi);
  }
  // eggs added in later versions get their own roll in running careers
  if (!S.eggs.rolled) S.eggs.rolled = EGGS_V1.slice();
  for (const e of EGGS) {
    if (S.eggs.rolled.includes(e.id)) continue;
    S.eggs.rolled.push(e.id);
    if (chance(0.5)) S.eggs.plan[e.id] = Math.max(S.week + randi(4, 40), Math.min(e.hi, S.week + randi(4, 120)));
  }
  for (const e of EGGS) {
    const at = S.eggs.plan[e.id];
    if (at == null || S.week < at) continue;
    if (e.when && !e.when() && !EGG_N(e.id).step) {
      if (S.week > at + 60) delete S.eggs.plan[e.id];
      continue;
    }
    let r;
    try { r = e.run(); } catch (err) { r = true; }
    if (r === 'wait') continue;
    if (r === false) {
      S.eggs.plan[e.id] = S.week + randi(6, 20);
      continue;
    }
    delete S.eggs.plan[e.id];
    eggFound(e.id);
    break; // never two curiosities in the same week
  }
  for (const p of S.pool) if (p.susp && !p.inj) p.susp = false;
}
export function eggStats() {
  return { found: (S.eggs?.found || []).map((f) => ({ ...f, n: EGGS.find((e) => e.id === f.id)?.n || f.id })), total: EGGS.length };
}

// =====================================================================
// Relationships: family, best friend, partner and coach. Ignoring them costs morale;
// a coach who gives up quits, parents who give up throw you out.
// =====================================================================
export const NOTRAINER = { id: 'none', n: 'Kein Trainer', d: 'Du trainierst allein, ohne Plan und ohne Ecke.', cut: 0, wk: 0, mult: 0.75, fame: 0, focus: [] };
const REL_N = { fam: 'Familie', bro: 'Bro', partner: 'Beziehung', coach: 'Trainer' };
const REL_TH = { fam: 'mama', bro: 'bro', partner: 'partner', coach: 'coach' };
export const relOf = (th) => ({ mama: 'fam', papa: 'fam', bro: 'bro', partner: 'partner', coach: 'coach' })[th] || null;
function relInit() {
  if (!S.rel) S.rel = { fam: 70, bro: 70, coach: 60, partner: 60, low: {}, coachBan: {} };
  if (!S.rel.low) S.rel.low = {};
  if (!S.rel.coachBan) S.rel.coachBan = {};
  if (S.lastCoach == null) S.lastCoach = S.week;
  return S.rel;
}
export function relActive(k) {
  if (k === 'partner') return !!S.flags.relation;
  if (k === 'coach') return S.team.trainer !== 'none';
  return true;
}
export function relList() {
  const R = relInit();
  const L = Object.keys(REL_N).filter(relActive).map((k) => ({ k, n: k === 'partner' ? S.flags.partner || 'Partnerin' : k === 'coach' ? trainer().n : REL_N[k], v: Math.round(R[k]) }));
  if (S.gangM) L.push({ k: 'gang', n: gname(S.gangM.id), v: Math.round(S.gangM.rel) });
  return L;
}
export function relMood(v) {
  return v >= 75 ? 'Super' : v >= 50 ? 'Gut' : v >= 30 ? 'Angespannt' : v > 10 ? 'Schlecht' : 'Am Ende';
}
export function rel(k, d) {
  const R = relInit();
  if (!relActive(k)) return;
  R[k] = clamp(R[k] + d, 0, 100);
}
// option effects of the existing events: [relation, delta per option]
const REL_FX = {
  family: ['fam', [12, -10]], casino: ['bro', [6, -4]], gymrival: ['bro', [3, 0]], hater: ['bro', [2, 0]], legend: ['bro', [5, 0]],
  cousin: ['fam', [5, -6]], fanmarket: ['fam', [2]], news: ['fam', [3]], nutri: ['coach', [4, -2]], camp: ['coach', [7, -3]],
  flu: ['coach', [2, 0]], doping: ['coach', [-25, 3]], love: ['partner', [0, 0]],
  dinner: ['fam', [11, -7]], brohang: ['bro', [11, -6]], date: ['partner', [13, -9]], coachx: ['coach', [10, -7]],
};
export function relEvent(ev, i, auto) {
  if (!auto && relOf(ev.th)) rel(relOf(ev.th), 2); // just answering already helps
  if (ev.id === 'love' && i === 0) relInit().partner = 65;
  const fx = REL_FX[ev.id];
  if (auto) {
    // no answer at all hurts more than a polite no
    const k = relOf(ev.th);
    if (k) rel(k, -8);
    return;
  }
  if (fx && fx[1][i] != null) rel(fx[0], fx[1][i]);
}
// called once a week from endWeek
function gymWeek() {
  if (S.gymSince == null) S.gymSince = S.week;
  if (S.gym === 'none') return;
  const idle = S.week - Math.max(S.lastFight ?? -999, S.gymSince);
  const excused = injuryActive() || S.boxer.susp > 0 || !!S.next;
  if (excused) return;
  const g = gym();
  if (idle >= 14 && !S.gymWarn) {
    S.gymWarn = true;
    postMsg('gymboss', `Wir sind ein Boxgym, kein Fitnessstudio. ${idle} Wochen ohne Kampf. Nimm einen Kampf an – oder du fliegst.`);
  } else if (idle >= 18) {
    (S.gymBan || (S.gymBan = {}))[g.id] = true;
    postMsg('gymboss', "Das war's. Dein Spind ist leer geräumt. Wer nur trainiert und nie in den Ring steigt, nimmt anderen den Platz weg. Komm wieder, wenn du gekämpft hast.");
    log(`${S.boxer.name} fliegt aus dem ${g.n}: zu lange kein Kampf.`, 'bad');
    S.gymLeft = g.id;
    S.gym = 'none';
    S.boxer.morale = Math.max(0, S.boxer.morale - 6);
  }
}
// no training for weeks: condition and sharpness fade first, power and chin last
const DETRAIN = { sta: 0.35, spd: 0.25, ref: 0.2, def: 0.12, pow: 0.1, iq: 0.05, chin: 0.05, heart: 0.05 };
function detrainWeek() {
  if (S.lastTrain == null) S.lastTrain = S.week;
  const off = S.week - S.lastTrain;
  if (off <= 3) return;
  const B = S.boxer, f = (injuryActive() ? 0.5 : 1) * Math.min(1.6, 0.6 + (off - 3) * 0.1);
  for (const [k, d] of Object.entries(DETRAIN)) B.stats[k] = Math.max(10, B.stats[k] - d * f);
  if (off === 6) postMsg(S.team.trainer === 'none' ? 'bro' : 'coach', S.team.trainer === 'none' ? 'Bist du eigentlich noch Boxer oder nur noch Couch? 😅' : `${off} Wochen kein Training. Die Kondition ist das Erste, was geht. Komm in die Halle.`);
}
function proInvite() {
  if (!S.amateur || S.flags.proInvite || canTurnPro()) return;
  S.flags.proInvite = true;
  postMsg(S.team.trainer === 'none' ? 'unknown' : 'coach', `${S.am.w} Siege. Ein Manager aus der Stadt hat angerufen – er will dich bei den Profis sehen. Wenn du so weit bist: In der Kämpfe-App steht der Knopf. 🥊`);
}
export function relWeek() {
  gymWeek();
  detrainWeek();
  proInvite();
  const R = relInit(), B = S.boxer;
  rel('bro', -0.4);
  rel('fam', -0.3);
  rel('partner', -0.8);
  // the coach wants to see you in the gym
  if (S.week - (S.lastCoach ?? S.week) > 2) rel('coach', -2.5);
  for (const k of Object.keys(REL_N)) {
    if (!relActive(k)) continue;
    const v = R[k];
    B.morale = clamp(B.morale + (v < 25 ? -2 : v < 45 ? -0.6 : v > 75 ? 0.5 : 0), 0, 100);
    // a warning first, once per slump
    if (v < 30 && !R.low[k]) {
      R.low[k] = 1;
      const warn = {
        fam: 'Wir hören kaum noch was von dir. Papa fragt jeden Abend. Meld dich mal, bitte. 😔',
        bro: 'Alter, man hört gar nichts mehr von dir. Bist du zu fein für uns geworden?',
        partner: 'Ich hab das Gefühl, ich bin dir egal. Ich warte nicht ewig.',
        coach: 'Ich sag es einmal: Wenn du so weitermachst, such dir einen anderen Trainer.',
      }[k];
      postMsg(REL_TH[k], warn);
    } else if (v >= 45) R.low[k] = 0;
    if (v <= 0) relBreak(k);
  }
}
function relBreak(k) {
  const R = relInit(), B = S.boxer;
  if (k === 'partner') {
    postMsg('partner', 'Es ist vorbei. Du warst nie da. Viel Glück mit deinem Boxen.');
    S.flags.relation = false;
    S.flags.partner = null;
    B.morale = Math.max(0, B.morale - 15);
    log('Beziehung zerbrochen.', 'bad');
    R.partner = 60;
  } else if (k === 'coach') {
    coachLeaves('Ich bin raus. Ich verschwende meine Zeit nicht an jemanden, der nicht will. Such dir einen anderen Trainer.', 52, 10);
    R.coach = 55;
  } else if (k === 'fam') {
    R.fam = 15;
    if (S.home === 'eltern' && !S.flags.kickedOut) {
      postMsg('mama', 'Papa hat entschieden. Pack deine Sachen. Wir können so nicht weiterleben. 💔');
      kickOut();
    } else {
      postMsg('mama', 'Papa will dich gerade nicht sehen. Ruf an, wenn du wieder Zeit für deine Familie hast.');
      B.morale = Math.max(0, B.morale - 8);
    }
  } else if (k === 'bro') {
    postMsg('bro', 'Ich bin raus, Bruder. Melde dich, wenn du wieder weißt, wer deine Freunde sind.');
    B.morale = Math.max(0, B.morale - 8);
    R.bro = 15;
  }
}
function coachLeaves(text, banWeeks, moraleHit) {
  const R = relInit(), B = S.boxer;
  {
    const t = trainer();
    if (t.id === 'none') return;
    postMsg('coach', text);
    R.coachBan[t.id] = S.week + banWeeks;
    S.team.trainer = 'none';
    // his chat stays under his name; a new coach starts a fresh thread
    const c = chat(), nk = 'excoach:' + t.id;
    c.th[nk] = [...(c.th[nk] || []), ...(c.th.coach || [])];
    delete c.th.coach;
    c.unread[nk] = (c.unread[nk] || 0) + (c.unread.coach || 0);
    c.unread.coach = 0;
    c.order = c.order.map((k) => (k === 'coach' ? nk : k)).filter((k, i, a) => a.indexOf(k) === i);
    c.fresh = c.fresh.map((f) => (f.key === 'coach' ? { ...f, key: nk } : f));
    B.morale = Math.max(0, B.morale - moraleHit);
    log(`${t.n} schmeißt hin. ${S.boxer.name} steht ohne Trainer da.`, 'bad');
  }
}
export function coachBanned(id) {
  const b = relInit().coachBan[id];
  return b && S.week < b ? b - S.week : 0;
}

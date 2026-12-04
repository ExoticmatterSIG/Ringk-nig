export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const chance = (p) => Math.random() < p;
export const lerp = (a, b, t) => a + (b - a) * t;
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const eur = (n) => {
  const v = Math.round(n);
  return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('de-DE') + ' €';
};
export const eurK = (n) => {
  const a = Math.abs(n);
  const s =
    a >= 1e6
      ? (a / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' Mio. €'
      : a >= 1e4
      ? Math.round(a / 1000).toLocaleString('de-DE') + ' Tsd. €'
      : Math.round(a).toLocaleString('de-DE') + ' €';
  return (n < 0 ? '−' : '') + s;
};
export function wpick(list) {
  let s = 0;
  for (const [, w] of list) s += w;
  let r = Math.random() * s;
  for (const [it, w] of list) if ((r -= w) <= 0) return it;
  return list[list.length - 1][0];
}
export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = (x) => clamp(Math.round(f < 1 ? x * f : x + (255 - x) * (f - 1)), 0, 255);
  return '#' + ((1 << 24) | (m(r) << 16) | (m(g) << 8) | m(b)).toString(16).slice(1);
}
export const fmtTime = (s) => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);

import { dispFont, uiFont } from './fonts.js';
import * as THREE from 'three';
import { buildAtlas, FW, FH, GROUND, ANCHOR } from './sprites.js';
import { rand, randi, pick, clamp, lerp, shade } from './util.js';
import { coachCanvas, personCanvas, cardCanvas, announcerCanvas } from './npc.js';

const PPU = 30; // sprite pixels per world unit
const FLOOR_BACK = 0.9, FLOOR_FRONT = -0.85;

function canvasTex(c, nearest = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  }
  return t;
}
function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function plane(w, h, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  return m;
}
const basic = (opts) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...opts });

export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d0709');
    this.camera = new THREE.OrthographicCamera(-5, 5, 3, -2, -50, 50);
    this.camera.position.z = 10;
    this.env = null;
    this.fighters = [];
    this.camX = 0;
    this.shakeT = 0;
    this.shakeA = 0;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.focusX = 0;
    this.portraitMode = false;
    this.time = 0;
    this.kx = 0;
    this.ky = 0;
    this.fx = new Effects(this);
    this.resize();
  }
  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    // cap the drawn pixels (~2.4 MP): big monitors stay smooth, pixel art doesn't need more
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.4e6 / Math.max(1, w * h)))));
    const aspect = w / h;
    this.portraitMode = aspect < 1;
    // wide screens (PC) see a bit more of the venue around the ring
    let vh = aspect >= 1.2 && w >= 900 ? 6.1 : 5.2, vw = vh * aspect;
    const minW = aspect < 1 ? 5.6 : 6.4;
    if (vw < minW) {
      vw = minW;
      vh = vw / aspect;
    }
    const frac = this.portraitMode ? 0.43 : 0.24;
    this.vw = vw;
    this.vh = vh;
    this.camera.left = -vw / 2;
    this.camera.right = vw / 2;
    this.camera.bottom = -frac * vh;
    this.camera.top = (1 - frac) * vh;
    this.camera.updateProjectionMatrix();
  }
  clear() {
    if (this.env) {
      this.scene.remove(this.env.group);
      disposeTree(this.env.group);
    }
    for (const f of this.fighters) f.dispose();
    this.fighters = [];
    this.env = null;
    this.fx.clear();
  }
  setEnv(kind, opts = {}) {
    if (this.env) {
      this.scene.remove(this.env.group);
      disposeTree(this.env.group);
    }
    this.env = kind === 'street' ? buildStreet(opts) : buildArena(opts);
    this.scene.add(this.env.group);
    this.fx.floor = this.env.floor;
  }
  addFighter(look) {
    const f = new FighterSprite(this, look);
    this.fighters.push(f);
    return f;
  }
  // directional camera kick (impact feedback): decays like a spring
  kick(dx, dy) {
    this.kx += dx;
    this.ky += dy;
  }
  shake(a, t = 0.25) {
    this.shakeA = Math.max(this.shakeA, a);
    this.shakeT = Math.max(this.shakeT, t);
  }
  update(dt) {
    this.time += dt;
    const ring = this.env ? this.env.half : 5;
    const maxX = Math.max(0, ring + 0.9 - this.vw / (2 * this.zoom));
    this.camX = lerp(this.camX, clamp(this.focusX, -maxX, maxX), Math.min(1, dt * 4));
    this.zoom = lerp(this.zoom, this.zoomTarget, Math.min(1, dt * 3));
    let sx = 0, sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      sx = rand(-1, 1) * this.shakeA;
      sy = rand(-1, 1) * this.shakeA;
      if (this.shakeT <= 0) this.shakeA = 0;
    }
    const dk = Math.exp(-dt * 13);
    this.kx *= dk;
    this.ky *= dk;
    this.camera.position.x = this.camX + sx - this.kx;
    this.camera.position.y = sy + (this.zoom - 1) * 0.9 - this.ky;
    if (Math.abs(this.camera.zoom - this.zoom) > 0.001) {
      this.camera.zoom = this.zoom;
      this.camera.updateProjectionMatrix();
    }
    if (this.env && this.env.update) this.env.update(dt, this.time);
    this.fx.update(dt);
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

function disposeTree(o) {
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) {
      if (n.material.map) n.material.map.dispose();
      n.material.dispose();
    }
  });
}

// ---------- fighter sprite ----------
export class FighterSprite {
  constructor(stage, look) {
    this.stage = stage;
    this.look = look;
    this.atlases = [];
    this.textures = [];
    this.level = 0;
    this.stance = look.stance || 'orth';
    this.swap = false;
    this.buildLevel(0);
    const w = FW / PPU, h = FH / PPU;
    this.mat = new THREE.MeshBasicMaterial({ map: this.textures[0], transparent: true, alphaTest: 0.5, depthWrite: false });
    this.mesh = plane(w, h, this.mat);
    this.mesh.renderOrder = 5;
    const sc = mkCanvas(64, 16);
    const g = sc.getContext('2d');
    const gr = g.createRadialGradient(32, 8, 2, 32, 8, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 16);
    this.shadow = plane(1.6, 0.36, basic({ map: canvasTex(sc) }));
    this.shadow.renderOrder = 3;
    stage.scene.add(this.shadow);
    stage.scene.add(this.mesh);
    this.frame = 'idle0';
    this.setFrame('idle0');
    this.facing = 1;
  }
  // two atlases per damage level: lead arm near the camera, or lead arm on the far side
  key(l, sw) {
    return l * 2 + (sw ? 1 : 0);
  }
  buildLevel(l) {
    for (const sw of [false, true]) {
      const k = this.key(l, sw);
      if (this.textures[k]) continue;
      const at = buildAtlas(this.look, l, sw);
      this.atlases[k] = at;
      const t = canvasTex(at.canvas, true);
      t.repeat.set(1 / at.cols, 1 / at.rows);
      this.textures[k] = t;
    }
  }
  useTex() {
    const k = this.key(this.level, this.swap);
    if (this.mat.map !== this.textures[k]) {
      this.mat.map = this.textures[k];
      this.mat.needsUpdate = true;
      this.setFrame(this.frame, true);
    }
  }
  setDamage(l) {
    if (l === this.level) return;
    this.buildLevel(l);
    this.level = l;
    this.useTex();
  }
  setFrame(name, force) {
    if (name === this.frame && !force) return;
    const k = this.key(this.level, this.swap);
    const at = this.atlases[k];
    const i = at.index[name] ?? 0;
    this.frame = name;
    const t = this.textures[k];
    t.offset.set((i % at.cols) / at.cols, 1 - (Math.floor(i / at.cols) + 1) / at.rows);
  }
  place(x, facing, flash = 0, tint, depth = 0, lift = 0) {
    this.facing = facing;
    // camera sees the fighter's right side when he faces right: an orthodox lead (left) hand is then the far arm
    const sw = facing > 0 ? this.stance === 'orth' : this.stance === 'south';
    if (sw !== this.swap) {
      this.swap = sw;
      this.useTex();
    }
    const ox = ((FW / 2 - ANCHOR) / PPU) * facing;
    const sc = 1 - depth * 0.07;
    this.mesh.position.set(x + ox, ((GROUND - FH / 2) / PPU) * sc + depth * 0.22 + lift, depth > 0.05 ? 0.5 : 1);
    this.mesh.scale.set(facing * sc, sc, 1);
    this.mesh.renderOrder = depth > 0.05 ? 4 : 5;
    const k = 1 + flash * 1.6;
    if (tint) this.mat.color.setRGB(tint[0] * k, tint[1] * k, tint[2] * k);
    else this.mat.color.setScalar(k);
    this.shadow.position.set(x + 0.05 * facing, -0.04 + depth * 0.22, 0.5);
  }
  headPos() {
    const hx = this.mesh.position.x - ((FW / 2 - ANCHOR) / PPU) * this.facing + (6 / PPU) * this.facing;
    return [hx, 2.05];
  }
  bodyPos() {
    return [this.mesh.position.x - ((FW / 2 - ANCHOR) / PPU) * this.facing + (3 / PPU) * this.facing, 1.2];
  }
  dispose() {
    this.stage.scene.remove(this.mesh);
    this.stage.scene.remove(this.shadow);
    this.textures.forEach((t) => t && t.dispose());
    this.mat.dispose();
    this.mesh.geometry.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.map.dispose();
    this.shadow.material.dispose();
  }
}

// ---------- effects: sparks, droplets, floor decals ----------
class Effects {
  constructor(stage) {
    this.stage = stage;
    this.max = 400;
    this.p = [];
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setDrawRange(0, 0);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, vertexColors: true }));
    this.points.renderOrder = 8;
    this.points.frustumCulled = false;
    stage.scene.add(this.points);
    // spark sprites
    const c = mkCanvas(64, 64);
    const g = c.getContext('2d');
    g.translate(32, 32);
    g.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.moveTo(-3, 0);
      g.lineTo(0, i % 2 ? -18 : -30);
      g.lineTo(3, 0);
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, 8, 0, 7);
    g.fill();
    this.sparkTex = canvasTex(c);
    this.sparks = [];
    for (let i = 0; i < 6; i++) {
      const m = plane(1, 1, basic({ map: this.sparkTex, blending: THREE.AdditiveBlending, opacity: 0 }));
      m.renderOrder = 9;
      m.visible = false;
      stage.scene.add(m);
      this.sparks.push({ m, t: 1 });
    }
    this.floor = null;
    // motion arcs for hooks (horizontal) and uppercuts (vertical)
    const ac = mkCanvas(128, 128);
    const ag = ac.getContext('2d');
    for (let i = 0; i < 6; i++) {
      ag.strokeStyle = `rgba(255,255,255,${0.12 + i * 0.13})`;
      ag.lineWidth = 3 + i * 2.2;
      ag.beginPath();
      ag.arc(64, 64, 52 - i * 1.5, -Math.PI * 0.95 + i * 0.12, -Math.PI * 0.1);
      ag.stroke();
    }
    this.arcTex = canvasTex(ac);
    this.arcs = [];
    for (let i = 0; i < 3; i++) {
      const m = plane(1, 1, basic({ map: this.arcTex, blending: THREE.AdditiveBlending, opacity: 0 }));
      m.renderOrder = 7;
      m.visible = false;
      stage.scene.add(m);
      this.arcs.push({ m, t: 1 });
    }
  }
  // kind 'upper' -> vertical arc rising in front, 'hook' -> horizontal arc
  swoosh(x, y, face, kind, size = 1, color = '#ffffff') {
    const a = this.arcs.find((q) => q.t >= 1) || this.arcs[0];
    a.t = 0;
    a.m.visible = true;
    a.m.material.color.set(color);
    a.m.position.set(x, y, 2.5);
    a.size = size;
    a.m.scale.set(face * size, size, 1);
    a.m.rotation.z = kind === 'upper' ? (face > 0 ? -Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25) : 0;
  }
  clear() {
    this.p = [];
  }
  spark(x, y, size = 1, color = '#fff5c0') {
    const s = this.sparks.find((s) => s.t >= 1) || this.sparks[0];
    s.t = 0;
    s.size = size;
    s.m.visible = true;
    s.m.position.set(x, y, 2);
    s.m.rotation.z = rand(0, 3);
    s.m.material.color.set(color);
  }
  burst(x, y, n, color, sp = 2.5, up = 1.5, blood = false) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n && this.p.length < this.max; i++) {
      this.p.push({ x, y, vx: rand(-sp, sp), vy: rand(-0.5, up * 1.6), life: rand(0.35, 0.8), c: c.clone().multiplyScalar(rand(0.7, 1.1)), blood });
    }
  }
  update(dt) {
    for (const a of this.arcs) {
      if (a.t >= 1) continue;
      a.t = Math.min(1, a.t + dt * 6);
      a.m.material.opacity = (1 - a.t) * 0.9;
      if (a.t >= 1) a.m.visible = false;
    }
    for (const s of this.sparks) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt * 7);
      const k = s.size * (0.4 + s.t * 1.1);
      s.m.scale.set(k, k, 1);
      s.m.material.opacity = 1 - s.t;
      if (s.t >= 1) s.m.visible = false;
    }
    let j = 0;
    for (const q of this.p) {
      q.life -= dt;
      q.vy -= 9 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.y < rand(-0.3, 0.2)) {
        if (q.blood && this.floor) this.floor.decal(q.x, q.y);
        q.life = 0;
      }
      if (q.life <= 0) continue;
      this.p[j++] = q;
    }
    this.p.length = j;
    for (let i = 0; i < j; i++) {
      const q = this.p[i];
      this.pos[i * 3] = q.x;
      this.pos[i * 3 + 1] = q.y;
      this.pos[i * 3 + 2] = 3;
      this.col[i * 3] = q.c.r;
      this.col[i * 3 + 1] = q.c.g;
      this.col[i * 3 + 2] = q.c.b;
    }
    this.points.geometry.setDrawRange(0, j);
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------- environments ----------
function floorCanvas(w, h, draw) {
  const c = mkCanvas(w, h);
  const g = c.getContext('2d');
  draw(g, w, h);
  return { c, g };
}

function crowd(g, x0, x1, y0, y1, density, lit, k = 1) {
  const step = 16 * k;
  const rows = Math.max(1, Math.round((y1 - y0) / step));
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * step;
    const lightK = lit * (r / rows);
    for (let x = x0 + rand(0, 10 * k); x < x1; x += rand(11, 17) * k) {
      if (Math.random() > density) continue;
      const base = 18 + lightK * 70 + rand(-6, 10);
      const hue = pick([[1, 0.8, 0.75], [0.8, 0.85, 1], [1, 1, 1], [0.9, 0.7, 0.6], [0.7, 0.9, 0.8]]);
      g.fillStyle = `rgb(${base * hue[0] | 0},${base * hue[1] * 0.92 | 0},${base * hue[2] * 0.9 | 0})`;
      g.fillRect(x - 6 * k, y + 6 * k, 13 * k, 12 * k);
      const sk = 24 + lightK * 110 + rand(-8, 8);
      g.fillStyle = `rgb(${sk | 0},${sk * 0.78 | 0},${sk * 0.66 | 0})`;
      g.beginPath();
      g.arc(x, y + 3 * k, 4.2 * k, 0, 7);
      g.fill();
      if (Math.random() < 0.06 * lit) {
        g.fillStyle = `rgba(255,230,180,${0.4 + lightK * 0.4})`;
        g.fillRect(x - 1, y - 5 * k, 3 * k, 3 * k); // raised phone / sign
      }
    }
  }
}

function bannerText(g, txt, x, y, size, col, font = null) {
  g.font = `${size}px ${font === null ? dispFont() : font === 'ui' ? uiFont() : font}, Impact, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = col;
  g.fillText(txt, x, y);
}

// colour schemes: amateur gym, several small halls, big arena, open-air stadium
const THEMES = {
  gym: { bg: ['#1c1714', '#2e2723', '#3d342d'], accent: '#c8102e', canvas: '#3a68b0', apron: '#1b2a48', ropes: ['#c8102e', '#f4efe6', '#1f5fbf'], skirt: '#121c30', spots: 0 },
  kanal: { bg: ['#06100f', '#0f2422', '#1d3d39'], accent: '#0fb5c9', canvas: '#e3ece8', apron: '#0b3b40', ropes: ['#f4efe6', '#0fb5c9', '#f4efe6'], skirt: '#06282b', spots: 0.06 },
  kiez: { bg: ['#07030a', '#1a0a22', '#2d1033'], accent: '#e94d8f', canvas: '#e6dfe8', apron: '#3a0d36', ropes: ['#e94d8f', '#f4efe6', '#e94d8f'], skirt: '#250822', spots: 0.08 },
  zelt: { bg: ['#120806', '#2a120c', '#3d1c10'], accent: '#ff7a1a', canvas: '#efe3cf', apron: '#5a2a0c', ropes: ['#f4efe6', '#ff7a1a', '#f4efe6'], skirt: '#3a1a08', spots: 0.07 },
  stadthalle: { bg: ['#0e0906', '#22160d', '#38251a'], accent: '#f2c230', canvas: '#ece4d4', apron: '#4a3410', ropes: ['#f4efe6', '#f2c230', '#f4efe6'], skirt: '#2e2008', spots: 0.08 },
  messe: { bg: ['#05080e', '#0d1626', '#18263e'], accent: '#3b82e0', canvas: '#e6e8ee', apron: '#0f2550', ropes: ['#f4efe6', '#3b82e0', '#f4efe6'], skirt: '#0a1834', spots: 0.08 },
  west: { bg: ['#050b07', '#0c1d12', '#163420'], accent: '#1b8a4f', canvas: '#e4ebe4', apron: '#0d3a22', ropes: ['#f4efe6', '#1b8a4f', '#f4efe6'], skirt: '#082818', spots: 0.07 },
  arena: { bg: ['#07040a', '#160a10', '#2a1218'], accent: '#c8102e', canvas: '#ece4d4', apron: '#5c0a14', ropes: null, skirt: '#3a0710', spots: 0.12 },
  stadium: { bg: ['#02040c', '#081028', '#121c40'], accent: '#c9a227', canvas: '#f0ead8', apron: '#121212', ropes: null, skirt: '#0a0a0a', spots: 0.14 },
};
export const HALL_THEMES = ['kanal', 'kiez', 'zelt', 'stadthalle', 'messe', 'west'];

function truss(g, w, n, col = '255,240,210', y = 54) {
  g.fillStyle = '#1c1a1e';
  g.fillRect(0, y, w, 8);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n;
    const lg = g.createRadialGradient(x, y + 14, 1, x, y + 14, 22);
    lg.addColorStop(0, `rgba(${col},1)`);
    lg.addColorStop(0.3, `rgba(${col},0.5)`);
    lg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = lg;
    g.fillRect(x - 22, y - 8, 44, 44);
  }
}
function posters(g, xs, y) {
  for (const x of xs) {
    g.fillStyle = pick(['#c8102e', '#f2c230', '#1f5fbf', '#e8e1d3']);
    g.fillRect(x, y, 34, 46);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(x + 4, y + 5, 26, 6);
    g.fillRect(x + 4, y + 15, 18, 4);
    g.fillRect(x + 4, y + 23, 22, 18);
  }
}
function heavyBag(g, x, col) {
  g.strokeStyle = '#555';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, 0);
  g.lineTo(x, 178);
  g.stroke();
  g.fillStyle = col;
  g.beginPath();
  g.roundRect(x - 12, 176, 24, 70, 8);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.fillRect(x - 12, 192, 24, 4);
  g.fillRect(x - 12, 228, 24, 4);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(x - 8, 180, 4, 60);
}

// What the camera actually sees of the 1024x576 backdrop (portrait phone):
// gym (scale 1): x 304-720, y 115-336 · hall/arena (0.85): x 267-757, y 76-336 · stadium (0.7): x 215-809, y 21-336
function bgGym(g, w, h, T, o) {
  g.fillStyle = '#5e544b';
  g.fillRect(0, 0, w, 336);
  for (let y = 0; y < 260; y += 14) {
    const off = (y / 14) % 2 ? 0 : 22;
    for (let x = -44 + off; x < w; x += 44) {
      g.fillStyle = `rgba(0,0,0,${rand(0.03, 0.09)})`;
      g.fillRect(x + 1, y + 1, 42, 12);
    }
  }
  g.fillStyle = '#284566';
  g.fillRect(0, 258, w, 78);
  g.fillStyle = '#c8102e';
  g.fillRect(0, 254, w, 5);
  // fluorescent tubes
  for (const x of [400, 624]) {
    const lg = g.createRadialGradient(x, 104, 2, x, 104, 80);
    lg.addColorStop(0, 'rgba(250,255,240,0.5)');
    lg.addColorStop(1, 'rgba(250,255,240,0)');
    g.fillStyle = lg;
    g.fillRect(x - 80, 40, 160, 140);
    g.fillStyle = '#f6fbef';
    g.fillRect(x - 40, 100, 80, 5);
  }
  // high windows with daylight
  for (const x of [372, 482, 592]) {
    const wg = g.createLinearGradient(0, 124, 0, 166);
    wg.addColorStop(0, '#d6e6f2');
    wg.addColorStop(1, '#8fb0c8');
    g.fillStyle = '#2b2622';
    g.fillRect(x - 3, 121, 66, 48);
    g.fillStyle = wg;
    g.fillRect(x, 124, 60, 42);
    g.fillStyle = '#2b2622';
    g.fillRect(x + 28, 124, 3, 42);
  }
  // club name painted on the wall
  const name = o.banner || 'BOXCLUB EINTRACHT';
  bannerText(g, name, w / 2 + 1, 193, 16, 'rgba(0,0,0,0.4)');
  bannerText(g, name, w / 2, 192, 16, '#f4efe6');
  bannerText(g, o.sub || 'TRAINING', w / 2, 208, 9, '#f2c230', 'ui');
  posters(g, [452, 538], 222);
  heavyBag(g, 412, '#8c1020');
  heavyBag(g, 614, '#1a1a1a');
  heavyBag(g, 330, '#1a1a1a');
  heavyBag(g, 700, '#8c1020');
  // wall clock
  g.fillStyle = '#f4efe6';
  g.beginPath();
  g.arc(512, 112, 10, 0, 7);
  g.fill();
  g.strokeStyle = '#222';
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  g.moveTo(512, 112);
  g.lineTo(512, 105);
  g.moveTo(512, 112);
  g.lineTo(517, 115);
  g.stroke();
  // wooden floor
  g.fillStyle = '#6e5034';
  g.fillRect(0, 336, w, h - 336);
  for (let y = 340; y < h; y += 10) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, y, w, 1);
    for (let x = rand(0, 120); x < w; x += rand(90, 160)) g.fillRect(x, y - 9, 1, 9);
  }
}

function hallBase(g, w, h, T) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, T.bg[0]);
  gr.addColorStop(0.5, T.bg[1]);
  gr.addColorStop(0.62, T.bg[2]);
  gr.addColorStop(1, T.bg[0]);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}
function bgHall(g, w, h, T, o, crowdD) {
  const key = o.theme;
  hallBase(g, w, h, T);
  const acc = T.accent;
  if (key === 'zelt') {
    // circus-tent canvas stripes from the centre pole
    for (let i = 0; i < 32; i++) {
      g.fillStyle = i % 2 ? 'rgba(150,46,16,0.8)' : 'rgba(200,170,130,0.5)';
      g.beginPath();
      g.moveTo(w / 2, 30);
      g.lineTo(-448 + i * 60, 236);
      g.lineTo(-388 + i * 60, 236);
      g.fill();
    }
    g.fillStyle = '#2a160c';
    g.fillRect(w / 2 - 4, 30, 8, 206);
    for (let x = 250; x < 780; x += 26) {
      g.fillStyle = pick(['#ffd34d', '#ff8a1e', '#fff0a0', '#e94d8f']);
      g.beginPath();
      g.arc(x, 226 - Math.sin(((x - 250) / 530) * Math.PI) * 26, 2.5, 0, 7);
      g.fill();
    }
  } else if (key === 'kiez') {
    for (let y = 70; y < 236; y += 12) {
      const off = (y / 12) % 2 ? 0 : 14;
      for (let x = -28 + off; x < w; x += 28) {
        g.fillStyle = `rgba(${rand(46, 66) | 0},${rand(16, 26) | 0},${rand(34, 48) | 0},0.75)`;
        g.fillRect(x + 1, y + 1, 26, 10);
      }
    }
    g.save();
    g.shadowBlur = 14;
    [['KNOCKOUT', 350, 180, acc, 24], ['OPEN 24/7', 680, 176, '#0fb5c9', 20], ['FIGHT CLUB', 512, 212, '#f2c230', 22]].forEach(([t, x, y, c, sz]) => {
      g.shadowColor = c;
      bannerText(g, t, x, y, sz, c);
    });
    g.restore();
  } else if (key === 'stadthalle') {
    for (let x = 0; x < w; x += 18) {
      g.fillStyle = `rgb(${(78 + rand(-8, 8)) | 0},${(50 + rand(-5, 5)) | 0},${(28 + rand(-4, 4)) | 0})`;
      g.fillRect(x, 70, 17, 166);
    }
    g.fillStyle = '#c9a227';
    g.fillRect(0, 68, w, 3);
    g.fillRect(0, 232, w, 3);
    for (const x of [320, 512, 704]) {
      const lg = g.createRadialGradient(x, 170, 2, x, 170, 46);
      lg.addColorStop(0, 'rgba(255,220,150,0.95)');
      lg.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = lg;
      g.fillRect(x - 46, 124, 92, 92);
      g.fillStyle = '#c9a227';
      g.fillRect(x - 1, 140, 2, 22);
    }
  } else if (key === 'messe') {
    g.strokeStyle = 'rgba(120,150,190,0.4)';
    g.lineWidth = 3;
    for (let x = 200; x < 840; x += 80) {
      g.beginPath();
      g.moveTo(x, 150);
      g.lineTo(x + 80, 220);
      g.moveTo(x + 80, 150);
      g.lineTo(x, 220);
      g.stroke();
    }
    g.fillStyle = 'rgba(120,150,190,0.5)';
    g.fillRect(0, 148, w, 4);
    g.fillRect(0, 218, w, 4);
    g.fillStyle = 'rgba(40,80,140,0.35)';
    for (let x = 230; x < 800; x += 96) g.fillRect(x, 160, 70, 50);
  } else {
    // sports hall (kanal / west): high windows, wall bars, court line
    for (let x = 250; x < 800; x += 92) {
      g.fillStyle = 'rgba(170,200,220,0.2)';
      g.fillRect(x, 140, 74, 34);
    }
    for (const x of [270, 330, 660, 720]) {
      g.fillStyle = 'rgba(160,118,72,0.55)';
      g.fillRect(x, 180, 3, 56);
      g.fillRect(x + 36, 180, 3, 56);
      for (let y = 186; y < 236; y += 9) g.fillRect(x, y, 39, 2);
    }
    g.fillStyle = acc;
    g.globalAlpha = 0.6;
    g.fillRect(0, 230, w, 4);
    g.globalAlpha = 1;
  }
  truss(g, w, 14, key === 'kiez' ? '255,170,220' : '255,240,210', 70);
  // hanging banner
  g.fillStyle = '#0c0608';
  g.fillRect(w / 2 - 120, 88, 240, 40);
  g.fillStyle = acc;
  g.fillRect(w / 2 - 116, 92, 232, 32);
  bannerText(g, o.banner || 'KAMPFNACHT', w / 2, 109, 22, '#f4efe6');
  bannerText(g, o.sub || 'BOXNACHT', w / 2, 138, 12, acc, 'ui');
  // telescopic stands
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, 236, w, 100);
  for (let y = 236; y < 336; y += 16) {
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, y + 14, w, 2);
  }
  crowd(g, 0, w, 238, 330, crowdD, 0.6);
}

function bgArena(g, w, h, T, o, crowdD) {
  hallBase(g, w, h, T);
  crowd(g, 0, w, 134, 204, crowdD * 0.75, 0.25, 0.75);
  g.fillStyle = 'rgba(10,5,8,0.7)';
  g.fillRect(0, 206, w, 6);
  crowd(g, 0, w, 214, 330, crowdD, 0.75);
  truss(g, w, 18, '255,240,210', 66);
  g.fillStyle = '#0c0608';
  g.fillRect(w / 2 - 150, 80, 300, 48);
  g.fillStyle = o.accent || T.accent;
  g.fillRect(w / 2 - 145, 84, 290, 40);
  bannerText(g, o.banner || 'RINGKÖNIG', w / 2, 104, 26, '#f4efe6');
  g.fillStyle = '#0c0608';
  g.fillRect(w / 2 - 70, 128, 140, 16);
  bannerText(g, o.sub || 'BOXNACHT', w / 2, 136, 12, '#f2c230', 'ui');
}

function bgStadium(g, w, h, T, o, crowdD) {
  const acc = o.accent || T.accent;
  const sky = g.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#01020a');
  sky.addColorStop(1, '#16224e');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(255,255,255,${rand(0.2, 0.8)})`;
    g.fillRect(rand(0, w), rand(0, 90), 1.2, 1.2);
  }
  // bowl with curved roof rim
  g.fillStyle = '#05060c';
  g.beginPath();
  g.moveTo(0, 86);
  g.quadraticCurveTo(w / 2, 122, w, 86);
  g.lineTo(w, 340);
  g.lineTo(0, 340);
  g.fill();
  g.strokeStyle = '#2a3048';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 86);
  g.quadraticCurveTo(w / 2, 122, w, 86);
  g.stroke();
  crowd(g, 0, w, 108, 178, crowdD * 0.95, 0.3, 0.5);
  const ribbon = (y, txt) => {
    g.fillStyle = '#0a0a12';
    g.fillRect(0, y, w, 11);
    g.fillStyle = acc;
    g.globalAlpha = 0.9;
    g.fillRect(0, y + 2, w, 7);
    g.globalAlpha = 1;
    for (let x = 60; x < w; x += 190) bannerText(g, txt, x, y + 5.5, 7, '#0a0a12', 'ui');
  };
  ribbon(180, (o.banner || 'WELTMEISTERSCHAFT') + ' · RINGKÖNIG');
  crowd(g, 0, w, 192, 246, crowdD, 0.5, 0.65);
  ribbon(248, (o.sub || 'PAY-PER-VIEW') + ' · LIVE');
  crowd(g, 0, w, 262, 332, crowdD, 0.8, 0.85);
  // floodlight towers above the roof
  for (const x of [250, 400, 624, 774]) {
    const top = 34 + Math.abs(x - 512) * 0.05;
    g.fillStyle = '#20242e';
    g.fillRect(x - 2, top, 4, 70);
    const lg = g.createRadialGradient(x, top, 2, x, top, 90);
    lg.addColorStop(0, 'rgba(255,255,245,0.95)');
    lg.addColorStop(0.25, 'rgba(230,240,255,0.35)');
    lg.addColorStop(1, 'rgba(200,220,255,0)');
    g.fillStyle = lg;
    g.fillRect(x - 90, top - 90, 180, 180);
    g.fillStyle = '#f8fbff';
    g.fillRect(x - 18, top - 6, 36, 10);
    g.fillStyle = '#9aa0b0';
    for (let i = 0; i < 3; i++) g.fillRect(x - 16 + i * 12, top - 4, 9, 6);
  }
  // giant screens hanging over the stands
  for (const x of [312, 712]) {
    g.fillStyle = '#050508';
    g.fillRect(x - 58, 116, 116, 42);
    const sg = g.createLinearGradient(0, 119, 0, 155);
    sg.addColorStop(0, '#1a2b5a');
    sg.addColorStop(1, '#0b1330');
    g.fillStyle = sg;
    g.fillRect(x - 55, 119, 110, 36);
    bannerText(g, o.banner || 'WM', x, 132, 12, '#f4efe6');
    bannerText(g, o.sub || 'LIVE', x, 147, 9, acc, 'ui');
  }
}

function npcMesh(canvas, w, h) {
  const t = canvasTex(canvas, true);
  return plane(w, h, basic({ map: t, alphaTest: 0.5 }));
}
const SKIN_POOL = ['#f3cfb1', '#e2ad86', '#c98d66', '#a96f48', '#7f4c2f', '#57331f'];
const HAIR_POOL = ['#1b1512', '#4a2e1c', '#8a5a2b', '#d6b25e', '#9a9a9a'];

function buildArena(o) {
  const group = new THREE.Group();
  const tier = o.tier || (o.crowd === 0 ? 'gym' : 'arena');
  const key = tier === 'hall' ? (THEMES[o.theme] ? o.theme : 'kanal') : tier;
  const T = THEMES[key];
  const crowdD = tier === 'gym' ? 0 : o.crowd ?? 0.8;
  const accent = o.accent || T.accent;
  const bg = floorCanvas(1024, 576, (g, w, h) => {
    if (tier === 'gym') bgGym(g, w, h, T, o);
    else if (tier === 'hall') bgHall(g, w, h, T, { ...o, theme: key }, crowdD);
    else if (tier === 'stadium') bgStadium(g, w, h, T, o, crowdD);
    else bgArena(g, w, h, T, o, crowdD);
  });
  // farther venues get a smaller-scaled backdrop so more of the hall fits on screen
  const bs = { gym: 1, hall: 0.85, arena: 0.85, stadium: 0.7 }[tier] || 1;
  group.add(plane(32 * bs, 18 * bs, new THREE.MeshBasicMaterial({ map: canvasTex(bg.c) }), 0, 1.5 * bs, -10));

  // ring floor (canvas) 12.4 x 1.75
  const half = 5.6;
  const canvasCol = o.canvasCol || T.canvas;
  const floorTex = floorCanvas(1024, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const inset = 56;
    g.beginPath();
    g.moveTo(inset, 0);
    g.lineTo(w - inset, 0);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, shade(canvasCol, 0.75));
    gr.addColorStop(1, canvasCol);
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(1, 0.32);
    g.fillStyle = tier === 'gym' ? '#f4efe6' : accent;
    g.globalAlpha = tier === 'gym' ? 0.25 : 0.85;
    g.beginPath();
    g.arc(0, 0, 150, 0, 7);
    g.fill();
    g.globalAlpha = 1;
    bannerText(g, 'RK', 0, 6, 190, tier === 'gym' ? 'rgba(244,239,230,0.5)' : '#f4efe6');
    g.restore();
    for (let i = 0; i < (tier === 'gym' ? 140 : 60); i++) {
      g.fillStyle = `rgba(60,50,40,${rand(0.03, 0.09)})`;
      g.fillRect(rand(inset, w - inset), rand(0, h), rand(4, 30), rand(1, 3));
    }
  });
  const floorT = canvasTex(floorTex.c);
  const floorW = 2 * half + 1.2;
  group.add(plane(floorW, FLOOR_BACK - FLOOR_FRONT, basic({ map: floorT }), 0, (FLOOR_BACK + FLOOR_FRONT) / 2, -4));
  const floor = {
    decal(x, y) {
      const u = (x + floorW / 2) / floorW;
      const v = (FLOOR_BACK - clamp(y + 0.1, FLOOR_FRONT, FLOOR_BACK)) / (FLOOR_BACK - FLOOR_FRONT);
      const g = floorTex.g;
      g.fillStyle = `rgba(${rand(120, 160) | 0},10,18,${rand(0.55, 0.85)})`;
      const px = u * 1024, py = v * 160;
      g.fillRect(px, py, randi(2, 5), randi(1, 3));
      if (Math.random() < 0.3) g.fillRect(px + rand(-6, 6), py + rand(-2, 2), 2, 1);
      floorT.needsUpdate = true;
    },
  };
  // apron
  const ap = floorCanvas(1024, 128, (g, w, h) => {
    g.fillStyle = T.apron;
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, 0, w, 12);
    g.fillStyle = '#f4efe6';
    g.fillRect(0, 12, w, 3);
    if (tier === 'gym') {
      bannerText(g, o.banner || 'BOXCLUB EINTRACHT', w / 2, 62, 30, 'rgba(244,239,230,0.75)');
    } else {
      const spons = o.sponsors || (tier === 'hall' ? ['AUTOHAUS KRÜGER', 'RINGKÖNIG', 'BÄCKEREI SOMMER'] : ['IRONFUEL', 'RINGKÖNIG', 'KRAFTWERK', 'CHRONOS']);
      spons.forEach((s, i) => bannerText(g, s, (w / spons.length) * (i + 0.5), 62, tier === 'hall' ? 28 : 34, i % 2 ? '#f2c230' : '#f4efe6'));
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 100, w, 28);
  });
  const apron = plane(floorW + 0.3, 1.6, new THREE.MeshBasicMaterial({ map: canvasTex(ap.c) }), 0, FLOOR_FRONT - 0.8, 6);
  apron.renderOrder = 10;
  group.add(apron);
  // posts & ropes
  const postMat = new THREE.MeshBasicMaterial({ color: tier === 'gym' ? '#9aa0a8' : '#d8d3c8' });
  const pads = tier === 'gym' ? ['#1f5fbf', '#c8102e'] : [accent, accent];
  pads.forEach((pc, k) => {
    const s = k ? 1 : -1;
    const padMat = new THREE.MeshBasicMaterial({ color: tier === 'gym' ? pads[1 - k] : pc });
    group.add(plane(0.16, 1.5, postMat, s * (half + 0.3), FLOOR_BACK + 0.72, -3));
    group.add(plane(0.22, 1.1, padMat, s * (half + 0.3), FLOOR_BACK + 0.85, -2.9));
    const fp = plane(0.2, 1.75, postMat, s * (half + 0.62), FLOOR_FRONT + 0.6, 7);
    fp.renderOrder = 11;
    group.add(fp);
    // corner pads in front: red corner left, blue corner right
    const fpad = plane(0.28, 1.2, new THREE.MeshBasicMaterial({ color: k ? '#1f5fbf' : '#c8102e' }), s * (half + 0.62), FLOOR_FRONT + 0.78, 7.1);
    fpad.renderOrder = 12;
    group.add(fpad);
  });
  const ropeCols = o.ropes || T.ropes || ['#f4efe6', accent, '#f4efe6'];
  const ropes = [];
  [0.42, 0.85, 1.28].forEach((hh, i) => {
    group.add(plane(2 * half + 0.6, 0.05, new THREE.MeshBasicMaterial({ color: shade(ropeCols[i], 0.7) }), 0, FLOOR_BACK + hh, -2.5));
    const f = plane(2 * half + 1.25, 0.075, basic({ color: ropeCols[i], opacity: 0.92 }), 0, FLOOR_FRONT + hh * 0.95, 7.05);
    f.renderOrder = 11;
    group.add(f);
    ropes.push({ m: f, y: f.position.y, ph: i });
    for (const sgn of [-1, 1]) {
      const x1 = sgn * (half + 0.3), y1 = FLOOR_BACK + hh;
      const x2 = sgn * (half + 0.62), y2 = FLOOR_FRONT + hh * 0.95;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const sr = plane(len, 0.06, basic({ color: shade(ropeCols[i], 0.85), opacity: 0.95 }), (x1 + x2) / 2, (y1 + y2) / 2, 6.9);
      sr.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      sr.renderOrder = 11;
      group.add(sr);
    }
  });
  for (const sgn of [-1, 1]) group.add(plane(1.2, 0.9, new THREE.MeshBasicMaterial({ color: T.skirt }), sgn * (half + 1.2), FLOOR_FRONT + 0.2, -4.2));

  // spotlights
  const spots = [];
  if (T.spots > 0) {
    const sc = mkCanvas(64, 256);
    const sg = sc.getContext('2d');
    const sgr = sg.createLinearGradient(0, 0, 0, 256);
    sgr.addColorStop(0, 'rgba(255,240,210,0.9)');
    sgr.addColorStop(1, 'rgba(255,240,210,0)');
    sg.fillStyle = sgr;
    sg.beginPath();
    sg.moveTo(26, 0);
    sg.lineTo(38, 0);
    sg.lineTo(64, 256);
    sg.lineTo(0, 256);
    sg.fill();
    const spotT = canvasTex(sc);
    for (let i = 0; i < 4; i++) {
      const m = plane(3.4, 9, basic({ map: spotT, blending: THREE.AdditiveBlending, opacity: T.spots }), -4.5 + i * 3, 5, -1);
      m.rotation.z = (i - 1.5) * 0.18;
      group.add(m);
      spots.push(m);
    }
  }
  // camera flashes in the crowd; fireworks over the stadium
  const glowTex = (() => {
    const fc = mkCanvas(32, 32);
    const fg = fc.getContext('2d');
    const fgr = fg.createRadialGradient(16, 16, 0, 16, 16, 16);
    fgr.addColorStop(0, 'rgba(255,255,255,1)');
    fgr.addColorStop(1, 'rgba(255,255,255,0)');
    fg.fillStyle = fgr;
    fg.fillRect(0, 0, 32, 32);
    return canvasTex(fc);
  })();
  const flashes = [];
  if (crowdD > 0) {
    for (let i = 0; i < 10; i++) {
      const m = plane(0.5, 0.5, basic({ map: glowTex, blending: THREE.AdditiveBlending, opacity: 0 }), 0, 0, -9);
      group.add(m);
      flashes.push({ m, t: 9 });
    }
  }
  const sparks = [];
  if (tier === 'stadium') {
    for (let i = 0; i < 36; i++) {
      const m = plane(0.22, 0.22, basic({ map: glowTex, blending: THREE.AdditiveBlending, opacity: 0 }), 0, 0, -9.5);
      group.add(m);
      sparks.push({ m, vx: 0, vy: 0, t: 9 });
    }
  }
  if (crowdD > 0.3) {
    const fr = floorCanvas(1024, 96, (g, w) => {
      for (let x = 0; x < w; x += rand(26, 40)) {
        g.fillStyle = '#060304';
        g.beginPath();
        g.arc(x, 40, 15, 0, 7);
        g.fill();
        g.fillRect(x - 26, 50, 52, 50);
      }
    });
    const frontRow = plane(20, 1.9, basic({ map: canvasTex(fr.c) }), 0, FLOOR_FRONT - 1.55, 8);
    frontRow.renderOrder = 13;
    group.add(frontRow);
  }

  // gym members standing behind the ring
  if (tier === 'gym') {
    const xs = [-4.7, -3.1, -0.4, 2.3, 4.5];
    xs.forEach((x) => {
      const style = pick(['short', 'short', 'curl', 'long', 'tail', 'bun', 'afro', 'cap', 'bald']);
      const pose = Math.random();
      const c = personCanvas({
        skin: pick(SKIN_POOL), hair: pick(HAIR_POOL), style, beard: style !== 'long' && style !== 'bun' && Math.random() < 0.25,
        shirt: pick(['#c8102e', '#1f5fbf', '#2a2a2a', '#e8e1d3', '#1b8a4f', '#7a7a7a', '#f2c230']), top: pick(['tee', 'hoodie', 'jacket']),
        pants: pick(['#1a1a22', '#2c3e64', '#3a3a3a', '#4a4036']), cross: pose < 0.4, pockets: pose >= 0.4 && pose < 0.7,
      });
      const m = npcMesh(c, (40 / PPU) * 0.82, (80 / PPU) * 0.82);
      m.position.set(x + rand(-0.3, 0.3), -0.2 + (80 / PPU) * 0.41, -6);
      group.add(m);
    });
  }

  // corner coaches at the apron: red corner left (you), blue corner right
  const coaches = [-1, 1].map((s) => {
    // your corner: your trainer in your colours; the other corner varies, in his colours
    const base = (s < 0 ? o.coachA : o.coachB) || {};
    const jacket = base.jacket || (s < 0 ? '#c8102e' : '#1f5fbf');
    const look = base.style
      ? { ...base, jacket }
      : { jacket, trim: base.trim, skin: pick(SKIN_POOL), hair: pick(HAIR_POOL), style: pick(['short', 'short', 'bald', 'fringe', 'ponytail', 'headband']), build: pick(['slim', 'normal', 'normal', 'big']), cap: Math.random() < 0.3 ? pick(['#111', '#f4efe6', jacket]) : null };
    look.mirror = s < 0;
    const tex = [0, 1].map((f) => canvasTex(coachCanvas(look, f), true));
    const cs = 0.82;
    const m = plane((64 / PPU) * cs, (72 / PPU) * cs, basic({ map: tex[0], alphaTest: 0.5 }), s * (half - 0.9), FLOOR_FRONT + ((30 - 36) / PPU) * cs, 7.6);
    m.renderOrder = 12;
    m.scale.x = s;
    group.add(m);
    return { m, tex, y: m.position.y, shout: 0, ph: rand(0, 6) };
  });

  // ring-card walker and announcer (only at big events)
  const actorY = ((GROUND - FH / 2) / PPU) - 0.3;
  let card = null, ann = null;
  const fighterLook = { skin: pick(SKIN_POOL), hair: pick(['#1b1512', '#d6b25e', '#8a5a2b', '#b03a1e']), top: accent };
  if (tier === 'arena' || tier === 'stadium') {
    const m = plane(FW / PPU, FH / PPU, basic({ map: null, alphaTest: 0.5 }), 0, actorY, 2);
    m.renderOrder = 6;
    m.visible = false;
    group.add(m);
    card = { m, tex: [], t: 0, dur: 0, round: 0 };
  }
  if (tier === 'stadium') {
    const look = { skin: pick(SKIN_POOL), hair: pick(['#1b1512', '#9a9a9a', '#4a2e1c']) };
    const tex = [0, 1].map((f) => canvasTex(announcerCanvas(look, f), true));
    const m = plane(FW / PPU, FH / PPU, basic({ map: tex[0], alphaTest: 0.5 }), 0.1, actorY + 0.05, 2);
    m.renderOrder = 6;
    m.visible = false;
    group.add(m);
    ann = { m, tex, t: 0, dur: 0 };
  }

  let flashRate = 0.6 * crowdD;
  let fwT = 2;
  return {
    group, floor, half, tier,
    hasCard: !!card,
    hasAnnouncer: !!ann,
    coachShout(side, dur = 1.2) {
      const c = coaches[side];
      if (c) c.shout = Math.max(c.shout, dur);
    },
    excite(k = 1) {
      flashRate = Math.min(8, flashRate + 3 * k);
      if (k >= 2) for (const c of coaches) if (Math.random() < 0.7) c.shout = 0.9 + Math.random() * 0.6;
    },
    // show the round card walking across the ring
    ringCard(round, dur) {
      if (!card) return;
      if (card.round !== round) {
        card.tex.forEach((t) => t.dispose());
        const sp = o.spons && o.spons.length ? o.spons[(round - 1) % o.spons.length] : null;
        card.tex = [0, 1].map((f) => canvasTex(cardCanvas(fighterLook, round, f, sp), true));
        card.round = round;
      }
      card.t = 0;
      card.dur = dur;
      card.m.material.map = card.tex[0];
      card.m.material.needsUpdate = true;
      card.m.visible = true;
    },
    announce(dur) {
      if (!ann) return;
      ann.t = 0;
      ann.dur = dur;
      ann.m.visible = true;
    },
    update(dt, t) {
      ropes.forEach((r) => (r.m.position.y = r.y + Math.sin(t * 2 + r.ph) * 0.006));
      spots.forEach((s, i) => (s.rotation.z = (i - 1.5) * 0.18 + Math.sin(t * 0.4 + i) * 0.05));
      flashRate = Math.max(0.6 * crowdD, flashRate - dt * 1.5);
      for (const f of flashes) {
        f.t += dt;
        if (f.t > 0.12) f.m.material.opacity = 0;
        if (Math.random() < (flashRate * dt) / flashes.length) {
          f.t = 0;
          f.m.position.set(rand(-9, 9), rand(0.2, 4), -9);
          f.m.material.opacity = rand(0.6, 1);
          f.m.scale.setScalar(rand(0.5, 1.2));
        }
      }
      if (sparks.length) {
        fwT -= dt;
        if (fwT <= 0) {
          fwT = rand(2.5, 6);
          const cx = rand(-8, 8), cy = rand(6.5, 8.5), col = new THREE.Color(pick(['#ffd34d', '#ff5a7a', '#5ad1ff', '#9dff6a', '#ffffff']));
          sparks.forEach((p, i) => {
            const a = (i / sparks.length) * Math.PI * 2;
            p.m.position.set(cx, cy, -9.5);
            p.vx = Math.cos(a) * rand(1.2, 1.8);
            p.vy = Math.sin(a) * rand(1.2, 1.8);
            p.t = 0;
            p.m.material.color.copy(col);
          });
        }
        for (const p of sparks) {
          if (p.t > 1.6) continue;
          p.t += dt;
          p.vy -= dt * 0.9;
          p.m.position.x += p.vx * dt;
          p.m.position.y += p.vy * dt;
          p.m.material.opacity = Math.max(0, 1 - p.t / 1.6);
        }
      }
      for (const c of coaches) {
        c.shout = Math.max(0, c.shout - dt);
        const f = c.shout > 0 ? 1 : 0;
        if (c.m.material.map !== c.tex[f]) {
          c.m.material.map = c.tex[f];
          c.m.material.needsUpdate = true;
        }
        c.m.position.y = c.y + Math.sin(t * 1.6 + c.ph) * 0.02 + (f ? Math.abs(Math.sin(t * 12)) * 0.05 : 0);
      }
      if (card && card.m.visible) {
        card.t += dt;
        const k = card.t / card.dur;
        if (k >= 1) card.m.visible = false;
        else {
          card.m.position.x = lerp(-5.2, 5.2, k);
          card.m.position.y = actorY + Math.abs(Math.sin(card.t * 7)) * 0.05;
          const f = Math.floor(card.t * 4) % 2;
          if (card.m.material.map !== card.tex[f]) {
            card.m.material.map = card.tex[f];
            card.m.material.needsUpdate = true;
          }
        }
      }
      if (ann && ann.m.visible) {
        ann.t += dt;
        if (ann.t >= ann.dur) ann.m.visible = false;
        else {
          const f = Math.floor(ann.t / 0.7) % 2;
          if (ann.m.material.map !== ann.tex[f]) {
            ann.m.material.map = ann.tex[f];
            ann.m.material.needsUpdate = true;
          }
        }
      }
    },
  };
}

function buildStreet(o) {
  const group = new THREE.Group();
  const bg = floorCanvas(1024, 576, (g, w, h) => {
    g.fillStyle = '#100c12';
    g.fillRect(0, 0, w, h);
    // brick wall
    for (let y = 60; y < 340; y += 12) {
      const off = (y / 12) % 2 ? 0 : 14;
      for (let x = -28 + off; x < w; x += 28) {
        const v = rand(0.75, 1.1);
        g.fillStyle = `rgb(${(70 * v) | 0},${(34 * v) | 0},${(32 * v) | 0})`;
        g.fillRect(x + 1, y + 1, 26, 10);
      }
    }
    // graffiti blobs
    const cols = ['#e94d8f', '#0fb5c9', '#f2c230', '#7a3fb0', '#1b8a4f'];
    for (let i = 0; i < 5; i++) {
      const x = 80 + i * 190 + rand(-30, 30), y = rand(150, 240);
      g.save();
      g.translate(x, y);
      g.rotate(rand(-0.2, 0.2));
      g.fillStyle = '#0b0b0b';
      g.font = `${randi(46, 64)}px ${dispFont()}, Impact, sans-serif`;
      g.textAlign = 'center';
      const word = pick(['KIEZ', 'RUHM', 'HUSTLE', '44', 'BLOK', 'FAUST', 'NO COPS']);
      g.fillText(word, 3, 3);
      g.fillStyle = pick(cols);
      g.fillText(word, 0, 0);
      g.restore();
    }
    // door + pipes
    g.fillStyle = '#1b1d22';
    g.fillRect(860, 200, 70, 136);
    g.fillStyle = '#2b2e35';
    g.fillRect(866, 206, 58, 124);
    g.fillStyle = '#3a3d44';
    g.fillRect(30, 60, 8, 280);
    g.fillRect(30, 140, 120, 8);
    // lamp glow
    const lg = g.createRadialGradient(512, 90, 4, 512, 90, 340);
    lg.addColorStop(0, 'rgba(255,190,110,0.55)');
    lg.addColorStop(0.4, 'rgba(255,150,70,0.18)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2a2a';
    g.fillRect(506, 0, 12, 82);
    g.fillStyle = '#ffd39a';
    g.fillRect(494, 80, 36, 8);
    // standing crowd silhouettes
    for (let x = 10; x < w; x += rand(26, 44)) {
      const hh = rand(70, 100);
      g.fillStyle = `rgb(${rand(12, 26) | 0},${rand(10, 20) | 0},${rand(12, 24) | 0})`;
      g.beginPath();
      g.arc(x, 336 - hh, 10, 0, 7);
      g.fill();
      g.fillRect(x - 15, 336 - hh + 10, 30, hh);
    }
    // ground
    const gg = g.createLinearGradient(0, 336, 0, h);
    gg.addColorStop(0, '#1a1a1f');
    gg.addColorStop(1, '#07070a');
    g.fillStyle = gg;
    g.fillRect(0, 336, w, h - 336);
  });
  group.add(plane(32, 18, new THREE.MeshBasicMaterial({ map: canvasTex(bg.c) }), 0, 1.5, -10));
  const half = 5.0;
  const floorW = 13;
  const ft = floorCanvas(1024, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#24242a');
    gr.addColorStop(1, '#34343c');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${rand(0, 60) | 0},${rand(0, 60) | 0},${rand(0, 70) | 0},0.25)`;
      g.fillRect(rand(0, w), rand(0, h), rand(1, 4), 1);
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(255,190,110,0.12)';
      g.beginPath();
      g.ellipse(rand(100, 900), rand(40, 140), rand(40, 110), rand(6, 14), 0, 0, 7);
      g.fill();
    }
  });
  const floorT = canvasTex(ft.c);
  group.add(plane(floorW, FLOOR_BACK - FLOOR_FRONT, basic({ map: floorT }), 0, (FLOOR_BACK + FLOOR_FRONT) / 2, -4));
  const floor = {
    decal(x, y) {
      const u = (x + floorW / 2) / floorW;
      const v = (FLOOR_BACK - clamp(y + 0.1, FLOOR_FRONT, FLOOR_BACK)) / (FLOOR_BACK - FLOOR_FRONT);
      ft.g.fillStyle = `rgba(${rand(110, 150) | 0},8,14,0.8)`;
      ft.g.fillRect(u * 1024, v * 160, randi(2, 5), randi(1, 3));
      floorT.needsUpdate = true;
    },
  };
  // ground below
  group.add(plane(32, 6, new THREE.MeshBasicMaterial({ color: '#08080b' }), 0, FLOOR_FRONT - 3, -4.5));
  // fire barrel
  const barrel = floorCanvas(64, 96, (g) => {
    g.fillStyle = '#3b2a22';
    g.fillRect(8, 40, 48, 56);
    g.fillStyle = '#5a3c2c';
    g.fillRect(8, 52, 48, 4);
    g.fillRect(8, 76, 48, 4);
  });
  const bm = plane(1.0, 1.5, basic({ map: canvasTex(barrel.c, true) }), -5.4, 0.55, -3);
  group.add(bm);
  const flameFrames = [0, 1, 2].map((k) => {
    const c = mkCanvas(32, 48);
    const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) {
      g.fillStyle = pick(['#ffd34d', '#ff8a1e', '#ff5a1e', '#fff0a0']);
      const x = 16 + rand(-9, 9), y = 46 - rand(0, 36 + k * 3);
      g.fillRect(x, y, randi(2, 5), randi(3, 7));
    }
    return canvasTex(c, true);
  });
  const flame = plane(0.75, 1.1, basic({ map: flameFrames[0], blending: THREE.AdditiveBlending }), -5.4, 1.45, -2.9);
  group.add(flame);
  const glowC = mkCanvas(64, 64);
  const gg = glowC.getContext('2d');
  const ggr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  ggr.addColorStop(0, 'rgba(255,140,40,0.6)');
  ggr.addColorStop(1, 'rgba(255,120,40,0)');
  gg.fillStyle = ggr;
  gg.fillRect(0, 0, 64, 64);
  const glow = plane(5, 5, basic({ map: canvasTex(glowC), blending: THREE.AdditiveBlending, opacity: 0.5 }), -5.4, 1.4, -2.8);
  group.add(glow);
  // front silhouettes
  const fr = floorCanvas(1024, 128, (g, w) => {
    for (let x = 0; x < w; x += rand(40, 70)) {
      if (x > 300 && x < 720 && Math.random() < 0.7) continue;
      g.fillStyle = '#040305';
      g.beginPath();
      g.arc(x, 34, 17, 0, 7);
      g.fill();
      g.fillRect(x - 28, 48, 56, 80);
    }
  });
  const frontRow = plane(20, 2.4, basic({ map: canvasTex(fr.c) }), 0, FLOOR_FRONT - 1.1, 8);
  frontRow.renderOrder = 13;
  group.add(frontRow);
  let ft2 = 0, fi = 0;
  return {
    group, floor, half, tint: [1.0, 0.9, 0.8],
    excite() {},
    update(dt, t) {
      ft2 += dt;
      if (ft2 > 0.09) {
        ft2 = 0;
        fi = (fi + 1) % 3;
        flame.material.map = flameFrames[fi];
      }
      glow.material.opacity = 0.42 + Math.sin(t * 13) * 0.06 + Math.random() * 0.05;
    },
  };
}

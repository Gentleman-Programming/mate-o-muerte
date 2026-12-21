import { VIEW, HEROES, WEAPONS } from './sim/data.js';
import { drawFrame, image, tilePattern, tiles } from './assets.js';
import { drawText } from './font.js';
import { controlNames } from './input.js';

// Atmosphere of each place: fog between layers, light shafts, tint of the void under the pits.
const MOOD = {
  l1: { fog: '150,214,190', shaft: '255,240,180', deep: '#0d2a2b', pool: '#5ad86a' },
  l2: { fog: '70,70,130', shaft: null, deep: '#0b0a1e', pool: '#5ad86a' },
  l3: { fog: '60,90,170', shaft: '120,230,255', deep: '#060a1c', pool: '#42e0ff' },
  l4: { fog: '150,90,80', shaft: '255,190,130', deep: '#160f1c', pool: '#ff7a3c' },
  l5: { fog: '240,140,90', shaft: '255,220,150', deep: '#3a1220', pool: '#ff7a3c' },
  l6: { fog: '140,190,240', shaft: '150,255,210', deep: '#0b1a3a', pool: '#9fe8ff' },
  l7: { fog: '200,90,40', shaft: '255,150,70', deep: '#1a0a08', pool: '#ff8a2c' },
  l8: { fog: '80,170,90', shaft: '160,255,140', deep: '#0c1a16', pool: '#6dff4a' },
  l9: { fog: '90,80,190', shaft: '130,200,255', deep: '#070618', pool: '#6de0ff' },
  l10: { fog: '150,30,70', shaft: '255,80,140', deep: '#14040c', pool: '#ff3c8a' },
  l11: { fog: '255,180,120', shaft: '255,230,160', deep: '#4a2418', pool: '#ff8a2c' },
};
const DEPTH = { far: [0.1, 0.06], mid: [0.32, 0.22], near: [0.62, 0.5], fg: [1.45, 1.1] };
const NEAR_LIFT = 74;
const HAZE = 0.36;
const SIGNS = {
  move: c => [`${c.move}: MOVERTE`, 'ABAJO: CUERPO A TIERRA'], shoot: c => [`${c.shoot}: DISPARAR`, 'ROMPÉ LAS CAJAS'], jump: c => [`${c.jump}: SALTAR`, 'GIRANDO APUNTÁS A TODOS LADOS'],
  aim: c => ['ARRIBA Y DIAGONALES: APUNTAR', `${c.lock}: APUNTAR SIN MOVERTE`], special: c => [`${c.special}: PODER ESPECIAL`, `${c.swap}: CAMBIAR DE ARMA`],
  windows: () => ['ESPERÁ A QUE SE ASOMEN', 'Y DISPARÁ EN DIAGONAL'], platforms: () => ['LAS PLATAFORMAS SE MUEVEN', 'ESPERÁ EL MOMENTO'], lasers: () => ['EL LÁSER AVISA', 'ANTES DE ENCENDERSE'],
  buggies: () => ['¡BUGGIES! SUBITE A ALGO', 'O SALTALOS'], ice: () => ['EL HIELO PATINA', 'FRENÁ ANTES'], belts: () => ['LAS CINTAS TE LLEVAN'], mutants: () => ['LOS MUTANTES SE PARTEN', 'EN BOMBAS'],
  gravity: () => ['GRAVEDAD REDUCIDA', 'SALTÁS MÁS ALTO Y CAÉS LENTO'], final: () => ['ACÁ GUARDAN', 'EL ÚLTIMO MATE'],
};
const SHOT_FRAME = { plasma: 0, spread: 1, laser: 2, rocket: 6, homing: 7 };
const SHOT_BASE = { plasma: 1, spread: 1, laser: 1, rocket: 1, homing: 1 };
const BOLT = { orb: [8, '#ff3cc8'], dart: [8, '#ff3cc8'], spark: [8, '#7a9cff'], ghost: [8, '#7dffb0'], bomb: [9, '#ff9d3b'], grenade: [9, '#ff9d3b'], rock: [10, null], boulder: [10, null], acid: [11, '#8dff4a'], missile: [6, '#ff9d3b'] };

const glows = new Map();
function glow(color, r) {
  const key = color + r;
  if (!glows.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, r * 2, r * 2);
    glows.set(key, c);
  }
  return glows.get(key);
}

const darkness = typeof document === 'undefined' ? null : document.createElement('canvas');
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const mod = (a, n) => ((a % n) + n) % n;

export class Renderer {
  constructor(ctx) { this.ctx = ctx; }

  world(w, t) {
    const { ctx } = this;
    const id = w.level.id;
    const shake = w.shakeT > 0 ? w.shakeT * 0.6 : 0;
    const cx = Math.round(w.cam.x + (Math.random() - 0.5) * shake);
    const cy = Math.round(w.cam.y + (Math.random() - 0.5) * shake);
    this.w = w; this.t = t; this.id = id; this.mood = MOOD[id];
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.mood.deep;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    this.layer('far', cx, cy);
    this.weather(cx, 0.25);
    this.fog(0.16, 250, 500);
    this.layer('mid', cx, cy);
    this.shafts(cx);
    this.fog(0.24, 300, 520);
    this.weather(cx, 0.55);
    this.layer('near', cx, cy, NEAR_LIFT);
    this.fog(0.15, 330, 540);
    ctx.save();
    ctx.translate(-cx, -cy);
    this.voids(cx, cy);
    this.decor(cx);
    for (const h of w.hazards) if (h.kind === 'pool' && this.sees(h.x, h.w)) this.pool(h);
    for (const s of w.solids) if (!s.dead && this.sees(s.x, s.w)) this.solid(s);
    for (const h of w.hazards) if (h.kind !== 'pool' && this.sees(h.x, h.w)) this.hazard(h);
    this.signs();
    for (const k of w.picks) this.pick(k);
    this.warnings();
    for (const e of w.enemies) this.enemy(e);
    if (w.boss) this.boss(w.boss);
    for (const p of w.players) this.player(p);
    for (const s of w.shots) this.shot(s);
    for (const b of w.bolts) this.bolt(b);
    this.zones();
    for (const f of w.fx) this.fx(f);
    ctx.restore();
    if (w.level.dark) this.dark(cx, cy, w.level.dark);
    this.layer('fg', cx, cy);
    this.weather(cx, 1.2);
    this.vignette();
    if (w.slow) this.tint('rgba(255,40,180,0.14)');
    if (w.flash > 0) this.tint(`rgba(255,255,255,${Math.min(0.75, w.flash / 14)})`);
  }

  sees(x, width) { return x < this.w.cam.x + VIEW.w + 60 && x + width > this.w.cam.x - 60; }
  tint(color) { this.ctx.fillStyle = color; this.ctx.fillRect(0, 0, VIEW.w, VIEW.h); }

  /** The near layer gets baked haze, so that the plane you play on always stands out. */
  hazed(id) {
    const img = image(id);
    if (!img) return null;
    if (this.haze?.img !== img) {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(${this.mood.fog},${HAZE})`;
      g.fillRect(0, 0, c.width, c.height);
      this.haze = { img, canvas: c };
    }
    return this.haze.canvas;
  }

  halo(x, y, color, r, alpha) {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(glow(color, 80), Math.round(x - r), Math.round(y - r), r * 2, r * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  layer(name, cx, cy, lift = 0) {
    const id = `${this.id}_${name}`;
    const img = name === 'near' ? this.hazed(id) : image(id);
    if (!img) return;
    const [fx, fy] = DEPTH[name];
    const y = Math.round(VIEW.h - img.height - cy * fy) - lift;
    const x0 = -Math.round(mod(cx * fx, img.width));
    for (let x = x0; x < VIEW.w; x += img.width) this.ctx.drawImage(img, x, y);
  }

  fog(alpha, y0, y1) {
    const g = this.ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(${this.mood.fog},0)`);
    g.addColorStop(1, `rgba(${this.mood.fog},${alpha})`);
    this.ctx.fillStyle = g;
    this.ctx.fillRect(0, y0, VIEW.w, VIEW.h - y0);
  }

  shafts(cx) {
    if (!this.mood.shaft) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = mod(i * 330 - cx * 0.4, 1320) - 180, a = 0.05 + 0.035 * Math.sin(this.t / 70 + i * 2);
      const g = ctx.createLinearGradient(0, 0, 0, 430);
      g.addColorStop(0, `rgba(${this.mood.shaft},${a * 1.7})`);
      g.addColorStop(1, `rgba(${this.mood.shaft},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + 110, 0); ctx.lineTo(x + 190, 0); ctx.lineTo(x + 70, 430); ctx.lineTo(x - 90, 430);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Stateless particles: every position comes from its index and the clock. */
  weather(cx, depth) {
    const { ctx, t } = this;
    const kind = this.w.level.weather;
    const near = depth > 1;
    const n = near ? 14 : 34;
    for (let i = 0; i < n; i++) {
      const r = hash(i + depth * 91), q = hash(i * 7.3 + depth * 13), k = 0.5 + r;
      let vx = 0, vy = 0, size = Math.ceil(1 + depth * 1.4 * r), color = '#fff', a = 0.5, len = 0;
      switch (kind) {
        case 'rain': vx = -3; vy = 11; color = '#a9c4ff'; a = 0.22 + depth * 0.12; len = 12 + depth * 10; size = 1 + (near ? 1 : 0); break;
        case 'snow': vx = -0.9 + Math.sin(t / 60 + i) * 0.3; vy = 1.5; a = 0.8; size++; break;
        case 'sand': vx = -5; vy = 0.5; color = '#ffd9a0'; a = 0.4; len = 0; break;
        case 'embers': vx = 0.5; vy = -1; color = i % 3 ? '#ff8a3c' : '#ffd23f'; a = 0.75; break;
        case 'spores': vx = 0.3; vy = -0.25; color = '#e8ffb0'; a = 0.4 + 0.3 * Math.sin(t / 30 + i); break;
        case 'motes': vx = 0.12; vy = -0.2; color = '#7df0ff'; a = 0.35 + 0.35 * Math.sin(t / 24 + i * 3); break;
        case 'bubbles': vx = Math.sin(t / 40 + i) * 0.1; vy = -0.9; color = '#a0ff7a'; a = 0.4; break;
        case 'stars': vx = -0.5; vy = 0; color = '#cfd8ff'; a = 0.35 + 0.3 * Math.sin(t / 20 + i * 5); break;
        case 'fireflies': vx = 0.3; vy = Math.sin(t / 50 + i) * 0.1; color = '#fff29a'; a = 0.5 + 0.5 * Math.sin(t / 26 + i * 4); size++; break;
      }
      const x = mod(q * 1000 + t * vx * k * (0.5 + depth) - cx * depth, 1000) - 20;
      const y = mod(r * 577 * 7 + t * vy * k * (0.5 + depth), 560) - 10;
      ctx.globalAlpha = Math.max(0, a) * (near ? 0.6 : 1);
      ctx.fillStyle = color;
      if (len) { ctx.save(); ctx.translate(x, y); ctx.rotate(0.27); ctx.fillRect(0, 0, size, len); ctx.restore(); } else ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }
    ctx.globalAlpha = 1;
  }

  /** Darkness that swallows the pits, so that a hole always reads as a hole. */
  voids(cx, cy) {
    const { ctx } = this;
    const y = 400;
    const g = ctx.createLinearGradient(0, y, 0, 474);
    g.addColorStop(0, `${this.mood.deep}00`);
    g.addColorStop(1, this.mood.deep);
    ctx.fillStyle = g;
    ctx.fillRect(cx - 10, y, VIEW.w + 20, 260 - cy);
  }

  decor() {
    const { ctx, id } = this;
    const t = tiles(id);
    for (const d of this.w.level.decor) {
      if (!this.sees(d.x - 100, (d.w ?? 0) + 200)) continue;
      if (d.kind === 'prop') ctx.drawImage(image(id), t.prop.x, t.prop.y, t.prop.w, t.prop.h, d.x - t.prop.w / 2, d.y - t.prop.h + 3, t.prop.w, t.prop.h);
      else if (d.kind === 'facade') this.facade(d);
      else this.window(d);
    }
  }

  facade(d) {
    const { ctx, id } = this;
    const h = d.floors * 118 + 70, y = d.y - h;
    const { pattern } = tilePattern(ctx, id, 'fill');
    ctx.fillStyle = pattern;
    ctx.save();
    ctx.beginPath();
    // Broken roof line.
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x, y + 30);
    for (let i = 0; i <= 12; i++) ctx.lineTo(d.x + (d.w * i) / 12, y + hash(d.x + i) * 44);
    ctx.lineTo(d.x + d.w, d.y);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,8,30,0.55)';
    ctx.fill();
    ctx.restore();
    for (let f = 0; f < d.floors; f++) {
      const fy = d.y - f * 118 - 118;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(d.x, fy + 108, d.w, 5);
      for (let x = d.x + 44; x < d.x + d.w - 50; x += 95) {
        const lit = hash(x + f) > 0.7;
        ctx.fillStyle = lit ? '#e0863c' : '#0a0818';
        ctx.fillRect(x, fy + 26, 34, 52);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x + 15, fy + 26, 4, 52);
      }
    }
  }

  window(d) {
    const { ctx } = this;
    ctx.fillStyle = '#04030c';
    ctx.fillRect(d.x - 40, d.y - 88, 80, 92);
    ctx.fillStyle = '#7a2146';
    ctx.fillRect(d.x - 36, d.y - 84, 72, 84);
    ctx.fillStyle = '#2a0c26';
    ctx.fillRect(d.x - 36, d.y - 84, 72, 60);
    ctx.fillStyle = '#4b4560';
    ctx.fillRect(d.x - 48, d.y, 96, 9);
    ctx.fillStyle = '#8a83a6';
    ctx.fillRect(d.x - 48, d.y, 96, 3);
  }

  textured(cell, x, y, w, h) {
    const { ctx } = this;
    const { pattern } = tilePattern(ctx, this.id, cell);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  solid(s) {
    const { ctx, id } = this;
    const x = Math.round(s.x), y = Math.round(s.y);
    if (s.kind === 'ground' || s.kind === 'block') {
      const top = tiles(id).ground.h;
      const h = Math.min(s.h, 620 - y);
      if (h > top) this.textured('fill', x, y + top - 8, s.w, h - top + 8);
      this.textured('ground', x, y, s.w, Math.min(top, s.h));
      const g = ctx.createLinearGradient(0, y + 20, 0, y + 190);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y + 20, s.w, h - 20);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, y + 4, 4, h);
      ctx.fillRect(x + s.w - 4, y + 4, 4, h);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, s.w, 2);
    } else if (s.kind === 'plat') this.platform(s, x, y);
    else if (s.kind === 'crate') this.crate(s, x, y);
    else if (s.kind === 'belt') {
      ctx.fillStyle = '#17141d';
      ctx.fillRect(x, y, s.w, s.h);
      ctx.fillStyle = '#ffb02c';
      const off = mod(this.w.time * s.belt, 36);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y + 2, s.w, 12); ctx.clip();
      for (let i = x - 40 + off; i < x + s.w + 40; i += 36) {
        const d = Math.sign(s.belt) * 6;
        ctx.beginPath(); ctx.moveTo(i, y + 2); ctx.lineTo(i + 8, y + 2); ctx.lineTo(i + 8 + d, y + 8); ctx.lineTo(i + 8, y + 14); ctx.lineTo(i, y + 14); ctx.lineTo(i + d, y + 8); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = '#8d879c';
      ctx.fillRect(x, y, s.w, 2);
    }
  }

  platform(s, x, y) {
    const { ctx, id } = this;
    const r = tiles(id).plat, img = image(id);
    const jitter = s.fallT && s.fallT < 27 ? (this.w.time % 4) - 2 : 0;
    const cap = Math.min(56, s.w / 2);
    x += jitter;
    ctx.drawImage(img, r.x, r.y, cap, r.h, x, y, cap, r.h);
    const mid = r.w - 112;
    for (let i = cap; i < s.w - cap; i += mid) { const n = Math.min(mid, s.w - cap - i); ctx.drawImage(img, r.x + 56, r.y, n, r.h, x + i, y, n, r.h); }
    ctx.drawImage(img, r.x + r.w - cap, r.y, cap, r.h, x + s.w - cap, y, cap, r.h);
    if (s.move || s.fall) { ctx.fillStyle = s.fall ? '#ff5a5a' : '#6ff5ff'; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.t / 8); ctx.fillRect(x + s.w / 2 - 12, y + 6, 24, 3); ctx.globalAlpha = 1; }
  }

  crate(s, x, y) {
    const { ctx, id } = this;
    const r = tiles(id).crate;
    if (s.wall) {
      ctx.drawImage(image(id), r.x + 8, r.y, r.w - 16, r.h, x, y, s.w, s.h);
      ctx.fillStyle = 'rgba(255,220,80,0.25)';
      if (this.t % 90 < 8) ctx.fillRect(x, y, s.w, s.h);
    } else ctx.drawImage(image(id), r.x, r.y, r.w, r.h, x - 1, y - 1, s.w + 2, s.h + 2);
    if (s.boom) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.3 * Math.sin(this.t / 6); ctx.drawImage(glow('#ff3c1c', 44), x - 19, y - 19); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (s.hurt) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x, y, s.w, s.h); }
  }

  pool(h) {
    const { ctx } = this;
    const c = h.fire ? '#ff6a1c' : this.mood.pool;
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.85;
    for (let x = 0; x < h.w; x += 6) { const y = Math.sin((x + this.t * 2) / 22) * 4 + Math.sin((x - this.t) / 11) * 2; ctx.fillRect(h.x + x, h.y + y, 6, 130); }
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#fff';
    for (let x = 0; x < h.w; x += 6) { const y = Math.sin((x + this.t * 2) / 22) * 4 + Math.sin((x - this.t) / 11) * 2; ctx.fillRect(h.x + x, h.y + y, 6, 3); }
    ctx.globalAlpha = 1;
  }

  hazard(h) {
    const { ctx, id } = this;
    if (h.kind === 'spikes') {
      const r = tiles(id).hazard;
      const up = !h.period ? 1 : h.active ? Math.min(1, ((h.t % h.period) + 1) / 5) : h.warn ? 0.28 : 0.08;
      const n = Math.max(1, Math.round(h.w / 60)), cw = h.w / n, base = h.y + h.h;
      ctx.save();
      ctx.beginPath(); ctx.rect(h.x - 10, base - 60, h.w + 20, 62); ctx.clip();
      for (let i = 0; i < n; i++) ctx.drawImage(image(id), r.x, r.y, r.w, r.h, h.x + i * cw - 4, base - r.h * up + 2, cw + 8, r.h);
      ctx.restore();
    } else if (h.kind === 'laser') {
      const x = h.x + h.w / 2;
      ctx.fillStyle = '#3a3648'; ctx.fillRect(x - 14, h.y - 12, 28, 14); ctx.fillRect(x - 14, h.y + h.h - 6, 28, 8);
      ctx.fillStyle = h.active ? '#ff2c5a' : h.warn ? '#ffb02c' : '#5a5470'; ctx.fillRect(x - 6, h.y - 8, 12, 6);
      if (h.active) this.beam(x - 6 - Math.random() * 2, h.y, 12, h.h, '#ff2c5a');
      else if (h.warn && this.t % 6 < 3) { ctx.fillStyle = 'rgba(255,60,90,0.5)'; ctx.fillRect(x - 1, h.y, 2, h.h); }
    } else if (h.kind === 'press') {
      const c = h.t % h.period, rise = Math.min(1, Math.max(0, (c - h.on) / 60));
      const len = h.active ? h.h : 120 + (h.h - 120) * (1 - rise) + (h.warn ? Math.random() * 6 : 0);
      this.piston(h.x, h.y - 200, h.w, len + 200);
    } else if (h.kind === 'saw') this.saw(h.x + 25, h.y + 25, 27);
    else if (h.kind === 'icicle') {
      const shake = h.fallT > 0 && h.fallT < 20 ? (this.t % 4) - 2 : 0, x = h.x + shake;
      if (h.fallT < 0) return;
      const ice = id === 'l6';
      ctx.fillStyle = ice ? '#7fc4f2' : '#3b4a86';
      ctx.beginPath(); ctx.moveTo(x, h.y); ctx.lineTo(x + h.w, h.y); ctx.lineTo(x + h.w / 2, h.y + h.h); ctx.fill();
      ctx.fillStyle = ice ? '#e4f7ff' : '#6ff5ff';
      ctx.beginPath(); ctx.moveTo(x + 5, h.y); ctx.lineTo(x + 12, h.y); ctx.lineTo(x + h.w / 2, h.y + h.h - 6); ctx.fill();
    }
  }

  piston(x, y, w, len) {
    const { ctx } = this;
    ctx.fillStyle = '#3d3948'; ctx.fillRect(x + w * 0.3, y, w * 0.4, len - 50);
    ctx.fillStyle = '#6c667c'; ctx.fillRect(x + w * 0.36, y, w * 0.1, len - 50);
    ctx.fillStyle = '#24212c'; ctx.fillRect(x, y + len - 56, w, 56);
    ctx.fillStyle = '#ffb02c';
    ctx.save(); ctx.beginPath(); ctx.rect(x, y + len - 18, w, 14); ctx.clip();
    for (let i = -20; i < w + 20; i += 24) { ctx.beginPath(); ctx.moveTo(x + i, y + len - 4); ctx.lineTo(x + i + 12, y + len - 4); ctx.lineTo(x + i + 24, y + len - 18); ctx.lineTo(x + i + 12, y + len - 18); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = '#8d879c'; ctx.fillRect(x, y + len - 56, w, 4);
  }

  saw(x, y, r) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.t / 4);
    ctx.fillStyle = '#c9cede';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, q = i % 2 ? r : r * 0.78; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.fill();
    ctx.fillStyle = '#6c7288'; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5a2c'; ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, 7); ctx.fill();
    ctx.restore();
  }

  beam(x, y, w, h, color) {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4; ctx.fillStyle = color;
    const tall = h > w;
    if (tall) ctx.fillRect(x - w * 0.6, y, w * 2.2, h); else ctx.fillRect(x, y - h * 0.15, w, h * 1.3);
    ctx.globalAlpha = 1; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff';
    if (tall) ctx.fillRect(x + w * 0.3, y, w * 0.4, h); else ctx.fillRect(x, y + h * 0.3, w, h * 0.4);
    ctx.globalCompositeOperation = 'source-over';
  }

  signs() {
    const names = controlNames();
    for (const s of this.w.level.signs) {
      const d = Math.abs(this.w.players[0].x - s.x);
      if (d > 420) continue;
      const lines = SIGNS[s.text](names);
      this.ctx.globalAlpha = Math.min(1, (420 - d) / 140);
      const width = Math.max(...lines.map(l => l.length)) * 12 + 26, y = s.y - 262;
      this.ctx.fillStyle = 'rgba(10,8,24,0.72)';
      this.ctx.fillRect(s.x - width / 2, y, width, 24 + lines.length * 22);
      this.ctx.fillStyle = '#7dff5a';
      this.ctx.fillRect(s.x - width / 2, y, width, 3);
      lines.forEach((l, i) => drawText(this.ctx, l, s.x, y + 16 + i * 22, { align: 0.5, color: i ? '#cfd8ff' : '#fff', shadow: null }));
      this.ctx.globalAlpha = 1;
    }
  }

  pick(k) {
    if (!this.sees(k.x - 30, 60) || (k.pod && !k.awake)) return;
    if (k.life !== undefined && k.life < 150 && !k.still && k.t % 8 < 3) return;
    const { ctx } = this;
    const icon = { plasma: 0, spread: 1, laser: 2, flame: 3, rocket: 4, homing: 5, speed: 6, shield: 7, life: 8, bomb: 9, star: 10, heart: 11, gold: 8 }[k.kind];
    const y = k.y + (k.pod ? 0 : Math.sin(k.t / 14) * 4);
    const color = k.kind === 'gold' ? '#ffd23f' : WEAPONS[k.kind]?.color ?? '#7dff5a';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(k.t / 9);
    ctx.drawImage(glow(color, 40), k.x - 40, y - 40);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    drawFrame(ctx, 'ui_pickups', icon, k.x, y, { rot: k.pod ? Math.sin(k.t / 10) * 0.2 : 0 });
  }

  enemy(e) {
    if (e.hidden || !this.sees(e.x - 100, 200)) return;
    const { ctx } = this;
    if (e.window) { ctx.save(); ctx.beginPath(); ctx.rect(e.x - 90, e.y - 130, 180, 130); ctx.clip(); }
    if (e.aimLine != null && e.aimLine !== undefined) {
      ctx.strokeStyle = 'rgba(255,60,120,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y - 48); ctx.lineTo(e.x + Math.cos(e.aimLine) * 460, e.y - 48 + Math.sin(e.aimLine) * 460); ctx.stroke();
    }
    if (!e.window) this.halo(e.x, e.y - e.h / 2, '#ff5ad0', e.w > 90 ? 110 : 66, 0.3);
    drawFrame(ctx, `enemy_${e.type}`, e.frame, e.x, e.y, { flip: e.face > 0, white: e.hurt > 4 });
    if (e.window) ctx.restore();
  }

  boss(b) {
    if (b.hidden && this.w.phase === 'boss') return;
    const { ctx, w } = this;
    let x = b.x, y = b.y;
    const intro = w.phase === 'intro';
    if (intro && b.id.startsWith('b10') && b.id !== 'b10a') ctx.globalAlpha = Math.min(1, w.phaseT / 140);
    else if (intro) x += Math.max(0, 1 - w.phaseT / 100) * 420;
    else ctx.globalAlpha = b.alpha ?? 1;
    if (w.phase === 'dying' && w.phaseT > 110) ctx.globalAlpha = b.next && w.phaseT % 4 < 2 ? 0.3 : 1;
    if (w.phase === 'dying') x += (Math.random() - 0.5) * 8;
    ctx.save();
    if (b.sink !== undefined) { ctx.beginPath(); ctx.rect(b.x - 400, b.arena.floor - 900, 800, 903); ctx.clip(); y += (b.sink ?? 0) * 240; }
    const breathe = b.frame === 0 ? 1 + Math.sin(b.t / 14) * 0.012 : 1;
    const scale = b.scale ?? 1;
    if (b.roll) drawFrame(ctx, `boss_${b.id}`, b.frame, x, y, { flip: b.face > 0 });
    else drawFrame(ctx, `boss_${b.id}`, b.frame, x, y, { flip: b.face > 0, scale, sy: scale * breathe });
    if (b.hurt > 2 && !b.roll) { ctx.globalAlpha *= 0.35; drawFrame(ctx, `boss_${b.id}`, b.frame, x, y, { flip: b.face > 0, scale, sy: scale * breathe, white: true }); }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (b.guarded && w.phase === 'boss') { ctx.globalAlpha = 0.45; drawFrame(ctx, 'ui_fx', 8, b.x, b.y - b.h / 2 + 50, { scale: 2.6 }); ctx.globalAlpha = 1; }
  }

  player(p) {
    if (p.out) return;
    if (!p.dead && p.inv > 0 && !p.specialT && this.w.phase !== 'clear' && this.w.time % 6 < 3) return;
    const { ctx, w } = this;
    const a = `hero_${p.hero}_a`, b = `hero_${p.hero}_b`, flip = p.face < 0;
    if (!p.dead) this.halo(p.x, p.y - 40, HEROES[p.hero].color, 78, 0.34);
    const draw = (id, n, extra) => drawFrame(ctx, id, n, p.x, p.y, { flip, ...extra });
    if (p.dead) draw(b, p.ground ? 9 : 8);
    else if (p.spin) drawFrame(ctx, `hero_${p.hero}_spin`, 0, p.x, p.y - 36, { flip, rot: Math.round(p.spinAngle / (Math.PI / 4)) * (Math.PI / 4) });
    else if (p.specialT > 14) draw(b, 11);
    else if (p.hurtT > 6) draw(b, 7);
    else if (w.phase === 'clear' && p.ground) draw(b, 10);
    else if (p.crouch) draw(...(p.crouchT < 8 ? [b, 3] : [a, 10]));
    else if (p.runT > 0) {
      const n = Math.floor(p.runT / 17);
      if (p.aim.y < 0) draw(b, [0, 1, 2, 1][n % 4]);
      else if (p.aim.y > 0) draw(b, [4, 5, 6, 5][n % 4]);
      else draw(a, n % 6);
    } else if (!p.ground) draw(a, 2);
    else if (p.aim.y < 0) draw(a, p.aim.x ? 8 : 7);
    else if (p.aim.y > 0) draw(a, 9);
    else draw(a, 6, { sy: 1 + Math.sin(this.t / 16) * 0.012 });
    if (p.dead) return;
    if (p.shield > 0 && (p.shield > 150 || w.time % 8 < 4)) { ctx.globalAlpha = 0.6; drawFrame(ctx, 'ui_fx', 8, p.x, p.y - 38); ctx.globalAlpha = 1; }
    if (p.grill > 0 && (p.grill > 60 || w.time % 8 < 4)) this.grill(p);
    if (p.fast > 0 && p.runT > 0 && w.time % 3 === 0) w.addFx({ kind: 'ghost', x: p.x - p.face * 10, y: p.y, hero: p.hero, n: Math.floor(p.runT / 17) % 6, flip, life: 10 });
    if (w.players.length > 1) drawText(ctx, `P${p.index + 1}`, p.x, p.y - 104, { align: 0.5, color: HEROES[p.hero].color });
  }

  grill(p) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(p.x, p.y - 36);
    ctx.rotate(this.t / 14);
    ctx.strokeStyle = '#ffb02c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,90,30,0.55)'; ctx.lineWidth = 3;
    for (let i = -48; i <= 48; i += 16) { const q = Math.sqrt(62 * 62 - i * i); ctx.beginPath(); ctx.moveTo(i, -q); ctx.lineTo(i, q); ctx.stroke(); }
    ctx.restore();
  }

  shot(s) {
    const { ctx } = this;
    const angle = Math.atan2(s.vy, s.vx), color = WEAPONS[s.kind].color;
    ctx.globalCompositeOperation = 'lighter';
    const r = s.kind === 'flame' ? 30 : s.kind === 'laser' ? 36 : 24;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(glow(color, r), Math.round(s.x - r), Math.round(s.y - r));
    ctx.globalAlpha = 1;
    if (s.kind !== 'flame') ctx.globalCompositeOperation = 'source-over';
    if (s.bola) { this.saw(s.x, s.y, 12); return; }
    if (s.kind === 'flame') drawFrame(ctx, 'ui_shots', s.t < 7 ? 3 : s.t < 15 ? 4 : 5, s.x, s.y, { rot: angle, scale: 1 });
    else drawFrame(ctx, 'ui_shots', SHOT_FRAME[s.kind], s.x, s.y, { rot: s.kind === 'homing' ? this.t / 5 : angle, scale: SHOT_BASE[s.kind] });
    ctx.globalCompositeOperation = 'source-over';
  }

  bolt(b) {
    const { ctx } = this;
    if (b.kind === 'wave') {
      const h = 34 + Math.sin(this.t / 2) * 5;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glow('#ff6a2c', 34), b.x - 34, b.y - 46);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.moveTo(b.x - 13, b.y); ctx.lineTo(b.x + Math.sign(b.vx) * 9, b.y - h); ctx.lineTo(b.x + 13, b.y); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(b.x - 6, b.y); ctx.lineTo(b.x + Math.sign(b.vx) * 5, b.y - h * 0.6); ctx.lineTo(b.x + 6, b.y); ctx.fill();
      return;
    }
    if (b.kind === 'slash') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(Math.sign(b.vx), 1);
      ctx.strokeStyle = '#ff3cc8'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(-16, 0, 26, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
      return;
    }
    if (b.kind === 'fire') { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow('#ff6a1c', 26), b.x - 26, b.y - 26); ctx.globalCompositeOperation = 'source-over'; drawFrame(ctx, 'ui_shots', b.t % 8 < 4 ? 4 : 3, b.x, b.y, { rot: -Math.PI / 2 }); return; }
    if (b.kind === 'snow') { ctx.fillStyle = '#9fc8ee'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, 7); ctx.fill(); ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.arc(b.x - 2, b.y - 2, b.r - 2, 0, 7); ctx.fill(); return; }
    const [frame, color] = BOLT[b.kind];
    if (color) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75; ctx.drawImage(glow(color, 24), Math.round(b.x - 24), Math.round(b.y - 24)); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    drawFrame(ctx, 'ui_shots', frame, b.x, b.y, { rot: b.kind === 'missile' ? Math.atan2(b.vy, b.vx) : b.g ? b.t / 6 : 0, scale: b.kind === 'rock' ? 0.55 : b.kind === 'orb' && b.r > 7 ? 1.25 : 1 });
  }

  warnings() {
    const { ctx } = this;
    for (const z of this.w.zones) {
      if (z.active || !z.warn) continue;
      ctx.fillStyle = `rgba(255,50,80,${0.1 + 0.2 * (z.t / z.warn)})`;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      if (this.t % 8 < 5) { ctx.strokeStyle = '#ff4a6a'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -this.t; ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2); ctx.setLineDash([]); }
    }
  }

  zones() {
    const { ctx } = this;
    for (const z of this.w.zones) {
      if (!z.active) continue;
      const k = 1 - (z.t - z.warn) / z.life, cx = z.x + z.w / 2, base = z.y + z.h;
      if (z.kind === 'beam') this.beam(z.x, z.y + z.h * 0.08, z.w, z.h * 0.84, '#ff3cc8');
      else if (z.kind === 'pillar' || z.kind === 'tentacle') this.beam(z.x + z.w * 0.18, z.y, z.w * 0.64, z.h, z.kind === 'pillar' ? '#ff3cc8' : '#9a5cff');
      else if (z.kind === 'crush') this.piston(z.x, z.y - 200, z.w, z.h + 200);
      else if (z.kind === 'volt') {
        ctx.fillStyle = 'rgba(90,200,255,0.3)'; ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.strokeStyle = '#d8f8ff'; ctx.lineWidth = 3;
        for (let j = 0; j < 2; j++) { ctx.beginPath(); for (let x = 0; x <= z.w; x += 24) ctx.lineTo(z.x + x, base - 4 - Math.random() * z.h); ctx.stroke(); }
      } else if (z.kind === 'frost') { for (let i = 0; i < 26; i++) { ctx.fillStyle = i % 2 ? 'rgba(200,240,255,0.7)' : 'rgba(120,200,255,0.55)'; ctx.fillRect(z.x + Math.random() * z.w, z.y + Math.random() * z.h, 10 + Math.random() * 40, 5); } ctx.fillStyle = 'rgba(160,220,255,0.35)'; ctx.fillRect(z.x, z.y, z.w, z.h); }
      else if (z.kind === 'rockfall' || z.kind === 'icicle') { ctx.fillStyle = z.kind === 'icicle' ? '#cdefff' : '#6ff5ff'; const y = base - z.h * k * 0.5; ctx.beginPath(); ctx.moveTo(z.x, y - 90); ctx.lineTo(z.x + z.w, y - 90); ctx.lineTo(cx, y); ctx.fill(); }
      else if (z.kind === 'fire') for (let x = 6; x < z.w; x += 13) drawFrame(ctx, 'ui_shots', 3 + ((this.t >> 2) + x) % 2, z.x + x, base - 10, { rot: -Math.PI / 2, scale: Math.min(1, k * 2) });
      else if (z.kind === 'claw') { ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 6; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(z.x + 40 + i * 50, z.y + 20, 60, 0.4, 2.4 * (1.2 - k)); ctx.stroke(); } }
      else { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k; ctx.fillStyle = '#ff9d3b'; ctx.fillRect(z.x, z.y, z.w, z.h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
  }

  fx(f) {
    const { ctx } = this;
    const k = f.t / f.life;
    switch (f.kind) {
      case 'boom': {
        const n = Math.min(5, Math.floor(k * 6));
        if (n < 4) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * (1 - k); const r = Math.round(f.size / 1.4); ctx.drawImage(glow('#ff8a2c', 90), f.x - r, f.y - r, r * 2, r * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
        drawFrame(ctx, 'ui_fx', n, f.x, f.y, { scale: f.size / 115 });
        break;
      }
      case 'burst': drawFrame(ctx, 'ui_fx', 9, f.x, f.y, { scale: 0.4 + k * 0.9, rot: k }); break;
      case 'dust': ctx.globalAlpha = 0.7 * (1 - k); drawFrame(ctx, 'ui_fx', 10, f.x, f.y, { scale: 0.4 + k * 0.5 }); ctx.globalAlpha = 1; break;
      case 'spark': drawFrame(ctx, 'ui_fx', 7, f.x, f.y, { scale: 1.2 - k * 0.6, rot: f.x }); break;
      case 'splat': drawFrame(ctx, 'ui_fx', 11, f.x, f.y, { scale: 0.6 + k * 0.4 }); break;
      case 'muzzle': drawFrame(ctx, 'ui_fx', 6, f.x + Math.cos(f.a) * 12, f.y + Math.sin(f.a) * 12, { rot: f.a }); break;
      case 'debris': ctx.fillStyle = f.t % 2 ? '#c9a27a' : '#6b4a38'; ctx.fillRect(Math.round(f.x), Math.round(f.y), 6 - k * 3, 6 - k * 3); break;
      case 'ghost': ctx.globalAlpha = 0.3 * (1 - k); drawFrame(ctx, `hero_${f.hero}_a`, f.n, f.x, f.y, { flip: f.flip }); ctx.globalAlpha = 1; break;
      case 'corpse': if (k < 0.6 || f.t % 4 < 2) drawFrame(ctx, `enemy_${f.enemy}`, f.frame, f.x, f.y, { flip: f.face > 0 }); break;
      case 'text': ctx.globalAlpha = Math.min(1, (1 - k) * 3); drawText(ctx, f.text, f.x, f.y, { align: 0.5, color: f.color }); ctx.globalAlpha = 1; break;
    }
  }

  /** Cave lighting: a half-size dark sheet with holes around everything that shines. */
  dark(cx, cy, amount) {
    const d = darkness, { w, ctx } = this;
    if (d.width !== VIEW.w / 2) { d.width = VIEW.w / 2; d.height = VIEW.h / 2; }
    const g = d.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, d.width, d.height);
    g.fillStyle = `rgba(3,4,20,${amount})`;
    g.fillRect(0, 0, d.width, d.height);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => g.drawImage(glow('#000', 100), (x - cx - r) / 2, (y - cy - r) / 2, r, r);
    for (const p of w.players) if (!p.out) { hole(p.x, p.y - 40, 330); hole(p.x + p.aim.x * 160, p.y - 40 + p.aim.y * 160, 230); }
    for (const s of w.shots) hole(s.x, s.y, 80);
    for (const b of w.bolts) hole(b.x, b.y, 80);
    for (const k of w.picks) if (!k.pod || k.awake) hole(k.x, k.y, 90);
    for (const f of w.fx) if (f.kind === 'boom') hole(f.x, f.y, f.size * 1.8);
    for (const s of w.solids) if (s.move || s.fall) hole(s.x + s.w / 2, s.y, 130);
    if (w.boss && !w.boss.hidden) hole(w.boss.x, w.boss.y - 90, 380);
    ctx.drawImage(d, 0, 0, VIEW.w, VIEW.h);
  }

  vignette() {
    this.shade ??= (() => {
      const c = document.createElement('canvas');
      c.width = VIEW.w; c.height = VIEW.h;
      const g = c.getContext('2d'), r = g.createRadialGradient(480, 270, 300, 480, 270, 620);
      r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(4,2,16,0.62)');
      g.fillStyle = r; g.fillRect(0, 0, c.width, c.height);
      return c;
    })();
    this.ctx.drawImage(this.shade, 0, 0);
  }
}

import { BOSSES, ENEMIES, HEROES, START_LIVES, VIEW } from './data.js';
import { clamp, floorBelow, makeRng, overlap, solidAt } from './physics.js';
import { addMeter, hurtBox, hurtPlayer, makePlayer, stepPlayer, takePickup, METER_MAX } from './player.js';
import { DEAD, enemyArmor, makeEnemy, stepEnemy } from './enemies.js';
import { DEFEATED, makeBoss, stepBoss } from './bosses.js';
import { buildLevel } from './levels.js';

const NORMAL_GRAVITY = 0.55;
const COMBO_TIME = 170;
const MAX_FX = 260;
const ARENA_TRIGGER = 150;
const BOSS_INTRO = 150;

/**
 * The whole game simulation for one level. It knows nothing about the browser:
 * `step(inputs)` advances one 1/60 s frame and `events` collects what happened.
 */
export class World {
  constructor({ level = 0, heroes = ['alan'], seed = 1, carry = null } = {}) {
    this.levelIndex = level;
    this.level = buildLevel(level);
    this.rng = makeRng(seed + level * 977);
    this.time = 0;
    this.events = [];
    this.solids = this.level.solids;
    this.hazards = this.level.hazards;
    this.picks = this.level.picks;
    this.gravity = this.level.gravity ?? NORMAL_GRAVITY;
    this.gravityScale = this.gravity / NORMAL_GRAVITY;
    this.jumpScale = this.level.jumpScale ?? 1;
    this.enemies = [];
    this.shots = [];
    this.bolts = [];
    this.zones = [];
    this.fx = [];
    this.boss = null;
    this.phase = 'play'; // play, intro, boss, dying, clear
    this.phaseT = 0;
    this.wave = null;
    this.combo = 0;
    this.comboT = 0;
    this.wind = 0;
    this.slow = 0;
    this.freeze = 0;
    this.flash = 0;
    this.shakeT = 0;
    this.god = false;
    this.over = false;
    this.minX = 0;
    this.maxX = this.level.width;
    this.checkpoint = { ...this.level.start };
    this.stats = { shots: 0, hits: 0, kills: 0, hurts: 0, deaths: 0, specials: 0, maxCombo: 0, crates: 0, gold: false, weapons: new Set() };
    this.players = heroes.map((h, i) => makePlayer(h, i, this.level.start.x + i * 44, this.level.start.y));
    for (const p of this.players) {
      p.lives = START_LIVES;
      const c = carry?.[p.index];
      if (!c) continue;
      Object.assign(p, { lives: c.lives, score: c.score, slots: c.slots, slot: c.slot, meter: c.meter });
      if (c.lives <= 0) p.out = true;
    }
    this.cam = { x: 0, y: 0 };
    this.snapCamera();
  }

  /** What a player keeps for the next level. */
  carry() {
    return this.players.map(p => ({ lives: p.lives, score: p.score, slots: p.slots, slot: p.slot, meter: p.meter }));
  }

  // --- Services used by players, enemies and bosses -------------------------
  sfx(name, x) { this.events.push({ type: 'sfx', name, x }); }
  shake(n) { this.shakeT = Math.max(this.shakeT, n); }
  addFx(f) { if (this.fx.length < MAX_FX) this.fx.push({ t: 0, vx: 0, vy: 0, g: 0, ...f }); }
  puff(x, y, n) { for (let i = 0; i < n; i++) this.addFx({ kind: 'dust', x: x + (this.rng() - 0.5) * 20, y: y - 3, vx: (this.rng() - 0.5) * 1.6, vy: -this.rng() * 0.8, life: 18 + this.rng() * 10 }); }
  text(x, y, text, color = '#ffffff') { this.addFx({ kind: 'text', x, y, text, color, vy: -0.6, life: 60 }); }
  bolt(x, y, vx, vy, extra) { if (this.bolts.length < 220) this.bolts.push({ x, y, vx, vy, g: 0, r: 7, kind: 'orb', life: 320, t: 0, ...extra }); }
  zone(z) { this.zones.push({ t: 0, ...z }); }

  /** Throws something so that it lands on a point after `frames`. */
  lob(x, y, tx, ty, frames, extra) {
    const g = 0.32;
    this.bolt(x, y, (tx - x) / frames, (ty - y) / frames - (g * frames) / 2, { g, ...extra });
  }

  nearest(x, y) {
    let best = null, d = Infinity;
    for (const p of this.players) {
      if (p.dead || p.out) continue;
      const q = Math.hypot(p.x - x, p.y - y);
      if (q < d) { d = q; best = p; }
    }
    return best;
  }

  spawn(type, x, y, opts) {
    const e = makeEnemy(type, x, y, opts);
    this.enemies.push(e);
    return e;
  }

  clearBolts() {
    const n = this.bolts.length;
    for (const b of this.bolts) this.addFx({ kind: 'spark', x: b.x, y: b.y, life: 14 });
    this.bolts = [];
    return n;
  }

  onScreen(x, y, m = 0) { return x > this.cam.x - m && x < this.cam.x + VIEW.w + m && y > this.cam.y - m && y < this.cam.y + VIEW.h + m; }

  hitAll(dmg, p) {
    for (const e of [...this.enemies]) if (this.onScreen(e.x, e.y - e.h / 2, 30)) this.damageEnemy(e, dmg, p);
    if (this.boss && this.phase === 'boss' && !this.boss.hidden) this.damageBoss(dmg, p);
  }

  explode(x, y, r, hurtsPlayers, owner) {
    this.addFx({ kind: 'boom', x, y, size: r * 2.1, life: 26 });
    for (let i = 0; i < 5; i++) this.addFx({ kind: 'debris', x, y, vx: (this.rng() - 0.5) * 7, vy: -2 - this.rng() * 5, g: 0.3, life: 36 });
    this.shake(Math.min(10, r / 9));
    this.sfx(r > 65 ? 'bigboom' : 'boom', x);
    if (hurtsPlayers) {
      for (const p of this.players) { const b = hurtBox(p); if (Math.hypot(clamp(x, b.x, b.x + b.w) - x, clamp(y, b.y, b.y + b.h) - y) < r * 0.8) hurtPlayer(this, p, x); }
      return;
    }
    const dmg = 3;
    for (const e of [...this.enemies]) if (!e.hidden && Math.hypot(e.x - x, e.y - e.h / 2 - y) < r + e.w / 2) this.damageEnemy(e, dmg, owner);
    for (const s of this.solids) if (s.hp && !s.dead && overlap(x - r, y - r, r * 2, r * 2, s.x, s.y, s.w, s.h)) this.damageCrate(s, dmg, owner);
    if (this.boss && this.phase === 'boss' && !this.boss.hidden && Math.abs(this.boss.x - x) < r + this.boss.w / 2 && Math.abs(this.boss.y - this.boss.h / 2 - y) < r + this.boss.h / 2) this.damageBoss(dmg, owner);
  }

  damageEnemy(e, dmg, p) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.hurt = 7;
    if (e.hp > 0) { this.sfx('hit', e.x); return; }
    this.killEnemy(e, p);
  }

  killEnemy(e, p) {
    e.hp = 0;
    this.stats.kills++;
    this.combo++;
    this.comboT = COMBO_TIME;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    if (p) {
      const pts = e.score * this.multiplier();
      p.score += pts;
      addMeter(p, 7);
      this.text(e.x, e.y - e.h - 6, String(pts), '#ffe66b');
    }
    this.addFx({ kind: 'corpse', enemy: e.type, frame: DEAD, face: e.face, x: e.x, y: e.y, vx: -e.face * 1.6, vy: -4, g: 0.3, floor: floorBelow(this.solids, e.x, e.y - 10)?.y, life: 46 });
    const big = e.w > 90;
    this.addFx({ kind: 'boom', x: e.x, y: e.y - e.h / 2, size: big ? 170 : 92, life: 26 });
    if (big) this.shake(9);
    this.sfx(big ? 'bigboom' : 'kill', e.x);
    if (e.type === 'mutant' && !e.summoned) for (const s of [-1, 1]) this.spawn('mine', e.x + s * 12, e.y - 10, { vx: s * 2, vy: -5, summoned: true });
    const roll = this.rng();
    if (e.drop) this.drop(e.drop, e.x, e.y - 30);
    else if (roll < 0.05) this.drop('heart', e.x, e.y - 30);
    else if (roll < 0.14) this.drop('star', e.x, e.y - 30);
  }

  multiplier() { return Math.min(5, 1 + Math.floor(this.combo / 6)); }

  drop(kind, x, y) { this.picks.push({ kind, x, y, vx: 0, vy: -5, t: 0, life: 720 }); }

  damageCrate(s, dmg, p) {
    s.hp -= dmg;
    s.hurt = 5;
    if (s.hp > 0) { this.sfx('hit', s.x); return; }
    s.dead = true;
    for (const q of this.solids) if (q.kind === 'crate' && !q.dead && q.x === s.x && q.y + q.h === s.y) q.y += s.h; // the stack comes down
    this.stats.crates++;
    if (p) p.score += 50;
    const x = s.x + s.w / 2, y = s.y + s.h / 2;
    for (let i = 0; i < 9; i++) this.addFx({ kind: 'debris', x, y, vx: (this.rng() - 0.5) * 7, vy: -1 - this.rng() * 6, g: 0.35, life: 44 });
    this.sfx('crate', x);
    if (s.drop) this.drop(s.drop, x, y);
    else if (s.kind === 'crate' && this.rng() < 0.3) this.drop(this.rng() < 0.4 ? 'heart' : 'star', x, y);
    if (s.boom) this.explode(x, y, 95, false, p);
  }

  damageBoss(dmg, p) {
    const b = this.boss;
    if (this.phase !== 'boss' || b.hidden) return;
    const real = b.guarded ? dmg * 0.3 : dmg;
    b.hp -= real;
    b.hurt = 5;
    if (p) { p.score += Math.round(real * 10); addMeter(p, real * 0.3); }
    if (b.hp <= 0) this.beatBoss(p);
  }

  beatBoss() {
    const b = this.boss;
    b.hp = 0;
    b.frame = DEFEATED;
    b.vx = b.vy = 0;
    b.alpha = 1;
    b.sink = 0;
    this.phase = 'dying';
    this.phaseT = 0;
    this.freeze = 14;
    this.flash = 14;
    this.wind = 0;
    this.clearBolts();
    this.zones = [];
    for (const e of [...this.enemies]) this.killEnemy(e, null);
    this.enemies = [];
    this.shake(24);
    this.sfx('bossdie', b.x);
    this.events.push({ type: 'bossdie', last: !b.next });
  }

  respawnPoint() {
    return this.boss ? { x: this.level.arena.x + 130, y: this.level.arena.floor - 260 } : { x: this.checkpoint.x, y: this.checkpoint.y - 160 };
  }

  // --- Frame -----------------------------------------------------------------
  step(inputs) {
    if (this.freeze > 0) { this.freeze--; return; }
    this.time++;
    this.phaseT++;
    if (this.flash > 0) this.flash--;
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - 0.7);
    if (this.slow > 0) this.slow--;
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;

    this.stepSolids();
    if (this.level.gusts && !this.boss) this.wind = this.gust();
    this.players.forEach((p, i) => stepPlayer(this, p, inputs[i] ?? {}));
    this.triggers();

    if (!this.slow || this.time % 3 === 0) {
      this.stepHazards();
      this.stepEnemies();
      if (this.boss) this.stepBossPhase();
      this.stepBolts();
      this.stepZones();
    }
    this.stepShots();
    this.stepPicks();
    this.stepFx();
    this.moveCamera(0.12);
    if (!this.over && this.players.every(p => p.out)) { this.over = true; this.events.push({ type: 'gameover' }); }
  }

  gust() {
    const c = this.time % 520;
    return c < 330 ? 0 : -1.5 * Math.sin(((c - 330) / 190) * Math.PI);
  }

  stepSolids() {
    for (const s of this.solids) {
      if (s.hurt > 0) s.hurt--;
      if (s.move) {
        const m = s.move, a = ((this.time + (m.phase ?? 0)) / m.period) * Math.PI * 2;
        const nx = s.x0 + Math.sin(a) * m.ax, ny = s.y0 + Math.sin(a) * m.ay;
        s.dx = nx - s.x;
        s.dy = ny - s.y;
        for (const p of this.players) if (p.ground === s) { p.x += s.dx; p.y += s.dy; }
        s.x = nx;
        s.y = ny;
      }
      if (s.fall) this.stepFalling(s);
    }
  }

  stepFalling(s) {
    if (!s.fallT && this.players.some(p => p.ground === s)) s.fallT = 1;
    if (!s.fallT) return;
    s.fallT++;
    if (s.fallT === 26) this.sfx('crate', s.x);
    if (s.fallT > 26) { s.dy = Math.min((s.dy ?? 0) + 0.4, 10); s.y += s.dy; }
    if (s.fallT > 60) s.dead = true;
    if (s.fallT > 190) { s.fallT = 0; s.dead = false; s.dy = 0; s.y = s.y0; }
  }

  triggers() {
    const lead = Math.max(...this.players.filter(p => !p.out && !p.dead).map(p => p.x), -Infinity);
    for (const c of this.level.checkpoints) {
      if (c.on || lead < c.x) continue;
      c.on = true;
      this.checkpoint = { x: c.x, y: c.y };
      this.sfx('checkpoint');
      this.events.push({ type: 'checkpoint' });
      this.text(c.x, c.y - 120, 'CHECKPOINT', '#7dff5a');
    }
    for (const s of this.level.spawns) {
      if (s.done || this.phase !== 'play') continue;
      if (s.x < this.cam.x + VIEW.w + (s.near ? -s.near : 70) && s.x > this.cam.x - 200) { s.done = true; this.spawn(s.type, s.x, s.y, s.opts); }
    }
    for (const s of this.level.streams) {
      if (lead < s.x1 || lead > s.x2 || this.wave || this.phase !== 'play' || s.total <= 0 || this.time % s.every) continue;
      const alive = this.enemies.filter(e => e.stream === s).length;
      if (alive >= s.max) continue;
      const side = s.side ?? (this.rng() < 0.7 ? 1 : -1);
      const x = this.cam.x + (side > 0 ? VIEW.w + 40 : -40);
      const y = ENEMIES[s.type].fly ? this.cam.y + 110 + this.rng() * 110 : floorBelow(this.solids.filter(q => !q.oneway && !q.hp), x, 40)?.y;
      if (y === undefined) continue;
      s.total--;
      this.spawn(s.type, x, y, { stream: s, face: -side });
    }
    this.stepWave(lead);
    if (this.phase === 'play' && lead > this.level.arena.x + ARENA_TRIGGER) this.enterArena();
  }

  /** Ambush: the screen stays locked until every group is beaten. */
  stepWave(lead) {
    if (!this.wave) {
      const next = this.level.waves.find(v => !v.done && lead > v.x);
      if (!next) return;
      next.done = true;
      this.wave = { ...next, group: -1, t: 0, alive: [] };
      this.minX = Math.max(0, next.x - 480);
      this.maxX = this.minX + VIEW.w;
      this.sfx('warning');
      this.events.push({ type: 'wave' });
    }
    const v = this.wave;
    v.t++;
    v.alive = v.alive.filter(e => e.hp > 0);
    if (v.alive.length || v.t < 40) return;
    v.group++;
    if (v.group >= v.groups.length) {
      this.wave = null;
      this.minX = 0;
      this.maxX = this.level.width;
      this.events.push({ type: 'waveclear' });
      return;
    }
    v.t = 0;
    v.groups[v.group].forEach(([type, side], i) => {
      const x = side > 0 ? this.maxX + 30 + i * 46 : this.minX - 30 - i * 46;
      const inside = clamp(x, this.minX + 40, this.maxX - 40);
      const y = ENEMIES[type].fly ? this.cam.y + 120 + i * 34 : floorBelow(this.solids.filter(s => !s.oneway && !s.hp), inside, 60)?.y ?? 400;
      v.alive.push(this.spawn(type, ENEMIES[type].fixed ? inside : x, y, { face: -side, summoned: true, ambush: true }));
    });
  }

  enterArena() {
    const a = this.level.arena;
    this.phase = 'intro';
    this.phaseT = 0;
    this.minX = a.x;
    this.maxX = a.x + VIEW.w;
    this.enemies = this.enemies.filter(e => e.x > a.x);
    for (const e of [...this.enemies]) this.killEnemy(e, null);
    this.enemies = [];
    this.bolts = [];
    for (const p of this.players) if (!p.out && !p.dead && p.x < a.x + 40) { p.x = a.x + 60; p.y = a.floor - 40; }
    this.boss = makeBoss(this.level.boss, a, this.players.length);
    this.boss.intro = true;
    this.sfx('warning');
    this.events.push({ type: 'bossintro', name: this.boss.name });
  }

  stepBossPhase() {
    const b = this.boss;
    if (this.phase === 'intro') {
      if (this.phaseT > BOSS_INTRO) { this.phase = 'boss'; this.phaseT = 0; b.intro = false; }
      return;
    }
    if (this.phase === 'boss') { stepBoss(this, b); this.touchPlayers(b, 0.36); return; }
    if (this.phase !== 'dying') return;
    if (this.phaseT % 8 === 0 && this.phaseT < 130) this.explodeFx(b.x + (this.rng() - 0.5) * b.w * 1.3, b.y - this.rng() * b.h * 1.2);
    if (b.fly && !b.next) b.y = Math.min(b.y + 1.2, b.arena.floor);
    if (this.phaseT < 150) return;
    if (b.next) {
      const next = makeBoss(b.next, b.arena, this.players.length);
      next.x = clamp(b.x, b.arena.x + 200, b.arena.x + 760);
      this.boss = next;
      this.phase = 'intro';
      this.phaseT = 60;
      this.flash = 20;
      this.drop('heart', next.x - 200, b.arena.floor - 200);
      this.events.push({ type: 'bossintro', name: next.name, phase: true });
    } else {
      this.phase = 'clear';
      this.phaseT = 0;
      const bonus = BOSSES[b.id].hp * 50;
      for (const p of this.players) if (!p.out) p.score += bonus;
      this.events.push({ type: 'clear', bonus });
    }
  }

  explodeFx(x, y) {
    this.addFx({ kind: 'boom', x, y, size: 90 + this.rng() * 80, life: 26 });
    this.shake(7);
    this.sfx('boom', x);
  }

  touchPlayers(e, inset) {
    if (e.hidden || e.alpha < 0.4) return;
    const w = e.w * (1 - inset), h = e.h * (1 - inset / 2);
    for (const p of this.players) {
      if (p.dead || p.out) continue;
      const b = hurtBox(p);
      if (!overlap(b.x, b.y, b.w, b.h, e.x - w / 2, e.y - h, w, h)) continue;
      if (p.grill > 0 && !e.boss && this.time % 12 === 0) this.damageEnemy(e, 3, p);
      hurtPlayer(this, p, e.x);
    }
  }

  stepEnemies() {
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      stepEnemy(this, e);
      if (e.ambush) this.keepInside(e);
      if (e.hp > 0) this.touchPlayers(e, 0.3);
      if (e.y > this.level.bottom + 160 || e.x < this.cam.x - 700 || e.x > this.cam.x + VIEW.w + 900) e.hp = 0;
    }
    this.enemies = this.enemies.filter(e => e.hp > 0);
  }

  /** Ambushers walk into the locked screen and never leave it, so that it can always be cleared. */
  keepInside(e) {
    const a = this.minX + 30, b = this.maxX - 30;
    if (e.x > a && e.x < b) e.inside = true;
    else if (e.inside) { e.x = clamp(e.x, a, b); e.face = e.x <= a ? 1 : -1; e.vx = 0; }
    else if (e.t > 90) { e.x = clamp(e.x, a + 10, b - 10); e.y = Math.min(e.y, 300); e.vy = 0; } // stuck behind a wall
    else e.x += e.x < a ? 2.5 : -2.5;
    if (e.y > this.level.bottom) { e.x = (a + b) / 2; e.y = 60; e.vy = 0; }
  }

  stepHazards() {
    for (const h of this.hazards) {
      h.t = (h.t ?? h.phase ?? 0) + 1;
      if (h.kind === 'icicle') { this.stepIcicle(h); continue; }
      if (h.period) {
        const c = h.t % h.period;
        h.active = c < h.on;
        h.warn = !h.active && c > h.period - 34;
        if (c === 0 && this.onScreen(h.x, h.y, 40)) this.sfx(h.kind === 'press' ? 'piston' : 'charge', h.x);
      } else h.active = true;
      if (h.kind === 'saw') { h.x = h.x0 + Math.sin(h.t / (h.speed ?? 50)) * h.range; }
      if (!h.active) continue;
      for (const p of this.players) {
        if (p.dead || p.out) continue;
        const b = hurtBox(p);
        if (overlap(b.x, b.y, b.w, b.h, h.x + 4, h.y + 4, h.w - 8, h.h - 4)) hurtPlayer(this, p, h.x + h.w / 2);
      }
    }
  }

  stepIcicle(h) {
    h.active = false;
    if (!h.fallT) { if (this.players.some(p => !p.dead && Math.abs(p.x - h.x - h.w / 2) < 74 && p.y > h.y)) { h.fallT = 1; this.sfx('crate', h.x); } return; }
    h.fallT++;
    if (h.fallT < 20) return;
    h.vy = (h.vy ?? 0) + 0.5;
    h.y += h.vy;
    for (const p of this.players) { const b = hurtBox(p); if (!p.dead && overlap(b.x, b.y, b.w, b.h, h.x, h.y, h.w, h.h)) hurtPlayer(this, p, h.x); }
    if (h.y > this.level.bottom + 60 || solidAt(this.solids, h.x + h.w / 2, h.y + h.h)) {
      this.puff(h.x + h.w / 2, h.y + h.h, 6);
      Object.assign(h, { y: h.y0, vy: 0, fallT: -200 });
    }
  }

  stepShots() {
    for (const s of this.shots) {
      s.t++;
      s.life--;
      if (s.kind === 'rocket') { const k = Math.hypot(s.vx, s.vy); if (k < 15) { s.vx *= 1.07; s.vy *= 1.07; } if (s.t % 3 === 0) this.addFx({ kind: 'dust', x: s.x, y: s.y, life: 14 }); }
      if (s.kind === 'flame') { s.vx *= 0.965; s.vy = s.vy * 0.965 - 0.05; s.r += 0.55; }
      if (s.home) this.steer(s);
      s.x += s.vx;
      s.y += s.vy;
      if (!this.onScreen(s.x, s.y, 50)) { s.life = 0; continue; }
      this.collideShot(s);
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  steer(s) {
    let best = null, d = 430;
    const targets = this.phase === 'boss' && !this.boss.hidden ? [...this.enemies, this.boss] : this.enemies;
    for (const e of targets) {
      if (e.hidden || s.hit.has(e) || !this.onScreen(e.x, e.y - e.h / 2)) continue;
      const q = Math.hypot(e.x - s.x, e.y - e.h / 2 - s.y);
      if (q < d) { d = q; best = e; }
    }
    if (!best) return;
    const v = Math.hypot(s.vx, s.vy), want = Math.atan2(best.y - best.h / 2 - s.y, best.x - s.x), now = Math.atan2(s.vy, s.vx);
    const turn = clamp(Math.atan2(Math.sin(want - now), Math.cos(want - now)), -0.16, 0.16);
    s.vx = Math.cos(now + turn) * v;
    s.vy = Math.sin(now + turn) * v;
  }

  endShot(s, x = s.x, y = s.y) {
    s.life = 0;
    if (s.splash) this.explode(x, y, s.splash, false, s.owner);
    else this.addFx({ kind: 'spark', x, y, life: 10 });
  }

  collideShot(s) {
    const box = [s.x - s.r, s.y - s.r, s.r * 2, s.r * 2];
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.hidden || s.hit.has(e) || !overlap(...box, e.x - e.w / 2, e.y - e.h, e.w, e.h)) continue;
      s.hit.add(e);
      const dmg = enemyArmor(e, s);
      if (!dmg) { this.sfx('clank', e.x); this.addFx({ kind: 'spark', x: s.x, y: s.y, life: 10 }); s.life = 0; return; }
      this.stats.hits++;
      this.damageEnemy(e, dmg, s.owner);
      if (!s.pierce) { this.endShot(s); return; }
    }
    const b = this.boss;
    if (b && this.phase === 'boss' && !b.hidden && !s.hit.has(b) && overlap(...box, b.x - b.w / 2, b.y - b.h, b.w, b.h)) {
      s.hit.add(b);
      this.stats.hits++;
      this.sfx(b.guarded ? 'clank' : 'hit', b.x);
      this.addFx({ kind: 'spark', x: s.x, y: s.y, life: 10 });
      this.damageBoss(s.dmg, s.owner);
      if (!s.pierce) { this.endShot(s); return; }
    }
    for (const k of this.picks) if (k.pod && Math.hypot(k.x - s.x, k.y - s.y) < 26 + s.r) { this.openPod(k); if (!s.pierce) { this.endShot(s); return; } }
    for (const q of this.solids) {
      if (q.dead || q.oneway) continue;
      const mx = s.x - s.vx / 2, my = s.y - s.vy / 2;
      const inside = (x, y) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h;
      if (!inside(s.x, s.y) && !inside(mx, my)) continue;
      if (q.hp && !s.hit.has(q)) { s.hit.add(q); this.damageCrate(q, s.dmg, s.owner); }
      if (!(q.hp !== undefined && s.pierce)) { this.endShot(s, mx, my); return; }
    }
  }

  openPod(k) {
    k.pod = false;
    k.vx = 0;
    k.vy = -4;
    k.life = 720;
    this.addFx({ kind: 'boom', x: k.x, y: k.y, size: 70, life: 26 });
    this.sfx('crate', k.x);
  }

  stepBolts() {
    for (const b of this.bolts) {
      b.t++;
      b.life--;
      b.vy += b.g;
      b.x += b.vx;
      b.y += b.vy;
      if (!this.onScreen(b.x, b.y, 260) || b.y > this.level.bottom + 60) { b.life = 0; continue; }
      if (b.kind === 'wave') { if (!solidAt(this.solids, b.x, b.y + 4)) b.life = 0; }
      else if (b.kind !== 'ghost' && b.kind !== 'missile') this.landBolt(b);
      if (b.life <= 0) { if (b.fuse) this.explode(b.x, b.y, b.boom, true); continue; }
      if (b.silent) continue;
      for (const p of this.players) {
        if (p.dead || p.out) continue;
        if (p.grill > 0 && Math.hypot(b.x - p.x, b.y - p.y + 36) < 66) { this.reflect(b, p); break; }
        const h = hurtBox(p), r = b.r * 0.62;
        const hit = b.kind === 'wave' ? overlap(h.x, h.y, h.w, h.h, b.x - b.r * 0.6, b.y - 30, b.r * 1.2, 30) : overlap(h.x, h.y, h.w, h.h, b.x - r, b.y - r, r * 2, r * 2);
        if (!hit || p.inv > 0) continue;
        hurtPlayer(this, p, b.x);
        if (b.kind !== 'wave') { b.life = 0; if (b.boom) this.explode(b.x, b.y, b.boom, true); }
        break;
      }
    }
    this.bolts = this.bolts.filter(b => b.life > 0);
  }

  landBolt(b) {
    if (!solidAt(this.solids, b.x, b.y + (b.g ? b.r * 0.5 : 0))) return;
    if ((b.bounce || b.fuse) && b.vy > 0) {
      b.y -= b.vy + 2;
      b.vy *= -0.62;
      b.vx *= 0.8;
      if (b.fuse) b.life = Math.min(b.life, 26); else b.bounce--;
      return;
    }
    b.life = 0;
    if (b.boom) { b.fuse = false; this.explode(b.x, b.y, b.boom, true); }
    else if (b.puddle) this.zone({ x: b.x - 26, y: (floorBelow(this.solids, b.x, b.y - 30)?.y ?? b.y) - 16, w: 52, h: 16, warn: 0, life: 70, kind: 'fire' });
    else this.addFx({ kind: b.kind === 'acid' ? 'splat' : 'spark', x: b.x, y: b.y, life: 14 });
  }

  reflect(b, p) {
    b.life = 0;
    const target = this.phase === 'boss' ? this.boss : null;
    const a = target ? Math.atan2(target.y - target.h / 2 - b.y, target.x - b.x) : Math.atan2(-b.vy, -b.vx);
    this.shots.push({ x: b.x, y: b.y, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, dmg: 2, kind: 'plasma', life: 70, r: 7, owner: p, hit: new Set(), t: 0 });
    this.sfx('clank', b.x);
  }

  stepZones() {
    for (const z of this.zones) {
      z.t++;
      z.active = z.t > z.warn;
      if (z.t === z.warn + 1 && z.kind !== 'fire') { this.sfx(z.kind === 'beam' || z.kind === 'volt' ? 'laser' : 'slam', z.x); this.shake(z.kind === 'crush' ? 9 : 4); if (z.kind === 'blast' || z.kind === 'strike') this.addFx({ kind: 'boom', x: z.x + z.w / 2, y: z.y + z.h - 34, size: 120, life: 26 }); }
      if (!z.active) continue;
      for (const p of this.players) {
        if (p.dead || p.out) continue;
        const b = hurtBox(p);
        if (overlap(b.x, b.y, b.w, b.h, z.x + 5, z.y + 5, z.w - 10, z.h - 5)) hurtPlayer(this, p, z.x + z.w / 2);
      }
    }
    this.zones = this.zones.filter(z => z.t <= z.warn + z.life);
  }

  stepPicks() {
    for (const k of this.picks) {
      k.t++;
      if (k.pod) {
        if (!k.awake) { if (k.x < this.cam.x + VIEW.w + 30) k.awake = true; else continue; }
        k.x += 1.5;
        k.y = k.y0 + Math.sin(k.t / 16) * 34;
        if (k.x > this.cam.x + VIEW.w + 60 || k.t > 900) k.life = 0;
        continue;
      }
      if (k.vy !== undefined) {
        k.vy = Math.min(k.vy + 0.3, 7);
        const floor = floorBelow(this.solids, k.x, k.y);
        k.y += k.vy;
        if (floor && k.y >= floor.y - 16) { k.y = floor.y - 16; k.vy = 0; }
      }
      if (k.life !== undefined && !k.still) k.life--;
      for (const p of this.players) if (!p.dead && !p.out && Math.abs(p.x - k.x) < 34 && Math.abs(p.y - 34 - k.y) < 48) { takePickup(this, p, k.kind); k.life = 0; break; }
    }
    this.level.picks = this.picks = this.picks.filter(k => k.life === undefined || k.life > 0);
  }

  stepFx() {
    for (const f of this.fx) {
      f.t++;
      f.vx ??= 0; f.vy ??= 0;
      f.x += f.vx;
      f.y += f.vy;
      if (f.g) f.vy += f.g;
      if (f.floor !== undefined && f.y > f.floor) { f.y = f.floor; f.vy = 0; f.vx *= 0.8; }
    }
    this.fx = this.fx.filter(f => f.t < f.life);
  }

  cameraTarget() {
    const alive = this.players.filter(p => !p.out && !(p.dead && this.players.length > 1));
    if (!alive.length) return { ...this.cam };
    const x = alive.reduce((s, p) => s + p.x + p.face * (alive.length > 1 ? 0 : 70), 0) / alive.length - VIEW.w / 2;
    const y = Math.min(...alive.map(p => p.y)) - 350;
    return { x: clamp(x, this.minX, Math.max(this.minX, this.maxX - VIEW.w)), y: clamp(y, this.level.top, 0) };
  }

  moveCamera(k) {
    const t = this.cameraTarget();
    this.cam.x += clamp((t.x - this.cam.x) * k, -16, 16);
    this.cam.y += (t.y - this.cam.y) * k * 0.8;
    if (this.players.filter(p => !p.out).length > 1) for (const p of this.players) if (!p.dead) p.x = clamp(p.x, this.cam.x + 18, this.cam.x + VIEW.w - 18);
  }

  snapCamera() { this.cam = this.cameraTarget(); }
}

export { HEROES, METER_MAX };

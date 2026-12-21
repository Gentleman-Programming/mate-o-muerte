import { ENEMIES } from './data.js';
import { approach, floorBelow, moveBody, solidAt } from './physics.js';

// Frame numbers are cells of each enemy sheet, in the order the art manifest asks for them.
const HURT = 6;
export const DEAD = 7;

export function makeEnemy(type, x, y, opts = {}) {
  const d = ENEMIES[type];
  return { type, x, y, w: d.w, h: d.h, vx: 0, vy: 0, hp: d.hp, maxHp: d.hp, score: d.score, fly: d.fly, fixed: d.fixed, face: -1, t: 0, st: 'start', st0: 0, frame: 0, hurt: 0, homeX: x, homeY: y, ...opts };
}

const go = (e, st) => { e.st = st; e.st0 = e.t; };
const since = e => e.t - e.st0;
const cycle = (e, every, frames) => frames[Math.floor(e.t / every) % frames.length];

function faceTo(e, p) { e.face = p.x < e.x ? -1 : 1; }
function angleTo(e, p, dy = 40, ey = e.y - e.h * 0.62) { return Math.atan2(p.y - dy - ey, p.x - e.x); }
function fireAt(w, x, y, a, speed, extra) { w.bolt(x, y, Math.cos(a) * speed, Math.sin(a) * speed, extra); w.sfx('eshoot'); }

function fall(w, e) {
  e.vy = Math.min(e.vy + w.gravity, 12);
  moveBody(w.solids, e);
}

/** True when the next step would leave the ledge. */
function edgeAhead(w, e, dist = 26) {
  const f = floorBelow(w.solids, e.x + Math.sign(e.vx || e.face) * dist, e.y);
  return !f || f.y > e.y + 90;
}

const brains = {
  // Runs at the player, hops over gaps and sometimes stops to shoot.
  trooper(w, e, p) {
    if (e.st === 'start') { faceTo(e, p); go(e, 'run'); e.shots = 0; e.wait = 70 + w.rng() * 90; }
    if (e.st === 'run') {
      e.vx = e.face * 2.5;
      e.frame = cycle(e, 6, [0, 1, 2, 3]);
      if (e.ground && edgeAhead(w, e)) e.vy = -9.5;
      if (e.wall && e.ground) { e.vy = -10.5; if (since(e) > 200) e.face *= -1; }
      if (e.ground && since(e) > e.wait && Math.abs(p.x - e.x) > 130 && Math.abs(p.x - e.x) < 480) { faceTo(e, p); go(e, 'aim'); }
    } else {
      e.vx = 0;
      e.frame = since(e) > 26 && since(e) < 36 ? 5 : 4;
      if (since(e) === 27) fireAt(w, e.x + e.face * 34, e.y - 42, e.face > 0 ? 0 : Math.PI, 4.6);
      if (since(e) > 50) { faceTo(e, p); e.wait = 100 + w.rng() * 120; go(e, 'run'); }
    }
    fall(w, e);
  },

  // Holds a position (a window, a ledge) and aims in three heights. Hides between shots.
  sniper(w, e, p) {
    faceTo(e, p);
    const c = (e.t + (e.phase ?? 0)) % 170;
    e.hidden = e.window && c < 60;
    if (c < 60) e.frame = e.window ? 5 : 0;
    else {
      const a = angleTo(e, p);
      const s = Math.sin(a);
      e.frame = c >= 118 && c < 128 && Math.abs(s) < 0.4 ? 4 : s < -0.35 ? 2 : s > 0.35 ? 3 : 1;
      e.aimLine = c > 78 && c < 118 ? a : null;
      if (c === 118 || (c === 134 && w.levelIndex > 5)) fireAt(w, e.x + Math.cos(a) * 40, e.y - 48 + Math.sin(a) * 40, a, 6.4, { kind: 'dart' });
    }
    if (!e.window) fall(w, e);
  },

  // Sine flight over the player, dropping bombs or shooting.
  drone(w, e, p) {
    if (e.st === 'start') { faceTo(e, p); go(e, 'fly'); e.off = w.rng() * 100; }
    const want = p.x + Math.sin((e.t + e.off) / 45) * 190;
    e.vx = approach(e.vx, Math.max(-3, Math.min(3, (want - e.x) / 26)), 0.13);
    e.x += e.vx;
    e.y += (e.homeY + Math.sin((e.t + e.off) / 22) * 26 - e.y) * 0.06;
    faceTo(e, p);
    const c = (e.t + Math.floor(e.off)) % 130;
    e.frame = c > 118 ? 5 : c > 96 ? 3 : Math.abs(e.vx) > 2 ? 2 : cycle(e, 4, [0, 1]);
    if (c === 120) {
      if (Math.abs(p.x - e.x) < 70) w.bolt(e.x, e.y, e.vx * 0.4, 1, { kind: 'bomb', g: 0.22, r: 9, boom: 46 });
      else fireAt(w, e.x, e.y - 16, angleTo(e, p, 36, e.y - 16), 4.2);
    }
  },

  // Sleeps on the ceiling and dives when somebody walks under it.
  bat(w, e, p) {
    if (e.st === 'start') { e.frame = 0; if (e.ambush || Math.abs(p.x - e.x) < 230 || e.hp < e.maxHp) { go(e, 'dive'); w.sfx('screech'); e.tx = p.x; e.ty = p.y - 40; faceTo(e, p); } return; }
    if (e.st === 'dive') {
      e.frame = since(e) < 14 ? 5 : 4;
      if (since(e) > 14) {
        const a = Math.atan2(e.ty - e.y, e.tx - e.x);
        e.vx = approach(e.vx, Math.cos(a) * 6, 0.5);
        e.vy = approach(e.vy, Math.sin(a) * 6, 0.5);
      }
      if (since(e) > 60 || Math.hypot(e.tx - e.x, e.ty - e.y) < 24) go(e, 'rise');
    } else {
      e.frame = cycle(e, 5, [1, 2, 3, 2]);
      faceTo(e, p);
      e.vx = approach(e.vx, (p.x > e.x ? 1 : -1) * 2.4, 0.12);
      e.vy = approach(e.vy, e.y > p.y - 190 ? -3 : 1, 0.2);
      if (since(e) > 80) { e.tx = p.x; e.ty = p.y - 36; go(e, 'dive'); }
    }
    e.x += e.vx;
    e.y += e.vy;
  },

  // Armored dome: only takes full damage while open.
  turret(w, e, p) {
    faceTo(e, p);
    const c = (e.t + (e.phase ?? 0)) % 190;
    e.armored = c < 50;
    if (c < 50) e.frame = c < 42 ? 0 : 1;
    else {
      const a = angleTo(e, p, 34, e.y - 34);
      const s = Math.sin(a);
      e.frame = s < -0.85 ? 4 : s < -0.35 ? 3 : 2;
      if (c >= 90 && c <= 134 && (c - 90) % 22 === 0) { const q = Math.round(a / (Math.PI / 8)) * (Math.PI / 8); fireAt(w, e.x + Math.cos(q) * 36, e.y - 34 + Math.sin(q) * 36, q, 4.8); }
      if (c >= 90 && (c - 90) % 22 < 6 && e.frame === 2) e.frame = 5;
    }
  },

  // The shield stops every frontal shot; it opens to fire. Piercing weapons ignore it.
  shield(w, e, p) {
    if (e.st === 'start') go(e, 'walk');
    e.guard = e.st === 'walk' || e.st === 'brace';
    if (e.st === 'walk') {
      if (e.t % 20 === 0) faceTo(e, p);
      e.vx = edgeAhead(w, e) ? 0 : e.face * 1.2;
      e.frame = cycle(e, 11, [0, 1]);
      if (since(e) > 110) go(e, 'brace');
      if (Math.abs(p.x - e.x) < 90 && since(e) > 30) go(e, 'bash');
    } else if (e.st === 'brace') { e.vx = 0; e.frame = 2; if (since(e) > 26) go(e, 'fire'); }
    else if (e.st === 'fire') {
      e.vx = 0;
      e.frame = since(e) % 24 > 15 ? 4 : 3;
      if (since(e) % 24 === 16) fireAt(w, e.x + e.face * 34, e.y - 44, angleTo(e, p), 4.6);
      if (since(e) > 74) go(e, 'walk');
    } else {
      e.vx = since(e) > 16 && since(e) < 32 ? e.face * 6 : 0;
      if (edgeAhead(w, e)) e.vx = 0;
      e.frame = since(e) > 14 ? 5 : 2;
      if (since(e) > 56) go(e, 'walk');
    }
    fall(w, e);
  },

  // Vehicle: rams across the screen, brakes, turns and fires its cannon.
  buggy(w, e, p) {
    if (e.st === 'start') { faceTo(e, p); go(e, 'ram'); }
    if (e.st === 'ram') {
      e.vx = approach(e.vx, e.face * 6.4, 0.16);
      e.frame = since(e) < 26 ? 2 : cycle(e, 3, [0, 1]);
      if (e.t % 5 === 0) w.puff(e.x - e.face * 50, e.y, 1);
      if ((p.x - e.x) * e.face < -190 || e.wall || edgeAhead(w, e, 70)) go(e, 'brake');
    } else if (e.st === 'brake') {
      e.vx = edgeAhead(w, e, 64) ? 0 : approach(e.vx, 0, 0.26);
      e.frame = 3;
      if (since(e) > 34) { faceTo(e, p); go(e, 'gun'); }
    } else {
      e.vx = 0;
      const up = p.y < e.y - 110;
      const c = since(e) % 30;
      e.frame = c > 14 && c < 24 ? (up ? 5 : 4) : 0;
      if (c === 15) fireAt(w, e.x + e.face * 30, e.y - 66, angleTo(e, p, 40, e.y - 66), 5.4, { r: 8 });
      if (since(e) > 88) { faceTo(e, p); go(e, 'ram'); }
    }
    fall(w, e);
  },

  // Leaps on the player and throws snowballs from afar.
  yeti(w, e, p) {
    if (e.st === 'start') go(e, 'walk');
    const far = Math.abs(p.x - e.x);
    if (e.st === 'walk') {
      faceTo(e, p);
      e.vx = edgeAhead(w, e) ? 0 : e.face * 1.5;
      e.frame = cycle(e, 10, [1, 2]);
      if (since(e) > 50) go(e, far > 260 ? 'throw' : 'crouch');
    } else if (e.st === 'crouch') { e.vx = 0; e.frame = 3; if (since(e) > 24) { e.vx = Math.max(-6, Math.min(6, (p.x - e.x) / 38)); e.vy = -10.5; go(e, 'leap'); w.sfx('growl'); } }
    else if (e.st === 'leap') { e.frame = 4; if (e.ground && since(e) > 6) { w.shake(5); e.vx = 0; go(e, 'rest'); } }
    else if (e.st === 'throw') {
      e.vx = 0;
      e.frame = since(e) > 22 ? 5 : 3;
      if (since(e) === 24) w.lob(e.x + e.face * 20, e.y - 70, p.x, p.y - 30, 52, { kind: 'snow', r: 12 });
      if (since(e) > 52) go(e, 'walk');
    } else { e.vx = 0; e.frame = 0; if (since(e) > 34) go(e, 'walk'); }
    fall(w, e);
  },

  // Keeps its distance and lobs grenades.
  worker(w, e, p) {
    if (e.st === 'start') go(e, 'walk');
    const far = Math.abs(p.x - e.x);
    if (e.st === 'walk') {
      faceTo(e, p);
      const dir = far < 170 ? -e.face : e.face;
      e.vx = dir * 1.2;
      if (edgeAhead(w, e)) e.vx = 0;
      e.frame = cycle(e, 11, [0, 1]);
      if (since(e) > 70) go(e, far < 80 ? 'hammer' : 'throw');
    } else if (e.st === 'throw') {
      e.vx = 0;
      e.frame = since(e) < 26 ? 3 : 4;
      if (since(e) === 27) w.lob(e.x + e.face * 14, e.y - 76, p.x, p.y, 58, { kind: 'grenade', r: 8, boom: 54, fuse: true });
      if (since(e) > 52) go(e, 'walk');
    } else {
      e.vx = 0;
      e.frame = since(e) > 16 ? 5 : 3;
      if (since(e) === 18) { w.shake(5); w.bolt(e.x + e.face * 30, e.y, e.face * 4.4, 0, { kind: 'wave', r: 15, life: 60 }); }
      if (since(e) > 46) go(e, 'walk');
    }
    fall(w, e);
  },

  // Slow and tough: acid spray, and it splits into bombs when it dies.
  mutant(w, e, p) {
    if (e.st === 'start') go(e, 'walk');
    if (e.st === 'walk') {
      if (e.t % 26 === 0) faceTo(e, p);
      e.vx = edgeAhead(w, e) ? 0 : e.face * 1.7;
      e.frame = cycle(e, 10, [0, 1, 2, 1]);
      if (since(e) > 80) go(e, Math.abs(p.x - e.x) < 90 ? 'smash' : 'spit');
    } else if (e.st === 'spit') {
      e.vx = 0;
      e.frame = since(e) < 24 ? 3 : 4;
      if (since(e) >= 26 && since(e) < 50 && since(e) % 6 === 2) w.bolt(e.x + e.face * 30, e.y - 58, e.face * (3 + w.rng() * 3), -3 - w.rng() * 2.5, { kind: 'acid', g: 0.2, r: 8 });
      if (since(e) > 66) go(e, 'walk');
    } else {
      e.vx = since(e) > 16 && since(e) < 26 && !edgeAhead(w, e) ? e.face * 5 : 0;
      e.frame = since(e) < 16 ? 3 : 5;
      if (since(e) > 46) go(e, 'walk');
    }
    fall(w, e);
  },

  // Drifts slowly and releases rings of sparks.
  jelly(w, e, p) {
    const c = (e.t + (e.phase ?? 0)) % 170;
    e.x += Math.sign(p.x - e.x) * 0.75;
    e.y += Math.sin(e.t / 30) * 0.9 + (p.y - 120 - e.y) * 0.004;
    e.frame = c > 150 ? 4 : c > 120 ? 3 : cycle(e, 14, [0, 1, 2, 1]);
    if (c === 151) for (let i = 0; i < 6; i++) fireAt(w, e.x, e.y - 24, (i / 6) * Math.PI * 2 + e.t, 2.9, { kind: 'spark' });
  },

  // Jetpack duelist: hovers, strafes with bursts and dashes with a blade.
  elite(w, e, p) {
    if (e.st === 'start') { go(e, 'hover'); e.side = p.x > e.x ? -1 : 1; }
    faceTo(e, p);
    if (e.st === 'hover') {
      e.frame = Math.abs(e.vx) > 2.4 ? 2 : 1;
      e.vx = approach(e.vx, Math.max(-4, Math.min(4, (p.x + e.side * 230 - e.x) / 20)), 0.22);
      e.vy = approach(e.vy, Math.max(-3, Math.min(3, (p.y - 90 + Math.sin(e.t / 20) * 24 - e.y) / 20)), 0.2);
      if (since(e) > 80) { go(e, w.rng() < 0.4 ? 'dash' : 'burst'); }
    } else if (e.st === 'burst') {
      e.vx = approach(e.vx, 0, 0.2);
      e.vy = approach(e.vy, 0, 0.2);
      e.frame = since(e) > 14 && since(e) % 12 < 6 ? 4 : 3;
      if (since(e) > 14 && since(e) % 12 === 0) fireAt(w, e.x + e.face * 36, e.y - 44, angleTo(e, p), 5.6);
      if (since(e) > 52) { e.side *= w.rng() < 0.5 ? -1 : 1; go(e, 'hover'); }
    } else {
      if (since(e) < 20) { e.vx = -e.face * 1.4; e.vy = (p.y - 6 - e.y) * 0.08; e.dash = e.face; e.frame = 3; }
      else { e.face = e.dash; e.vx = e.dash * 9; e.vy = 0; e.frame = 5; }
      if (since(e) > 56) { e.side = e.dash; go(e, 'hover'); }
    }
    e.x += e.vx;
    e.y = Math.min(e.y + e.vy, (floorBelow(w.solids, e.x, e.y - 40)?.y ?? 1e4) - 4);
  },

  // Dormant until close, then sprints, jumps and blows up.
  mine(w, e, p) {
    if (e.st === 'start') { e.frame = 3; if (e.summoned || Math.abs(p.x - e.x) < 260) go(e, 'run'); }
    else if (e.st === 'run') {
      if (e.t % 14 === 0) faceTo(e, p);
      e.vx = e.face * 3.3;
      e.frame = cycle(e, 4, [0, 1, 2]);
      if (e.ground && (edgeAhead(w, e) || e.wall)) e.vy = -9;
      if (Math.abs(p.x - e.x) < 62 && Math.abs(p.y - e.y) < 90) go(e, 'fuse');
    } else {
      e.vx = approach(e.vx, 0, 0.3);
      e.frame = since(e) % 6 < 3 ? 5 : 3;
      if (since(e) === 1) w.sfx('beep');
      if (since(e) > 26) { e.hp = 0; w.explode(e.x, e.y - 14, 60, true); }
    }
    fall(w, e);
  },
};

export function stepEnemy(w, e) {
  e.t++;
  if (e.hurt > 0) e.hurt--;
  const p = w.nearest(e.x, e.y);
  if (!p) { e.frame = 0; return; }
  brains[e.type](w, e, p);
  if (e.hurt > 3 && !e.fixed && e.type !== 'buggy') e.frame = HURT;
}

/** Returns the damage an enemy really takes from a shot. */
export function enemyArmor(e, shot) {
  if (e.hidden) return 0;
  if (e.armored && !shot.pierce && !shot.splash) return shot.dmg * 0.25;
  if (e.guard && !shot.pierce && !shot.splash && Math.sign(shot.vx) === -e.face && Math.abs(shot.vx) > Math.abs(shot.vy) * 0.8) return 0;
  return shot.dmg;
}

export function inWall(w, e) { return solidAt(w.solids, e.x, e.y - e.h / 2); }

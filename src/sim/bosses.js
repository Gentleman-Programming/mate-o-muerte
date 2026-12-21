import { BOSSES } from './data.js';
import { approach, clamp, moveBody } from './physics.js';

// Every boss is a small state machine. Frames are cells of its sheet:
// 0 idle, 1-4 one pose per attack step, 5 defeated.
export const DEFEATED = 5;

export function makeBoss(id, arena, players) {
  const d = BOSSES[id];
  const hp = Math.round(d.hp * (players > 1 ? 1.5 : 1));
  const b = { id, name: d.name, w: d.w, h: d.h, hp, maxHp: hp, fly: d.fly, next: d.next, boss: true, x: arena.x + 760, y: arena.floor, vx: 0, vy: 0, face: -1, t: 0, st: 'idle', st0: 0, frame: 0, hurt: 0, n: 0, arena, alpha: 1 };
  if (d.fly) b.y = arena.floor - 110;
  if (id === 'b5') { b.st = 'under'; b.hidden = true; }
  return b;
}

const go = (b, st) => { b.st = st; b.st0 = b.t; };
const since = b => b.t - b.st0;
const at = (b, n) => since(b) === n;
const every = (b, from, to, n) => since(b) >= from && since(b) <= to && (since(b) - from) % n === 0;
const rage = b => b.hp < b.maxHp * 0.5;
const faceTo = (b, p) => { b.face = p.x < b.x ? -1 : 1; };
const left = b => b.arena.x + b.w / 2 + 10;
const right = b => b.arena.x + 960 - b.w / 2 - 10;

function fall(w, b) {
  b.vy = Math.min(b.vy + 0.55, 14);
  moveBody(w.solids.filter(s => !s.oneway && !s.crate), b);
  b.x = clamp(b.x, left(b), right(b));
}

function radial(w, b, y, n, speed, turn = 0, extra = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + turn;
    w.bolt(b.x, y, Math.cos(a) * speed, Math.sin(a) * speed, extra);
  }
  w.sfx('eshoot');
}

function fan(w, x, y, p, n, spread, speed, extra = {}) {
  const a = Math.atan2(p.y - 36 - y, p.x - x);
  for (let i = 0; i < n; i++) {
    const q = a + (i - (n - 1) / 2) * spread;
    w.bolt(x, y, Math.cos(q) * speed, Math.sin(q) * speed, extra);
  }
  w.sfx('eshoot');
}

function waves(w, b, speed = 5) {
  for (const s of [-1, 1]) w.bolt(b.x + s * b.w * 0.4, b.arena.floor, s * speed, 0, { kind: 'wave', r: 18, life: 190 });
  w.shake(11);
  w.sfx('slam');
}

/** Picks the next attack without ever repeating the last one. */
function pick(w, b, list) {
  const options = list.filter(s => s !== b.last);
  b.last = options[Math.floor(w.rng() * options.length)];
  go(b, b.last);
}

const brains = {
  // Jaguar: pounces to where you stand, shockwaves on landing, roar and tail mortar.
  b1(w, b, p) {
    if (b.st === 'idle') {
      faceTo(b, p); b.vx = b.face * 1.1; b.frame = 0;
      if (since(b) > (rage(b) ? 34 : 60)) pick(w, b, ['crouch', 'roar', 'tail']);
    } else if (b.st === 'crouch') {
      b.vx = 0; b.frame = 1; faceTo(b, p);
      if (since(b) > (rage(b) ? 24 : 36)) { b.vx = clamp((p.x - b.x) / 46, -10, 10); b.vy = -12.6; go(b, 'pounce'); w.sfx('growl'); }
    } else if (b.st === 'pounce') {
      b.frame = 2;
      if (b.ground && since(b) > 5) { b.vx = 0; waves(w, b); go(b, rage(b) && b.n++ % 2 === 0 ? 'crouch' : 'idle'); }
    } else if (b.st === 'roar') {
      b.vx = 0; b.frame = since(b) > 24 ? 3 : 0;
      if (at(b, 24)) w.sfx('roar');
      if (every(b, 28, rage(b) ? 76 : 60, 16)) fan(w, b.x + b.face * 80, b.y - 70, p, 5, 0.28, 4.2);
      if (since(b) > 92) go(b, 'idle');
    } else {
      b.vx = 0; b.frame = 4;
      if (every(b, 18, 66, 8)) w.lob(b.x - b.face * 40, b.y - 120, b.arena.x + 60 + w.rng() * 840, b.arena.floor, 62, { kind: 'orb', r: 9, boom: 40 });
      if (since(b) > 90) go(b, 'idle');
    }
    fall(w, b);
  },

  // Bus: charges from wall to wall; platforms are the only way over it.
  b2(w, b, p) {
    if (b.st === 'idle') {
      b.vx = 0; b.frame = 0; faceTo(b, { x: b.arena.x + 480 });
      if (since(b) > (rage(b) ? 36 : 58)) pick(w, b, ['rev', 'fire', 'rockets', 'rev']);
    } else if (b.st === 'rev') {
      b.frame = 1; if (at(b, 2)) w.sfx('horn');
      if (b.t % 4 === 0) w.puff(b.x - b.face * 100, b.y, 1);
      if (since(b) > 48) go(b, 'charge');
    } else if (b.st === 'charge') {
      b.frame = 2; b.vx = approach(b.vx, b.face * (rage(b) ? 12 : 9.5), 0.5);
      if (b.t % 3 === 0) w.puff(b.x - b.face * 100, b.y, 1);
      if (rage(b) && b.t % 9 === 0) w.bolt(b.x - b.face * 90, b.y - 8, 0, 0, { kind: 'fire', r: 12, life: 70 });
      if ((b.face > 0 && b.x >= right(b) - 2) || (b.face < 0 && b.x <= left(b) + 2)) { b.vx = 0; w.shake(14); w.sfx('slam'); go(b, 'idle'); }
    } else if (b.st === 'fire') {
      b.frame = 3;
      if (every(b, 22, 82, rage(b) ? 15 : 20)) w.bolt(b.x + b.face * 100, b.y - 60, b.face * (3.6 + w.rng() * 2.4), -4 - w.rng() * 4, { kind: 'fire', g: 0.24, r: 13, bounce: 3 });
      if (since(b) > 104) go(b, 'idle');
    } else {
      b.frame = 4;
      if (every(b, 16, 72, 14)) {
        w.bolt(b.x, b.y - 130, (w.rng() - 0.5) * 3, -11, { kind: 'missile', r: 7, life: 45, silent: true });
        w.zone({ x: clamp(p.x + (w.rng() - 0.5) * 260, b.arena.x + 40, b.arena.x + 920) - 34, y: b.arena.floor - 330, w: 68, h: 330, warn: 56, life: 14, kind: 'strike' });
      }
      if (since(b) > 124) go(b, 'idle');
    }
    fall(w, b);
  },

  // Ghost: teleports, spiral lantern, claw lunges and falling stalactites.
  b3(w, b, p) {
    faceTo(b, p);
    b.alpha = approach(b.alpha, b.st === 'mist' ? 0 : 1, 0.05);
    b.hidden = b.alpha < 0.35;
    const floatY = b.arena.floor - 90 + Math.sin(b.t / 26) * 18;
    if (b.st === 'idle') {
      b.frame = 0; b.y += (floatY - b.y) * 0.05;
      if (since(b) > (rage(b) ? 26 : 48)) pick(w, b, ['lantern', 'lunge', 'stones', 'mist']);
    } else if (b.st === 'mist') {
      b.frame = 4;
      if (at(b, 1)) w.sfx('ghost');
      if (at(b, 34)) { b.x = b.arena.x + 130 + w.rng() * 700; if (Math.abs(b.x - p.x) < 150) b.x = clamp(p.x + (p.x > b.arena.x + 480 ? -300 : 300), left(b), right(b)); b.y = b.arena.floor - 80 - w.rng() * 110; }
      if (since(b) > 40) pick(w, b, ['lantern', 'lunge', 'stones']);
    } else if (b.st === 'lantern') {
      b.frame = since(b) < 30 ? 1 : 2;
      if (every(b, 32, rage(b) ? 104 : 80, 8)) radial(w, b, b.y - 120, 6, 3, since(b) * 0.043, { kind: 'ghost' });
      if (since(b) > 122) go(b, 'mist');
    } else if (b.st === 'lunge') {
      b.frame = since(b) < 26 ? 1 : 3;
      if (at(b, 26)) { const a = Math.atan2(p.y - b.y + 20, p.x - b.x); b.vx = Math.cos(a) * 9.5; b.vy = Math.sin(a) * 9.5; w.sfx('ghost'); }
      if (since(b) > 26) { b.x = clamp(b.x + b.vx, left(b), right(b)); b.y = clamp(b.y + b.vy, b.arena.floor - 260, b.arena.floor - 4); b.vx *= 0.975; b.vy *= 0.975; }
      if (since(b) > 74) go(b, 'mist');
    } else {
      b.frame = 1; b.y += (b.arena.floor - 190 - b.y) * 0.05;
      if (every(b, 12, rage(b) ? 96 : 72, 12)) w.zone({ x: (since(b) % 24 ? p.x : b.arena.x + w.rng() * 900) - 20, y: b.arena.floor - 420, w: 40, h: 420, warn: 44, life: 12, kind: 'rockfall' });
      if (since(b) > 128) go(b, 'idle');
    }
  },

  // Tank: mortars, sweeping gatling (duck or jump) and a ram with the blade.
  b4(w, b, p) {
    const mid = b.arena.x + 480;
    if (b.st === 'idle') {
      faceTo(b, p); b.vx = clamp((mid + (b.x > mid ? 290 : -290) - b.x) / 30, -1.6, 1.6); b.frame = 0;
      if (since(b) > (rage(b) ? 36 : 60)) pick(w, b, ['mortar', 'gatling', 'raise']);
    } else if (b.st === 'raise') { b.vx = 0; b.frame = 1; faceTo(b, p); if (at(b, 3)) w.sfx('horn'); if (since(b) > 40) go(b, 'ram'); }
    else if (b.st === 'ram') {
      b.frame = 2; b.vx = approach(b.vx, b.face * 8, 0.32); b.bladeUp = true;
      if (b.x <= left(b) + 2 || b.x >= right(b) - 2) { waves(w, b, 5.6); b.vx = 0; b.face *= -1; go(b, 'idle'); }
    } else if (b.st === 'mortar') {
      b.vx = 0; b.frame = 3;
      const n = rage(b) ? 9 : 6;
      if (at(b, 12)) for (let i = 0; i < n; i++) w.zone({ x: b.arena.x + 50 + ((i + w.rng() * 0.8) * 860) / n - 40, y: b.arena.floor - 90, w: 80, h: 90, warn: 50 + i * 9, life: 12, kind: 'blast' });
      if (every(b, 6, 40, 8)) { w.sfx('mortar'); w.shake(3); }
      if (since(b) > 128) go(b, 'idle');
    } else {
      b.vx = 0; b.frame = 4;
      const low = Math.floor(since(b) / 36) % 2;
      if (since(b) > 20 && since(b) % 6 === 0 && since(b) % 36 > 8) w.bolt(b.x + b.face * 90, b.arena.floor - (low ? 16 : 54), b.face * 7, 0, { r: 6 });
      if (since(b) > 20 && since(b) % 6 === 0) w.sfx('eshoot');
      if (since(b) > (rage(b) ? 150 : 112)) go(b, 'idle');
    }
    fall(w, b);
  },

  // Sandworm: hides underground; the sand boils where it will come out.
  b5(w, b, p) {
    if (b.st === 'under') {
      b.hidden = true; b.alpha = 0; w.wind = 0;
      if (at(b, 26)) { b.x = clamp(p.x + p.vx * 14, left(b), right(b)); b.sink = 1; w.zone({ x: b.x - 60, y: b.arena.floor - 70, w: 120, h: 70, warn: 46, life: 10, kind: 'quake' }); w.sfx('rumble'); }
      if (since(b) >= 26 && since(b) < 72) w.shake(2);
      if (since(b) > 74) { b.hidden = false; b.alpha = 1; faceTo(b, p); go(b, 'rise'); w.shake(12); w.sfx('roar'); radial(w, b, b.arena.floor - 60, 8, 3.6, 0.2, { kind: 'rock', g: 0.1 }); }
    } else if (b.st === 'rise') { b.sink = Math.max(0, 1 - since(b) / 12); b.frame = 0; if (since(b) > 26) pick(w, b, ['spit', 'bite', 'storm']); }
    else if (b.st === 'spit') {
      faceTo(b, p); b.frame = since(b) < 24 ? 1 : 2;
      if (every(b, 26, rage(b) ? 74 : 52, 12)) fan(w, b.x + b.face * 50, b.y - 140, p, 5, 0.17, 5.2, { kind: 'rock', r: 9 });
      if (since(b) > 98) go(b, 'dive');
    } else if (b.st === 'bite') {
      b.frame = since(b) < 28 ? 1 : 3;
      if (at(b, 4)) { faceTo(b, p); w.zone({ x: b.face < 0 ? b.x - 230 : b.x + 30, y: b.arena.floor - 86, w: 200, h: 86, warn: 26, life: 14, kind: 'claw' }); }
      if (at(b, 32)) { w.shake(9); w.sfx('slam'); }
      if (since(b) > 62) go(b, rage(b) && b.n++ % 2 === 0 ? 'bite' : 'dive');
    } else if (b.st === 'storm') {
      b.frame = 4;
      w.wind = Math.sin(since(b) / 28) * 2;
      if (every(b, 16, 120, rage(b) ? 9 : 13)) { const s = w.rng() < 0.5 ? 1 : -1; w.bolt(b.arena.x + (s > 0 ? -10 : 970), b.arena.floor - 20 - w.rng() * 240, s * 4.6, 0, { kind: 'rock', r: 9 }); }
      if (since(b) > 140) go(b, 'dive');
    } else { b.sink = since(b) / 20; b.frame = 0; w.wind = 0; if (since(b) > 20) go(b, 'under'); }
  },

  // Yeti: fists, boulders, frozen breath and icicles, on a floor of ice.
  b6(w, b, p) {
    if (b.st === 'idle') {
      faceTo(b, p); b.vx = b.face * 1.5; b.frame = 0;
      if (since(b) > (rage(b) ? 30 : 56)) pick(w, b, ['fists', 'boulder', 'breath']);
    } else if (b.st === 'fists') {
      b.vx = 0; b.frame = since(b) % 46 < 30 ? 1 : 2;
      if (since(b) % 46 === 30) {
        waves(w, b, 6);
        if (rage(b)) for (let i = 0; i < 4; i++) w.zone({ x: b.arena.x + w.rng() * 900, y: b.arena.floor - 420, w: 38, h: 420, warn: 40 + i * 8, life: 12, kind: 'icicle' });
      }
      if (since(b) > (rage(b) ? 134 : 88)) go(b, 'idle');
    } else if (b.st === 'boulder') {
      b.vx = 0; b.frame = 3; faceTo(b, p);
      if (every(b, 30, rage(b) ? 90 : 60, 30)) { w.lob(b.x, b.y - 190, p.x, p.y, 56, { kind: 'boulder', r: 20, boom: 70 }); w.sfx('throw'); }
      if (since(b) > 112) go(b, 'idle');
    } else {
      b.vx = 0; b.frame = 4;
      if (at(b, 2)) { faceTo(b, p); w.zone({ x: b.face < 0 ? b.arena.x : b.x + 40, y: b.arena.floor - 78, w: b.face < 0 ? b.x - 40 - b.arena.x : b.arena.x + 920 - b.x, h: 78, warn: 44, life: 44, kind: 'frost' }); w.sfx('wind'); }
      if (since(b) > 104) go(b, 'idle');
    }
    fall(w, b);
  },

  // Press: crushing pistons from above, molten metal and an electrified floor.
  b7(w, b, p) {
    faceTo(b, p); b.vx = 0;
    if (b.st === 'idle') { b.frame = 0; if (since(b) > (rage(b) ? 30 : 52)) pick(w, b, ['crush', 'melt', 'volt']); }
    else if (b.st === 'crush') {
      const step = rage(b) ? 34 : 46;
      const c = since(b) % step;
      b.frame = c < step * 0.6 ? 1 : 2;
      if (c === 2 && since(b) < step * 4) { w.zone({ x: clamp(p.x - 60 + p.vx * 10, b.arena.x, b.arena.x + 840), y: b.arena.floor - 470, w: 120, h: 470, warn: rage(b) ? 28 : 38, life: 16, kind: 'crush' }); w.sfx('piston'); }
      if (since(b) > step * 5) go(b, 'idle');
    } else if (b.st === 'melt') {
      b.frame = 3;
      if (every(b, 20, 92, rage(b) ? 6 : 9)) w.bolt(b.x + b.face * 60, b.y - 110, b.face * (2 + w.rng() * 6.5), -5 - w.rng() * 4, { kind: 'fire', g: 0.25, r: 11, puddle: true });
      if (since(b) > 114) go(b, 'idle');
    } else {
      b.frame = 4;
      if (at(b, 2)) { w.zone({ x: b.arena.x, y: b.arena.floor - 34, w: 960, h: 34, warn: 62, life: 58, kind: 'volt' }); w.sfx('charge'); }
      if (rage(b) && every(b, 70, 130, 20)) fan(w, b.x, b.y - 150, p, 3, 0.3, 4.4, { kind: 'spark' });
      if (since(b) > 140) go(b, 'idle');
    }
    b.x = approach(b.x, b.arena.x + 760, 2);
  },

  // Blob: bounces around, shrinks as it loses health and gives birth to mutants.
  b8(w, b, p) {
    b.scale = 0.62 + 0.38 * (b.hp / b.maxHp);
    b.w = 150 * b.scale; b.h = 130 * b.scale;
    if (b.st === 'idle') {
      b.vx = 0; b.frame = 0; faceTo(b, p);
      const born = b.hp < b.maxHp * 0.35 ? 2 : b.hp < b.maxHp * 0.7 ? 1 : 0;
      if (b.n < born) { b.n++; w.spawn('mutant', b.x - 60, b.y, { summoned: true }); w.spawn('mutant', b.x + 60, b.y, { summoned: true }); w.sfx('splat'); }
      if (since(b) > (rage(b) ? 26 : 46)) pick(w, b, ['squash', 'vomit', 'burst', 'squash']);
    } else if (b.st === 'squash') {
      b.vx = 0; b.frame = 1; faceTo(b, p);
      if (since(b) > 22) { b.vx = clamp((p.x - b.x) / 48, -8, 8); b.vy = -13; go(b, 'air'); w.sfx('splat'); }
    } else if (b.st === 'air') {
      b.frame = 2;
      if (b.ground && since(b) > 5) {
        b.vx = 0; w.shake(9); w.sfx('splat');
        for (let i = 0; i < 7; i++) w.bolt(b.x, b.y - 24, (i - 3) * 1.5, -6 - w.rng() * 3, { kind: 'acid', g: 0.26, r: 9 });
        b.hops = (b.hops ?? 0) + 1;
        go(b, b.hops % (rage(b) ? 3 : 2) ? 'squash' : 'idle');
      }
    } else if (b.st === 'vomit') {
      b.vx = 0; b.frame = 3; if (since(b) < 20) faceTo(b, p);
      if (every(b, 20, 80, 4)) w.bolt(b.x + b.face * 60 * b.scale, b.y - 80 * b.scale, b.face * (3 + (since(b) - 20) / 11), -4 + w.rng(), { kind: 'acid', g: 0.17, r: 9 });
      if (since(b) > 100) go(b, 'idle');
    } else {
      b.vx = 0; b.frame = 4;
      if (every(b, 24, rage(b) ? 72 : 48, 24)) radial(w, b, b.y - 60, 12, 3.6, since(b) * 0.1, { kind: 'acid', r: 8 });
      if (since(b) > 90) go(b, 'idle');
    }
    fall(w, b);
  },

  // Queen: horizontal beams at three heights, rings and tentacle strikes in low gravity.
  b9(w, b, p) {
    faceTo(b, p);
    const tx = b.arena.x + 480 + Math.sin(b.t / 90) * 330;
    if (b.st !== 'beams') { b.x += (tx - b.x) * 0.02; b.y += (b.arena.floor - 150 + Math.sin(b.t / 34) * 40 - b.y) * 0.04; }
    if (b.st === 'idle') { b.frame = 0; if (since(b) > (rage(b) ? 26 : 50)) pick(w, b, ['ring', 'beams', 'tentacles', rage(b) ? 'brood' : 'ring']); }
    else if (b.st === 'ring') {
      b.frame = since(b) % 40 < 22 ? 1 : 2;
      if (since(b) % 40 === 24) radial(w, b, b.y - 80, rage(b) ? 16 : 12, 2.9, b.n++ * 0.13, { kind: 'spark' });
      if (since(b) > 118) go(b, 'idle');
    } else if (b.st === 'beams') {
      b.frame = 3;
      if (at(b, 2)) { const order = w.rng() < 0.5 ? [0, 2, 1] : [2, 0, 1]; order.forEach((k, i) => w.zone({ x: b.arena.x, y: b.arena.floor - 44 - k * 84, w: 960, h: 40, warn: 42 + i * 40, life: 24, kind: 'beam' })); w.sfx('charge'); }
      if (since(b) > 160) go(b, 'idle');
    } else if (b.st === 'tentacles') {
      b.frame = 4;
      if (every(b, 6, rage(b) ? 96 : 66, 15)) w.zone({ x: clamp(p.x - 28 + p.vx * 12, b.arena.x, b.arena.x + 900), y: b.arena.floor - 460, w: 56, h: 460, warn: 36, life: 16, kind: 'tentacle' });
      if (since(b) > 130) go(b, 'idle');
    } else { b.frame = 1; if (at(b, 20) && w.enemies.length < 3) { w.spawn('jelly', b.x - 130, b.y - 60, { summoned: true }); w.spawn('jelly', b.x + 130, b.y - 60, { summoned: true }); } if (since(b) > 44) go(b, 'idle'); }
  },

  // Emperor, phase 1: the war throne.
  b10a(w, b, p) {
    faceTo(b, p);
    b.guarded = b.st === 'barrier';
    if (b.st === 'idle') {
      b.frame = 0;
      b.x += (b.arena.x + 480 + Math.sin(b.t / 80) * 320 - b.x) * 0.025;
      b.y += (b.arena.floor - 130 + Math.sin(b.t / 30) * 16 - b.y) * 0.05;
      if (since(b) > 54) pick(w, b, ['cannons', 'slam', 'command', 'barrier']);
    } else if (b.st === 'command') { b.frame = 1; if (at(b, 24)) { w.spawn('drone', b.arena.x + 40, b.y - 160, { summoned: true }); w.spawn('drone', b.arena.x + 920, b.y - 160, { summoned: true }); } if (since(b) > 54) go(b, 'cannons'); }
    else if (b.st === 'cannons') {
      b.frame = 2;
      if (every(b, 16, 88, 12)) for (const s of [-1, 1]) fan(w, b.x + s * 80, b.y - 90, p, 2, 0.22, 4.8);
      if (since(b) > 108) go(b, 'idle');
    } else if (b.st === 'slam') {
      b.frame = 3;
      if (since(b) < 34) { b.y += (b.arena.floor - 230 - b.y) * 0.12; b.x += (p.x - b.x) * 0.09; }
      else if (b.y < b.arena.floor - 6) { b.y = Math.min(b.arena.floor - 4, b.y + 17); if (b.y >= b.arena.floor - 6) waves(w, b, 5.4); }
      if (since(b) > 80) go(b, 'idle');
    } else { b.frame = 4; if (every(b, 20, 80, 30)) radial(w, b, b.y - 90, 12, 3.2, since(b)); if (since(b) > 100) go(b, 'idle'); }
  },

  // Phase 2: a sword duel at full speed.
  b10b(w, b, p) {
    if (b.st === 'idle') { faceTo(b, p); b.vx = b.face * 1.8; b.frame = 0; if (since(b) > 32) pick(w, b, ['dash', 'slash', 'leap', 'stab']); }
    else if (b.st === 'dash') {
      b.frame = 1; if (since(b) < 20) { b.vx = 0; faceTo(b, p); } else b.vx = b.face * 12;
      if (at(b, 20)) w.sfx('dash');
      if (since(b) > 52) go(b, b.n++ % 2 ? 'idle' : 'slash');
    } else if (b.st === 'slash') {
      b.vx = 0; b.frame = since(b) % 34 < 16 ? 0 : 2; if (since(b) % 34 < 3) faceTo(b, p);
      if (since(b) % 34 === 17) { const low = (since(b) / 34) & 1; w.bolt(b.x + b.face * 60, b.arena.floor - (low ? 22 : 62), b.face * 8, 0, { kind: 'slash', r: 17 }); w.sfx('dash'); }
      if (since(b) > 102) go(b, 'idle');
    } else if (b.st === 'leap') {
      b.frame = 3;
      if (at(b, 14)) { b.vx = clamp((p.x - b.x) / 44, -11, 11); b.vy = -13.5; w.sfx('dash'); } else if (since(b) < 14) b.vx = 0;
      if (since(b) > 20 && b.ground) { b.vx = 0; go(b, 'stab'); }
    } else {
      b.vx = 0; b.frame = 4;
      if (at(b, 10)) { waves(w, b, 6.5); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) w.zone({ x: b.x + s * i * 95 - 22, y: b.arena.floor - 210, w: 44, h: 210, warn: 18 + i * 9, life: 12, kind: 'pillar' }); }
      if (since(b) > 74) go(b, 'idle');
    }
    fall(w, b);
  },

  // Phase 3: the core. Its armor only opens for some attacks.
  b10c(w, b, p) {
    faceTo(b, p);
    b.guarded = b.st === 'idle' || b.st === 'tentacles';
    if (b.st !== 'beam') { b.x += (b.arena.x + 480 + Math.sin(b.t / 100) * 300 - b.x) * 0.02; b.y += (b.arena.floor - 110 + Math.sin(b.t / 36) * 30 - b.y) * 0.04; }
    if (b.st === 'idle') { b.frame = 0; if (since(b) > 36) pick(w, b, ['beam', 'tentacles', 'core', 'spiral']); }
    else if (b.st === 'beam') {
      b.frame = since(b) < 56 ? 1 : 2;
      b.y += (b.arena.floor - 10 - b.y) * 0.05;
      if (at(b, 4)) { b.x = b.x; w.sfx('charge'); w.zone({ x: b.arena.x, y: b.arena.floor - 116, w: 960, h: 116, warn: 60, life: 50, kind: 'beam' }); }
      if (since(b) > 124) go(b, 'core');
    } else if (b.st === 'tentacles') {
      b.frame = 3;
      if (every(b, 4, 76, 12)) w.zone({ x: (since(b) % 24 < 12 ? p.x : b.arena.x + w.rng() * 900) - 26, y: b.arena.floor - 460, w: 52, h: 460, warn: 38, life: 14, kind: 'tentacle' });
      if (since(b) > 124) go(b, 'idle');
    } else if (b.st === 'spiral') {
      b.frame = 4;
      if (every(b, 14, 130, 7)) radial(w, b, b.y - 90, 4, 3.4, since(b) * 0.052);
      if (since(b) > 146) go(b, 'idle');
    } else {
      b.frame = 4;
      if (every(b, 24, 72, 24)) fan(w, b.x, b.y - 90, p, 7, 0.2, 4.4);
      if (since(b) > 118) go(b, 'idle');
    }
  },

  // Choripan: rolls and bounces off the walls, chimichurri rain and tongs.
  b11(w, b, p) {
    if (b.st === 'idle') { faceTo(b, p); b.vx = b.face * 1.6; b.frame = 0; if (since(b) > (rage(b) ? 28 : 50)) pick(w, b, ['roll', 'sauce', 'tongs']); }
    else if (b.st === 'roll') {
      b.frame = since(b) < 22 ? 1 : 4;
      if (since(b) < 22) { b.vx = 0; faceTo(b, p); b.bounces = 0; }
      else {
        b.vx = b.face * (rage(b) ? 9.5 : 7.8); b.roll = (b.roll ?? 0) + b.vx * 0.02;
        if ((b.face < 0 && b.x <= left(b) + 1) || (b.face > 0 && b.x >= right(b) - 1)) { b.face *= -1; b.bounces++; b.vy = -9.5; b.x += b.face * 4; w.shake(7); w.sfx('slam'); }
        if (b.bounces >= 3 && b.ground) { b.roll = 0; go(b, 'idle'); }
      }
    } else if (b.st === 'sauce') {
      b.vx = 0; b.frame = 3; faceTo(b, p);
      if (every(b, 16, 84, 7)) w.lob(b.x + b.face * 40, b.y - 120, p.x + (w.rng() - 0.5) * 320, b.arena.floor, 50, { kind: 'acid', r: 10 });
      if (since(b) > 106) go(b, 'idle');
    } else {
      b.vx = 0; b.frame = since(b) < 26 ? 1 : 2;
      if (at(b, 2)) faceTo(b, p);
      if (at(b, 26)) { waves(w, b, 6); fan(w, b.x + b.face * 60, b.y - 40, p, 5, 0.22, 5, { kind: 'fire' }); }
      if (since(b) > 58) go(b, 'idle');
    }
    fall(w, b);
  },
};

export function stepBoss(w, b) {
  b.t++;
  if (b.hurt > 0) b.hurt--;
  const p = w.nearest(b.x, b.y) ?? w.players[0];
  brains[b.id](w, b, p);
}

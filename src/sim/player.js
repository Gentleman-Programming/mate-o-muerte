import { HEROES, MAX_WEAPON_LEVEL, PICKUPS, TWO_SLOTS, WEAPONS } from './data.js';
import { approach, clamp, moveBody } from './physics.js';

export const BODY = { w: 28, stand: 66, prone: 28 };
const INVULNERABLE = 110;
const COYOTE = 7;
const JUMP_BUFFER = 7;
const DEATH_TIME = 110;
export const METER_MAX = 100;

export function makePlayer(hero, index, x, y) {
  const h = HEROES[hero];
  return {
    hero, index, x, y, w: BODY.w, h: BODY.stand, vx: 0, vy: 0, face: 1, hp: h.hp, lives: 0, score: 0,
    aim: { x: 1, y: 0 }, ground: null, spin: false, spinAngle: 0, jumps: 0, air: 0, buffer: 0,
    crouch: false, crouchT: 0, cool: 0, shootT: 0, inv: 90, hurtT: 0, dead: false, out: false, deadT: 0,
    slots: [{ kind: 'plasma', level: 1 }, null], slot: 0, meter: 40, fast: 0, shield: 0, grill: 0, turbo: 0, specialT: 0,
    runT: 0, safe: { x, y }, prev: {},
  };
}

export const weaponOf = p => p.slots[p.slot] ?? p.slots[0];

/** The part of the player that can be hurt: small while rolled up or lying down. */
export function hurtBox(p) {
  if (p.spin) return { x: p.x - 15, y: p.y - 52, w: 30, h: 32 };
  if (p.crouch) return { x: p.x - 22, y: p.y - 24, w: 44, h: 24 };
  return { x: p.x - 11, y: p.y - 62, w: 22, h: 60 };
}

/** Eight-way aim. In mid-air, spinning included, every direction is free. */
export function aimFrom(p, inp) {
  const ix = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const iy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (!p.ground) return ix || iy ? { x: ix, y: iy } : { x: p.face, y: 0 };
  if (iy < 0) return { x: ix || (inp.lock ? 0 : 0), y: -1 };
  if (iy > 0 && (ix || inp.lock)) return { x: ix || p.face, y: 1 };
  return { x: p.face, y: 0 };
}

export function muzzle(p) {
  const n = Math.hypot(p.aim.x, p.aim.y) || 1;
  const ax = p.aim.x / n, ay = p.aim.y / n;
  if (p.spin) return { x: p.x + ax * 26, y: p.y - 36 + ay * 26 };
  if (p.crouch) return { x: p.x + p.face * 42, y: p.y - (p.crouchT < 8 ? 34 : 15) };
  return { x: p.x + ax * 38, y: p.y - 48 + ay * 38 };
}

export function stepPlayer(w, p, inp) {
  if (p.out) return;
  const pressed = k => inp[k] && !p.prev[k];
  const hero = HEROES[p.hero];
  if (p.dead) {
    stepDeath(w, p);
    p.prev = { ...inp };
    return;
  }
  for (const k of ['inv', 'hurtT', 'fast', 'shield', 'grill', 'turbo', 'specialT', 'shootT', 'cool', 'buffer']) if (p[k] > 0) p[k]--;

  const ix = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (ix && p.hurtT < 8) p.face = ix;
  p.crouch = !!(p.ground && inp.down && !ix && !inp.lock);
  p.crouchT = p.crouch ? p.crouchT + 1 : 0;
  p.h = p.crouch ? BODY.prone : BODY.stand;

  const speed = hero.speed * (p.fast ? 1.35 : 1);
  const still = p.ground && (inp.lock || p.crouch);
  const target = p.hurtT > 8 ? p.vx : still ? 0 : ix * speed;
  const ice = p.ground?.ice;
  p.vx = approach(p.vx, target, p.ground ? (ice ? 0.11 : 0.95) : 0.55);
  p.runT = p.ground && ix && !still ? p.runT + Math.abs(p.vx) : 0;

  if (pressed('jump')) p.buffer = JUMP_BUFFER;
  p.air = p.ground ? 0 : p.air + 1;
  if (p.ground) { p.jumps = 0; p.dropFrom = null; }
  if (p.buffer) {
    if (p.crouch && p.ground?.oneway) {
      p.dropFrom = p.ground;
      p.ground = null;
      p.vy = 2;
      p.buffer = 0;
    } else if (p.ground || (p.air <= COYOTE && p.jumps === 0) || p.jumps < hero.jumps) {
      if (!p.ground && p.jumps === 0 && p.air > COYOTE) p.jumps = 1;
      if (p.jumps < hero.jumps) {
        p.vy = -hero.jump * (p.jumps ? 0.88 : 1) * w.jumpScale;
        p.jumps++;
        p.ground = null;
        p.spin = true;
        p.crouch = false;
        p.h = BODY.stand;
        p.buffer = 0;
        w.sfx('jump');
        w.puff(p.x, p.y, 4);
      }
    }
  }
  if (!inp.jump && p.vy < -4 * w.jumpScale && p.spin) p.vy += 0.55 * w.gravityScale; // short hop
  p.vy = Math.min(p.vy + w.gravity, 13);
  p.aim = aimFrom(p, inp);

  const falling = p.vy;
  if (p.ground?.belt) p.x += p.ground.belt;
  if (!p.ground || !p.ground.belt) p.x += w.wind;
  moveBody(w.solids, p);
  if (p.ground) {
    if (p.spin || falling > 6) { w.puff(p.x, p.y, 3); if (p.spin) w.sfx('land'); }
    p.spin = false;
    if (!p.ground.move && !p.ground.fall && Math.abs(p.x - (p.ground.x + p.ground.w / 2)) < p.ground.w / 2 - 20) p.safe = { x: p.x, y: p.y };
  }
  if (p.spin) p.spinAngle += 0.34 * p.face;
  p.x = clamp(p.x, w.minX + 18, w.maxX - 18);
  if (p.y > w.level.bottom + 90) fallInPit(w, p);

  if (pressed('swap') && p.slots[1]) { p.slot = (p.slot + 1) % TWO_SLOTS; w.sfx('swap'); }
  if (inp.shoot && p.cool <= 0) shoot(w, p, hero);
  if (pressed('special') && p.meter >= METER_MAX) useSpecial(w, p);
  p.prev = { ...inp };
}

function shoot(w, p, hero) {
  const slot = weaponOf(p);
  const def = WEAPONS[slot.kind];
  const m = muzzle(p);
  const angle = p.crouch ? (p.face > 0 ? 0 : Math.PI) : Math.atan2(p.aim.y, p.aim.x);
  const power = (hero.power ?? 1) * (1 + (slot.level - 1) * 0.22);
  const fire = (a, extra = {}) => w.shots.push({
    x: m.x, y: m.y, vx: Math.cos(a) * def.speed, vy: Math.sin(a) * def.speed, dmg: def.dmg * power, kind: slot.kind, life: def.life,
    pierce: def.pierce, splash: def.splash, home: def.home, r: slot.kind === 'flame' ? 12 : slot.kind === 'laser' ? 8 : 6, owner: p, hit: new Set(), t: 0, ...extra,
  });
  if (slot.kind === 'spread') {
    const n = 3 + slot.level * 2 - 2 * (slot.level === 1 ? 0 : 1) + (slot.level === 1 ? 0 : 0);
    const count = Math.min(n, 7);
    for (let i = 0; i < count; i++) fire(angle + (i - (count - 1) / 2) * 0.16);
  } else if (slot.kind === 'flame') fire(angle + (w.rng() - 0.5) * 0.22, { spin: w.rng() * 6 });
  else if (slot.kind === 'homing' && slot.level > 1) { fire(angle - 0.18); fire(angle + 0.18, { dmg: def.dmg * power * 0.6 }); }
  else fire(angle);
  p.cool = Math.max(2, Math.round(def.rate * hero.rate * (p.turbo ? 0.55 : 1)));
  p.shootT = 9;
  w.stats.shots++;
  w.sfx(slot.kind);
  if (slot.kind !== 'flame') w.fx.push({ kind: 'muzzle', x: m.x, y: m.y, a: angle, t: 0, life: 4 });
}

function useSpecial(w, p) {
  p.meter = 0;
  p.specialT = 40;
  p.inv = Math.max(p.inv, 50);
  w.shake(10);
  w.sfx('special');
  w.stats.specials++;
  w.flash = 10;
  switch (HEROES[p.hero].special) {
    case 'refactor':
      p.score += w.clearBolts() * 50;
      w.hitAll(10, p);
      break;
    case 'tango': w.slow = 300; break;
    case 'parrilla': p.grill = 330; break;
    case 'boleadoras':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        w.shots.push({ x: p.x, y: p.y - 40, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, dmg: 3, kind: 'homing', bola: true, life: 170, home: true, r: 10, owner: p, hit: new Set(), t: 0 });
      }
      break;
    case 'cebado': p.hp = HEROES[p.hero].hp; p.turbo = 360; break;
  }
}

export function hurtPlayer(w, p, fromX) {
  if (p.dead || p.out || p.inv > 0 || w.over) return false;
  if (p.grill > 0) return false;
  if (p.shield > 0) {
    p.shield = 0;
    p.inv = 60;
    w.sfx('shieldoff');
    return false;
  }
  if (w.god) return false;
  p.hp--;
  w.stats.hurts++;
  w.combo = 0;
  p.inv = INVULNERABLE;
  p.hurtT = 18;
  w.shake(6);
  w.sfx('hurt');
  if (!HEROES[p.hero].heavy) {
    p.vx = (Math.sign(p.x - fromX) || -p.face) * 3.2;
    p.vy = -4;
    p.ground = null;
  }
  if (p.hp <= 0) die(w, p);
  return true;
}

function die(w, p) {
  p.dead = true;
  p.deadT = 0;
  p.spin = false;
  p.crouch = false;
  p.h = BODY.stand;
  p.vy = -7;
  p.vx = -p.face * 3;
  p.ground = null;
  w.stats.deaths++;
  w.freeze = 8;
  w.shake(14);
  w.sfx('die');
  w.fx.push({ kind: 'burst', x: p.x, y: p.y - 36, t: 0, life: 24, size: 130 });
}

function fallInPit(w, p) {
  const hero = HEROES[p.hero];
  p.x = p.safe.x;
  p.y = p.safe.y - 4;
  p.vx = p.vy = 0;
  if (w.god) return;
  p.hp--;
  w.stats.hurts++;
  p.inv = INVULNERABLE;
  w.sfx('hurt');
  if (p.hp <= 0) { p.hp = 0; die(w, p); }
  else p.hurtT = hero.heavy ? 0 : 8;
}

function stepDeath(w, p) {
  p.deadT++;
  p.vx = approach(p.vx, 0, 0.06);
  p.vy = Math.min(p.vy + w.gravity, 13);
  moveBody(w.solids, p);
  if (p.deadT < DEATH_TIME) return;
  p.lives--;
  if (p.lives <= 0) {
    p.lives = 0;
    p.out = true;
    return;
  }
  const buddy = w.players.find(o => o !== p && !o.dead && !o.out);
  const at = buddy ? { x: buddy.x, y: buddy.y - 10 } : w.respawnPoint();
  // Losing a life costs the weapon in hand, never the spare one.
  p.slots[p.slot] = null;
  if (!p.slots[0]) { p.slots[0] = p.slots[1] ?? { kind: 'plasma', level: 1 }; p.slots[1] = null; }
  p.slot = 0;
  Object.assign(p, { dead: false, x: at.x, y: at.y, vx: 0, vy: 0, hp: HEROES[p.hero].hp, inv: 170, hurtT: 0, safe: { ...at }, ground: null, spin: false, fast: 0, meter: Math.max(p.meter, 50) });
  if (!buddy) w.snapCamera();
  w.sfx('respawn');
}

export function takePickup(w, p, kind) {
  const def = PICKUPS[kind];
  const hero = HEROES[p.hero];
  if (def.weapon) {
    const same = p.slots.findIndex(s => s?.kind === kind);
    if (same >= 0) { p.slot = same; p.slots[same].level = Math.min(MAX_WEAPON_LEVEL, p.slots[same].level + 1); }
    else {
      const free = p.slots[1] ? p.slot : p.slots[0].kind === 'plasma' ? 0 : 1;
      p.slots[free] = { kind, level: 1 };
      p.slot = free;
    }
    w.stats.weapons.add(kind);
  } else if (kind === 'speed') p.fast = 900;
  else if (kind === 'shield') p.shield = 1200;
  else if (kind === 'life') p.lives++;
  else if (kind === 'heart') p.hp = Math.min(hero.hp, p.hp + 2);
  else if (kind === 'star') p.score += 500;
  else if (kind === 'bomb') { w.hitAll(14, p); w.clearBolts(); w.flash = 14; w.shake(16); w.sfx('bigboom'); }
  else if (kind === 'gold') { p.score += 3000; w.stats.gold = true; }
  p.score += 100;
  w.sfx(kind === 'life' || kind === 'gold' ? 'oneup' : 'pickup');
  w.text(p.x, p.y - 84, def.name + (def.weapon && p.slots[p.slot].level > 1 ? ' +' + p.slots[p.slot].level : ''), kind === 'gold' ? '#ffd23f' : '#ffffff');
}

export function addMeter(p, amount) {
  p.meter = clamp(p.meter + amount * (HEROES[p.hero].meter ?? 1), 0, METER_MAX);
}

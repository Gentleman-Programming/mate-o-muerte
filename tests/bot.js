// A simple player that can finish the game: walks right, jumps what is ahead and shoots.
import { HEROES } from '../src/sim/data.js';
import { World } from '../src/sim/world.js';
import { floorBelow } from '../src/sim/physics.js';

/** Moving platforms are predicted a few frames ahead so that the bot jumps when it can land. */
function solidsIn(w, frames) {
  return w.solids.filter(s => !s.dead).map(s => {
    if (!s.move) return s;
    const a = ((w.time + frames + (s.move.phase ?? 0)) / s.move.period) * Math.PI * 2;
    return { ...s, from: s, x: s.x0 + Math.sin(a) * s.move.ax, y: s.y0 + Math.sin(a) * s.move.ay };
  });
}

function jumpLands(w, p, dir, speed) {
  let x = p.x, y = p.y, vx = Math.max(0, p.vx), vy = -HEROES[p.hero].jump * w.jumpScale;
  for (let f = 1; f < 120; f++) {
    vx = vx < speed ? Math.min(vx + 0.55, speed) : Math.max(vx - 0.55, speed);
    x += vx * dir;
    vy = Math.min(vy + w.gravity, 13);
    const before = y;
    y += vy;
    if (vy < 0) continue;
    for (const s of solidsIn(w, f)) if (before <= s.y + 3 && y >= s.y && x > s.x - 8 && x < s.x + s.w + 8) return { x, y: s.y, solid: s.from ?? s, frames: f };
    if (y > w.level.bottom) return null;
  }
  return null;
}

export function botInput(w, p) {
  const inp = { shoot: true };
  if (p.dead) return {};
  const fighting = w.phase === 'boss' || w.phase === 'intro' || w.phase === 'dying';
  const target = w.boss && !w.boss.hidden ? w.boss : w.enemies.filter(e => !e.hidden && (w.wave || Math.abs(e.x - p.x) < 420)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (fighting || w.wave) {
    if (target) {
      const dx = target.x - p.x, dy = target.y - target.h / 2 - (p.y - 46);
      if (Math.abs(dx) > 330 || (w.wave && Math.abs(dx) > 200)) inp[dx > 0 ? 'right' : 'left'] = true;
      else if (Math.abs(dx) > 20 && Math.sign(dx) !== p.face) inp[dx > 0 ? 'right' : 'left'] = true;
      if (dy < -Math.abs(dx) * 0.5) inp.up = true;
      if (dy < -90 && Math.abs(dx) > 90) inp[dx > 0 ? 'right' : 'left'] = true;
    }
    inp.jump = w.time % 90 < 20;
    // Come down from a platform when the target is under it.
    if (target && p.ground?.oneway && target.y > p.y + 40 && w.time % 60 < 12) return { shoot: true, down: true, jump: w.time % 60 > 5 };
    if (p.meter >= 100) inp.special = w.time % 2 === 0;
    return inp;
  }
  if (target && target.y - target.h / 2 < p.y - 130) inp.up = w.time % 60 < 25;
  inp.right = true;
  if (!p.ground) {
    // Steer to the predicted landing instead of overshooting it.
    inp.jump = p.vy < 0;
    if (p.plan) inp.right = p.vx <= p.plan.speed;
    return inp;
  }
  p.plan = null;
  const here = p.ground;
  const ahead = floorBelow(solidsIn(w, 10), p.x + 6 + Math.max(0, p.vx) * 2.5, p.y - 4);
  const pit = !ahead || ahead.y > w.level.bottom;
  const blocked = p.wall > 0 || w.solids.some(s => !s.oneway && !s.dead && s.x > p.x && s.x < p.x + 46 && s.y < p.y - 4 && s.y + s.h > p.y - 60);
  if (!pit && !blocked) { if (w.hazards.some(h => h.active && h.kind !== 'pool' && h.x > p.x && h.x < p.x + 60)) inp.jump = !p.prev.jump; return inp; }
  if (blocked) { inp.jump = !p.prev.jump || p.vy < 0; return inp; }
  // At a ledge: wait for a jump that lands further to the right.
  for (const speed of [HEROES[p.hero].speed, 3, 2, 1]) {
    const land = jumpLands(w, p, 1, speed);
    if (land && land.solid !== here && land.x > p.x + 20) { inp.jump = !p.prev.jump; p.plan = { speed }; return inp; }
  }
  inp.right = false;
  return inp;
}

export function playLevel(level, { hero = 'alan', maxFrames = 60 * 60 * 6, god = true, seed = 1, onFrame } = {}) {
  const w = new World({ level, heroes: [hero], seed });
  w.god = god;
  let far = 0, stuck = 0;
  for (let i = 0; i < maxFrames; i++) {
    const p = w.players[0];
    w.step([botInput(w, p)]);
    onFrame?.(w);
    w.events.length = 0;
    if (w.phase === 'clear') return { ok: true, w, frames: i };
    if (w.over) return { ok: false, w, frames: i, x: p.x, why: 'game over' };
    if (p.x > far + 5 || w.wave || w.boss) { far = Math.max(far, p.x); stuck = 0; } else if (++stuck > 1800) return { ok: false, w, frames: i, x: p.x, why: 'stuck' };
  }
  return { ok: false, w, frames: maxFrames, x: w.players[0].x, why: `timeout ${w.phase} hp ${w.boss?.hp}` };
}

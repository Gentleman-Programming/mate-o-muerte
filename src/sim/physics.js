// Bodies are anchored at their feet: x is the horizontal center, y the bottom edge.
// Solids are top-left rectangles; `oneway` ones only stop a body that falls on them.

export const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const approach = (v, to, by) => (v < to ? Math.min(v + by, to) : Math.max(v - by, to));

export function bodyHits(b, r) {
  return overlap(b.x - b.w / 2, b.y - b.h, b.w, b.h, r.x, r.y, r.w, r.h);
}

/** Moves a body by its velocity against the solids; sets ground, wall and ceil. */
export function moveBody(solids, b) {
  b.wall = 0;
  b.ceil = false;
  b.x += b.vx;
  if (b.vx) {
    for (const s of solids) {
      if (s.oneway || s.dead || !bodyHits(b, s)) continue;
      // Standing exactly on top is not a wall.
      if (b.y - s.y <= 1) continue;
      if (b.vx > 0) b.x = s.x - b.w / 2; else b.x = s.x + s.w + b.w / 2;
      b.wall = Math.sign(b.vx);
    }
  }
  const before = b.y;
  b.y += b.vy;
  b.ground = null;
  for (const s of solids) {
    if (s.dead) continue;
    if (s.oneway) {
      if (b.vy < 0 || b.dropFrom === s || before > s.y + 2 + Math.abs(s.dy ?? 0)) continue;
      if (b.y >= s.y && b.x + b.w / 2 > s.x && b.x - b.w / 2 < s.x + s.w) land(b, s);
    } else if (bodyHits(b, s)) {
      if (b.vy >= 0 && before <= s.y + 2 + Math.abs(s.dy ?? 0)) land(b, s);
      else if (b.vy < 0 && before - b.h >= s.y + s.h - 2) { b.y = s.y + s.h + b.h; b.vy = 0; b.ceil = true; }
    }
  }
  // Keep contact with the floor while standing still (vy is 0 on it).
  if (!b.ground && b.vy === 0) {
    for (const s of solids) {
      if (!s.dead && Math.abs(b.y - s.y) <= 1 && b.x + b.w / 2 > s.x && b.x - b.w / 2 < s.x + s.w && b.dropFrom !== s) b.ground = s;
    }
  }
}

function land(b, s) {
  b.y = s.y;
  b.vy = 0;
  b.ground = s;
}

export function solidAt(solids, x, y) {
  for (const s of solids) if (!s.oneway && !s.dead && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s;
  return null;
}

/** Highest surface under a point, or null over a pit. */
export function floorBelow(solids, x, y) {
  let best = null;
  for (const s of solids) if (!s.dead && x >= s.x && x <= s.x + s.w && s.y >= y - 2 && (!best || s.y < best.y)) best = s;
  return best;
}

/** Small deterministic generator, so that a run can be replayed by the tests. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

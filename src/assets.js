// Loads the atlas and, on demand, the pictures each screen or level needs.
const BASE = 'assets/';
let atlas = null;
const images = new Map();
const pending = new Map();
const whites = new Map();
const patterns = new Map();

export async function loadAtlas() {
  atlas = await (await fetch(`${BASE}atlas.json`)).json();
}

const entry = id => atlas.sheets[id] ?? atlas.layers[id] ?? atlas.images[id] ?? atlas.tiles[id];

export function need(ids) {
  return Promise.all(ids.map(id => {
    if (images.has(id)) return null;
    if (!pending.has(id)) {
      const img = new Image();
      img.src = BASE + entry(id).src;
      pending.set(id, img.decode().then(() => { images.set(id, img); pending.delete(id); }));
    }
    return pending.get(id);
  }));
}

/** Level art is big; forget the one of the level that was left behind. */
export function forget(prefix) {
  for (const id of [...images.keys()]) if (id.startsWith(prefix)) images.delete(id);
  for (const id of [...patterns.keys()]) if (id.startsWith(prefix)) patterns.delete(id);
}

export const image = id => images.get(id);
export const sheet = id => atlas.sheets[id];
export const tiles = id => atlas.tiles[id];

function whiteOf(id) {
  if (whites.has(id)) return whites.get(id);
  const img = images.get(id);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  whites.set(id, c);
  return c;
}

/** Draws one frame at its anchor. `flip` mirrors it, `white` draws the hit flash. */
export function drawFrame(ctx, id, n, x, y, { flip = false, scale = 1, sy = scale, rot = 0, white = false } = {}) {
  const img = images.get(id);
  const f = atlas.sheets[id]?.frames[n];
  if (!img || !f) return;
  const src = white ? whiteOf(id) : img;
  if (!flip && scale === 1 && sy === 1 && !rot) { ctx.drawImage(src, f.x, f.y, f.w, f.h, Math.round(x - f.ax), Math.round(y - f.ay), f.w, f.h); return; }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  ctx.scale(flip ? -scale : scale, sy);
  ctx.drawImage(src, f.x, f.y, f.w, f.h, -f.ax, -f.ay, f.w, f.h);
  ctx.restore();
}

/** Canvas holding one terrain cell, usable as a repeating pattern. */
export function tilePattern(ctx, place, cell) {
  const key = `${place}:${cell}`;
  if (!patterns.has(key)) {
    const r = atlas.tiles[place][cell];
    const c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    c.getContext('2d').drawImage(images.get(place), r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    patterns.set(key, { canvas: c, pattern: ctx.createPattern(c, 'repeat'), w: r.w, h: r.h });
  }
  return patterns.get(key);
}

/** Draws a whole frame as big as it fits, standing on the bottom of the box and centered. */
export function drawFit(ctx, id, n, x, y, w, h) {
  const img = images.get(id), f = atlas.sheets[id]?.frames[n];
  if (!img || !f) return;
  const k = Math.min(w / f.w, h / f.h, 1);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, Math.round(x + (w - f.w * k) / 2), Math.round(y + h - f.h * k), Math.round(f.w * k), Math.round(f.h * k));
}

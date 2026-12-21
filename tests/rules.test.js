import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/sim/world.js';
import { BOSSES, ENEMIES, HEROES, WEAPONS } from '../src/sim/data.js';
import { hurtPlayer, takePickup } from '../src/sim/player.js';
import { LEVEL_COUNT, levelInfo } from '../src/sim/levels.js';

const idle = {};
function ready(options) {
  const w = new World(options);
  w.level.spawns.length = 0;
  for (let i = 0; i < 40; i++) w.step([idle, idle]);
  for (const p of w.players) p.inv = 0;
  return w;
}
const run = (w, frames, ...inputs) => { for (let i = 0; i < frames; i++) w.step(inputs); };

test('the brief minimums are met', () => {
  assert.equal(LEVEL_COUNT, 10);
  assert.ok(Object.keys(HEROES).length >= 3);
  assert.ok(Object.keys(WEAPONS).length >= 5);
  assert.ok(Object.keys(ENEMIES).length >= 8);
  const bosses = levelInfo.map((_, i) => new World({ level: i }).level.boss);
  assert.equal(new Set(bosses).size, levelInfo.length);
  assert.ok(BOSSES[BOSSES.b10a.next].next, 'the last boss has three phases');
});

test('while spinning in the air all eight directions can be shot', () => {
  for (const [keys, x, y] of [
    [{ up: 1 }, 0, -1], [{ down: 1 }, 0, 1], [{ left: 1 }, -1, 0], [{ right: 1 }, 1, 0],
    [{ up: 1, right: 1 }, 1, -1], [{ up: 1, left: 1 }, -1, -1], [{ down: 1, right: 1 }, 1, 1], [{ down: 1, left: 1 }, -1, 1],
  ]) {
    const w = ready();
    run(w, 8, { jump: true });
    w.step([{ jump: true, shoot: true, ...keys }]);
    const shot = w.shots.at(-1);
    assert.equal(w.players[0].spin, true);
    assert.deepEqual([Math.round(shot.vx / 9), Math.round(shot.vy / 9)].map(Math.sign), [x, y]);
  }
});

test('lying down lets a high shot pass and a standing player is hit by it', () => {
  for (const [keys, hp] of [[{ down: true }, 3], [idle, 2]]) {
    const w = ready();
    const p = w.players[0];
    run(w, 5, keys);
    w.bolt(p.x + 100, p.y - 48, -5, 0);
    run(w, 40, keys);
    assert.equal(p.hp, hp);
  }
});

test('damage gives a window of invulnerability', () => {
  const w = ready(), p = w.players[0];
  assert.equal(hurtPlayer(w, p, 0), true);
  assert.equal(hurtPlayer(w, p, 0), false);
  assert.equal(p.hp, HEROES.alan.hp - 1);
});

test('three lives, a respawn at the checkpoint, then game over', () => {
  const w = ready(), p = w.players[0];
  w.checkpoint = { x: 500, y: 432 };
  const kill = () => { p.inv = 0; p.hp = 1; hurtPlayer(w, p, 0); run(w, 130, idle); };
  assert.equal(p.lives, 3);
  kill();
  assert.equal(p.lives, 2);
  assert.ok(Math.abs(p.x - 500) < 5);
  assert.equal(p.hp, HEROES.alan.hp);
  assert.equal(w.over, false);
  kill();
  kill();
  assert.equal(w.over, true);
});

test('weapons fill two slots, level up when repeated, and power-ups work', () => {
  const w = ready(), p = w.players[0];
  takePickup(w, p, 'laser');
  takePickup(w, p, 'flame');
  assert.deepEqual(p.slots.map(s => s.kind), ['laser', 'flame']);
  takePickup(w, p, 'laser');
  assert.deepEqual(p.slots[p.slot], { kind: 'laser', level: 2 });
  takePickup(w, p, 'life');
  assert.equal(p.lives, 4);
  takePickup(w, p, 'speed');
  assert.ok(p.fast > 0);
  takePickup(w, p, 'shield');
  assert.equal(hurtPlayer(w, p, 0), false);
  assert.equal(p.hp, HEROES.alan.hp);
});

test('the shield bearer blocks frontal bullets but not a laser', () => {
  for (const [kind, blocked] of [['plasma', true], ['laser', false]]) {
    const w = ready(), p = w.players[0];
    p.slots = [{ kind, level: 1 }, null];
    const e = w.spawn('shield', p.x + 200, p.y);
    for (let i = 0; i < 14 && e.hp === e.maxHp; i++) w.step([{ shoot: i === 0 }]);
    assert.equal(e.hp === e.maxHp, blocked);
  }
});

test('ice keeps the player sliding, belts carry, low gravity jumps higher', () => {
  const slide = level => { const w = ready({ level }), p = w.players[0]; run(w, 40, { right: true }); const x = p.x; run(w, 30, idle); return p.x - x; };
  assert.ok(slide(5) > slide(0) * 3);
  const top = level => { const w = ready({ level }), p = w.players[0]; const y = p.y; let best = y; for (let i = 0; i < 90; i++) { w.step([{ jump: true }]); best = Math.min(best, p.y); } return y - best; };
  assert.ok(top(8) > top(0) * 1.3);
  const w = ready({ level: 6 }), p = w.players[0];
  p.x = 700; p.y = 400;
  run(w, 20, idle);
  const x = p.x;
  run(w, 30, idle);
  assert.ok(p.x < x - 30);
});

test('co-op: one player out does not end the game', () => {
  const w = ready({ heroes: ['alan', 'malena'] });
  w.players[0].lives = 1;
  w.players[0].hp = 1;
  hurtPlayer(w, w.players[0], 0);
  run(w, 130, idle, idle);
  assert.equal(w.players[0].out, true);
  assert.equal(w.over, false);
});

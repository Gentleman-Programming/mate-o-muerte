import test from 'node:test';
import assert from 'node:assert/strict';
import { HEROES } from '../src/sim/data.js';
import { levelInfo } from '../src/sim/levels.js';
import { playLevel } from './bot.js';

// The bot cannot be hurt, but it moves and shoots with the real rules:
// every level must have a walkable route and every boss must be beatable.
for (const [i, level] of levelInfo.entries()) {
  for (const hero of Object.keys(HEROES)) {
    test(`level ${i + 1} (${level.name}) can be finished with ${hero}`, () => {
      const r = playLevel(i, { hero });
      assert.ok(r.ok, `${r.why} at x=${Math.round(r.x)} of ${r.w.level.width}`);
      assert.equal(r.w.boss.hp, 0);
    });
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { audio } from '../src/audio.js';
import { songs } from '../src/songs.js';

test('audio calls are safe without WebAudio, including a queued song', () => {
  assert.equal(globalThis.AudioContext, undefined);
  audio.play('title');
  audio.unlock();
  audio.unlock();
  audio.play('title');
  audio.play('boss');
  audio.sfx('plasma', -1);
  audio.sfx('unknown');
  audio.duck(true);
  audio.duck(false);
  audio.setMuted(true);
  audio.setMuted(false);
  audio.setMusicVolume(0.5);
  audio.setSfxVolume(0.75);
  audio.stop();
});

const ids = ['title', 'select', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8',
  'l9', 'l10', 'l11', 'boss', 'finalboss', 'clear', 'gameover', 'victory'];

for (const id of ids) {
  test(`${id}: complete bars, aligned channels and valid notes`, () => {
    const song = songs[id];
    assert.ok(song);
    assert.equal(song.loop, !['clear', 'gameover'].includes(id));
    const { channels, barSteps } = song;
    const length = channels.lead.length;
    assert.equal(length % barSteps, 0);
    if (song.loop) assert.ok(length >= 16 * barSteps);
    for (const name of ['lead', 'arp', 'bass', 'kick', 'snare', 'hat']) {
      const lane = channels[name];
      assert.equal(lane.length, length, name);
      assert.ok(lane.some(Boolean), name);
      for (const [step, note] of lane.entries()) {
        if (note === null) continue;
        if (['kick', 'snare', 'hat'].includes(name)) {
          assert.ok(note > 0 && note <= 1);
        } else {
          assert.ok(Number.isFinite(note.hz) && note.hz > 0, `${name} ${step}`);
          assert.ok(Number.isInteger(note.steps) && note.steps > 0 && step + note.steps <= length);
        }
      }
    }
  });
}

// One character per sixteenth. Degrees are relative to the current chord
// within the song's scale (8 = octave, a = tenth). '-' holds, '.' rests.
const scales = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};

// Bass, A/B accompaniment, kick, snare, hat. Uppercase hits are accents.
const grooves = {
  milonga: [
    '1--5--8-1--5--3-', '.35..58..35..85.', '1.358.539.538.35',
    'X..x..X.X..x..X.', '....X.......X...', 'X.x.X.xxX.x.X.xx',
  ],
  drive: [
    '1.181.581.181.53', '1.5.8.5.3.5.8.5.', '1535853595853535',
    'X...X.x.X...X.x.', '....X.......X...', 'x.X.x.X.x.X.x.Xx',
  ],
  chacarera: [
    '1--.5--.8-5.', '135853135985', '8.5.3.5.3.5.',
    'X.....X..x..', '....x...X...', 'X.xx.xX.xx.x',
  ],
  march: [
    '1-1.5-1.8-5.3.5.', '5..35..35..38.5.', '1.3.5.8.9.8.5.3.',
    'X...x...X.X...x.', '..xxX..x..xxX.xx', 'X.x.X.x.X.x.X.x.',
  ],
  gallop: [
    '1.111.551.118.53', '1.5.3.5.8.5.3.5.', '1..58..59..58.53',
    'X.xxX...X.xxX...', '....X.......X...', 'X.x.X.x.X.x.X.xx',
  ],
  machine: [
    '11.1..5.11.1.8.5', '.1.51..8.1.53..5', '8.58.38.5.38.53.',
    'XX.X..x.XX.X..x.', '....X..x....X...', 'X.xx.X.xX.xx.X.x',
  ],
  orbit: [
    '1---..5.8--.5-3.', '1358953585398535', '8.9.a.5.8.5.3.5.',
    'X.....x.X..x....', '....X.......X..x', 'x.X.xxX.x.X.xxX.',
  ],
  cumbia: [
    '1--..5-.5--..8-.', '..35..58..35..58', '..83..53..85..35',
    'X...x...X...x...', '....X..x....X..x', 'x.Xxx.Xxx.Xxx.Xx',
  ],
};

function notes(pattern, root, scale, tonic, size) {
  if (pattern.length !== size) throw Error(`Bad bar: ${pattern}`);
  const lane = Array(size).fill(null);
  for (let i = 0; i < size; i++) {
    if (pattern[i] === '.') continue;
    const degree = '123456789a'.indexOf(pattern[i]);
    if (degree < 0) throw Error(`Bad note in ${pattern}`);
    const index = root + degree;
    const midi = tonic + scale[(index + 7) % 7] + 12 * Math.floor(index / 7);
    const note = { hz: 440 * 2 ** ((midi - 69) / 12), steps: 1 };
    lane[i] = note;
    while (pattern[i + 1] === '-') {
      note.steps++;
      i++;
    }
  }
  return lane;
}

function score(bpm, tonic, mode, groove, voice, chords, tune, lift = 0) {
  const [bass, arpA, arpB, kick, snare, hat] = grooves[groove];
  const barSteps = bass.length;
  const progression = chords.replaceAll(' ', '');
  const loop = progression.length >= 16;
  const melody = tune.trim().split(/\s+/);
  const channels = { lead: [], arp: [], bass: [], kick: [], snare: [], hat: [] };
  for (let bar = 0; bar < progression.length; bar++) {
    const root = Number(progression[bar]) - 1;
    const offset = root > 3 ? root - 7 : root;
    const key = tonic + (bar >= 16 ? lift : 0);
    const bridge = bar % 16 >= 8;
    // Repeat the hook against a new harmony, answering with the other ending.
    let phrase = loop ? (bridge ? 4 : 0) + bar % 4 : bar;
    if (loop && bar % 8 === 7) phrase = bridge ? 3 : 7;
    const lead = melody[phrase];
    const arp = bridge !== (bar >= 16) ? arpB : arpA;
    channels.lead.push(...notes(lead, offset, scales[mode], key, barSteps));
    channels.arp.push(...notes(arp, offset, scales[mode], key - 12, barSteps));
    channels.bass.push(...notes(bass, offset, scales[mode], key - 24, barSteps));
    for (const [part, pattern] of Object.entries({ kick, snare, hat })) {
      let hits = pattern;
      if (part === 'snare' && bar % 4 === 3) {
        const fill = bar % 8 === 7 ? 'X.xxXxXX' : 'X.xx';
        hits = hits.slice(0, -fill.length) + fill;
      }
      channels[part].push(...Array.from(hits, hit => hit === '.' ? null : hit === 'X' ? 1 : 0.52));
    }
  }
  return { bpm, voice, channels, barSteps, loop };
}

export const songs = {
  title: score(144, 62, 'dorian', 'milonga', 'reed', '1147 1365 4731 2745 1147 1364 4731 2745', `
    1--.5-38---.7-5- 6-5.3--.2-3-5--- 3--5--8.9--8--5. 7-6-5--.3-2-1---
    8---9-a-9--.5-6- 8--.5-3-2---3-5- 3-5-8--.a-9-8-7- 5--3--2.1---..35`),
  select: score(138, 64, 'major', 'drive', 'thin', '1645 6245 3625 4615', `
    .35.8-5..35.9-8. 5---..3.2-3.5-6. .58.5-3.1--.3-2. 5-6.5-3.2---..35
    8-8..9a.8-5..35. 6--.5--.3.5.8--- 9-8.6-5.3-2.1-3. 5-3..21.3---....`),
  l1: score(150, 64, 'minor', 'milonga', 'reed', '1671 1645 3471 6475 1673 1645 3476 4275', `
    1--3--5.8---7-5- 6-5.3--.5--3--2. 3-2-1--.5.6.5-3- 8---..7-5--3--5.
    5--8--9.a---9-8- 7-5-6--.8--5--3. 2--3--5.6-5.3-2- 5--.3-2-1---..35`),
  l2: score(142, 61, 'minor', 'drive', 'square', '1176 1145 3617 6455', `
    ..5.8--7..5.8--9 8---5-3...2.3-5. 7--.5-3.5--.3-2. 1---..2.3--.5-7.
    8--.9-8.5---..35 6--5..3.2---3-5- .5.78--.9--.7-5- 3-2.1---..1.5-3.`),
  l3: score(156, 62, 'harmonic', 'chacarera', 'bell', '1151 6415 3614 2155', `
    8----.7-5.3. 2--3--5---.. ..3.5-8--7-- 5----.3-2-1-
    5--.8-9----. a-9-8---..5. 7--5--3--2-- 1-----..3.5.`),
  l4: score(148, 60, 'dorian', 'march', 'square', '1141 1745 4417 3545', `
    1.1.1--5..5.8--- 7-5.3-5.8---..5. 3.3.5--.6-5.3-2. 1---5---3-2.1---
    8-8.9-a.8--.5-3- 5--.6--.8.9.8-5. 3-5.6-8.9---7-5- 8---5-3.2--.1.1.`),
  l5: score(160, 64, 'phrygian', 'gallop', 'thin', '1217 1242 6271 4212', `
    1-21..5.6-5.3-21 2---3-2.1--.5-6. 5-65..3.2-1.2-3. 5---..21..5.3-2-
    8--.9-8.6-5.6-8. 9-8.5--.3--.5-6. 5-32..1.3-2.5-3. 2-1---..2.3.2-1-`),
  l6: score(148, 65, 'major', 'drive', 'bell', '1645 1364 6251 4625', `
    8--.5.3.9--.5.3. a---9-8.5--.3-5. 6--.5.3.2-3.5-6. 8---..9.8-5.3---
    3.5.8--.9.8.5--. 6-5.3--.2-3.5--- 8--9--a.9--8--5. 3-2.1---..3.5.8.`),
  l7: score(152, 60, 'phrygian', 'machine', 'square', '1121 1142 7212 4142', `
    1.11..2.1.11..5. 6--5..3.2.1...2. 5.55..3.5.55..8. 7-5.3-2.1---..1.
    8----.5.8--.9-8. 6.5...3.2.3...5. 3.35..6.5.32..1. 2--.1--.5.3.2.1.`),
  l8: score(134, 63, 'harmonic', 'machine', 'thin', '1711 6415 2471 2645', `
    7-8---..7.8.9--- 8-7.5---..6.5-3. 2---..3.2-1...7. 8-----..5.6.5-3-
    ..5.6---5---..3. 7-8.7-5.6--.5-3. 2--.3-5.6-5.7-8. 9-8.7---5---..7.`),
  l9: score(144, 60, 'major', 'orbit', 'bell', '1465 1325 6341 2465', `
    ..3.5---9-----8. 5-6.8---..9.a--- 9---..8.5-3.2--- 3---5---8---..5.
    a-----9.8--.5-3. 6--.8-5.3-----.. ..2.5-8.9--.8-6. 5----.3.2-1---..`),
  l10: score(158, 62, 'harmonic', 'march', 'reed', '1645 1365 4613 2455', `
    1---3-5.8-----7. 8--.5-3.2---3-5- 6-5.3--.5---..7. 8---9-8.7---5---
    5--.8--.a---9-8- 7-8.5--.3-2.1--- 3-5.6-7.8--.9-8. 7--5--3.2---..35`),
  l11: score(112, 62, 'major', 'cumbia', 'reed', '1515 4115 4625 4515', `
    ..35..8.8-9.8-5. ..35..6.5--.3-2. 3.5..38..5.3..2. 1---..3.5.6..58.
    ..8.9-a..9.8..5. 6--..58..5.3..5. ..35..6.5-3.2-3. 5.3..21...3.5-3.`),
  boss: score(176, 61, 'phrygian', 'gallop', 'square', '1127 1412 6271 4212 1127 1412 6274 7212', `
    1.15..6.5.13..2. 1.15..8.9-8.6-5. 3-21..3.5.65..3. 2--.1.2.3-5.6-5.
    8---9-8.5.68..9. a-9.8-5.3-5.6-8. 5.53..2.1.23..5. 6-5.3-2.1---..15`),
  finalboss: score(184, 60, 'harmonic', 'gallop', 'reed', '1651 4265 3614 2155 1651 4265 3614 2155', `
    1--.5-78---.5-3- 2.35..7.8-9.8-5. 6--.5-3.2.35..7. 8---7-5.3-5.7-8.
    a---9-8.7--.8-9. 8-5.6-5.3---5-7- 8.79..8.5.36..5. 7--5--3.2-1...15`, 2),
  clear: score(158, 65, 'major', 'milonga', 'square', '4511', `
    1.3.5.8.9---8-5- 3--5--8.a-9-8--- 5.8..5.8..5.8-9- 8-----------....`),
  gameover: score(98, 60, 'minor', 'orbit', 'thin', '651', `
    8---7--.5---3--- 5---3-2.1---..2. 1-----------....`),
  victory: score(148, 64, 'major', 'milonga', 'reed', '1451 6245 3641 4251', `
    1-3.5--.8--9--a. 9---8-5.3--5--8. 6-5.3-2.3-5.6--- 8-----..5.8.9-8.
    5--6--8.9-8.5-3. 2-3.5-6.8---9-8- a--.9-8.6-5.3-5. 8---5-3.1---..35`),
};

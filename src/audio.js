import { songs } from './songs.js';

let ctx, master, music, effects, echo, noise, vibrato;
let requested, track, timer;
let cursor = 0;
let nextTime = 0;
let ducked = false;
const EFFECTS_BOOST = 1.9; // shots and explosions have to cut through the band
const waves = {};
const lastShot = new Map();
const hidden = () => globalThis.document?.hidden;
const clamp = value => Math.max(0, Math.min(1, value));

function gain(output, level) {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(output);
  return node;
}

// Fourier coefficients of a rectangular pulse, omitting its DC component.
function pulse(duty) {
  const real = new Float32Array(65);
  const imag = new Float32Array(65);
  for (let i = 1; i < real.length; i++) {
    real[i] = 2 * Math.sin(Math.PI * duty * i) / (Math.PI * i);
  }
  return ctx.createPeriodicWave(real, imag);
}

/** Transparent up to 0.6 and then bends towards 0.95, so stacked explosions never clip. */
function limiter() {
  const KNEE = 0.6, TOP = 0.95, RANGE = 3;
  const curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i / 2048 - 1) * RANGE, a = Math.abs(x);
    return a <= KNEE ? x : Math.sign(x) * (KNEE + (TOP - KNEE) * Math.tanh((a - KNEE) / (TOP - KNEE)));
  });
  const shaper = ctx.createWaveShaper();
  shaper.curve = curve;
  // The curve covers -1..1 of its input, so the signal is scaled into it.
  const input = ctx.createGain();
  input.gain.value = 1 / RANGE;
  input.connect(shaper);
  return { input, output: shaper };
}

function setup() {
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -13;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.16;
  const { input, output } = limiter();
  compressor.connect(input);
  output.connect(ctx.destination);
  master = gain(compressor, audio.muted ? 0 : 0.85);
  music = gain(master, musicLevel());
  effects = gain(master, audio.sfxVolume * EFFECTS_BOOST);
  echo = ctx.createDelay();
  echo.delayTime.value = 0.175;
  echo.connect(gain(music, 0.13));
  waves.thin = pulse(0.125);
  waves.reed = pulse(0.25);
  waves.square = pulse(0.5);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.7;
  vibrato = ctx.createGain();
  vibrato.gain.value = 9;
  lfo.connect(vibrato);
  lfo.start();
  globalThis.document?.addEventListener('visibilitychange', () => {
    if (hidden()) fadeOut();
    else start();
  });
}

function musicLevel() {
  return audio.musicVolume * (ducked ? 0.27 : 1);
}

function smooth(node, level) {
  if (node) node.gain.setTargetAtTime(level, ctx.currentTime, 0.012);
}

function panTo(output, pan) {
  if (!pan || !ctx.createStereoPanner) return output;
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(output);
  return panner;
}

// A source always has a finite stop time. The shared LFO's outbound edge
// needs explicit removal, unlike the one-way source -> envelope -> bus path.
function sound(output, time, type, from, to, duration, level, sustain = false, punch = false) {
  const env = gain(output, 0);
  const end = time + duration;
  env.gain.setValueAtTime(0, time);
  env.gain.linearRampToValueAtTime(level, time + 0.004);
  if (sustain) env.gain.linearRampToValueAtTime(level * 0.72, end - 0.018);
  if (punch) {
    // Effects keep their body: a full 80 dB decay would leave only the click.
    env.gain.exponentialRampToValueAtTime(level * 0.09, end - 0.012);
    env.gain.linearRampToValueAtTime(0, end);
  } else env.gain.exponentialRampToValueAtTime(0.0001, end);
  let source, pitch;
  if (type === 'noise' || type === 'hiss') {
    source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type === 'hiss' ? 'highpass' : 'lowpass';
    source.connect(filter);
    filter.connect(env);
    pitch = filter.frequency;
    source.start(time, Math.random() * 0.3);
  } else {
    source = ctx.createOscillator();
    if (waves[type]) source.setPeriodicWave(waves[type]);
    else source.type = type;
    if (sustain && duration > 0.18) {
      vibrato.connect(source.detune);
      source.onended = () => vibrato.disconnect(source.detune);
    }
    source.connect(env);
    pitch = source.frequency;
    source.start(time);
  }
  pitch.setValueAtTime(from, time);
  if (from !== to) pitch.exponentialRampToValueAtTime(to, end);
  source.stop(end);
}

function step(song, i, time, tick) {
  const { lead, arp, bass, kick, snare, hat } = song.channels;
  const note = lead[i];
  if (note) {
    const { hz, steps } = note;
    const length = tick * steps * 0.96;
    if (song.voice === 'bell') {
      sound(track, time, 'sine', hz, hz, length + 0.32, 0.21);
      sound(track, time, 'sine', hz * 2.01, hz * 2.01, 0.19, 0.075);
    } else {
      sound(track, time, song.voice, hz, hz, length, 0.145, true);
      if (song.voice === 'reed') {
        sound(track, time, 'square', hz * 1.006, hz * 1.006, length, 0.062, true);
      }
    }
  }
  if (arp[i]) {
    const hz = arp[i].hz;
    const side = i % 4 < 2 ? -1 : 1;
    const output = panTo(track, side * (song.voice === 'bell' ? 0.68 : 0.3));
    sound(output, time, 'thin', hz, hz, tick * 1.65, 0.085);
  }
  if (bass[i]) {
    const { hz, steps } = bass[i];
    sound(track, time, 'triangle', hz, hz, tick * steps * 0.94, 0.31, true);
  }
  if (kick[i]) sound(track, time, 'sine', 155, 38, 0.19, 0.54 * kick[i]);
  if (snare[i]) {
    sound(track, time, 'noise', 8500, 1300, 0.16, 0.32 * snare[i]);
    sound(track, time, 'triangle', 238, 120, 0.1, 0.18 * snare[i]);
  }
  if (hat[i]) sound(track, time, 'hiss', 6700, 9300, i % 8 === 6 ? 0.12 : 0.055, 0.115 * hat[i]);
}

function schedule() {
  const song = songs[requested];
  const tick = 15 / song.bpm;
  const now = ctx.currentTime;
  // Don't fire a backlog of notes after a long frame or an OS suspension.
  if (nextTime < now) nextTime = now + 0.005;
  while (nextTime < now + 0.12) {
    step(song, cursor++, nextTime, tick);
    nextTime += tick;
    if (cursor === song.channels.lead.length) {
      cursor = 0;
      if (!song.loop) {
        clearInterval(timer);
        timer = undefined;
        requested = undefined;
        return;
      }
    }
  }
}

function fadeOut() {
  clearInterval(timer);
  timer = undefined;
  if (!track) return;
  const old = track;
  track = undefined;
  old.gain.cancelScheduledValues(ctx.currentTime);
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.022);
  setTimeout(() => old.disconnect(), 160);
}

function start() {
  if (!ctx || !requested || hidden() || timer !== undefined) return;
  track = gain(music, 0);
  track.connect(echo);
  nextTime = ctx.currentTime + 0.015;
  track.gain.setTargetAtTime(1, nextTime, 0.025);
  timer = setInterval(schedule, 25);
  schedule();
}

// Each layer: waveform, initial and final Hz (filter cutoff for noise),
// decay in seconds, peak gain, optional delay. Keep repeated shots short.
const sounds = {
  plasma: [['triangle', 930, 180, 0.105, 0.28]],
  spread: [['reed', 480, 120, 0.09, 0.13], ['noise', 4200, 640, 0.12, 0.23]],
  laser: [['thin', 1560, 310, 0.125, 0.14]],
  flame: [['noise', 2300, 440, 0.16, 0.28]],
  rocket: [['noise', 3600, 160, 0.32, 0.38], ['triangle', 220, 48, 0.2, 0.3]],
  homing: [['triangle', 430, 1190, 0.14, 0.22], ['hiss', 3500, 8000, 0.11, 0.09]],
  jump: [['reed', 235, 810, 0.2, 0.17]],
  land: [['noise', 1200, 130, 0.14, 0.33]],
  swap: [['square', 390, 790, 0.08, 0.14], ['square', 810, 440, 0.08, 0.12, 0.06]],
  hurt: [['square', 330, 75, 0.24, 0.23], ['noise', 3800, 350, 0.2, 0.31]],
  die: [['reed', 630, 54, 0.64, 0.22], ['noise', 4500, 110, 0.62, 0.43]],
  respawn: [['triangle', 160, 1360, 0.5, 0.31], ['thin', 330, 1660, 0.36, 0.14, 0.12]],
  pickup: [['square', 660, 660, 0.11, 0.14], ['square', 990, 990, 0.21, 0.14, 0.07]],
  oneup: [['reed', 523, 523, 0.16, 0.19], ['reed', 784, 784, 0.16, 0.19, 0.09], ['reed', 1319, 1319, 0.35, 0.16, 0.18]],
  special: [['thin', 240, 1850, 0.42, 0.23], ['noise', 6800, 160, 0.64, 0.48, 0.16]],
  shieldoff: [['sine', 1260, 110, 0.42, 0.24], ['hiss', 1900, 9100, 0.22, 0.13]],
  eshoot: [['triangle', 320, 650, 0.14, 0.2]],
  hit: [['noise', 2900, 540, 0.09, 0.24]],
  clank: [['square', 820, 720, 0.095, 0.12], ['sine', 1660, 1590, 0.17, 0.16]],
  kill: [['reed', 260, 64, 0.16, 0.17], ['noise', 2600, 200, 0.23, 0.34]],
  boom: [['sine', 164, 32, 0.37, 0.52], ['noise', 5200, 120, 0.48, 0.54]],
  bigboom: [['sine', 126, 28, 0.78, 0.64], ['noise', 6800, 90, 0.83, 0.65], ['noise', 1400, 80, 0.68, 0.44, 0.13]],
  crate: [['noise', 3100, 470, 0.19, 0.35], ['triangle', 184, 90, 0.1, 0.21, 0.04]],
  slam: [['triangle', 117, 34, 0.4, 0.58], ['noise', 1800, 110, 0.29, 0.46]],
  growl: [['reed', 94, 41, 0.52, 0.24], ['square', 87, 47, 0.53, 0.17]],
  roar: [['square', 176, 55, 0.78, 0.23], ['noise', 2400, 310, 0.87, 0.56]],
  horn: [['reed', 240, 207, 0.6, 0.21], ['reed', 360, 312, 0.6, 0.18]],
  ghost: [['sine', 540, 1080, 0.52, 0.25], ['sine', 1090, 435, 0.51, 0.15, 0.24]],
  mortar: [['sine', 1720, 176, 0.65, 0.18]],
  rumble: [['noise', 360, 80, 1.1, 0.65], ['sine', 70, 38, 0.95, 0.38]],
  throw: [['triangle', 216, 456, 0.14, 0.18]],
  wind: [['noise', 1600, 260, 0.96, 0.21]],
  piston: [['hiss', 1300, 5800, 0.27, 0.18], ['triangle', 182, 63, 0.15, 0.28, 0.12]],
  charge: [['thin', 120, 1470, 0.85, 0.2], ['triangle', 240, 1940, 0.68, 0.22, 0.14]],
  splat: [['noise', 1150, 250, 0.16, 0.44], ['sine', 270, 83, 0.21, 0.23]],
  dash: [['hiss', 1100, 8800, 0.23, 0.16]],
  beep: [['sine', 1150, 1150, 0.13, 0.23]],
  screech: [['thin', 1680, 570, 0.38, 0.14], ['noise', 7300, 1200, 0.23, 0.19]],
  warning: [['square', 560, 880, 0.28, 0.18], ['square', 560, 880, 0.28, 0.18, 0.26]],
  bossdie: [['noise', 6400, 150, 1.3, 0.68], ['reed', 310, 32, 1.18, 0.29], ['noise', 3600, 86, 1.28, 0.57, 0.32], ['sine', 124, 28, 1.1, 0.6, 0.36]],
  select: [['triangle', 740, 990, 0.09, 0.23]],
  confirm: [['reed', 494, 494, 0.14, 0.16], ['reed', 740, 740, 0.23, 0.18, 0.08]],
  back: [['triangle', 590, 290, 0.2, 0.26]],
  pause: [['square', 660, 660, 0.16, 0.13], ['square', 494, 494, 0.2, 0.14, 0.1]],
  checkpoint: [['triangle', 523, 523, 0.24, 0.3], ['triangle', 784, 784, 0.24, 0.28, 0.1], ['triangle', 1047, 1047, 0.38, 0.28, 0.2]],
  combo: [['sine', 880, 1320, 0.17, 0.21]],
  achievement: [['square', 587, 587, 0.2, 0.15], ['square', 740, 740, 0.2, 0.15, 0.09], ['square', 1175, 1175, 0.42, 0.15, 0.18]],
  konami: [['thin', 392, 784, 0.19, 0.19], ['thin', 494, 988, 0.19, 0.19, 0.13], ['reed', 784, 1568, 0.46, 0.2, 0.26]],
  text: [['triangle', 760, 550, 0.052, 0.12]],
};

export const audio = {
  muted: false,
  musicVolume: 0.65,
  sfxVolume: 0.8,
  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    if (!ctx) {
      ctx = new Context();
      setup();
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
    start();
  },
  play(id) {
    if (!Object.hasOwn(songs, id) || requested === id) return;
    fadeOut();
    requested = id;
    cursor = 0;
    start();
  },
  stop() {
    requested = undefined;
    fadeOut();
  },
  sfx(name, pan = 0) {
    if (!ctx || hidden() || audio.muted || !Object.hasOwn(sounds, name)) return;
    const now = ctx.currentTime;
    if (now - lastShot.get(name) < (name === 'flame' ? 0.07 : 0.04)) return;
    lastShot.set(name, now);
    const output = panTo(effects, pan);
    for (const [type, from, to, duration, level, delay = 0] of sounds[name]) {
      sound(output, now + delay, type, from, to, duration, level, false, true);
    }
  },
  duck(on) {
    ducked = on;
    smooth(music, musicLevel());
  },
  setMuted(value) {
    audio.muted = Boolean(value);
    smooth(master, audio.muted ? 0 : 0.85);
  },
  setMusicVolume(value) {
    audio.musicVolume = clamp(value);
    smooth(music, musicLevel());
  },
  setSfxVolume(value) {
    audio.sfxVolume = clamp(value);
    smooth(effects, audio.sfxVolume * EFFECTS_BOOST);
  },
};

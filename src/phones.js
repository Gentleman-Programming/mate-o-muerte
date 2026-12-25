// Phones as controllers: a Controller+ room with two seats (docs/celular.md).
// Nothing is downloaded and nothing connects until somebody opens the phones screen.
import { HEROES } from './sim/data.js';
import { input, phonePads, press } from './input.js';

const SDK = new URL('../vendor/controller-plus/src/relay-host.mjs', import.meta.url); // npm run celular
const GAME = { id: 'mate-o-muerte', name: 'MATE O MUERTE' };
const ROOM_FOR = 4; // two players, and the phones they scan again with
const DEAD_ZONE = 0.4;
const BACKLOG = 20; // samples; more than this means the page was asleep
const SETTLE = 20; // ticks before a phone can press a menu that opened over the game

/** What each button does while playing and what the phone calls it, together so they cannot disagree. */
const PLAY = {
  'face.south': ['jump', 'SALTO'], 'face.west': ['shoot', 'FUEGO'], 'face.north': ['special', 'ESPECIAL'], 'face.east': ['swap', 'ARMA'],
  'shoulder.left': ['lock', 'FIJAR'], 'shoulder.right': ['shoot', 'FUEGO'], 'menu.select': ['swap', 'ARMA'], 'menu.start': ['start', 'PAUSA'],
  'trigger.left': ['lock', 'FIJAR'], 'trigger.right': ['shoot', 'FUEGO'], // only on a complete pad
};
const MENU = { 'face.south': 'ok', 'face.east': 'back' };
const MOVES = ['left', 'right', 'up', 'down'];
/** These act once per press; the rest act for as long as they are held. */
const ONCE = ['jump', 'special', 'swap', 'start', 'ok', 'back'];
const IDLE = Object.freeze(Object.fromEntries([...MOVES, 'shoot', 'lock', ...ONCE].map(a => [a, false])));

const names = part => Object.fromEntries(Object.entries(PLAY).filter(([id]) => id.startsWith('face.') === part).map(([id, [, name]]) => [id, name]));
const FACES = names(true), CAPTIONS = { 'stick.left': 'MOVER', ...names(false) };

const REFUSED = {
  room_limit: 'HAY MUCHAS SALAS ABIERTAS EN ESTA RED. CERRÁ ALGUNA O ESPERÁ UNOS MINUTOS.',
  rate_limited: 'SE PIDIERON MUCHAS SALAS SEGUIDAS. ESPERÁ UNOS MINUTOS.',
};
const NO_ANSWER = 'CONTROLLER.PLUS NO RESPONDE. REVISÁ TU CONEXIÓN Y PROBÁ DE NUEVO.';

/**
 * state: off, opening, open, missing (the SDK is not installed), failed or ended.
 * by: the seat whose phone pressed OK in this tick, or -1.
 * events: { type: joined | back | lost | left | waiting | pause, seat, name } since they were last read.
 */
export const phones = { available: false, state: 'off', online: false, error: '', code: null, qr: null, by: -1, events: [] };

let sdk = null, room = null, attempt = 0;
let players = new Map();
/** Who plays P1 and P2. A phone that drops out keeps its seat until the room lets it go. */
const seats = [null, null];

export const seated = i => seats[i];
export const waiting = () => [...players.values()].filter(p => p.connected && !p.out && !seats.includes(p));

const installed = () => fetch(SDK, { method: 'HEAD', cache: 'no-store' }).then(r => r.ok, () => false);

/** The game offers phones where the SDK is installed, and on localhost, where it says how to install it. */
export async function findPhones() {
  phones.available = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || await installed();
}

async function loadSdk() {
  // Asked first: a browser may remember a failed import until the page reloads.
  if (!await installed()) throw new Error('Controller+ SDK not found. Run: npm run celular');
  return import(SDK.href);
}

/** Opens the room. Only ever called because somebody asked for it on screen. */
export async function openPhones(load = loadSdk) {
  if (phones.state === 'opening' || phones.state === 'open') return;
  const mine = ++attempt;
  Object.assign(phones, { state: 'opening', error: '' });
  let opened;
  try { sdk = await load(); } catch (error) {
    if (mine === attempt) { phones.state = 'missing'; console.info(error.message); }
    return;
  }
  try { opened = await sdk.createRoom({ game: GAME, maxPlayers: ROOM_FOR, localControllers: false }); } catch (error) {
    if (mine === attempt) Object.assign(phones, { state: 'failed', error: REFUSED[error.code] ?? NO_ANSWER });
    return;
  }
  if (mine !== attempt) { opened.close(); return; } // closed while it was opening
  room = opened;
  players = sdk.trackPlayers(room, {
    create: ({ app }) => ({ pad: new Pad(), here: true, shown: '', settle: 0, known: false, web: app?.platform === 'web' }),
    joined: p => { p.shown = ''; }, // a phone that comes back needs its controller again
  });
  room.on('input', e => players.get(e.playerId)?.pad.push(read(e.input), e.recovered));
  // The SDK reconnects by itself; it stops only when the room no longer exists.
  room.session.on('disconnected', () => { if (opened === room && room.session.finalError) end('ended'); });
  Object.assign(phones, { state: 'open', code: room.joinCode, qr: room.qrSVG });
}

/** Ends the room for everybody. */
export function closePhones() { attempt++; end('off'); }

function end(state) {
  if (state === 'ended') seats.forEach((p, i) => p?.here && tell('lost', i, p.name));
  const old = room;
  room = null;
  old?.close();
  players.close?.();
  players = new Map();
  seats.fill(null);
  phonePads.fill(null);
  Object.assign(phones, { state, online: false, code: null, qr: null });
}
globalThis.addEventListener?.('pagehide', closePhones);

/** Frees a seat on purpose. That phone has to scan again; one that was waiting can take its place. */
export function release(seat) {
  const p = seats[seat];
  if (!p) return;
  seats[seat] = null;
  p.out = true; // it stays on the list until the room confirms
  room.remove(p.id);
}

/** Moves the phone of P2 to a free P1, to play alone with it. */
export function phoneFirst() { if (!seats[0]) seats.reverse(); }

const tell = (type, seat, name) => phones.events.push({ type, seat, name });

/**
 * Runs once per tick. `view(seat)` says what that seat's phone shows on the current screen, and
 * `offer` lists the seats a new phone can take right now, the best one first.
 */
export function pollPhones(view, offer) {
  phonePads.fill(null);
  phones.by = -1;
  phones.online = !!players.online;
  if (phones.state !== 'open') return;
  for (const p of waiting()) {
    const seat = freeSeat(offer);
    if (seat < 0) {
      show(p, { title: 'ESPERÁ TU LUGAR', wait: 'TE LO DAN EN EL JUEGO: PAUSA > CELULARES' });
      if (!p.known) tell('waiting', -1, p.name);
      p.known = true;
      continue;
    }
    seats[seat] = p;
    p.known = p.here = true;
    p.pad.reset();
    if (seat === 1) input.padFirst = true;
    tell('joined', seat, p.name);
  }
  seats.forEach((p, i) => p && pollSeat(p, i, view));
}

function freeSeat(offer) {
  for (const i of offer) {
    if (!seats[i]) return i;
    if (!seats[i].connected) return -1; // kept for whoever lost it: only a person gives it away
  }
  return -1;
}

function pollSeat(p, i, view) {
  if (!players.has(p.id)) { seats[i] = null; tell('left', i, p.name); return; } // its time ran out
  if (p.here !== p.connected) { p.here = p.connected; p.pad.reset(); tell(p.here ? 'back' : 'lost', i, p.name); }
  if (!p.connected) return;
  const ask = view(i);
  if (show(p, ask, i)) { if (p.playing && !ask.hero) p.settle = SETTLE; p.playing = !!ask.hero; p.pad.spend(); }
  const before = p.pad.state, now = p.pad.step(), fresh = a => now[a] && !before[a];
  phonePads[i] = ask.hero ? now : IDLE;
  if (ask.hero) { if (fresh('start')) tell('pause', i, p.name); return; }
  if (p.settle > 0) { p.settle--; return; }
  if (ask.wait) return;
  for (const a of MOVES) if (fresh(a)) press(a);
  for (const a of ['ok', 'back']) if (ask[a] && fresh(a)) press(a);
  if (ask.ok && fresh('ok')) phones.by = i;
}

/** Sends a phone its controller when it has to change. */
function show(p, ask, seat = -1) {
  const key = JSON.stringify([seat, p.name, ask]);
  if (p.shown === key) return false;
  p.shown = key;
  room.view(p.id, viewFor(ask, seat, p.name, p.web));
  return true;
}

const ascii = s => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toUpperCase().trim();
/** "Player" is what the phone page calls somebody who skipped its question. */
export const called = name => !name || name === 'Player' ? 'JUGADOR' : name;

/** `web`: the phone uses the browser controller, the only one that promises to fit a word on a button. */
export function viewFor(ask, seat, name, web = true) {
  const who = `P${seat + 1}`, title = GAME.name;
  if (ask.wait) return { kind: 'waiting', title: ask.title ?? `VOS SOS ${who}`, text: ask.wait };
  if (!ask.hero) {
    const buttons = Object.entries(MENU).filter(([, a]) => ask[a]).map(([id, a]) => ({ id, label: ask[a] }));
    return { kind: 'gamepad', title, layout: 'compact', move: 'dpad', buttons, playerLabel: ascii(`${who} ${called(name)}`).slice(0, 16) };
  }
  const hero = HEROES[ask.hero], label = ascii(`${who} ${hero.name}`);
  return {
    // A controller too old to know `parts` shows the complete pad instead.
    kind: 'gamepad', title, parts: { left: 'stick', right: 'buttons-4', shoulders: 'lr' }, completeControls: true, faceLabels: FACES, playerLabel: label,
    captions: web ? CAPTIONS : { ...CAPTIONS, ...FACES },
    instruments: { lcd: [label, `ESP: ${ascii(hero.specialName)}`, 'FIJAR: APUNTA QUIETO'] },
  };
}

function read(sample) {
  const [x, y] = sdk.movement(sample), on = id => sample.buttons[sdk.BUTTONS.indexOf(id)] >= 0.5;
  const s = { ...IDLE, left: x < -DEAD_ZONE, right: x > DEAD_ZONE, up: y < -DEAD_ZONE, down: y > DEAD_ZONE };
  for (const [id, [act]] of Object.entries(PLAY)) s[act] ||= on(id);
  for (const [id, act] of Object.entries(MENU)) s[act] = on(id);
  return s;
}

/** One phone's buttons. A bad network delivers in bursts, and still every press and every release lasts a tick. */
export class Pad {
  constructor() { this.reset(); }
  reset() { this.queue = []; this.held = IDLE; this.state = IDLE; this.spent = new Set(); }
  /** `recovered`: the network came back and this was already held, so it is not a new press. */
  push(held, recovered = false) {
    if (this.queue.length >= BACKLOG) this.queue.length = 0;
    this.queue.push({ held, recovered });
  }
  /** What is down now has had its effect; it has to come up before it can press again. */
  spend() { for (const a of ONCE) if (this.held[a]) this.spent.add(a); }
  step() {
    const changed = new Set();
    while (this.queue.length) {
      const { held, recovered } = this.queue[0], flips = Object.keys(IDLE).filter(a => held[a] !== this.held[a]);
      if (flips.some(a => changed.has(a))) break;
      flips.forEach(a => changed.add(a));
      this.held = held;
      this.queue.shift();
      if (recovered) this.spend();
    }
    this.state = { ...this.held };
    for (const a of this.spent) if (this.held[a]) this.state[a] = false; else this.spent.delete(a);
    return this.state;
  }
}

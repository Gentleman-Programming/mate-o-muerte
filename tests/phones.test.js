import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { World } from '../src/sim/world.js';
import { HEROES } from '../src/sim/data.js';
import { printable } from '../src/font.js';

// Just enough of a page for the keyboard and the gamepads.
const heard = {}, gamepads = [];
globalThis.addEventListener = (type, fn) => { (heard[type] ??= []).push(fn); };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => gamepads }, configurable: true });
const { initInput, input, phonePads, pollPads, readPlayer, takePresses } = await import('../src/input.js');
const { Pad, closePhones, openPhones, phoneFirst, phones, pollPhones, release, seated, viewFor, waiting } = await import('../src/phones.js');
const element = { addEventListener() {} };
initInput({ querySelector: () => element, querySelectorAll: () => [] }, () => {});
const fire = (type, event) => heard[type].forEach(fn => fn(event));
const key = (type, code) => fire(type, { code, key: code, preventDefault() {} });
const gamepad = (...down) => ({ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) });

const BUTTONS = ['face.south', 'face.east', 'face.west', 'face.north', 'shoulder.left', 'shoulder.right', 'trigger.left', 'trigger.right', 'menu.select', 'menu.start'];
const sample = (held = [], x = 0, y = 0) => ({ axes: [x, y, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => (held.includes(BUTTONS[i]) ? 1 : 0)) });
const PLAYING = seat => ({ hero: ['alan', 'malena'][seat] }), CHOOSING = () => ({ ok: 'ELEGIR', back: 'VOLVER' });
const AWAY = [1], LOBBY = [1, 0]; // the seats on offer outside and inside the phones screen
const tick = (view = PLAYING, offer = AWAY) => { pollPhones(view, offer); return phones.events.splice(0).map(e => `${e.type} ${e.seat} ${e.name}`); };
const down = i => Object.entries(readPlayer(i)).filter(([, on]) => on).map(([a]) => a);

/** The part of the SDK that phones.js uses, without the SDK. */
function pretendSdk() {
  const on = {}, onSession = {}, list = new Map(), sent = {}, removed = [];
  const room = {
    joinCode: 'ABC234', qrSVG: '<svg viewBox="0 0 45 45"/>', closed: false, players: list, sent, removed,
    session: { finalError: false, on: (type, fn) => { onSession[type] = fn; } },
    on: (type, fn) => { on[type] = fn; },
    view: (id, view) => { sent[id] = view; }, remove: id => removed.push(id), close: () => { room.closed = true; },
    join(name, platform = 'web') { const p = { ...track.create({ app: { platform } }), id: `p${list.size + 1}`, name, connected: true }; list.set(p.id, p); track.joined(p); return p; },
    back: p => { p.connected = true; track.joined(p); },
    press: (p, ...args) => on.input({ playerId: p.id, input: sample(...args) }),
    end: () => { room.session.finalError = true; onSession.disconnected(); },
  };
  let track;
  return { room, BUTTONS, movement: s => s.axes, createRoom: async () => room, trackPlayers: (_, options) => { track = options; return Object.assign(list, { online: true, close() {} }); } };
}
async function openRoom() { const sdk = pretendSdk(); await openPhones(async () => sdk); return sdk.room; }

afterEach(() => {
  closePhones();
  fire('blur');
  phones.events.length = gamepads.length = 0;
  pollPads();
  Object.assign(input, { coop: false, padFirst: false });
  takePresses();
});

test('a tap that arrives whole between two ticks is still a press, and two are two', () => {
  const pad = new Pad(), up = { ...pad.state }, jump = { ...up, jump: true };
  for (const s of [jump, up, jump, up]) pad.push(s);
  assert.deepEqual([1, 2, 3, 4, 5].map(() => pad.step().jump), [true, false, true, false, false]);
});

test('buttons held while the network came back hold, but do not press again', () => {
  const pad = new Pad(), up = { ...pad.state }, both = { ...up, shoot: true, jump: true };
  pad.push(both, true);
  assert.deepEqual([pad.step().shoot, pad.step().jump], [true, false]);
  pad.push({ ...up, shoot: true }); pad.step();
  pad.push(both);
  assert.equal(pad.step().jump, true);
});

test('a page that was asleep does not replay what it missed', () => {
  const pad = new Pad(), up = { ...pad.state };
  for (let i = 0; i < 200; i++) pad.push({ ...up, jump: i % 2 === 0 });
  let presses = 0;
  for (let i = 0; i < 60; i++) if (pad.step().jump) presses++;
  assert.ok(presses <= 10, `${presses} presses`);
  assert.equal(pad.state.jump, false);
});

test('without phones a lone pad is P2 as always; with a phone on P2 it is P1', async () => {
  input.coop = true;
  gamepads.push(gamepad(0));
  pollPads();
  assert.deepEqual([down(0), down(1)], [[], ['jump']]);
  (await openRoom()).join('ANA');
  tick();
  assert.deepEqual([down(0), down(1)], [['jump'], []]);
});

test('every action can be held at once, next to the keyboard of the other player', async () => {
  input.coop = true;
  const room = await openRoom(), ana = room.join('ANA');
  assert.deepEqual(tick(), ['joined 1 ANA']);
  room.press(ana, ['shoulder.left', 'shoulder.right', 'face.south', 'face.north', 'face.east'], 0.8, -0.8);
  key('keydown', 'KeyA'); key('keydown', 'KeyK');
  tick();
  assert.deepEqual(down(1).sort(), ['jump', 'lock', 'right', 'shoot', 'special', 'swap', 'up']);
  assert.deepEqual(down(0), ['left']);
  room.press(ana);
  tick();
  assert.deepEqual(down(1), ['shoot'], 'P2 can still use the keyboard');
});

test('the second phone is P1 only while the phones screen is open', async () => {
  const room = await openRoom();
  room.join('ANA'); room.join('BETO');
  assert.deepEqual(tick(), ['joined 1 ANA', 'waiting -1 BETO']);
  assert.equal(room.sent.p2.kind, 'waiting');
  assert.deepEqual(tick(), [], 'it is announced once');
  assert.deepEqual(tick(CHOOSING, LOBBY), ['joined 0 BETO']);
  assert.deepEqual([seated(0).name, seated(1).name], ['BETO', 'ANA']);
});

test('a phone that drops out lets go at once, and its seat is only given away on purpose', async () => {
  input.coop = true;
  const room = await openRoom(), ana = room.join('ANA');
  tick();
  room.press(ana, ['shoulder.right'], 1);
  tick();
  assert.deepEqual(down(1), ['right', 'shoot']);
  ana.connected = false;
  assert.deepEqual(tick(), ['lost 1 ANA']);
  assert.deepEqual([down(1), phonePads[1]], [[], null]);
  const again = room.join('ANA');
  assert.deepEqual(tick(CHOOSING, LOBBY), ['waiting -1 ANA'], 'the same name is not the same phone');
  assert.equal(seated(1), ana);
  delete room.sent.p1;
  room.back(ana);
  assert.deepEqual(tick(), ['back 1 ANA']);
  assert.equal(room.sent.p1.playerLabel, 'P2 MALENA', 'and gets its controller again');
  ana.connected = false; tick();
  release(1);
  assert.deepEqual(room.removed, ['p1']);
  assert.deepEqual(tick(CHOOSING, LOBBY), ['joined 1 ANA']);
  assert.equal(seated(1), again);
});

test('somebody who was taken out does not sit down again before the room confirms it', async () => {
  const room = await openRoom();
  room.join('ANA'); tick();
  release(1);
  assert.deepEqual([tick(CHOOSING, LOBBY), seated(1), waiting().length], [[], null, 0]);
});

test('a seat is free again when its time runs out', async () => {
  const room = await openRoom(), ana = room.join('ANA');
  tick();
  ana.connected = false; tick();
  room.players.delete(ana.id);
  assert.deepEqual([tick(), seated(1)], [['left 1 ANA'], null]);
});

test('in menus only the words on the phone act, and not in the instant they appear over the game', async () => {
  const room = await openRoom(), ana = room.join('ANA'), only = () => ({ ok: 'SEGUIR' });
  const tap = (view, ...ids) => { room.press(ana, ids); tick(view); room.press(ana); tick(view); return [...takePresses()]; };
  tick();
  assert.deepEqual(tap(PLAYING, 'face.south', 'face.east'), [], 'the game reads these itself');
  room.press(ana, ['menu.start']);
  assert.deepEqual(tick(), ['pause 1 ANA']);
  assert.deepEqual(tap(CHOOSING, 'face.south'), [], 'too soon to have been meant for the menu');
  for (let i = 0; i < 20; i++) tick(CHOOSING);
  assert.deepEqual(tap(CHOOSING, 'face.south'), ['ok']);
  assert.deepEqual(tap(CHOOSING, 'face.east'), ['back']);
  assert.deepEqual(tap(only, 'face.east'), []);
  assert.deepEqual(tap(() => ({ wait: 'AHORA ELIGE P1' }), 'face.south'), []);
  room.press(ana, [], 0, 1); tick(CHOOSING);
  assert.deepEqual([...takePresses()], ['down']);
});

test('the only phone can move to P1 to play alone', async () => {
  const room = await openRoom(), ana = room.join('ANA');
  tick(CHOOSING);
  room.press(ana, ['face.south']); tick(CHOOSING);
  assert.equal(phones.by, 1, 'the game knows whose phone chose');
  room.press(ana); tick(CHOOSING);
  assert.equal(phones.by, -1);
  phoneFirst();
  room.press(ana, ['face.south']); tick();
  assert.deepEqual([seated(1), down(0)], [null, ['jump']]);
});

test('when the room ends, everybody lets go and the keyboard stays', async () => {
  const room = await openRoom();
  room.join('ANA'); tick();
  room.end();
  assert.deepEqual([phones.state, seated(1), room.closed, phones.events[0].type], ['ended', null, true, 'lost']);
});

test('opening: missing, refused, called off, and right the next time', async () => {
  const refuse = code => async () => ({ createRoom: async () => { throw Object.assign(new Error('no'), { code }); } });
  await openPhones(async () => { throw new Error('(expected) not installed'); });
  assert.equal(phones.state, 'missing');
  await openPhones(refuse('rate_limited'));
  assert.equal(phones.state, 'failed');
  assert.match(phones.error, /ESPERÁ/);
  await openPhones(refuse(undefined));
  assert.match(phones.error, /CONEXIÓN/);
  const late = pretendSdk(), opening = openPhones(async () => late);
  assert.equal(phones.state, 'opening');
  closePhones();
  await opening;
  assert.deepEqual([phones.state, late.room.closed], ['off', true]);
  await openRoom();
  assert.deepEqual([phones.state, phones.code], ['open', 'ABC234']);
  fire('pagehide');
  assert.equal(phones.state, 'off', 'closing the page ends the room');
});

test('what a phone shows fits its screen, for every hero', () => {
  for (const hero of Object.keys(HEROES)) {
    const view = viewFor({ hero }, 1, 'ANA');
    for (const line of view.instruments.lcd) assert.match(line, /^[\x20-\x7e]{1,20}$/);
    for (const name of Object.values(view.faceLabels)) assert.match(name, /^[A-Z]{1,8}$/);
    assert.equal(Object.keys(view.faceLabels).length, 4);
  }
  const words = web => Object.keys(viewFor({ hero: 'alan' }, 0, 'ANA', web).captions).filter(id => id.startsWith('face.')).length;
  assert.deepEqual([words(true), words(false)], [0, 4], 'the apps also get the words beside the buttons');
  assert.equal(viewFor({ ok: 'ELEGIR' }, 1, 'Player').playerLabel, 'P2 JUGADOR', 'the phone page sends "Player" when nobody typed a name');
  const menu = viewFor({ ok: 'ELEGIR' }, 0, 'Begoña del Ñandubay');
  assert.deepEqual([menu.playerLabel, menu.buttons], ['P1 BEGONA DEL NA', [{ id: 'face.south', label: 'ELEGIR' }]]);
  assert.equal(printable(' Begoña Çelik 🧉 <3'), 'BEGOÑA CELIK  <3');
});

// --- With the real SDK (npm run celular) ----------------------------------------
const SDK = new URL('../vendor/controller-plus/', import.meta.url);
const skip = existsSync(SDK) ? false : 'the SDK is not installed: npm run celular';

test('the installed SDK is exactly the one in celular.sha256', { skip }, () => {
  const list = readFileSync(new URL('../tools/celular.sha256', import.meta.url), 'utf8').trim().split('\n').map(l => l.split('  '));
  const files = readdirSync(SDK, { recursive: true, withFileTypes: true }).filter(f => f.isFile());
  assert.equal(files.length, list.length);
  for (const [hash, path] of list) assert.equal(createHash('sha256').update(readFileSync(new URL(path, SDK))).digest('hex'), hash, path);
});

/** The wire between both real ends of the SDK: what the relay does (docs/protocol.md there), in memory. */
function pocketRelay(encodeRelayed) {
  const guests = new Map(), say = (ws, frame) => ws?.hear(JSON.stringify({ v: 1, ...frame }));
  let host;
  const roster = () => say(host, { type: 'state', room: { id: 'ROOM1', players: [...guests.values()].map(g => ({ id: g.id, name: g.name, link: g.link, connected: !!g.ws })) } });
  const hello = (ws, { role, name, resume }) => {
    if (role === 'host') { host = ws; say(ws, { type: 'welcome', role, wire: 1 }); return roster(); }
    const guest = guests.get(resume) ?? { id: `p${guests.size + 1}`, link: 0 };
    guests.set(guest.id, Object.assign(guest, { ws, name, link: guest.link + 1 }));
    ws.guest = guest;
    say(ws, { type: 'welcome', role, playerId: guest.id, resume: guest.id, wire: 1 });
    roster();
  };
  return class Wire extends EventTarget {
    static stalled = false; // buttons get lost on the way, and nobody is told
    readyState = 0;
    bufferedAmount = 0;
    constructor() { super(); setImmediate(() => { this.readyState = 1; this.dispatchEvent(new Event('open')); }); }
    hear(data) { setImmediate(() => this.readyState === 1 && this.dispatchEvent(Object.assign(new Event('message'), { data }))); }
    send(data) {
      if (typeof data !== 'string') { if (this.guest && !Wire.stalled) host.hear(encodeRelayed(this.guest.id, new Uint8Array(data)).slice().buffer); return; }
      const frame = JSON.parse(data);
      if (frame.type === 'hello') hello(this, frame);
      else if (frame.type === 'ping') say(this, { type: 'pong', at: frame.at });
      else if (frame.command === 'view') say([...guests.values()].find(g => g.id === frame.payload.playerId)?.ws, { type: 'view', view: frame.payload.view });
    }
    close(code = 1000, reason = '') {
      if (this.readyState === 3) return;
      this.readyState = 3;
      if (this.guest?.ws === this) { this.guest.ws = null; roster(); }
      setImmediate(() => this.dispatchEvent(Object.assign(new Event('close'), { code, reason })));
    }
  };
}

/** A co-op run whose P2 is a phone: the game's own code, the real SDK at both ends, and that wire. */
async function realPhone(t) {
  const [host, { Session }, { encodeRelayed }] = await Promise.all(['relay-host', 'client', 'wire'].map(f => import(new URL(`src/${f}.mjs`, SDK).href)));
  const Wire = pocketRelay(encodeRelayed), endpoint = 'ws://relay.invalid/relay/ws';
  t.mock.method(globalThis, 'fetch', async (url, { method = 'GET' } = {}) => Response.json(method === 'POST'
    ? { room: 'ROOM1', endpoint, hostToken: 'host', joinURL: 'https://controller.plus/', joinCode: 'ABC234', qrSVG: '<svg viewBox="0 0 45 45"/>' }
    : { ok: true, v: 1, relays: [{ id: 'test', region: 'eu', name: 'Test', origin: 'https://controller.plus' }], default: 'test' }));
  await openPhones(async () => ({ ...host, createRoom: options => host.createRoom({ ...options, WebSocketImpl: Wire, peer: false }) }));
  assert.equal(phones.state, 'open', phones.error);

  input.coop = true;
  const world = new World({ level: 0, heroes: ['alan', 'malena'] });
  world.level.spawns.length = 0;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { tick(); world.step([readPlayer(0), readPlayer(1)]); } };
  /** Lets the game run until something is true. */
  const until = async (done, what) => { for (let i = 0; !done(); i++) { assert.ok(i < 600, what); await new Promise(r => setTimeout(r, 5)); step(); } };
  step(40); // both heroes land
  const phone = new Session({ endpoint, room: 'ROOM1', token: 'join', name: 'ANA', WebSocketImpl: Wire, peer: false });
  phone.on('view', f => { phone.view = f.view; });
  t.after(() => phone.close());
  await phone.connect();
  await until(() => phone.view, 'the phone gets its controller');
  return { phone, Wire, world, step, until, hold: async (what, ...args) => { phone.input(sample(...args)); await until(() => down(1).includes(what), `${what} arrives`); } };
}

test('a real phone plays P2, drops out and comes back to the same hero and score', { skip }, async t => {
  const { phone, world, step, until, hold } = await realPhone(t), [alan, malena] = world.players;
  assert.deepEqual([phone.view.playerLabel, phone.view.faceLabels['face.south'], phone.view.captions['shoulder.left']], ['P2 MALENA', 'SALTO', 'FIJAR']);

  const from = [alan.x, malena.x], ground = malena.y;
  await hold('jump', ['shoulder.right', 'face.south'], 1);
  step(12);
  assert.ok(malena.x > from[1] + 20 && malena.y < ground - 40 && world.shots.length > 0, 'runs, jumps and shoots at once');
  assert.equal(alan.x, from[0], 'P1 did not move');
  step(80);
  await hold('lock', ['shoulder.left'], 1);
  step(20);
  const still = malena.x;
  step(20);
  assert.equal(malena.x, still, 'aims without walking');

  Object.assign(malena, { score: 1234, lives: 2 });
  await hold('shoot', ['shoulder.right'], 1);
  phone.reconnect = false;
  phone.socket.close(1006);
  await until(() => !seated(1).connected, 'the game notices');
  assert.deepEqual(down(1), []);
  const x = malena.x;
  step(30);
  assert.ok(Math.abs(malena.x - x) < 12, 'nobody keeps running');

  await phone.connect();
  await until(() => seated(1).connected, 'it comes back');
  await hold('right', [], 1);
  assert.deepEqual([seated(0), seated(1).id, malena.score, malena.lives, world.players.length], [null, 'p1', 1234, 2, 2]);
});

test('when the network stalls the hero lets go, and what was held comes back without a new press', { skip }, async t => {
  const { Wire, until, hold } = await realPhone(t);
  await hold('jump', ['shoulder.right', 'face.south'], 1);
  Wire.stalled = true;
  await until(() => !down(1).length, 'the SDK lets go');
  assert.equal(seated(1).connected, true, 'it never disconnected');
  Wire.stalled = false;
  await until(() => down(1).length, 'the buttons come back');
  assert.deepEqual(down(1), ['right', 'shoot']);
});

// Keyboard, gamepads and touch, merged into one state per player plus menu presses.
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'special', 'swap', 'lock'];

const SOLO = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  jump: ['KeyZ', 'KeyK', 'Space'], shoot: ['KeyX', 'KeyJ'], special: ['KeyC', 'KeyL'], swap: ['KeyV', 'KeyI'], lock: ['ShiftLeft', 'ShiftRight', 'KeyU'],
};
const COOP = [
  { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], shoot: ['KeyF'], jump: ['KeyG'], special: ['KeyH'], swap: ['KeyR'], lock: ['KeyT'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], shoot: ['KeyK'], jump: ['KeyL'], special: ['KeyO'], swap: ['KeyI'], lock: ['KeyU'] },
];
const MENU = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  ok: ['Enter', 'Space', 'KeyZ', 'KeyX', 'KeyJ', 'KeyK', 'KeyF', 'KeyG'], back: ['Escape', 'Backspace'], pause: ['Escape', 'Enter', 'KeyP'], mute: ['KeyM'],
};
const KONAMI = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'];
const DEAD_ZONE = 0.4;

const keys = new Set();
const presses = new Set();
const touch = Object.fromEntries(ACTIONS.map(a => [a, false]));
let secret = [];
let padBefore = [];
/** padFirst: a lone pad belongs to P1 in co-op, because P2 has a phone. */
export const input = { coop: false, device: 'keyboard', konami: false, padCount: 0, padFirst: false };
/** What each player's phone holds down, filled in by phones.js; null without a phone. */
export const phonePads = [null, null];

const held = list => list.some(k => keys.has(k));

function feedSecret(step) {
  secret = [...secret, step].slice(-KONAMI.length);
  if (secret.join() === KONAMI.join()) input.konami = true;
}

export function press(name) { presses.add(name); }

/** Menu presses since the last frame; reading them clears them. */
export function takePresses() {
  const p = new Set(presses);
  presses.clear();
  return p;
}

const pads = () => [...(navigator.getGamepads?.() ?? [])].filter(p => p?.connected);

function readPad(p) {
  const b = i => !!p.buttons[i]?.pressed;
  const [x = 0, y = 0] = p.axes;
  return {
    left: b(14) || x < -DEAD_ZONE, right: b(15) || x > DEAD_ZONE, up: b(12) || y < -DEAD_ZONE, down: b(13) || y > DEAD_ZONE,
    jump: b(0), shoot: b(2) || b(7), special: b(3), swap: b(1) || b(4), lock: b(5) || b(6), start: b(9),
    ok: b(0), back: b(1), a: b(0), b: b(1),
  };
}

export function pollPads() {
  const now = pads().map(readPad);
  input.padCount = now.length;
  now.forEach((s, i) => {
    const old = padBefore[i] ?? {};
    for (const k of Object.keys(s)) {
      if (!s[k] || old[k]) continue;
      input.device = 'pad';
      if (['left', 'right', 'up', 'down', 'a', 'b'].includes(k)) feedSecret(k);
      if (['left', 'right', 'up', 'down', 'ok', 'back'].includes(k)) presses.add(k);
      if (k === 'start') { presses.add('pause'); presses.add('ok'); }
    }
  });
  padBefore = now;
}

/** In co-op a single pad belongs to the second player, unless they play with a phone. */
export function readPlayer(index) {
  const map = input.coop ? COOP[index] : SOLO;
  const state = Object.fromEntries(ACTIONS.map(a => [a, held(map[a])]));
  const mine = input.coop ? padBefore[padBefore.length > 1 || input.padFirst ? index : index - 1] : padBefore[0];
  for (const a of ACTIONS) state[a] ||= !!mine?.[a] || !!phonePads[index]?.[a] || (index === 0 && touch[a]);
  return state;
}

export function controlNames(index = 0) {
  if (phonePads[index]) return { move: 'STICK', jump: 'SALTO', shoot: 'FUEGO', special: 'ESPECIAL', swap: 'ARMA', lock: 'FIJAR' };
  if (input.device === 'touch') return { move: 'STICK', jump: 'SALTO', shoot: 'FUEGO', special: 'ESP', swap: 'ARMA', lock: '-' };
  if (input.device === 'pad') return { move: 'STICK', jump: 'A', shoot: 'X', special: 'Y', swap: 'B', lock: 'RB' };
  if (input.coop) return index ? { move: 'FLECHAS', jump: 'L', shoot: 'K', special: 'O', swap: 'I', lock: 'U' } : { move: 'WASD', jump: 'G', shoot: 'F', special: 'H', swap: 'R', lock: 'T' };
  return { move: 'FLECHAS', jump: 'Z', shoot: 'X', special: 'C', swap: 'V', lock: 'SHIFT' };
}

const releaseAll = () => { keys.clear(); for (const a of ACTIONS) touch[a] = false; };

export function initInput(root, onGesture) {
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Arrow|Space|Backspace|Enter|Tab)/.test(e.code)) e.preventDefault();
    onGesture();
    if (e.repeat) return;
    keys.add(e.code);
    input.device = 'keyboard';
    for (const [name, list] of Object.entries(MENU)) if (list.includes(e.code)) presses.add(name);
    const step = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'a', KeyB: 'b' }[e.code];
    if (step) feedSecret(step);
    presses.add(`key:${e.key}`);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', releaseAll);
  initTouch(root, onGesture);
}

function initTouch(root, onGesture) {
  const stick = root.querySelector('#stick');
  const knob = root.querySelector('#knob');
  let id = null, start = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const r = stick.getBoundingClientRect(), max = r.width / 2;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, d = Math.hypot(dx, dy), k = d > max ? max / d : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    // Eight sectors, like an arcade stick.
    const on = d > max * 0.28, a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    touch.right = on && Math.abs(a) <= 1;
    touch.left = on && Math.abs(a) >= 3;
    touch.down = on && a >= 1 && a <= 3;
    touch.up = on && a <= -1 && a >= -3;
  };
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    knob.style.transform = '';
    touch.left = touch.right = touch.up = touch.down = false;
  };
  stick.addEventListener('pointerdown', e => {
    if (id !== null) return;
    onGesture();
    id = e.pointerId;
    input.device = 'touch';
    const r = stick.getBoundingClientRect();
    start = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    stick.setPointerCapture(id);
    move(e);
  });
  stick.addEventListener('pointermove', move);
  stick.addEventListener('pointerup', end);
  stick.addEventListener('pointercancel', end);
  for (const el of root.querySelectorAll('[data-act]')) {
    const act = el.dataset.act;
    const set = on => { if (act in touch) touch[act] = on; el.classList.toggle('on', on); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); onGesture(); input.device = 'touch'; el.setPointerCapture(e.pointerId); set(true); if (act === 'pause') press('pause'); });
    for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => set(false));
  }
}

import { HEROES, METER_MAX, World } from './sim/world.js';
import { VIEW, WEAPONS } from './sim/data.js';
import { LEVEL_COUNT, SECRET_LEVEL, levelInfo } from './sim/levels.js';
import { drawFit, drawFrame, forget, image, loadAtlas, need } from './assets.js';
import { Renderer } from './render.js';
import { drawText, printable, textWidth, wrapText } from './font.js';
import { controlNames, initInput, input, pollPads, readPlayer, takePresses } from './input.js';
import { called, closePhones, findPhones, openPhones, phoneFirst, phones, pollPhones, release, seated, waiting } from './phones.js';
import { ACHIEVEMENTS, GOLD_NEEDED, addScore, earn, qualifies, save, secretOpen, store } from './save.js';
import { audio } from './audio.js';

const STEP = 1000 / 60;
const PORTRAIT = { alan: 0, malena: 1, tano: 2, facon: 3, mateo: 4 };
const LOCKED_PORTRAIT = 5;
const CX = VIEW.w / 2;
const GREEN = '#7dff5a', GOLD = '#ffd23f', PINK = '#ff4fc3', DIM = '#8d86ad';

const STORY = [
  ['story_1', 'AÑO 2126. LA GALAXIA ENTERA ESTÁ EN PAZ GRACIAS A UNA SOLA COSA: LA RONDA DE MATE.'],
  ['story_2', 'HASTA QUE YERMA-9000, UNA IA QUE NUNCA ENTENDIÓ EL AMARGO, SE ROBÓ TODA LA YERBA DEL UNIVERSO.'],
  ['story_3', 'ALAN ESTABA EN PLENO STREAM CUANDO LEVANTÓ EL MATE... Y ESTABA VACÍO. ESO YA ERA PERSONAL.'],
  ['story_4', 'QUEDA UN SOLO MATE EN LA GALAXIA. LO TIENE ELLA. Y HAY CUATRO LOCOS QUE LO VAN A IR A BUSCAR.'],
];
const ENDING = ['YERMA-9000 CAYÓ. LA YERBA VOLVIÓ A LLOVER SOBRE EL MUNDO Y LA RONDA SIGUIÓ GIRANDO.', 'DICEN QUE EN SUS ÚLTIMOS CIRCUITOS LA MÁQUINA PROBÓ UN AMARGO. Y POR FIN ENTENDIÓ TODO.'];
const QUIPS = {
  alan: ['LOCO, ¿QUIÉN PUSHEÓ ESTO A PRODUCCIÓN?', 'PRIMERO LOS CONCEPTOS. DESPUÉS, LOS TIROS.', 'ESTO NO COMPILA, PERO EXPLOTA HERMOSO.', '¡PONETE LAS PILAS, YERMA!'],
  malena: ['SI NO PUEDO BAILAR, NO ES MI REVOLUCIÓN.', 'UN, DOS, TRES... Y AL PISO.', 'QUE SUENE EL BANDONEÓN.', 'CONMIGO NO SE PIERDE EL COMPÁS.'],
  tano: ['EL FUEGO SE RESPETA.', 'VUELTA Y VUELTA, Y A LA PARRILLA.', '¿QUIÉN TRAJO EL PAN?', 'ESTO SE HACE LENTO, PERO SALE BIEN.'],
  facon: ['NO HAY POTRO QUE NO SE DOME.', 'LA PAMPA ES GRANDE, PERO YO LLEGO.', 'CON PERMISO, VENGO A BUSCAR LO MÍO.', 'AL QUE MADRUGA, LO CEBAN.'],
  mateo: ['ESTOY CALIENTE.', 'NO ME LAVES LA YERBA.', '¿DULCE? RETIRATE.', 'SOY YO EL QUE CEBA ACÁ.'],
};

const heroArt = h => [`hero_${h}_a`, `hero_${h}_b`, `hero_${h}_spin`];
const ENEMY_ART = ['trooper', 'sniper', 'drone', 'bat', 'turret', 'shield', 'buggy', 'yeti', 'worker', 'mutant', 'jelly', 'elite', 'mine'].map(e => `enemy_${e}`);
const levelArt = i => {
  const { id } = levelInfo[i];
  const bosses = i === LEVEL_COUNT - 1 ? ['b10a', 'b10b', 'b10c'] : [id.replace('l', 'b')];
  return [id, ...['far', 'mid', 'near', 'fg'].map(l => `${id}_${l}`), ...bosses.map(b => `boss_${b}`)];
};
const levelNumber = i => (i === SECRET_LEVEL ? '?' : String(i + 1));

let ctx, renderer, screen, clock = 0, fade = 0, rootEl;
const pointer = { x: -1, y: -1, tap: false };
let hits = [];
const toasts = [];
/** The run in progress; it survives between levels. */
let run = null;

const show = s => { screen = s; fade = 14; hits = []; s.enter?.(); };
const text = (s, x, y, o) => drawText(ctx, s, x, y, o);
const center = (s, y, o) => text(s, CX, y, { align: 0.5, ...o });
const award = id => { const a = earn(id); if (a) { toasts.push({ title: a[0], t: 0 }); audio.sfx('achievement'); } };
/** The name typed on a phone, short enough for the HUD. */
const nameOf = p => printable(called(p.name)).slice(0, 12) || called();
const dots = () => '.'.repeat(1 + (Math.floor(clock / 20) % 3)).padEnd(3);

function panel(x, y, w, h, border = '#5b4d92') {
  ctx.fillStyle = 'rgba(12,8,30,0.86)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = border;
  ctx.fillRect(x, y, w, 3); ctx.fillRect(x, y + h - 3, w, 3); ctx.fillRect(x, y, 3, h); ctx.fillRect(x + w - 3, y, 3, h);
}
function cover(id, dy = 0, dim = 0) {
  const img = image(id);
  if (img) ctx.drawImage(img, 0, -50 + dy);
  if (dim) { ctx.fillStyle = `rgba(6,3,20,${dim})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
}

const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
function heart(x, y, color) {
  for (const [ox, oy, c] of [[0, 2, '#0b0714'], [2, 0, '#0b0714'], [1, 1, color]]) {
    ctx.fillStyle = c;
    HEART.forEach((row, r) => [...row].forEach((on, i) => { if (on === '1') ctx.fillRect(x + ox + i * 2, y + oy + r * 2, 2, 2); }));
  }
}

/** A whole 3:2 picture in a golden frame. */
function framed(id, y, h) {
  const img = image(id), w = h * 1.5;
  if (!img) return;
  ctx.fillStyle = GOLD; ctx.fillRect(CX - w / 2 - 3, y - 3, w + 6, h + 6);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, CX - w / 2, y, w, h);
  ctx.imageSmoothingEnabled = false;
}

/** A vertical menu shared by every screen; also works with mouse and touch. */
class Menu {
  constructor(items, x, y, { gap = 32, back } = {}) { Object.assign(this, { items, x, y, gap, back, i: 0 }); }
  update(p) {
    const n = this.items.length;
    if (p.has('up') || p.has('down')) { this.i = (this.i + (p.has('down') ? 1 : -1) + n) % n; audio.sfx('select'); }
    const it = this.items[this.i];
    if ((p.has('left') || p.has('right')) && it.change) { it.change(p.has('right') ? 1 : -1); audio.sfx('select'); }
    if (p.has('ok') && !pointer.used) { audio.sfx('confirm'); (it.go ?? (() => it.change?.(1)))(); } else if (p.has('back') && this.back) { audio.sfx('back'); this.back(); }
  }
  draw() {
    this.items.forEach((it, i) => {
      const label = typeof it.label === 'function' ? it.label() : it.label, on = i === this.i, y = this.y + i * this.gap;
      if (on) text('>', this.x - textWidth(label) / 2 - 24 - Math.sin(clock / 6) * 3, y, { color: GREEN });
      text(label, this.x, y, { align: 0.5, color: on ? '#fff' : '#b8b0d8' });
      const w = Math.max(200, textWidth(label) + 40);
      hits.push({ x: this.x - w / 2, y: y - 9, w, h: this.gap, hover: () => { this.i = i; }, tap: () => { this.i = i; audio.sfx('confirm'); (it.go ?? (() => it.change?.(1)))(); } });
    });
  }
}
const tapAnywhere = fn => hits.push({ x: 0, y: 0, w: VIEW.w, h: VIEW.h, tap: fn });

// --- Title ---------------------------------------------------------------
class Title {
  phone = { ok: 'ELEGIR' };
  enter() {
    const at = this.menu?.items[this.menu.i].label; // entered again when phones turn up late
    audio.play('title');
    input.coop = false;
    run = null;
    this.rain = 0;
    this.menu = new Menu([
      { label: 'JUGAR', go: () => show(new Select(1)) },
      { label: 'DOS JUGADORES', go: () => show(new Select(2)) },
      ...(phones.available ? [{ label: 'CELULAR COMO JOYSTICK', go: () => show(new PhoneLobby()) }] : []),
      ...(save.reached > 0 ? [{ label: 'ELEGIR NIVEL', go: () => show(new Levels()) }] : []),
      { label: 'CONTROLES', go: () => show(new Controls(() => show(new Title()))) },
      { label: 'RANKING', go: () => show(new Ranking()) },
      { label: 'LOGROS', go: () => show(new Achievements()) },
      { label: 'SONIDO', go: () => show(new Sound(() => show(new Title()))) },
    ], 220, 330, { gap: phones.available ? 25 : 27 });
    this.menu.i = Math.max(0, this.menu.items.findIndex(it => it.label === at));
  }
  update(p) {
    if (input.konami) {
      input.konami = false;
      save.mateo = true;
      store();
      this.rain = 420;
      audio.sfx('konami');
      award('konami');
      return;
    }
    if (this.rain) this.rain--;
    this.menu.update(p);
  }
  draw() {
    cover('ui_title', Math.sin(clock / 90) * 8);
    const g = ctx.createLinearGradient(0, 0, 480, 0);
    g.addColorStop(0, 'rgba(8,4,24,0.88)'); g.addColorStop(1, 'rgba(8,4,24,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 480, VIEW.h);
    const logo = image('ui_logo');
    if (logo) ctx.drawImage(logo, 220 - logo.width / 2, 18 + Math.round(Math.sin(clock / 40) * 4));
    this.menu.draw();
    text('2126 GENTLEMAN PROGRAMMING', VIEW.w - 14, VIEW.h - 18, { align: 1, scale: 1, color: '#cfc6f2' });
    if (this.rain) {
      for (let i = 0; i < 26; i++) drawFrame(ctx, 'ui_pickups', 8, (i * 137) % VIEW.w, ((420 - this.rain) * (4 + (i % 4)) + i * 60) % 700 - 60, { rot: clock / 20 + i });
      drawFrame(ctx, 'hero_mateo_b', 10, 690, Math.min(500, (420 - this.rain) * 14), { scale: 2.4 });
      panel(480, 40, 420, 76, GREEN);
      text('¡MATEO SE SUMA A LA RONDA!', 690, 58, { align: 0.5, color: GREEN });
      text('YA PODÉS ELEGIRLO', 690, 86, { align: 0.5 });
    }
  }
}

// --- Hero select ----------------------------------------------------------
class Select {
  constructor(players, level = 0) {
    this.players = players;
    this.level = level;
    this.list = Object.keys(HEROES);
    this.picked = [];
    this.i = 0;
    this.t = 0;
  }
  enter() {
    audio.play('select');
    input.coop = this.players > 1;
    if (this.players === 1 && phones.by === 1) phoneFirst(); // whoever starts alone from a phone, plays
  }
  /** Each phone picks its own hero, and only its own. */
  phone(seat) {
    if (this.players > 1 && seat !== this.picked.length) return { wait: `AHORA ELIGE P${this.picked.length + 1}` };
    return seat ? { ok: 'ELEGIR' } : { ok: 'ELEGIR', back: 'VOLVER' };
  }
  locked(h) { return HEROES[h].secret && !save.mateo; }
  update(p) {
    this.t++;
    const n = this.list.length;
    if (p.has('left') || p.has('right')) { this.i = (this.i + (p.has('right') ? 1 : -1) + n) % n; this.t = 0; audio.sfx('select'); }
    if (p.has('back')) { audio.sfx('back'); if (this.picked.length) { this.picked.pop(); } else show(new Title()); return; }
    if (this.offersPhone() && (p.has('key:c') || p.has('key:C'))) { this.addPhone(); return; }
    if (p.has('ok')) this.confirm();
  }
  offersPhone() { return this.players > 1 && phones.available; }
  addPhone() { audio.sfx('confirm'); show(new PhoneLobby(() => show(this))); }
  confirm() {
    const h = this.list[this.i];
    if (this.locked(h)) { audio.sfx('clank'); return; }
    audio.sfx('confirm');
    this.picked.push(h);
    if (this.picked.length < this.players) { this.i = (this.i + 1) % this.list.length; return; }
    run = { heroes: this.picked, carry: null, level: this.level, from: this.level, continued: false };
    input.padFirst = !!seated(1);
    if (this.level === 0 && !save.seenStory) show(new Story()); else show(new Card());
  }
  draw() {
    cover('story_4', 0, 0.78);
    const turn = this.picked.length, phone = seated(turn);
    const who = this.players > 1 ? `${phone ? `P${turn + 1} ${nameOf(phone)}` : `JUGADOR ${turn + 1}`}: ELEGÍ TU PERSONAJE` : 'ELEGÍ TU PERSONAJE';
    center(who, 26, { scale: 3, color: GOLD });
    this.list.forEach((h, i) => {
      const x = 26 + i * 184, on = i === this.i, locked = this.locked(h);
      panel(x, 74, 172, 214, on ? HEROES[h].color : '#3a3160');
      if (on && !locked) { ctx.fillStyle = HEROES[h].color; ctx.globalAlpha = 0.18; ctx.fillRect(x + 4, 78, 164, 206); ctx.globalAlpha = 1; }
      drawFit(ctx, 'ui_portraits', locked ? LOCKED_PORTRAIT : PORTRAIT[h], x + 6, 82, 160, 176);
      ctx.fillStyle = 'rgba(8,4,24,0.8)'; ctx.fillRect(x + 4, 258, 164, 27);
      text(locked ? '???' : HEROES[h].name, x + 86, 265, { align: 0.5, color: on ? '#fff' : DIM });
      const at = this.picked.indexOf(h);
      if (at >= 0) text(`P${at + 1}`, x + 14, 88, { color: GREEN });
      hits.push({ x, y: 74, w: 172, h: 214, hover: () => {}, tap: () => { if (this.i === i) this.confirm(); else { this.i = i; this.t = 0; audio.sfx('select'); } } });
    });
    const h = this.list[this.i], d = HEROES[h];
    panel(26, 304, 908, 196, this.locked(h) ? '#3a3160' : d.color);
    if (this.locked(h)) {
      center('PERSONAJE SECRETO', 350, { scale: 3, color: DIM });
      center('PISTA: EN LOS 90, UN PRIMO TE PASABA UN CÓDIGO...', 400);
    } else {
      this.demo(h, 160, 480);
      text(d.title, 300, 322, { scale: 3, color: d.color });
      text(d.bio, 300, 354, { color: '#cfc6f2' });
      this.bar('VIDA', d.hp / 5, 384); this.bar('VELOCIDAD', (d.speed - 2.5) / 2.3, 408); this.bar('SALTO', (d.jump * (d.jumps > 1 ? 1.25 : 1) - 9) / 7.5, 432);
      text(d.trait, 610, 384, { color: GREEN });
      text(`ESPECIAL: ${d.specialName}`, 610, 410, { color: GOLD });
      wrapText(d.specialText, 26).forEach((l, i) => text(l, 610, 436 + i * 20, { color: '#cfc6f2' }));
    }
    text('← → ELEGIR   ENTER CONFIRMAR   ESC VOLVER', CX, 512, { align: 0.5, scale: 1, color: DIM });
    if (this.offersPhone()) {
      const p2 = seated(1);
      text(!p2 ? 'C: SUMAR UN CELULAR' : p2.connected ? `P2: ${nameOf(p2)}` : 'P2: SIN SEÑAL', 934, 508, { align: 1, color: p2 && !p2.connected ? GOLD : PINK });
      hits.push({ x: 660, y: 500, w: 300, h: 40, tap: () => this.addPhone() });
    }
  }
  bar(label, k, y) {
    text(label, 300, y);
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i < Math.round(Math.max(0.1, Math.min(1, k)) * 10) ? GREEN : '#2c2450'; ctx.fillRect(424 + i * 15, y, 11, 14); }
  }
  /** Shows the real moves of the hero: run, spin jump, aim and prone. */
  demo(h, x, y) {
    const c = this.t % 330, a = `hero_${h}_a`, b = `hero_${h}_b`, s = { scale: 1.6 };
    if (c < 90) drawFrame(ctx, a, Math.floor(c / 5) % 6, x, y, s);
    else if (c < 150) { const k = (c - 90) / 60; drawFrame(ctx, `hero_${h}_spin`, 0, x, y - 60 - Math.sin(k * Math.PI) * 60, { ...s, rot: Math.round((k * 12.56) / 0.785) * 0.785 }); }
    else if (c < 180) drawFrame(ctx, a, 8, x, y, s);
    else if (c < 210) drawFrame(ctx, a, 7, x, y, s);
    else if (c < 245) drawFrame(ctx, a, 10, x, y, s);
    else if (c < 285) drawFrame(ctx, b, 11, x, y, s);
    else drawFrame(ctx, b, 10, x, y, s);
  }
}

// --- Story and ending -----------------------------------------------------
class Slides {
  phone = { ok: 'SEGUIR', back: 'SALTAR' };
  constructor(slides, done, song) { Object.assign(this, { slides, done, song }); }
  enter() { if (this.song) audio.play(this.song); this.n = 0; this.t = 0; this.ready = need(this.slides.map(s => s[0])); }
  next() {
    const full = this.slides[this.n][1].length * 1.5;
    if (this.t < full) { this.t = full; return; }
    this.n++;
    this.t = 0;
    if (this.n >= this.slides.length) { this.n--; this.done(); }
  }
  update(p) {
    if (p.has('back')) { this.done(); return; }
    this.t++;
    if (this.t % 5 === 0 && this.t < this.slides[this.n][1].length * 1.5) audio.sfx('text');
    if (p.has('ok')) this.next();
  }
  draw() {
    const [pic, words] = this.slides[this.n];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const img = image(pic);
    if (img) {
      // The whole picture is always visible, over an enlarged and dimmed copy of itself.
      const z = 1.15 + Math.sin(this.t / 200) * 0.05;
      ctx.drawImage(img, CX - 480 * z, 210 - 320 * z, 960 * z, 640 * z);
      ctx.fillStyle = 'rgba(6,3,18,0.78)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      framed(pic, 12, 424);
    }
    const shown = words.slice(0, Math.floor(this.t / 1.5));
    let left = shown.length;
    wrapText(words, 66).forEach((l, i) => { text(l.slice(0, Math.max(0, left)), 84, 452 + i * 24); left -= l.length + 1; });
    text('ENTER: SEGUIR   ESC: SALTAR', VIEW.w - 16, 522, { align: 1, scale: 1, color: DIM });
    tapAnywhere(() => this.next());
  }
}
class Story extends Slides {
  constructor() { super(STORY, () => { save.seenStory = true; store(); show(new Card()); }); }
}

// --- Level card -------------------------------------------------------------
class Card {
  phone = { ok: 'DALE' };
  enter() {
    this.t = 0;
    this.loaded = false;
    const info = levelInfo[run.level];
    for (const other of levelInfo) if (other.id !== info.id) for (const l of ['far', 'mid', 'near', 'fg']) forget(`${other.id}_${l}`);
    need([...levelArt(run.level), ...ENEMY_ART, ...run.heroes.flatMap(heroArt)]).then(() => { this.loaded = true; }, () => { this.failed = true; });
    this.speaker = run.heroes[run.level % run.heroes.length];
    this.quip = QUIPS[this.speaker][run.level % 4];
    audio.play(info.song);
  }
  start() { if (this.loaded && this.t > 20) show(new Play()); }
  update(p) {
    this.t++;
    if (this.failed && p.has('ok')) { show(new Card()); return; }
    if (p.has('ok') || this.t > 210) this.start();
  }
  draw() {
    const info = levelInfo[run.level];
    ctx.fillStyle = '#080412'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const bg = image(`${info.id}_far`);
    if (bg) { ctx.globalAlpha = 0.55; ctx.drawImage(bg, -40 - this.t * 0.2, -120); ctx.globalAlpha = 1; }
    ctx.fillStyle = 'rgba(6,3,18,0.72)'; ctx.fillRect(0, 74, VIEW.w, 130);
    const slide = Math.max(0, 1 - this.t / 18) * 500;
    text(run.level === SECRET_LEVEL ? 'NIVEL SECRETO' : `NIVEL ${levelNumber(run.level)}`, CX - slide, 94, { align: 0.5, scale: 3, color: GOLD });
    text(info.name, CX + slide, 132, { align: 0.5, scale: 4 });
    center(info.hint, 178, { color: GREEN });
    panel(100, 262, 760, 214, HEROES[this.speaker].color);
    drawFit(ctx, 'ui_portraits', PORTRAIT[this.speaker], 112, 270, 210, 203);
    text(HEROES[this.speaker].name, 350, 306, { scale: 3, color: HEROES[this.speaker].color });
    wrapText(this.quip, 38).forEach((l, i) => text(l, 350, 350 + i * 26));
    center(this.failed ? 'NO SE PUDO CARGAR EL NIVEL. ENTER: REINTENTAR' : this.loaded ? 'ENTER' : 'CEBANDO...', 502, { color: DIM });
    tapAnywhere(() => (this.failed ? show(new Card()) : this.start()));
  }
}

// --- Play --------------------------------------------------------------------
class Play {
  constructor() {
    this.world = new World({ level: run.level, heroes: run.heroes, carry: run.carry, seed: (Math.random() * 1e6) | 0 });
    this.banner = null;
    this.t = 0;
  }
  phone(seat) { return { hero: run.heroes[seat] }; }
  enter() { rootEl.classList.add('playing'); audio.play(levelInfo[run.level].song); }
  update(p) {
    const w = this.world;
    if (p.has('pause')) { audio.sfx('pause'); show(new Pause(this)); return; }
    this.t++;
    if (this.banner && ++this.banner.t > this.banner.life) this.banner = null;
    w.step(w.players.map((_, i) => readPlayer(i)));
    for (const e of w.events) this.event(e);
    w.events.length = 0;
    if (w.stats.maxCombo >= 25) award('combo');
    if (w.phase === 'clear' && w.phaseT > 170) this.finish();
  }
  event(e) {
    const w = this.world;
    switch (e.type) {
      case 'sfx': audio.sfx(e.name, e.x === undefined ? 0 : Math.max(-1, Math.min(1, (e.x - w.cam.x - CX) / 620))); break;
      case 'wave': this.banner = { text: '¡EMBOSCADA!', color: '#ff5a6a', t: 0, life: 90 }; break;
      case 'waveclear': this.banner = { text: 'DESPEJADO →', color: GREEN, t: 0, life: 110 }; break;
      case 'bossintro': this.banner = { text: e.name, color: '#ff5a6a', t: 0, life: 150, boss: true }; audio.play(levelInfo[run.level].bossSong); break;
      case 'bossdie': if (e.last) audio.stop(); break;
      case 'clear': audio.play('clear'); break;
      case 'gameover': run.carry = w.carry(); show(new GameOver(this)); break;
    }
  }
  finish() {
    const w = this.world, s = w.stats;
    run.carry = w.carry();
    if (!run.carry.some(c => c.lives > 0)) return;
    // Whoever ran out of lives comes back with one for the next level.
    for (const c of run.carry) if (c.lives <= 0) c.lives = 1;
    award('first');
    if (!s.hurts) award('untouched');
    if (w.time < 90 * 60) award('fast');
    if (run.heroes.length > 1) award('duo');
    if (s.gold) { if (!save.gold.includes(run.level)) save.gold.push(run.level); award('gold'); }
    if (secretOpen()) award('quincho');
    if (run.level === SECRET_LEVEL) award('chori');
    save.crates += s.crates;
    if (save.crates >= 60) award('breaker');
    save.weapons = [...new Set([...save.weapons, ...s.weapons])];
    if (save.weapons.length >= Object.keys(WEAPONS).length) award('arsenal');
    if (run.level < LEVEL_COUNT) save.reached = Math.max(save.reached, Math.min(LEVEL_COUNT - 1, run.level + 1));
    store();
    show(new Tally(this));
  }
  draw() {
    renderer.world(this.world, clock);
    this.hud();
    if (this.banner) this.drawBanner(this.banner);
  }
  drawBanner(b) {
    const k = Math.min(1, b.t / 10, (b.life - b.t) / 10);
    if (b.boss) {
      ctx.fillStyle = `rgba(80,0,20,${0.75 * k})`; ctx.fillRect(0, 454, VIEW.w, 78);
      ctx.fillStyle = `rgba(255,70,90,${k})`;
      for (let x = -((clock * 3) % 48); x < VIEW.w; x += 48) { ctx.fillRect(x, 454, 26, 4); ctx.fillRect(x, 528, 26, 4); }
      if (clock % 24 < 16) center('¡PELIGRO!', 466, { color: GOLD });
      center(b.text, 492, { scale: 4 });
    } else if (clock % 20 < 14) center(b.text, 130, { scale: 3, color: b.color });
  }
  hud() {
    const w = this.world;
    w.players.forEach((p, i) => this.hudPlayer(p, i));
    const coop = w.players.length > 1;
    ctx.fillStyle = 'rgba(10,6,26,0.7)'; ctx.fillRect(CX - 96, 6, 192, 38);
    if (!coop) ctx.fillRect(VIEW.w - 204, 6, 146, 34);
    center(`NIVEL ${levelNumber(run.level)}`, 12, { color: GOLD });
    center(levelInfo[run.level].name, 32, { scale: 1 });
    if (!coop) { text(String(w.players[0].score).padStart(7, '0'), VIEW.w - 66, 14, { align: 1, scale: 3 }); }
    if (w.combo >= 3) {
      const x = VIEW.w - 66;
      text(`${w.combo} COMBO${w.multiplier() > 1 ? ` X${w.multiplier()}` : ''}`, x, 46, { align: 1, color: w.multiplier() > 2 ? PINK : GREEN });
      ctx.fillStyle = PINK; ctx.fillRect(x - w.comboT * 0.7, 66, w.comboT * 0.7, 3);
    }
    const b = w.boss;
    if (b && (w.phase === 'boss' || w.phase === 'dying')) {
      const width = 520, x = CX - width / 2, k = Math.max(0, b.hp / b.maxHp);
      b.shown = Math.max(k, (b.shown ?? 1) - 0.006);
      text(b.name, x, 492, { color: '#ffd0da' });
      ctx.fillStyle = '#0b0714'; ctx.fillRect(x - 3, 511, width + 6, 16);
      ctx.fillStyle = '#fff'; ctx.fillRect(x, 514, width * b.shown, 10);
      ctx.fillStyle = b.guarded ? '#7a9cff' : k < 0.5 ? '#ff3c5a' : '#ff6a3c'; ctx.fillRect(x, 514, width * k, 10);
    }
  }
  hudPlayer(p, i) {
    const x = i ? VIEW.w - 320 : 12, d = HEROES[p.hero], coop = this.world.players.length > 1;
    ctx.globalAlpha = p.out ? 0.4 : 1;
    ctx.fillStyle = 'rgba(10,6,26,0.7)'; ctx.fillRect(x, 10, 62, 62);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 2, 12, 58, 58); ctx.clip(); drawFrame(ctx, 'ui_portraits', PORTRAIT[p.hero], x + 31, 52, { scale: 0.42 }); ctx.restore();
    ctx.fillStyle = d.color; ctx.fillRect(x, 70, 62, 3);
    ctx.fillStyle = 'rgba(10,6,26,0.7)'; ctx.fillRect(x + 64, 10, 138, 40);
    text(`X${p.lives}`, x + 70, 14, { scale: 2, color: '#fff' });
    for (let h = 0; h < d.hp; h++) heart(x + 108 + h * 19, 12, h < p.hp ? (p.hp === 1 && clock % 20 < 10 ? '#fff' : '#ff4a6a') : '#3a3160');
    const full = p.meter >= METER_MAX;
    ctx.fillStyle = '#0b0714'; ctx.fillRect(x + 70, 36, 128, 11);
    ctx.fillStyle = full ? (clock % 12 < 6 ? '#fff' : d.color) : d.color; ctx.fillRect(x + 72, 38, (124 * p.meter) / METER_MAX, 7);
    if (full) text(`${controlNames(i).special}: ${d.specialName}`, x + 72, 54, { scale: 1, color: d.color });
    p.slots.forEach((s, n) => {
      const sx = x + 206 + n * 50, on = n === p.slot;
      ctx.fillStyle = on ? 'rgba(125,255,90,0.25)' : 'rgba(10,6,26,0.7)'; ctx.fillRect(sx, 10, 46, 46);
      if (on) { ctx.fillStyle = GREEN; ctx.fillRect(sx, 54, 46, 3); }
      if (s) { drawFrame(ctx, 'ui_pickups', WEAPONS[s.kind].icon, sx + 23, 33); if (s.level > 1) text(`+${s.level - 1}`, sx + 26, 14, { scale: 1, color: GOLD }); }
    });
    const slot = p.slots[p.slot];
    if (slot) text(WEAPONS[slot.kind].name, x + 206, 63, { scale: 1, color: WEAPONS[slot.kind].color });
    if (coop) text(String(p.score).padStart(7, '0'), x, 82, { color: '#fff' });
    const phone = seated(i);
    if (phone) text(phone.connected ? nameOf(phone) : 'SIN SEÑAL', x + (coop ? 92 : 0), coop ? 86 : 82, { scale: 1, color: phone.connected ? '#cfc6f2' : GOLD });
    ctx.globalAlpha = 1;
  }
}

class Tally {
  phone = { ok: 'SEGUIR' };
  constructor(play) { this.play = play; }
  enter() { rootEl.classList.remove('playing'); this.t = 0; }
  next() {
    if (this.t < 30) return;
    const i = run.level;
    if (i === LEVEL_COUNT - 1) { award('win'); show(new Slides(ENDING.map(t => ['ending', t]), () => show(new Victory()), 'victory')); return; }
    // The hidden level opens right before the last fortress.
    run.level = i === SECRET_LEVEL ? LEVEL_COUNT - 1 : i === LEVEL_COUNT - 2 && secretOpen() ? SECRET_LEVEL : i + 1;
    show(new Card());
  }
  update(p) { this.t++; if (p.has('ok')) this.next(); }
  draw() {
    const w = this.play.world, s = w.stats;
    renderer.world(w, clock);
    panel(230, 90, 500, 350, GOLD);
    center('¡NIVEL SUPERADO!', 116, { scale: 3, color: GOLD });
    const secs = Math.floor(w.time / 60);
    const rows = [['TIEMPO', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`], ['ENEMIGOS', s.kills], ['PUNTERÍA', `${s.shots ? Math.min(100, Math.round((s.hits / s.shots) * 100)) : 0}%`], ['COMBO MÁXIMO', s.maxCombo], ['DAÑO RECIBIDO', s.hurts], ['MATE DE ORO', s.gold || save.gold.includes(run.level) ? 'ENCONTRADO' : run.level === SECRET_LEVEL ? '-' : 'ESCONDIDO']];
    rows.slice(0, Math.floor(this.t / 12)).forEach(([a, b], i) => { text(a, 266, 172 + i * 30, { color: '#cfc6f2' }); text(b, 694, 172 + i * 30, { align: 1 }); });
    if (this.t > 80) center(`PUNTOS ${w.players.reduce((n, p) => n + p.score, 0)}`, 366, { scale: 3, color: GREEN });
    center(`MATES DE ORO: ${save.gold.length}/${GOLD_NEEDED} PARA ABRIR EL QUINCHO`, 408, { scale: 1, color: GOLD });
    if (clock % 40 < 26) center('ENTER: SEGUIR', 460);
    tapAnywhere(() => this.next());
  }
}

class Pause {
  phone = { ok: 'ELEGIR', back: 'SEGUIR' };
  /** `guard`: ticks that ignore every button, for a pause nobody at the keyboard expected. */
  constructor(play, guard = 0) { this.play = play; this.guard = guard; }
  enter() {
    rootEl.classList.remove('playing');
    audio.duck(true);
    const leave = fn => () => { audio.duck(false); fn(); };
    this.menu = new Menu([
      { label: 'CONTINUAR', go: leave(() => show(this.play)) },
      { label: 'REINICIAR NIVEL', go: leave(() => show(new Play())) },
      { label: 'CONTROLES', go: () => show(new Controls(() => show(new Pause(this.play)))) },
      { label: 'SONIDO', go: () => show(new Sound(() => show(new Pause(this.play)))) },
      ...(phones.available ? [{ label: 'CELULARES', go: () => show(new PhoneLobby(() => show(new Pause(this.play)))) }] : []),
      { label: 'SALIR AL MENÚ', go: leave(() => show(new Title())) },
    ], CX, 222, { gap: phones.available ? 29 : 32, back: leave(() => show(this.play)) });
  }
  update(p) { if (this.guard) { this.guard--; return; } if (p.has('key:p') || p.has('key:P')) { audio.duck(false); show(this.play); return; } this.menu.update(p); }
  draw() {
    this.play.draw();
    ctx.fillStyle = 'rgba(6,3,20,0.66)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    panel(290, 130, 380, 280);
    center('PAUSA MATERA', 158, { scale: 3, color: GREEN });
    this.menu.draw();
    const lines = phoneLines();
    if (lines.length) panel(CX - 290, 426, 580, 20 + lines.length * 24, '#3a3160');
    lines.forEach(([words, color], i) => center(words, 439 + i * 24, { color }));
  }
}

class GameOver {
  constructor(play) { this.play = play; }
  enter() {
    rootEl.classList.remove('playing');
    audio.play('gameover');
    this.t = 0;
    this.score = run.carry.reduce((n, c) => n + c.score, 0);
    const again = () => { run.carry = null; run.continued = true; show(new Play()); };
    this.menu = new Menu([
      { label: '¡REVANCHA! (ESTE NIVEL)', go: again },
      { label: 'EMPEZAR DE CERO', go: () => { run = { heroes: run.heroes, carry: null, level: 0 }; show(new Card()); } },
      { label: 'CAMBIAR PERSONAJE', go: () => show(new Select(run.heroes.length, run.level)) },
      { label: 'MENÚ', go: () => show(new Title()) },
    ], CX, 364);
    if (qualifies(this.score)) this.entry = new NameEntry(this.score, () => { this.entry = null; });
  }
  phone() { return this.entry?.phone ?? { ok: 'ELEGIR' }; }
  update(p) { this.t++; if (this.t < 40) return; if (this.entry) this.entry.update(p); else this.menu.update(p); }
  draw() {
    cover('gameover', 0, 0.35);
    panel(130, 36, 700, 206, '#ff5a6a');
    center('SE LAVÓ EL MATE', 60, { scale: 6, color: '#ff5a6a' });
    center('GAME OVER', 122, { scale: 3 });
    const w = this.play.world, k = Math.min(1, w.cam.x / Math.max(1, w.level.width - VIEW.w));
    center(`PUNTOS ${this.score}`, 172, { scale: 3, color: GOLD });
    center(w.boss ? `${w.boss.name}: LE QUEDABA ${Math.max(1, Math.round((w.boss.hp / w.boss.maxHp) * 100))}%` : `LLEGASTE AL ${Math.round(k * 100)}% DE ${levelInfo[run.level].name}`, 212, { color: '#cfc6f2' });
    if (this.entry) this.entry.draw(262); else this.menu.draw();
  }
}

/** Arcade initials: works with a stick, keys, mouse or touch. */
class NameEntry {
  phone = { ok: 'ACEPTAR', back: 'ATRÁS' };
  constructor(score, done) { this.score = score; this.done = done; this.letters = [...(save.lastName ?? 'AAA')]; this.i = 0; }
  update(p) {
    const abc = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789';
    const typed = [...p].find(k => /^key:[a-zñ0-9]$/i.test(k));
    if (typed) { this.letters[this.i] = typed.slice(4).toUpperCase(); this.i = Math.min(2, this.i + 1); audio.sfx('select'); return; }
    if (p.has('up') || p.has('down')) { const n = abc.indexOf(this.letters[this.i]); this.letters[this.i] = abc[(n + (p.has('up') ? 1 : -1) + abc.length) % abc.length]; audio.sfx('select'); }
    if (p.has('left')) this.i = Math.max(0, this.i - 1);
    if (p.has('right')) this.i = Math.min(2, this.i + 1);
    if (p.has('back')) this.i = Math.max(0, this.i - 1);
    if (p.has('ok')) { if (this.i < 2) { this.i++; audio.sfx('select'); } else this.commit(); }
  }
  commit() {
    audio.sfx('oneup');
    save.lastName = this.letters.join('');
    addScore({ name: save.lastName, score: this.score, hero: run.heroes[0], level: run.level });
    this.done();
  }
  draw(y) {
    panel(300, y, 360, 180, GOLD);
    center('¡ENTRÁS AL RANKING!', y + 18, { color: GOLD });
    this.letters.forEach((l, i) => {
      const x = CX + (i - 1) * 74;
      text(l, x, y + 66, { align: 0.5, scale: 6, color: i === this.i ? GREEN : '#fff' });
      if (i === this.i) { text('↑', x, y + 48, { align: 0.5, color: GREEN }); text('↓', x, y + 116, { align: 0.5, color: GREEN }); }
      hits.push({ x: x - 34, y: y + 40, w: 68, h: 46, tap: () => { this.i = i; this.update(new Set(['up'])); } }, { x: x - 34, y: y + 88, w: 68, h: 44, tap: () => { this.i = i; this.update(new Set(['down'])); } });
    });
    center('ENTER: ACEPTAR', y + 150, { color: DIM });
    hits.push({ x: 380, y: y + 140, w: 200, h: 36, tap: () => this.commit() });
  }
}

class Victory {
  enter() {
    this.score = run.carry.reduce((n, c) => n + c.score, 0) + (run.continued ? 0 : 50000);
    this.entry = qualifies(this.score) ? new NameEntry(this.score, () => show(new Ranking())) : null;
  }
  phone() { return this.entry?.phone ?? { ok: 'SEGUIR' }; }
  update(p) { if (this.entry) this.entry.update(p); else if (p.has('ok') || p.has('back')) show(new Title()); }
  draw() {
    cover('ending', 0, 0.72);
    panel(130, 22, 700, this.entry ? 196 : 146, GREEN);
    center('¡GANASTE EL MATE!', 42, { scale: 5, color: GREEN });
    center(`PUNTAJE FINAL ${this.score}`, 92, { scale: 3, color: GOLD });
    center(run.continued ? 'GRACIAS POR JUGAR. AHORA TE TOCA CEBAR.' : 'INCLUYE 50000 POR LLEGAR SIN REVANCHAS', 130);
    if (this.entry) {
      center('GRACIAS POR JUGAR. AHORA TE TOCA CEBAR.', 170, { color: '#cfc6f2' });
      this.entry.draw(250);
      return;
    }
    framed('ending', 186, 316);
    center('ENTER: VOLVER AL MENÚ', 514);
    tapAnywhere(() => show(new Title()));
  }
}

// --- Info screens ----------------------------------------------------------
class Info {
  phone = { ok: 'VOLVER' };
  constructor(back = () => show(new Title())) { this.back = back; }
  update(p) { if (p.has('ok') || p.has('back')) { audio.sfx('back'); this.back(); } }
  frame(title) { cover('story_4', 0, 0.82); center(title, 26, { scale: 4, color: GOLD }); center('ENTER: VOLVER', 512, { color: DIM }); tapAnywhere(() => this.back()); }
}
class Ranking extends Info {
  draw() {
    this.frame('RANKING LOCAL');
    if (!save.scores.length) center('TODAVÍA NO HAY PUNTAJES. ESTRENALO VOS.', 240);
    save.scores.forEach((s, i) => {
      const y = 92 + i * 40, color = [GOLD, '#dfe6ff', '#ffab6b'][i] ?? '#fff';
      text(String(i + 1).padStart(2, ' '), 170, y + 8, { color });
      ctx.save(); ctx.beginPath(); ctx.rect(218, y - 6, 40, 36); ctx.clip(); drawFrame(ctx, 'ui_portraits', PORTRAIT[s.hero], 238, y + 18, { scale: 0.28 }); ctx.restore();
      text(s.name, 280, y + 4, { scale: 3, color });
      text(`NIVEL ${levelNumber(s.level)}`, 420, y + 8, { color: DIM });
      text(String(s.score).padStart(7, '0'), 790, y + 4, { scale: 3, align: 1, color });
    });
  }
}
class Achievements extends Info {
  draw() {
    this.frame(`LOGROS ${save.done.length}/${Object.keys(ACHIEVEMENTS).length}`);
    Object.entries(ACHIEVEMENTS).forEach(([id, [title, how]], i) => {
      const x = 40 + (i % 2) * 450, y = 86 + Math.floor(i / 2) * 68, on = save.done.includes(id);
      panel(x, y, 430, 58, on ? GOLD : '#3a3160');
      ctx.globalAlpha = on ? 1 : 0.25; drawFrame(ctx, 'ui_pickups', 10, x + 32, y + 29); ctx.globalAlpha = 1;
      text(title, x + 64, y + 12, { color: on ? '#fff' : DIM });
      text(id === 'konami' && !on ? 'UN SECRETO DE OTRA ÉPOCA' : how, x + 64, y + 36, { scale: 1, color: on ? '#cfc6f2' : DIM });
    });
  }
}
class Controls extends Info {
  draw() {
    this.frame('INSTRUCCIONES');
    const rows = [['MOVERSE', 'WASD / FLECHAS', 'STICK', 'STICK'], ['DISPARAR', 'X / J', 'X / RT', 'FUEGO / R'], ['SALTAR', 'Z / K / ESPACIO', 'A', 'SALTO'], ['ESPECIAL', 'C / L', 'Y', 'ESPECIAL'], ['CAMBIAR ARMA', 'V / I', 'B / LB', 'ARMA'], ['APUNTAR QUIETO', 'SHIFT / U', 'RB', 'FIJAR (L)'], ['PAUSA / SILENCIO', 'ESC, P / M', 'START', 'START']];
    text('TECLADO', 320, 84, { color: GREEN }); text('JOYSTICK', 560, 84, { color: GREEN }); if (phones.available) text('CELULAR', 674, 84, { color: GREEN });
    rows.forEach(([a, b, c, d], i) => { text(a, 60, 112 + i * 26, { color: '#cfc6f2' }); text(b, 320, 112 + i * 26); text(c, 560, 112 + i * 26); if (phones.available) text(d, 674, 112 + i * 26); });
    panel(56, 304, 848, 66, PINK);
    text('DOS JUGADORES', 72, 316, { color: PINK });
    text('P1: WASD  F TIRO  G SALTO  H ESP  R ARMA', 72, 340, { scale: 1 }); text('P2: FLECHAS  K TIRO  L SALTO  O ESP  I ARMA  (O JOYSTICK' + (phones.available ? ' O CELULAR)' : ')'), 420, 340, { scale: 1 });
    ['SALTÁ Y APUNTÁ: GIRANDO DISPARÁS EN LAS OCHO DIRECCIONES.', 'ABAJO: CUERPO A TIERRA. ABAJO + SALTO: BAJÁS DE LA PLATAFORMA.', 'JUNTÁ LA MISMA ARMA DOS VECES Y SUBE DE NIVEL.', 'CADA NIVEL ESCONDE UN MATE DE ORO DETRÁS DE UNA PARED QUE BRILLA.'].forEach((l, i) => text(l, 60, 388 + i * 28, { color: i === 0 ? GOLD : '#fff' }));
    drawFrame(ctx, 'hero_alan_spin', 0, 850, 170 - Math.abs(Math.sin(clock / 22)) * 40, { scale: 2, rot: Math.round(clock / 5) * 0.785 });
  }
}
class Sound {
  constructor(back) { this.back = back; }
  enter() {
    const set = (key, fn) => d => { save[key] = Math.round(Math.max(0, Math.min(1, save[key] + d * 0.1)) * 10) / 10; fn(save[key]); store(); };
    const meter = v => '#'.repeat(Math.round(v * 10)).padEnd(10, '-');
    this.menu = new Menu([
      { label: () => `MÚSICA  < ${meter(save.music)} >`, change: set('music', v => audio.setMusicVolume(v)) },
      { label: () => `EFECTOS < ${meter(save.sfx)} >`, change: set('sfx', v => audio.setSfxVolume(v)) },
      { label: () => (save.muted ? 'ACTIVAR SONIDO' : 'SILENCIAR TODO'), go: toggleMute },
      { label: 'VOLVER', go: () => this.back() },
    ], CX, 200, { gap: 46, back: () => this.back() });
  }
  update(p) { this.menu.update(p); }
  draw() { cover('story_4', 0, 0.82); center('SONIDO', 60, { scale: 4, color: GOLD }); this.menu.draw(); center('LA TECLA M SILENCIA EN CUALQUIER MOMENTO', 460, { color: DIM }); }
}
class Levels {
  enter() {
    this.list = levelInfo.map((_, i) => i).filter(i => (i === SECRET_LEVEL ? secretOpen() : i <= save.reached));
    this.menu = new Menu(this.list.map(i => ({ label: `${levelNumber(i)}. ${levelInfo[i].name}${save.gold.includes(i) ? ' *' : ''}`, go: () => show(new Select(1, i)) })), CX, 96, { gap: 36, back: () => show(new Title()) });
  }
  update(p) { this.menu.update(p); }
  draw() { cover('story_4', 0, 0.82); center('ELEGIR NIVEL', 30, { scale: 4, color: GOLD }); this.menu.draw(); center('* MATE DE ORO ENCONTRADO     ESC: VOLVER', 512, { scale: 1, color: DIM }); }
}

// --- Phones -----------------------------------------------------------------
const P1_COLOR = '#4fe3ff';
let code = null;
/**
 * The join link as a picture. The SDK promises an SVG that a page can insert, and an image needs more: a namespace
 * and a size. The size lets each square land on whole pixels, so a camera reads it at a glance.
 */
function codeImage(svg, size) {
  const root = new DOMParser().parseFromString(svg, 'text/html').querySelector('svg'), img = new Image();
  if (!root) return { svg, img, side: size };
  const get = a => root.getAttribute(a), box = get('viewBox') ?? `0 0 ${parseFloat(get('width'))} ${parseFloat(get('height'))}`;
  const units = Number(box.split(/[\s,]+/)[2]), whole = Math.floor(size / units) * units, side = whole > size * 0.8 ? whole : size;
  for (const [a, v] of Object.entries({ viewBox: box, width: side, height: side })) root.setAttribute(a, v);
  img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
  return { svg, img, side };
}
function drawCode(svg, x, y, size) {
  if (code?.svg !== svg) code = codeImage(svg, size);
  const { img, side } = code, edge = Math.floor((size - side) / 2);
  ctx.fillStyle = '#fff'; ctx.fillRect(x, y, size, size);
  if (img.naturalWidth) ctx.drawImage(img, x + edge, y + edge, side, side);
}

/** What the pause says about the phones: why the game stopped, who plays and who waits. */
function phoneLines() {
  if (phones.state === 'ended') return [['LA SALA DE CELULARES SE CERRÓ', GOLD]];
  if (phones.state !== 'open') return [];
  if (!phones.online) return [[`SE CORTÓ LA CONEXIÓN. RECONECTANDO${dots()}`, GOLD]];
  const next = waiting()[0], lines = [];
  run.heroes.forEach((_, i) => {
    const p = seated(i);
    if (p) lines.push(p.connected ? [`P${i + 1} ${nameOf(p)}: CELULAR CONECTADO`, GREEN] : [`P${i + 1} ${nameOf(p)}: SIN SEÑAL. LUGAR GUARDADO.`, GOLD]);
  });
  if (next) lines.push([`${nameOf(next)} ESPERA UN LUGAR: CELULARES`, GOLD]);
  return lines;
}

/** What each phone shows on the current screen: words for its buttons, its hero, or why it waits. */
function phoneView(seat) {
  const heroes = screen instanceof Select ? screen.players : run?.heroes.length ?? 2;
  if (seat >= heroes) return { wait: 'ESTA PARTIDA ES DE A UNO. ENTRÁS EN LA PRÓXIMA.' };
  const say = screen.phone;
  return (typeof say === 'function' ? screen.phone(seat) : say) ?? { ok: 'ELEGIR', back: 'VOLVER' };
}

const PHONE_NEWS = {
  joined: ['SE SUMÓ CON SU CELULAR', 'oneup'], back: ['VOLVIÓ LA SEÑAL', 'oneup'], left: ['SU LUGAR QUEDÓ LIBRE', 'back'],
  lost: ['SE QUEDÓ SIN SEÑAL. LUGAR GUARDADO.', 'back'], waiting: ['QUIERE JUGAR. PAUSA, CELULARES Y DALE UN LUGAR.', 'select'],
};
function phoneNews({ type, seat, name }) {
  const playing = screen instanceof Play && seat >= 0 && seat < run.heroes.length;
  if (playing && ['pause', 'joined', 'lost'].includes(type)) { audio.sfx('pause'); show(new Pause(screen, 45)); }
  if (type === 'pause') return;
  const [head, sound] = PHONE_NEWS[type], title = `${seat < 0 ? '' : `P${seat + 1}: `}${nameOf({ name })}`, news = { title, head, icon: 8, t: 0 };
  audio.sfx(sound);
  if (screen instanceof PhoneLobby || screen instanceof Pause) return; // both already say it
  const old = toasts.findIndex(t => t.title === title);
  if (old < 0) toasts.push(news); else toasts[old] = { ...news, t: Math.min(14, toasts[old].t) };
}

/** Opens the room and shows how to get in. Without `back` it was opened from the title. */
class PhoneLobby {
  constructor(back) { this.fromTitle = !back; this.back = back ?? (() => show(new Title())); }
  enter() { this.menu = new Menu([], CX, 400, { gap: 26, back: () => this.leave() }); openPhones(); }
  /** Leaving while the room is still opening calls it off. */
  leave() { if (phones.state !== 'open') closePhones(); this.back(); }
  /** The first choice never takes a seat away from anybody. */
  items() {
    const { state } = phones, back = { label: this.fromTitle ? 'VOLVER' : 'SEGUIR', go: () => this.leave() };
    if (state === 'opening') return [back];
    if (state !== 'open') return [{ label: ['missing', 'failed'].includes(state) ? 'REINTENTAR' : 'ABRIR OTRA SALA', go: () => openPhones() }, back];
    const taken = [0, 1].filter(seated), next = waiting()[0], play = this.fromTitle && taken.length, alone = taken.length === 1;
    return [
      ...(play ? [{ label: 'JUGAR DE A DOS', go: () => show(new Select(2)) }] : [back]),
      ...(play && alone ? [{ label: 'JUGAR SOLO CON EL CELULAR', go: () => { phoneFirst(); show(new Select(1)); } }] : []),
      ...(run?.heroes.length === 1 && alone && taken[0] ? [{ label: `PASAR A ${nameOf(seated(1))} A P1`, go: phoneFirst }] : []),
      ...taken.map(i => ({ label: next ? `DAR P${i + 1} A ${nameOf(next)}` : `SACAR A ${nameOf(seated(i))} DE P${i + 1}`, go: () => release(i) })),
      ...(play ? [back] : []),
      { label: 'CERRAR LA SALA', go: () => { closePhones(); this.back(); } },
    ];
  }
  update(p) {
    // When the choices change under somebody's thumb, start again from the first one.
    const items = this.items(), labels = items.map(i => i.label).join();
    if (labels !== this.labels) { this.labels = labels; this.menu.i = 0; }
    this.menu.items = items;
    this.menu.update(p);
  }
  draw() {
    cover('story_4', 0, 0.84);
    center('TU CELULAR ES EL JOYSTICK', 26, { scale: 4, color: GOLD });
    const open = phones.state === 'open';
    this.menu.x = open ? 656 : CX;
    this.menu.y = open ? 350 : 400;
    if (open) this.drawRoom(); else this.drawNotice();
    this.menu.draw();
    text('LA SALA PASA POR CONTROLLER.PLUS, SIN CUENTA. SIN CELULARES, EL JUEGO NO SE CONECTA A NADA.', CX, 520, { align: 0.5, scale: 1, color: DIM });
  }
  drawNotice() {
    const { state } = phones;
    if (state === 'opening') { center(`CEBANDO LA SALA${dots()}`, 230, { scale: 3, color: GREEN }); return; }
    const [head, ...words] = state === 'missing' ? ['FALTA INSTALAR EL SDK', 'EN LA CARPETA DEL JUEGO, CORRÉ EN MINÚSCULAS:', '> NPM RUN CELULAR', 'Y DESPUÉS ELEGÍ REINTENTAR.']
      : state === 'failed' ? ['NO SE PUDO ABRIR LA SALA', phones.error] : ['LA SALA SE CERRÓ', 'DURAN UNAS HORAS. EN LA SALA NUEVA HAY QUE ESCANEAR OTRA VEZ.'];
    panel(130, 150, 700, 170, '#ff5a6a');
    center(head, 176, { scale: 3, color: '#ff8a9a' });
    words.flatMap(w => wrapText(w, 52)).forEach((l, i) => center(l, 226 + i * 28, { color: l[0] === '>' ? GREEN : '#fff' }));
  }
  drawRoom() {
    ctx.globalAlpha = phones.online ? 1 : 0.25; drawCode(phones.qr, 48, 84, 328); ctx.globalAlpha = 1;
    if (phones.code) {
      text('SIN CÁMARA: CONTROLLER.PLUS, "ENTER CODE"', 212, 430, { align: 0.5, scale: 1, color: '#cfc6f2' });
      text(phones.code, 212, 450, { align: 0.5, scale: 5 });
    }
    ['1. ESCANEÁ EL QR CON LA CÁMARA DEL CELU', '2. TOCÁ "JOIN IN YOUR BROWSER" (SIN APP)', '3. PONÉ TU NOMBRE Y TOCÁ "PLAY"'].forEach((l, i) => text(l, 408, 90 + i * 26));
    const solo = run?.heroes.length === 1;
    this.drawSeat(0, 178, P1_COLOR, solo, solo ? 'TAMBIÉN SIRVEN EL TECLADO Y EL JOYSTICK' : 'O UN SEGUNDO CELULAR, CON EL MISMO QR');
    this.drawSeat(1, 242, PINK, !solo, solo ? 'ENTRA EN LA PRÓXIMA PARTIDA DE A DOS' : 'TAMBIÉN SIRVE EL TECLADO');
    const next = waiting()[0];
    if (!phones.online) text(`SE CORTÓ LA CONEXIÓN. RECONECTANDO${dots()}`, 408, 312, { color: GOLD });
    else if (next) text(`${nameOf(next)} ESPERA QUE LE DEN UN LUGAR.`, 408, 312, { color: GOLD });
  }
  /** `wanted`: the seat that the next phone takes. */
  drawSeat(i, y, color, wanted, also) {
    const p = seated(i);
    panel(400, y, 512, 56, p?.connected ? color : '#3a3160');
    text(`P${i + 1}`, 418, y + 18, { scale: 3, color });
    const [words, small, tone] = !p ? [wanted ? `ESPERANDO UN CELULAR${dots()}` : i ? 'LIBRE' : 'TECLADO O JOYSTICK', also, DIM]
      : p.connected ? [nameOf(p), 'CELULAR CONECTADO', GREEN] : [nameOf(p), 'SIN SEÑAL. LUGAR GUARDADO: AL VOLVER, SIGUE JUGANDO.', GOLD];
    text(words, 476, y + 13); text(small, 476, y + 37, { scale: 1, color: tone });
  }
}

function toggleMute() { save.muted = !save.muted; audio.setMuted(save.muted); store(); }

function drawToasts() {
  const t = toasts[0];
  if (!t) return;
  t.t++;
  const y = VIEW.h - 70 + Math.max(0, 1 - Math.min(t.t, 200 - t.t) / 14) * 90;
  panel(CX - 190, y, 380, 56, GOLD);
  drawFrame(ctx, 'ui_pickups', t.icon ?? 10, CX - 158, y + 28);
  text(t.head ?? 'LOGRO DESBLOQUEADO', CX - 126, y + 12, { scale: 1, color: GOLD });
  text(t.title, CX - 126, y + 28);
  if (t.t > 200) toasts.shift();
}

function tick() {
  clock++;
  pollPads();
  // Off the phones screen only a free P2 is on offer; on it, whichever seat this game needs first.
  pollPhones(phoneView, !(screen instanceof PhoneLobby) ? [1] : run?.heroes.length === 1 ? [0, 1] : [1, 0]);
  for (const e of phones.events.splice(0)) phoneNews(e);
  const p = takePresses();
  if (p.has('mute') && !(screen.entry)) toggleMute();
  pointer.used = false;
  for (const h of hits) {
    if (pointer.x < h.x || pointer.x > h.x + h.w || pointer.y < h.y || pointer.y > h.y + h.h) continue;
    if (pointer.moved) h.hover?.();
    if (pointer.tap) { pointer.tap = false; pointer.used = true; h.tap(); break; }
  }
  pointer.tap = pointer.moved = false;
  if (!pointer.used) screen.update(p);
}

function draw() {
  hits = [];
  ctx.imageSmoothingEnabled = false;
  screen.draw();
  drawToasts();
  if (save.muted) text('MUDO', VIEW.w - 8, VIEW.h - 16, { align: 1, scale: 1, color: '#ff8a8a' });
  if (fade > 0) { ctx.fillStyle = `rgba(4,2,14,${fade / 14})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); fade--; }
}

export async function boot(root) {
  rootEl = root;
  const canvas = root.querySelector('canvas');
  ctx = canvas.getContext('2d', { alpha: false });
  renderer = new Renderer(ctx);
  audio.setMuted(save.muted);
  audio.setMusicVolume(save.music);
  audio.setSfxVolume(save.sfx);
  initInput(root, () => audio.unlock());
  const place = e => { const r = canvas.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width) * VIEW.w; pointer.y = ((e.clientY - r.top) / r.height) * VIEW.h; };
  canvas.addEventListener('pointermove', e => { place(e); pointer.moved = true; });
  canvas.addEventListener('pointerup', e => { audio.unlock(); place(e); pointer.tap = true; });
  if (matchMedia('(pointer: coarse)').matches) { input.device = 'touch'; root.classList.add('touch'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen instanceof Play) show(new Pause(screen)); });

  findPhones().then(() => { if (phones.available && screen instanceof Title) screen.enter(); }); // a late answer still adds the entry

  const note = s => { ctx.fillStyle = '#080412'; ctx.fillRect(0, 0, VIEW.w, VIEW.h); center(s, 260, { scale: 3, color: GREEN }); };
  note('CALENTANDO EL AGUA...');
  try {
    await loadAtlas();
    await need(['ui_title', 'ui_logo', 'ui_portraits', 'ui_pickups', 'ui_fx', 'ui_shots', 'story_4', 'gameover', ...Object.keys(HEROES).flatMap(heroArt)]);
  } catch (error) {
    console.error(error);
    note('NO SE PUDO CARGAR EL JUEGO. RECARGÁ LA PÁGINA.');
    return;
  }
  need(ENEMY_ART).catch(() => {}); // warmed up in the background; the level card retries
  show(new Title());
  let last = performance.now(), debt = 0;
  requestAnimationFrame(function frame(now) {
    debt = Math.min(debt + now - last, STEP * 5);
    last = now;
    let stepped = false;
    while (debt >= STEP) { debt -= STEP; tick(); stepped = true; }
    if (stepped) draw();
    requestAnimationFrame(frame);
  });
}

/** Handle for automated playtests; the game itself never reads it. */
export const debug = {
  get screen() { return screen; },
  start(level, heroes = ['alan']) { run = { heroes, carry: null, level, continued: false }; show(new Card()); },
};

// Levels are written with a small builder: a cursor walks to the right laying ground,
// and every other piece is placed relative to the start of the current stretch.
const FLOOR = 432;
const DEEP = 420;

class Builder {
  constructor(base) {
    Object.assign(this, base);
    this.cx = 0;
    this.sx = 0;
    this.fy = FLOOR;
    this.top = base.top ?? -160;
    this.bottom = 560;
    this.solids = []; this.hazards = []; this.picks = []; this.spawns = []; this.streams = [];
    this.waves = []; this.checkpoints = []; this.signs = []; this.decor = [];
    this.start = { x: 110, y: FLOOR - 60 };
  }

  /** Ground stretch; `y` lifts or lowers it from now on. */
  g(w, y = this.fy, opts = {}) {
    this.fy = y;
    this.sx = this.cx;
    this.solids.push({ x: this.cx, y, w, h: DEEP + FLOOR - y, kind: 'ground', ice: this.ice, ...opts });
    this.cx += w;
    return this;
  }
  gap(w) { this.sx = this.cx; this.cx += w; return this; }
  p(dx, up, w = 150, opts = {}) { this.solids.push({ x: this.sx + dx, y: this.fy - up, w, h: 20, kind: 'plat', oneway: true, ice: this.icePlat, ...opts }); return this; }
  move(dx, up, w, ax, ay, period = 220, phase = 0) { const s = { x: this.sx + dx, y: this.fy - up, w, h: 20, kind: 'plat', oneway: true, move: { ax, ay, period, phase } }; s.x0 = s.x; s.y0 = s.y; this.solids.push(s); return this; }
  drop(dx, up, w = 110) { const y = this.fy - up; this.solids.push({ x: this.sx + dx, y, y0: y, w, h: 20, kind: 'plat', oneway: true, fall: true }); return this; }
  belt(dx, w, speed) { const y = this.fy; this.solids.push({ x: this.sx + dx, y: y - 18, w, h: 18, kind: 'belt', belt: speed }); return this; }
  block(dx, up, w, h) { this.solids.push({ x: this.sx + dx, y: this.fy - up, w, h, kind: 'block', ice: this.ice }); return this; }
  c(dx, up = 0, drop, opts = {}) { this.solids.push({ x: this.sx + dx, y: this.fy - up - 50, w: 50, h: 50, kind: 'crate', hp: 4, drop, ...opts }); return this; }
  barrel(dx, up = 0) { return this.c(dx, up, null, { hp: 2, boom: true }); }
  /** A nook closed by breakable blocks; something golden waits inside. */
  secret(dx, up, kind = 'gold') {
    const x = this.sx + dx, y = this.fy - up;
    this.solids.push({ x, y: y - 100, w: 190, h: 26, kind: 'block' }, { x: x + 164, y: y - 74, w: 26, h: 74, kind: 'block' }, { x, y, w: 190, h: 20, kind: 'plat', oneway: true });
    this.solids.push({ x: x + 6, y: y - 74, w: 36, h: 74, kind: 'crate', hp: 9, wall: true });
    this.picks.push({ kind, x: x + 110, y: y - 22, t: 0, still: true });
    return this;
  }
  spikes(dx, w = 70, opts = {}) { this.hazards.push({ kind: 'spikes', x: this.sx + dx, y: this.fy - 26, w, h: 26, ...opts }); return this; }
  pool(w, opts = {}) { this.hazards.push({ kind: 'pool', x: this.cx, y: this.fy + 26, w, h: 90, ...opts }); return this.gap(w); }
  laser(dx, up = 0, h = 210, phase = 0) { this.hazards.push({ kind: 'laser', x: this.sx + dx - 9, y: this.fy - up - h, w: 18, h, period: 170, on: 80, phase }); return this; }
  press(dx, phase = 0) { this.hazards.push({ kind: 'press', x: this.sx + dx, y: this.fy - 380, w: 86, h: 380, period: 150, on: 34, phase }); return this; }
  saw(dx, range, speed = 50, up = 0) { const x = this.sx + dx; this.hazards.push({ kind: 'saw', x, x0: x, y: this.fy - up - 34, w: 50, h: 50, range, speed }); return this; }
  icicle(dx, up = 330) { const y = this.fy - up; this.hazards.push({ kind: 'icicle', x: this.sx + dx, y, y0: y, w: 26, h: 56 }); return this; }
  e(type, dx, up = 0, opts) { const { near, ...rest } = opts ?? {}; this.spawns.push({ type, x: this.sx + dx, y: this.fy - up, near, opts: rest }); return this; }
  k(kind, dx, up = 30) { this.picks.push({ kind, x: this.sx + dx, y: this.fy - up, t: 0, still: true }); return this; }
  pod(kind, dx, up = 230) { const y = this.fy - up; this.picks.push({ kind, x: this.sx + dx - 900, y, y0: y, t: 0, pod: true, at: this.sx + dx }); return this; }
  stream(x1, x2, type, every, max, total, side) { this.streams.push({ x1: this.sx + x1, x2: this.sx + x2, type, every, max, total, side }); return this; }
  wave(dx, ...groups) { this.waves.push({ x: this.sx + dx, groups }); return this; }
  cp(dx = 60) { this.checkpoints.push({ x: this.sx + dx, y: this.fy }); return this; }
  sign(dx, text) { this.signs.push({ x: this.sx + dx, y: this.fy, text }); return this; }
  prop(...dxs) { for (const dx of dxs) this.decor.push({ kind: 'prop', x: this.sx + dx, y: this.fy }); return this; }
  /** Ruined building whose windows hide snipers. */
  facade(dx, w, floors) { this.decor.push({ kind: 'facade', x: this.sx + dx, y: this.fy, w, floors }); return this; }
  window(dx, floor, phase = 0, drop) {
    const up = floor * 118 + 26;
    this.decor.push({ kind: 'window', x: this.sx + dx, y: this.fy - up });
    return this.e('sniper', dx, up, { window: true, phase, drop });
  }
  end() {
    this.fy = FLOOR;
    this.g(260).cp(120).k('heart', 200, 30);
    const x = this.cx;
    this.g(1100, FLOOR, this.arenaOpts);
    this.arena = { x, floor: FLOOR };
    this.arenaPlats?.forEach(([dx, up, w]) => this.p(dx, up, w));
    this.width = x + 960;
    return this;
  }
}

// Both sides, for ambushes.
const L = -1, R = 1;

const LEVELS = [
  // 1. Basic combat: every control is taught by the terrain.
  () => new Builder({ id: 'l1', name: 'SELVA MISIONERA', hint: 'RECUPERÁ LA YERBA', boss: 'b1', weather: 'spores', song: 'l1', arenaPlats: [[150, 110, 150], [660, 110, 150]] })
    .g(900).sign(250, 'move').sign(620, 'shoot').prop(420).e('trooper', 860, 0, { near: 320 }).c(700, 0, 'star')
    .g(520, 372).e('trooper', 260).e('trooper', 430).sign(120, 'jump')
    .gap(110)
    .g(700, 432).p(200, 105).e('sniper', 260, 105).e('trooper', 560).pod('spread', 420).sign(60, 'aim')
    .gap(120)
    .g(620).e('trooper', 200).e('trooper', 330).spikes(420).prop(80).c(560, 0, 'heart')
    .g(460, 352).e('drone', 260, 190).e('trooper', 380).p(90, 110, 130).k('star', 150, 140)
    .g(900, 432).cp(80).p(180, 105).p(380, 200, 160).secret(610, 200).e('drone', 500, 240).e('trooper', 640).e('trooper', 740)
    .gap(130)
    .g(980).wave(480, [['trooper', R], ['trooper', L]], [['trooper', R], ['drone', R], ['trooper', L]]).pod('flame', 200).prop(860)
    .gap(120).p(20, 20, 80)
    .g(760, 392).e('turret', 520).e('trooper', 640).c(300).c(300, 50, 'speed').sign(180, 'special')
    .g(820, 432).cp(80).e('sniper', 520).p(300, 110, 160).e('drone', 420, 230).e('trooper', 700).pod('laser', 500)
    .gap(130)
    .g(700).stream(0, 640, 'trooper', 80, 3, 6).spikes(250).p(210, 100, 150).k('shield', 285, 130),

  // 2. Snipers appear at the windows of the buildings.
  () => new Builder({ id: 'l2', name: 'CIUDAD CAÍDA', hint: 'OJO CON LAS VENTANAS', boss: 'b2', weather: 'rain', song: 'l2', arenaPlats: [[90, 130, 200], [380, 175, 200], [670, 130, 200]] })
    .g(1100).facade(380, 560, 3).window(470, 1).window(660, 2, 60).window(850, 1, 110, 'laser').e('trooper', 520).e('trooper', 980).sign(200, 'windows')
    .gap(120)
    .g(760).p(120, 110, 180).p(360, 215, 180).k('life', 490, 245).e('sniper', 440, 215).e('trooper', 560).c(640).c(640, 50, 'heart').pod('homing', 300)
    .g(980, 392).cp(60).facade(180, 700, 3).window(270, 1, 30).window(460, 2, 80).window(640, 1, 10).window(790, 2, 120).stream(150, 900, 'trooper', 110, 2, 6).p(300, 105, 170)
    .gap(130).drop(10, 0, 105)
    .g(700, 432).e('shield', 420).e('drone', 300, 230).e('drone', 520, 250).c(560, 0, 'spread')
    .gap(110)
    .g(1000).cp(60).wave(500, [['trooper', R], ['trooper', L], ['drone', R]], [['shield', R], ['shield', L]], [['drone', R], ['drone', L], ['trooper', R]]).p(180, 110, 150).p(690, 110, 150)
    .g(560, 352).e('turret', 380).p(80, 110, 140).p(250, 215, 140).secret(360, 260)
    .gap(130)
    .g(1160, 432).cp(60).facade(260, 760, 3).window(340, 1, 0).window(520, 2, 45).window(700, 1, 90, 'heart').window(900, 2, 135).e('trooper', 480).e('shield', 860).p(420, 110, 170).k('speed', 505, 140)
    .gap(130)
    .g(640).e('mine', 260).e('mine', 380).e('trooper', 520).barrel(420).c(560, 0, 'star'),

  // 3. Moving platforms over the void, in the dark.
  () => new Builder({ id: 'l3', name: 'CAVERNAS DE LA LUZ MALA', hint: 'NADA QUEDA QUIETO ACÁ ABAJO', boss: 'b3', weather: 'motes', dark: 0.62, song: 'l3', arenaPlats: [[120, 120, 160], [680, 120, 160]] })
    .g(760).e('bat', 420, 300).e('bat', 560, 320).e('trooper', 650).sign(200, 'platforms')
    .gap(330).move(110, 10, 120, 90, 0, 240)
    .g(520).e('mine', 240).e('bat', 330, 300).p(160, 110, 150).k('star', 230, 140)
    .gap(420).move(60, 20, 110, 0, 70, 230).move(250, 40, 110, 0, 80, 230, 115)
    .g(620, 372).cp(60).e('sniper', 420).e('bat', 240, 290).e('bat', 380, 310).pod('laser', 320).icicle(300, 330)
    .g(420, 432).e('worker', 240).c(320, 0, 'heart').icicle(120, 390).icicle(210, 390)
    .gap(520).move(70, 0, 120, 60, 40, 260).move(330, 30, 120, 70, -40, 260, 130).k('shield', 260, 160)
    .g(860).cp(60).wave(430, [['mine', R], ['mine', L], ['bat', R]], [['worker', R], ['trooper', L]]).p(120, 115, 140).p(600, 115, 140)
    .gap(300).drop(20, 0, 90).drop(170, 20, 90)
    .g(460, 392).e('turret', 300).p(60, 110, 120).secret(150, 215)
    .gap(560).move(80, 0, 120, 70, 0, 220).move(300, 60, 110, 0, 80, 220, 60).move(440, 20, 110, 30, 50, 240)
    .g(700, 432).cp(60).e('worker', 420).e('shield', 560).e('bat', 260, 320).e('bat', 480, 320).spikes(300).icicle(200, 390).icicle(410, 390)
    .gap(340).move(110, 10, 120, 100, 30, 250)
    .g(560).stream(0, 500, 'bat', 90, 3, 6).e('mine', 330).c(400, 0, 'rocket'),

  // 4. Lasers with a rhythm, retractable spikes and turrets.
  () => new Builder({ id: 'l4', name: 'BASE YERMA', hint: 'APRENDÉ EL RITMO DE LAS TRAMPAS', boss: 'b4', weather: 'embers', song: 'l4', arenaPlats: [[200, 120, 150], [610, 120, 150]] })
    .g(880).e('turret', 480).e('trooper', 640).laser(700).sign(260, 'lasers').barrel(560)
    .g(560, 372).e('shield', 300).laser(140, 0, 210, 60).spikes(420, 80, { period: 150, on: 75 })
    .gap(130)
    .g(800, 432).e('turret', 300).e('turret', 520, 0, { phase: 90 }).p(180, 115, 150).p(400, 210, 170).k('life', 540, 240).e('sniper', 480, 210).pod('rocket', 400).barrel(640).barrel(690)
    .g(900).cp(50).laser(200).laser(330, 0, 210, 57).laser(460, 0, 210, 114).e('drone', 600, 240).e('trooper', 720).spikes(600, 80, { period: 150, on: 70, phase: 40 })
    .gap(150).move(30, 0, 100, 0, 60, 200)
    .g(1000, 412).wave(480, [['trooper', R], ['trooper', L], ['trooper', R]], [['shield', R], ['drone', L], ['drone', R]], [['worker', R], ['worker', L]]).c(180, 0, 'heart').c(760)
    .g(520, 332).cp(50).e('turret', 330).e('mine', 200).p(120, 110, 140).laser(430)
    .g(380, 432).secret(150, 230).e('mine', 180).e('mine', 260)
    .gap(130)
    .g(1100).stream(100, 1000, 'trooper', 100, 3, 8).laser(300).spikes(420, 80, { period: 140, on: 70 }).laser(560, 0, 210, 85).e('turret', 760).p(660, 110, 150).k('speed', 735, 140).barrel(900)
    .gap(120)
    .g(620).e('shield', 280).e('shield', 420).e('sniper', 540).pod('spread', 320),

  // 5. Buggies charge through the dunes while the wind pushes back.
  () => new Builder({ id: 'l5', name: 'DESIERTO DEL ZONDA', hint: 'EL VIENTO TAMBIÉN PELEA', boss: 'b5', weather: 'sand', gusts: true, song: 'l5', arenaPlats: [[130, 120, 170], [660, 120, 170]] })
    .g(1300).e('buggy', 980).e('trooper', 560).p(420, 110, 170).p(760, 120, 170).c(300).sign(220, 'buggies')
    .gap(130)
    .g(620, 382).e('sniper', 420).e('drone', 300, 220).spikes(250).pod('rocket', 320)
    .gap(140).drop(20, 0, 100)
    .g(1300, 432).cp(60).e('buggy', 700).e('buggy', 1180).p(260, 115, 170).p(560, 200, 170).p(880, 115, 170).k('heart', 640, 230)
    .g(500, 362).e('worker', 320).e('trooper', 420).c(140, 0, 'star')
    .gap(130)
    .g(560, 432).secret(280, 215).p(90, 110, 140).e('mine', 330).e('mine', 440)
    .g(1100).cp(60).wave(520, [['buggy', R]], [['trooper', L], ['trooper', R], ['drone', R]], [['buggy', L], ['buggy', R]]).p(160, 118, 170).p(470, 200, 170).p(780, 118, 170)
    .gap(300).move(100, 10, 120, 80, 20, 240)
    .g(900, 412).cp(60).e('turret', 400).e('buggy', 820).e('sniper', 560).c(300).c(300, 50, 'shield').p(480, 115, 150)
    .gap(140)
    .g(900, 432).stream(0, 800, 'drone', 90, 3, 7).e('buggy', 760).p(280, 115, 180).p(560, 115, 180).pod('laser', 300),

  // 6. Ice: speed is easy to gain and hard to lose.
  () => new Builder({ id: 'l6', name: 'CORDILLERA BLANCA', hint: 'FRENAR ES OPCIONAL', boss: 'b6', weather: 'snow', ice: true, song: 'l6', arenaPlats: [[180, 120, 150], [630, 120, 150]], arenaOpts: { ice: true } })
    .g(900).e('yeti', 640).e('trooper', 460).sign(200, 'ice').icicle(560, 360)
    .gap(120)
    .g(520).spikes(240).e('drone', 300, 230).e('trooper', 440)
    .g(460, 352).e('yeti', 300).c(120, 0, 'flame')
    .gap(140)
    .g(620, 432).cp(60).icicle(180, 390).icicle(270, 390).icicle(360, 390).e('sniper', 520).p(340, 110, 140)
    .gap(420).p(60, 0, 110).drop(210, 30, 90).move(330, 10, 90, 0, 60, 220)
    .g(900, 412).cp(60).wave(460, [['yeti', R], ['trooper', L]], [['yeti', L], ['yeti', R]], [['drone', R], ['drone', L], ['mine', R]]).p(140, 112, 140).p(640, 112, 140)
    .g(560, 322).e('shield', 360).pod('homing', 280).p(90, 110, 140).p(230, 210, 150).k('life', 300, 240).secret(330, 260)
    .gap(130)
    .g(760, 392).e('worker', 420).e('yeti', 600).spikes(300, 60).icicle(480, 350)
    .gap(150)
    .g(980, 432).cp(60).stream(80, 900, 'trooper', 95, 3, 7).spikes(300, 60).spikes(560, 60).icicle(430, 390).icicle(680, 390).e('turret', 820).k('speed', 180, 30)
    .gap(330).move(100, 10, 110, 90, 0, 230)
    .g(560).e('yeti', 300).e('yeti', 460).c(180, 0, 'heart'),

  // 7. Conveyor belts, presses and saws.
  () => new Builder({ id: 'l7', name: 'FÁBRICA DE POLVILLO', hint: 'LA CINTA NO PERDONA', boss: 'b7', weather: 'embers', song: 'l7', arenaPlats: [[60, 100, 170], [330, 170, 170]], arenaBelt: true })
    .g(980).belt(380, 460, -1.8).e('worker', 640, 18).e('trooper', 860).sign(200, 'belts')
    .gap(130)
    .g(860).belt(120, 600, 2).press(300).press(520, 70).e('worker', 780)
    .gap(115)
    .g(620, 382).cp(60).saw(330, 120).e('drone', 420, 240).e('trooper', 520).pod('spread', 300)
    .g(700, 432).belt(80, 540, -2.2).saw(300, 160, 40, 18).p(180, 118, 130).p(400, 118, 130).k('shield', 465, 150).e('sniper', 640)
    .gap(420).move(60, 0, 110, 0, 80, 210).move(250, 20, 110, 0, 80, 210, 105)
    .g(980).cp(60).wave(500, [['worker', R], ['worker', L]], [['shield', R], ['mine', L], ['mine', R]], [['turret', R], ['drone', L], ['drone', R]]).c(200, 0, 'heart').p(420, 115, 150)
    .g(520, 362).press(200).press(330, 75).e('worker', 460)
    .gap(120)
    .g(520, 432).secret(240, 225).p(70, 112, 130).e('mine', 300).e('mine', 400)
    .g(1160).cp(60).belt(120, 900, -2.4).press(330).press(620, 50).saw(470, 80, 36, 18).e('worker', 820, 18).e('turret', 1090).stream(100, 900, 'drone', 120, 2, 5).p(740, 128, 140).k('rocket', 810, 158)
    .gap(130)
    .g(560).e('shield', 260).e('worker', 380).e('sniper', 500).barrel(440),

  // 8. Mutants that burst into bombs, and pools of acid.
  () => new Builder({ id: 'l8', name: 'LABORATORIO GUALICHO', hint: 'NO TOQUES NADA', boss: 'b8', weather: 'bubbles', song: 'l8', arenaPlats: [[140, 120, 160], [660, 120, 160]] })
    .g(880).prop(300, 620).e('mutant', 620, 0, { near: 260 }).e('trooper', 460).sign(180, 'mutants')
    .pool(150).p(35, 10, 80)
    .g(660).prop(200, 460).e('mutant', 460, 0, { near: 240 }).e('drone', 300, 230).c(560, 0, 'flame')
    .pool(380).move(90, 10, 110, 70, 0, 220).drop(270, 30, 90)
    .g(720, 392).cp(60).laser(240).laser(360, 0, 210, 85).e('worker', 560).e('mine', 440).p(440, 112, 150).k('heart', 515, 142)
    .g(600, 432).prop(120, 320).e('mutant', 320, 0, { near: 200 }).e('mutant', 480, 0, { near: 160 }).pod('rocket', 300)
    .pool(420).move(60, 20, 110, 0, 70, 200).move(250, 20, 110, 0, 70, 200, 100)
    .g(980).cp(60).prop(200, 760).wave(500, [['mutant', R], ['mutant', L]], [['bat', R], ['bat', L], ['bat', R]], [['mutant', R], ['shield', L], ['mine', R]]).p(180, 115, 150).p(650, 115, 150).k('life', 725, 145)
    .g(500, 342).e('turret', 340).p(80, 108, 130).secret(210, 215).laser(430)
    .pool(150).p(35, 10, 80)
    .g(1080, 432).cp(60).prop(300, 700).stream(60, 980, 'mine', 70, 4, 12).e('mutant', 560, 0, { near: 200 }).e('mutant', 860, 0, { near: 200 }).e('sniper', 980).k('shield', 200, 30)
    .pool(160).p(40, 10, 80)
    .g(520).e('mutant', 300).c(400, 0, 'homing').c(400, 50),

  // 9. Low gravity: long floating jumps over open space.
  () => new Builder({ id: 'l9', name: 'NAVE NODRIZA', hint: 'EL MATE FLOTA. VOS TAMBIÉN', boss: 'b9', weather: 'stars', gravity: 0.27, jumpScale: 0.84, top: -300, song: 'l9', arenaPlats: [[120, 130, 160], [400, 230, 160], [680, 130, 160]] })
    .g(820).e('trooper', 520).e('jelly', 640, 200).sign(220, 'gravity')
    .gap(300).p(100, 60, 110)
    .g(420, 382).e('elite', 300, 60).p(120, 170, 130).k('star', 185, 200)
    .gap(420).move(60, 40, 110, 40, 60, 260).p(270, 130, 110)
    .g(560, 432).cp(60).p(140, 170, 140).p(320, 300, 140).e('jelly', 380, 330).e('sniper', 480).pod('homing', 300)
    .gap(380).drop(50, 30, 100).drop(220, 80, 100)
    .g(900, 412).wave(450, [['jelly', R], ['jelly', L]], [['elite', R], ['trooper', L], ['trooper', R]], [['elite', L], ['elite', R]]).p(180, 160, 150).p(560, 160, 150)
    .gap(460).move(80, 60, 110, 90, 0, 240).move(310, 130, 110, 0, 90, 260)
    .g(480, 352).cp(60).e('turret', 340).p(60, 170, 130).secret(220, 300)
    .gap(260).p(60, 40, 140).e('jelly', 130, 190)
    .g(760, 432).cp(60).laser(260, 0, 260).laser(420, 0, 260, 85).e('elite', 600, 80).e('drone', 480, 260).k('heart', 340, 30)
    .gap(560).move(70, 30, 110, 60, 60, 280).p(260, 120, 100).move(400, 50, 110, 60, -60, 280)
    .g(560).stream(0, 500, 'jelly', 130, 2, 4).e('elite', 420, 90).c(300, 0, 'laser'),

  // 10. Everything at once.
  () => new Builder({ id: 'l10', name: 'FORTALEZA YERMA-9000', hint: 'ESTO SE TERMINA HOY', boss: 'b10a', weather: 'embers', song: 'l10', bossSong: 'finalboss', arenaPlats: [[110, 125, 170], [395, 210, 170], [680, 125, 170]] })
    .g(900).e('elite', 560, 80).e('shield', 720).laser(420).sign(200, 'final')
    .gap(130)
    .g(680).spikes(200, 70, { period: 140, on: 70 }).e('turret', 420).e('worker', 580).pod('rocket', 340)
    .gap(420).move(60, 20, 110, 0, 80, 210).move(250, 40, 110, 0, 80, 210, 105)
    .g(860, 392).cp(60).press(240).press(400, 70).e('mutant', 640).e('sniper', 780).belt(180, 360, -1.8)
    .g(960, 432).wave(480, [['elite', R], ['shield', L]], [['mutant', R], ['worker', L], ['mine', R]], [['elite', L], ['elite', R], ['drone', R]]).c(180, 0, 'heart').c(740, 0, 'spread')
    .gap(110)
    .g(560, 352).cp(60).facade(100, 380, 2).window(190, 1).window(380, 1, 80).e('turret', 480).saw(260, 90)
    .gap(380).drop(30, 0, 90).drop(150, 30, 90).drop(270, 10, 90)
    .g(980, 432).cp(60).laser(220).laser(340, 0, 210, 57).laser(460, 0, 210, 114).saw(640, 90, 40).e('buggy', 920).p(560, 118, 170).k('shield', 645, 148)
    .g(480, 362).secret(200, 215).p(50, 112, 130).e('mutant', 330)
    .gap(330).move(100, 10, 110, 90, 30, 220)
    .g(1000, 432).cp(60).stream(60, 900, 'elite', 150, 2, 4).e('turret', 400).e('turret', 760, 0, { phase: 90 }).spikes(560, 70).k('life', 880, 30).pod('laser', 420).p(500, 118, 170),

  // Secret: the hidden barbecue. Short, generous and ridiculous.
  () => new Builder({ id: 'l11', name: 'EL QUINCHO OCULTO', hint: 'NIVEL SECRETO: HAY CHORIPÁN', boss: 'b11', weather: 'fireflies', song: 'l11', secret: true, arenaPlats: [[150, 118, 160], [650, 118, 160]] })
    .g(900).k('star', 300, 40).k('star', 350, 40).k('star', 400, 40).e('mine', 600).e('mine', 680).e('mine', 760).prop(500)
    .pool(150, { fire: true }).p(35, 10, 80)
    .g(700).p(160, 110, 150).p(360, 210, 150).k('life', 435, 240).e('yeti', 540).k('star', 200, 140).k('star', 260, 140)
    .g(900, 392).cp(60).wave(460, [['mine', R], ['mine', L], ['mine', R], ['mine', L]], [['buggy', R], ['drone', L]]).c(160, 0, 'rocket').prop(760)
    .pool(350, { fire: true }).move(100, 20, 130, 70, 0, 230)
    .g(700, 432).k('star', 200, 40).k('star', 250, 40).k('star', 300, 40).e('worker', 480).c(560, 0, 'heart').c(560, 50, 'shield'),
];

export const LEVEL_COUNT = 10;
export const SECRET_LEVEL = 10;

export function buildLevel(i) {
  const b = LEVELS[i]().end();
  if (b.arenaBelt) b.solids.push({ x: b.arena.x + 30, y: FLOOR, w: 560, h: 30, kind: 'belt', belt: 1.6 });
  return b;
}

export const levelInfo = LEVELS.map(make => { const { id, name, hint, song, bossSong, secret } = make(); return { id, name, hint, song, bossSong: bossSong ?? 'boss', secret }; });

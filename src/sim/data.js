// Tunable game data shared by the simulation, the renderer and the menus.
export const VIEW = { w: 960, h: 540 };
export const START_LIVES = 3;
export const TWO_SLOTS = 2;

export const HEROES = {
  alan: {
    name: 'ALAN', title: 'EL GENTLEMAN', color: '#4fe3ff', hp: 3, speed: 3.8, jump: 12.4, rate: 0.82, jumps: 1,
    special: 'refactor', specialName: 'REFACTOR', specialText: 'BORRA LAS BALAS Y GOLPEA TODA LA PANTALLA',
    trait: 'GATILLO RÁPIDO', bio: 'PROGRAMADOR, STREAMER Y BIGOTE.',
  },
  malena: {
    name: 'MALENA', title: 'LA VOLTIO', color: '#ff4fc3', hp: 2, speed: 4.7, jump: 11.8, rate: 1, jumps: 2,
    special: 'tango', specialName: '2X4', specialText: 'EL MUNDO BAILA EN CÁMARA LENTA',
    trait: 'DOBLE SALTO', bio: 'MILONGUERA PUNK. NUNCA PIERDE EL PASO.',
  },
  tano: {
    name: 'EL TANO', title: 'EL YUNQUE', color: '#ffd23f', hp: 5, speed: 3.5, jump: 12.4, rate: 1.1, jumps: 1, heavy: true, power: 1.25,
    special: 'parrilla', specialName: 'PARRILLA', specialText: 'ESCUDO QUE DEVUELVE LAS BALAS',
    trait: 'MÁS DAÑO Y AGUANTE', bio: 'ASADOR CYBORG. LA CARNE, A PUNTO.',
  },
  facon: {
    name: 'FACÓN', title: 'EL GAUCHO', color: '#ff8c32', hp: 3, speed: 4, jump: 13.6, rate: 1, jumps: 1, meter: 1.5,
    special: 'boleadoras', specialName: 'BOLEADORAS', specialText: 'DIEZ BOLEADORAS QUE BUSCAN ENEMIGOS',
    trait: 'SALTO ALTO, ESPECIAL VELOZ', bio: 'DOMÓ POTROS. AHORA DOMA NAVES.',
  },
  mateo: {
    name: 'MATEO', title: 'EL MATE VIVIENTE', color: '#7dff5a', hp: 4, speed: 4.3, jump: 12.6, rate: 0.9, jumps: 2, secret: true,
    special: 'cebado', specialName: 'BIEN CEBADO', specialText: 'CURA Y DISPARO TURBO',
    trait: 'DOBLE SALTO Y BOMBILLA', bio: 'EL ÚLTIMO MATE. Y ESTÁ CALIENTE.',
  },
};

// rate: frames between shots. dmg: damage per projectile.
export const WEAPONS = {
  plasma: { name: 'PLASMA', letter: 'P', icon: 0, rate: 9, dmg: 1, speed: 13, life: 70, color: '#ffe66b' },
  spread: { name: 'ABANICO', letter: 'A', icon: 1, rate: 17, dmg: 0.8, speed: 11, life: 48, color: '#ff9d3b' },
  laser: { name: 'LÁSER', letter: 'L', icon: 2, rate: 19, dmg: 2.6, speed: 21, life: 50, pierce: true, color: '#58f0ff' },
  flame: { name: 'LANZALLAMAS', letter: 'F', icon: 3, rate: 4, dmg: 0.62, speed: 8.5, life: 25, pierce: true, color: '#ff5a2b' },
  rocket: { name: 'LANZACOHETES', letter: 'C', icon: 4, rate: 34, dmg: 4, speed: 5, life: 90, splash: 78, color: '#6dff6d' },
  homing: { name: 'TELEDIRIGIDO', letter: 'T', icon: 5, rate: 14, dmg: 1.05, speed: 9, life: 90, home: true, color: '#c77dff' },
};
export const MAX_WEAPON_LEVEL = 3;

// icon: cell of the pickups sheet.
export const PICKUPS = {
  ...Object.fromEntries(Object.entries(WEAPONS).map(([k, v]) => [k, { icon: v.icon, name: v.name, weapon: k }])),
  speed: { icon: 6, name: 'VELOCIDAD' },
  shield: { icon: 7, name: 'ESCUDO' },
  life: { icon: 8, name: 'VIDA EXTRA' },
  bomb: { icon: 9, name: 'BOMBA' },
  star: { icon: 10, name: 'MEDALLA' },
  heart: { icon: 11, name: 'ENERGÍA' },
  gold: { icon: 8, name: 'MATE DE ORO' },
};

export const ENEMIES = {
  trooper: { hp: 2, w: 30, h: 66, score: 100 },
  sniper: { hp: 3, w: 28, h: 72, score: 200 },
  drone: { hp: 2, w: 40, h: 34, score: 150, fly: true },
  bat: { hp: 2, w: 44, h: 32, score: 150, fly: true },
  turret: { hp: 8, w: 50, h: 50, score: 300, fixed: true },
  shield: { hp: 6, w: 36, h: 72, score: 350 },
  buggy: { hp: 16, w: 120, h: 66, score: 600 },
  yeti: { hp: 9, w: 54, h: 76, score: 400 },
  worker: { hp: 6, w: 44, h: 74, score: 300 },
  mutant: { hp: 9, w: 52, h: 76, score: 400 },
  jelly: { hp: 5, w: 44, h: 50, score: 300, fly: true },
  elite: { hp: 9, w: 34, h: 74, score: 500, fly: true },
  mine: { hp: 1, w: 34, h: 28, score: 100 },
};

export const BOSSES = {
  b1: { name: 'YAGUARETÉ-TEK', hp: 120, w: 170, h: 100 },
  b2: { name: 'EL COLECTIVO 666', hp: 150, w: 210, h: 120 },
  b3: { name: 'LA LUZ MALA', hp: 140, w: 90, h: 150, fly: true },
  b4: { name: 'SARGENTO TOPADORA', hp: 190, w: 190, h: 150 },
  b5: { name: 'EL ZONDA', hp: 170, w: 90, h: 180 },
  b6: { name: 'ABOMINABLE ACONCAGUA', hp: 200, w: 130, h: 160 },
  b7: { name: 'LA PRENSA 3000', hp: 210, w: 160, h: 190 },
  b8: { name: 'GUALICHO', hp: 210, w: 150, h: 130 },
  b9: { name: 'LA REINA MEDUSA', hp: 200, w: 110, h: 150, fly: true },
  b10a: { name: 'YERMA-9000', hp: 150, w: 150, h: 170, fly: true, next: 'b10b' },
  b10b: { name: 'YERMA-9000: DESATADA', hp: 160, w: 60, h: 130, next: 'b10c' },
  b10c: { name: 'YERMA-9000: NÚCLEO', hp: 220, w: 170, h: 170, fly: true },
  b11: { name: 'CHORIPÁN SUPREMO', hp: 170, w: 130, h: 140 },
};

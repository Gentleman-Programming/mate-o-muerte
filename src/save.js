// Progress, ranking and achievements kept in this browser.
const KEY = 'mate-o-muerte';
const TOP = 10;

export const ACHIEVEMENTS = {
  first: ['PRIMER AMARGO', 'VENCÉ A TU PRIMER JEFE'],
  untouched: ['NI UN RASGUÑO', 'TERMINÁ UN NIVEL SIN RECIBIR DAÑO'],
  combo: ['EN LLAMAS', 'LLEGÁ A UN COMBO DE 25'],
  arsenal: ['ARSENAL COMPLETO', 'USÁ LAS SEIS ARMAS'],
  gold: ['BRILLA, BRILLA', 'ENCONTRÁ UN MATE DE ORO'],
  quincho: ['LA LLAVE DEL QUINCHO', 'JUNTÁ CINCO MATES DE ORO'],
  chori: ['CON CHIMICHURRI', 'DERROTÁ AL CHORIPÁN SUPREMO'],
  fast: ['SIN PAUSA', 'TERMINÁ UN NIVEL EN MENOS DE 90 SEGUNDOS'],
  duo: ['MATE COMPARTIDO', 'TERMINÁ UN NIVEL DE A DOS'],
  breaker: ['ROMPE TODO', 'DESTRUÍ 60 CAJAS'],
  konami: ['ME LO CONTÓ UN PRIMO', '↑ ↑ ↓ ↓ ← → ← → B A'],
  win: ['MATE GANADO', 'DERROTÁ A YERMA-9000'],
};
export const GOLD_NEEDED = 5;

const defaults = () => ({ scores: [], reached: 0, gold: [], done: [], mateo: false, muted: false, music: 0.6, sfx: 0.8, crates: 0, weapons: [], seenStory: false });

export const save = defaults();
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* private mode or damaged data: start clean */ }

export function store() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage unavailable: play without saving */ }
}

export const qualifies = score => score > 0 && (save.scores.length < TOP || score > save.scores.at(-1).score);

export function addScore(entry) {
  save.scores = [...save.scores, entry].sort((a, b) => b.score - a.score).slice(0, TOP);
  store();
  return save.scores.indexOf(entry);
}

/** Returns the achievement the first time it is earned. */
export function earn(id) {
  if (save.done.includes(id)) return null;
  save.done.push(id);
  store();
  return ACHIEVEMENTS[id];
}

export const secretOpen = () => save.gold.length >= GOLD_NEEDED;

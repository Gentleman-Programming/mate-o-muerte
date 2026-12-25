// 5x7 pixel font. Each glyph is seven base-32 digits, one per row (5 bits each).
const GLYPHS = {
  A: 'EHHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHF', H: 'HHHVHHH', I: 'E44444E',
  J: '72222IC', K: 'HIKOKIH', L: 'GGGGGGV', M: 'HRLLHHH', N: 'HPLJHHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH',
  S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV',
  0: 'EHJLPHE', 1: '4C4444E', 2: 'EH168GV', 3: 'U11E11U', 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C',
  '.': '00000CC', ',': '0000C48', ':': '0CC0CC0', '!': '4444404', '¡': '4044444', '?': 'EH12404', '¿': '4048GHE', '-': '000V000', '+': '044V440',
  '/': '11248GG', "'": '4400000', '"': 'AA00000', '(': '2488842', ')': '8422248', '%': 'OP248J3', '>': '8421248', '<': '248G842', '*': '0A4V4A0',
  '#': 'AAVAVAA', _: '000000V', '↑': '4EL4444', '↓': '4444LE4', '←': '048V840', '→': '042V240', '=': '00V0V00',
};
const ACCENTS = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ñ: 'N', Ü: 'U' };
const ACUTE = [[3, -3], [2, -2]];
const MARKS = { Ñ: [[1, -2], [2, -3], [3, -2], [4, -3]], Ü: [[1, -2], [3, -2]] };
const TOP = 3;
export const CHAR_W = 6;

// Full dark contour plus a drop to the lower right.
const OUTLINE = [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]];
const cache = new Map();

function glyph(ch, color) {
  const key = ch + color;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = 5;
  c.height = 7 + TOP;
  const g = c.getContext('2d');
  g.fillStyle = color;
  const rows = GLYPHS[ACCENTS[ch] ?? ch] ?? GLYPHS['?'];
  [...rows].forEach((d, y) => {
    const bits = parseInt(d, 32);
    for (let x = 0; x < 5; x++) if (bits & (16 >> x)) g.fillRect(x, y + TOP, 1, 1);
  });
  if (ACCENTS[ch]) for (const [x, y] of MARKS[ch] ?? ACUTE) g.fillRect(x, y + TOP, 1, 1);
  cache.set(key, c);
  return c;
}

/** Only what the font can draw, for names that people type on their phones. */
export const printable = s => [...String(s).normalize('NFC').toUpperCase()]
  .map(ch => [ch, ch.normalize('NFD')[0]].find(c => c === ' ' || GLYPHS[ACCENTS[c] ?? c]) ?? '').join('').trim();

export const textWidth = (s, scale = 2) => String(s).length * CHAR_W * scale - scale;

/** align: 0 left, 0.5 center, 1 right. A dark copy underneath keeps text readable on any art. */
export function drawText(ctx, s, x, y, { scale = 2, color = '#fff', align = 0, shadow = '#0b0714' } = {}) {
  const str = String(s).toUpperCase();
  let cx = Math.round(x - textWidth(str, scale) * align);
  const cy = Math.round(y);
  for (const ch of str) {
    if (ch !== ' ') {
      if (shadow) {
        const d = glyph(ch, shadow);
        for (const [ox, oy] of OUTLINE) ctx.drawImage(d, cx + ox * scale, cy + (oy - TOP) * scale, 5 * scale, 10 * scale);
      }
      ctx.drawImage(glyph(ch, color), cx, cy - TOP * scale, 5 * scale, 10 * scale);
    }
    cx += CHAR_W * scale;
  }
}

export function wrapText(s, maxChars) {
  const lines = [''];
  for (const word of s.split(' ')) {
    const last = lines.at(-1);
    if (last && (last + ' ' + word).length > maxChars) lines.push(word);
    else lines[lines.length - 1] = last ? last + ' ' + word : word;
  }
  return lines;
}

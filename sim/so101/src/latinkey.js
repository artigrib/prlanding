// Keyboard shortcuts on any layout, for ux.js (the arm) and mobile/drive.js (the cart).

/**
 * The letter of a key press as it is on a Latin keyboard: e.key, except that W A S D Q E always go by their place and a
 * letter of another script (Russian, Greek …) counts as the Latin one printed on the same key.
 */
export function latinKey(e) {
  const m = /^Key([A-Z])$/.exec(e.code || ''), k = e.key || '';
  if (m && (/^[WASDQE]$/.test(m[1]) || (k.length === 1 && k > '\u024f'))) return m[1].toLowerCase();
  if (k.length === 1 && k > '\u024f') return { Comma: ',', Period: '.' }[e.code] || k;
  return k;
}

/**
 * Lewis Carroll's Doublets, played by the page itself: COLD steps down a proof-sheet ladder
 * to WARM, one letter mutating per rung under a blinking proofing caret while the ledger
 * records each fair move and a red SOLVED stamp closes the game. Every style write is a pure
 * function of the seconds since the fonts settled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHAIN = ['COLD', 'CORD', 'CARD', 'WARD', 'WARM']; // one letter apart, rung by rung
const MOVES = [
  { cell: 2, from: 'L', to: 'R' },
  { cell: 1, from: 'O', to: 'A' },
  { cell: 0, from: 'C', to: 'W' },
  { cell: 3, from: 'D', to: 'M' },
];
const BUILD_AT = 0.3; // seconds before the top rung starts setting
const BUILD_GAP = 0.05; // stagger between its four letters
const BUILD_S = 0.28; // seconds one letter takes to rise into its clip
const FIRST_MOVE = 1.4; // seconds before the first mutation begins
const MOVE_S = 0.42; // seconds one move takes: caret, cross-fade, settle
const CARET_FR = 0.07; // the caret slides in and the cross-fade begins at this fraction
const SCR_FR = 0.85; // the cross-fade ends at this fraction, then the new letter settles
const SEAL_AT = 3.2; // seconds before the SOLVED stamp lands
// ----------------------------------------------------------------------------------------------

const rungs = [...document.querySelectorAll('[data-rung]')].map((root) => ({
  cells: [...root.querySelectorAll('.cell')].map((el) => ({
    root: el,
    glyph: el.querySelector('.glyph'),
    alt: el.querySelector('.glyph.alt'),
    mark: el.querySelector('.mark'),
  })),
}));
const links = [...document.querySelectorAll('[data-link]')].map((root) => ({
  label: root.querySelector('.mlabel'),
}));
const moveN = document.querySelector('[data-moven]');
const moveD = document.querySelector('[data-movedetail]');
const seal = document.querySelector('[data-seal]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (k) => 1 - (1 - k) * (1 - k);

const cache = new Map();
const keys = new Map();
function cacheKey(el) {
  let k = keys.get(el);
  if (!k) {
    k = String(keys.size);
    keys.set(el, k);
  }
  return k;
}
function apply(el, prop, value) {
  const key = `${cacheKey(el)}:${prop}`;
  if (cache.get(key) === value) return;
  cache.set(key, value);
  if (prop === 'text') el.textContent = value;
  else if (prop === 'cls') el.className = value;
  else el.style[prop] = value;
}

function render(t) {
  // The top rung rises into its clip, letter by letter.
  rungs[0].cells.forEach((cell, i) => {
    const p = ease(clamp01((t - (BUILD_AT + i * BUILD_GAP)) / BUILD_S));
    apply(cell.glyph, 'transform', `translateY(${((1 - p) * 118).toFixed(1)}%)`);
    apply(cell.glyph, 'opacity', p.toFixed(3));
  });

  const allDone = t >= FIRST_MOVE + MOVES.length * MOVE_S;
  const moveIdx = allDone || t < FIRST_MOVE ? -1 : Math.floor((t - FIRST_MOVE) / MOVE_S);

  MOVES.forEach((mv, k) => {
    const start = FIRST_MOVE + k * MOVE_S;
    const rung = rungs[k + 1];
    const on = t >= start;
    apply(links[k].label, 'cls', 'mlabel' + (on ? ' on' : ''));
    if (!on) return;
    const local = Math.min(1, (t - start) / MOVE_S);
    const word = CHAIN[k + 1];
    // The letters that survive the move fade in and hold.
    rung.cells.forEach((cell, ci) => {
      if (ci === mv.cell) return;
      apply(cell.glyph, 'text', word[ci]);
      apply(cell.root, 'cls', local >= SCR_FR ? 'cell' : 'cell held');
    });
    // The mutating letter: the outgoing glyph fades out as the incoming glyph fades
    // in over the same cell, with a slight blur at mid-fade — the cell reads as the
    // old letter, the new one, or a blur between them, never as a third letter.
    const cell = rung.cells[mv.cell];
    if (local < SCR_FR) {
      const fade = clamp01((local - CARET_FR) / (SCR_FR - CARET_FR));
      const bp = 2.6 * Math.sin(fade * Math.PI);
      const blur = bp < 0.05 ? 'none' : `blur(${bp.toFixed(2)}px)`;
      apply(cell.glyph, 'text', mv.from);
      apply(cell.glyph, 'opacity', (1 - fade).toFixed(3));
      apply(cell.glyph, 'filter', blur);
      apply(cell.glyph, 'transform', 'translateY(0%)');
      apply(cell.alt, 'text', mv.to);
      apply(cell.alt, 'opacity', fade.toFixed(3));
      apply(cell.alt, 'filter', blur);
      apply(cell.root, 'cls', 'cell mut');
      apply(cell.mark, 'cls', 'mark');
      apply(cell.mark, 'opacity', (t - start) % 0.24 < 0.13 ? '1' : '0.25');
    } else {
      const settle = clamp01((local - SCR_FR) / (1 - SCR_FR));
      const e = ease(settle);
      apply(cell.glyph, 'text', mv.to);
      apply(cell.glyph, 'opacity', e.toFixed(3));
      apply(cell.glyph, 'filter', 'none');
      apply(cell.glyph, 'transform', `translateY(${((1 - e) * 26).toFixed(1)}%)`);
      apply(cell.alt, 'opacity', (1 - e).toFixed(3));
      apply(cell.alt, 'filter', 'none');
      apply(cell.root, 'cls', 'cell');
      apply(cell.mark, 'cls', 'mark dot');
      apply(cell.mark, 'opacity', '1');
    }
  });

  // The ledger, always derived from the state on the sheet.
  let n;
  let d;
  if (t < BUILD_AT) {
    n = 'MOVE 00 / 04';
    d = 'Setting COLD on the top rung';
  } else if (t < FIRST_MOVE) {
    n = 'MOVE 00 / 04';
    d = 'COLD at the top — awaiting the first move';
  } else if (!allDone) {
    const mv = MOVES[moveIdx];
    n = `MOVE 0${moveIdx + 1} / 04`;
    d = `${CHAIN[moveIdx]} to ${CHAIN[moveIdx + 1]} · ${mv.from} becomes ${mv.to}`;
  } else {
    n = 'MOVE 04 / 04';
    d = 'WARM set — COLD became WARM in four moves';
  }
  apply(moveN, 'text', n);
  apply(moveD, 'text', d);

  // The solved stamp slams down over the last rung and breathes gently after.
  const sp = clamp01((t - SEAL_AT) / 0.2);
  const eo = 1 - Math.pow(1 - sp, 3);
  const pulse = sp >= 1 ? 1 + Math.sin(t * 2.4) * 0.012 : 1;
  apply(seal, 'opacity', sp.toFixed(3));
  apply(seal, 'transform', `translateX(-50%) rotate(-3deg) scale(${((1 + 0.9 * (1 - eo)) * pulse).toFixed(3)})`);
}

let t0 = -1;
function frame(now) {
  render(t0 < 0 ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  t0 = performance.now() + 16;
});

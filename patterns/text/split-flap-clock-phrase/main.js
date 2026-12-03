/**
 * Split Flap Clock Phrase.
 * A 2x12 mechanical split-flap board cascades through intermediate alphabet cards to spell
 * rotating studio mottos. Every flap angle and glyph pair is computed purely from the clock
 * so transitions stay deterministic at any framerate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOTTOS = [
  ['CRAFT  EVERY', 'SINGLE  BEAT'],
  ['SHARP  FORMS', 'QUIET  POWER'],
  ['DESIGN  WITH', 'TRUE  RHYTHM'],
];
const ALPHABET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PHRASE_DURATION = 2.0; // seconds per motto cycle (cascade + resting hold)
const FLAP_DURATION = 0.12; // seconds per single mechanical flap flip
const STEPS_PER_TILE = 6; // intermediate glyph flips before landing on the target char
const COL_STAGGER = 0.045; // seconds delay per column left-to-right
const ROW_STAGGER = 0.15; // seconds delay for the second row
const WARMUP = 0.35; // seconds offset at load so flaps are actively clattering on frame 0
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const statusEl = document.querySelector('[data-status]');
const mottoIndexEl = document.querySelector('[data-motto-index]');
const clockEl = document.querySelector('[data-clock]');

const ROWS = 2;
const COLS = 12;
const tiles = [];

for (let r = 0; r < ROWS; r++) {
  const rowEl = document.createElement('div');
  rowEl.className = 'row';
  for (let c = 0; c < COLS; c++) {
    const tileEl = document.createElement('div');
    tileEl.className = 'tile';
    tileEl.innerHTML =
      '<div class="half-card half-top"><span></span></div>' +
      '<div class="half-card half-bottom"><span></span></div>' +
      '<div class="flap">' +
      '<div class="flap-face flap-front"><span></span></div>' +
      '<div class="flap-face flap-back"><span></span></div>' +
      '</div>' +
      '<div class="hinge" aria-hidden="true"></div>';
    rowEl.appendChild(tileEl);
    tiles.push({
      row: r,
      col: c,
      topSpan: tileEl.querySelector('.half-top span'),
      bottomSpan: tileEl.querySelector('.half-bottom span'),
      flap: tileEl.querySelector('.flap'),
      frontSpan: tileEl.querySelector('.flap-front span'),
      backSpan: tileEl.querySelector('.flap-back span'),
      frontFace: tileEl.querySelector('.flap-front'),
      backFace: tileEl.querySelector('.flap-back'),
    });
  }
  board.appendChild(rowEl);
}

function charAtPhrase(phraseIdx, row, col) {
  const line = MOTTOS[phraseIdx][row];
  return (line[col] || ' ').toUpperCase();
}

function charAtStep(fromChar, toChar, stepIndex, totalSteps) {
  if (stepIndex <= 0) return fromChar;
  if (stepIndex >= totalSteps) return toChar;
  const targetIdx = Math.max(0, ALPHABET.indexOf(toChar));
  const offset = totalSteps - stepIndex;
  const idx = (targetIdx - offset + ALPHABET.length * 4) % ALPHABET.length;
  return ALPHABET[idx];
}

function render(now) {
  const t = now + WARMUP;
  const cycleIndex = Math.floor(t / PHRASE_DURATION);
  const localTime = t - cycleIndex * PHRASE_DURATION;
  const toPhrase = cycleIndex % MOTTOS.length;
  const fromPhrase = (cycleIndex - 1 + MOTTOS.length) % MOTTOS.length;

  let activeFlaps = 0;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const fromChar = charAtPhrase(fromPhrase, tile.row, tile.col);
    const toChar = charAtPhrase(toPhrase, tile.row, tile.col);
    const start = tile.col * COL_STAGGER + tile.row * ROW_STAGGER;
    const elapsed = localTime - start;

    if (fromChar === toChar || elapsed <= 0) {
      const ch = elapsed <= 0 ? fromChar : toChar;
      tile.topSpan.textContent = ch;
      tile.bottomSpan.textContent = ch;
      tile.frontSpan.textContent = ch;
      tile.backSpan.textContent = ch;
      tile.flap.style.transform = 'rotateX(0deg)';
      tile.frontFace.style.filter = 'brightness(1)';
      continue;
    }

    const totalFlipTime = STEPS_PER_TILE * FLAP_DURATION;
    if (elapsed >= totalFlipTime) {
      tile.topSpan.textContent = toChar;
      tile.bottomSpan.textContent = toChar;
      tile.frontSpan.textContent = toChar;
      tile.backSpan.textContent = toChar;
      tile.flap.style.transform = 'rotateX(0deg)';
      tile.frontFace.style.filter = 'brightness(1)';
      continue;
    }

    activeFlaps++;
    const step = Math.floor(elapsed / FLAP_DURATION);
    const frac = (elapsed - step * FLAP_DURATION) / FLAP_DURATION;
    const ease = frac < 0.5 ? 2 * frac * frac : 1 - Math.pow(-2 * frac + 2, 2) / 2;
    const angle = -180 * ease;

    const currentChar = charAtStep(fromChar, toChar, step, STEPS_PER_TILE);
    const nextChar = charAtStep(fromChar, toChar, step + 1, STEPS_PER_TILE);

    tile.topSpan.textContent = nextChar;
    tile.bottomSpan.textContent = currentChar;
    tile.frontSpan.textContent = currentChar;
    tile.backSpan.textContent = nextChar;
    tile.flap.style.transform = `rotateX(${angle.toFixed(1)}deg)`;
    tile.frontFace.style.filter = `brightness(${(1 - ease * 0.45).toFixed(2)})`;
    tile.backFace.style.filter = `brightness(${(0.65 + ease * 0.35).toFixed(2)})`;
  }

  statusEl.textContent = activeFlaps > 0 ? `CLATTERING · ${activeFlaps} CELLS` : 'LOCKED ON MOTTO';
  mottoIndexEl.textContent = `MOTTO 0${toPhrase + 1} / 0${MOTTOS.length}`;
  const mins = String(Math.floor(now / 60)).padStart(2, '0');
  const secs = (now % 60).toFixed(1).padStart(4, '0');
  clockEl.textContent = `${mins}:${secs}`;
}

render(0);

function loop(ms) {
  render(ms / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

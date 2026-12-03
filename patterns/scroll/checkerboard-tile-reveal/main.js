/**
 * Checkerboard tile reveal: an 8x5 grid of alternating obsidian and limestone tiles flips
 * open in 3D perspective across two staggered scroll beats (dark squares first, then light
 * squares) to reveal the underlying editorial hero plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds tile flips lag behind scroll
const COLS = 8; // horizontal tile count
const ROWS = 5; // vertical tile count
const DARK_BEAT = [0.02, 0.56]; // [start, end] scroll range for dark squares
const LIGHT_BEAT = [0.42, 0.96]; // [start, end] scroll range for light squares
const TILE_DURATION = 0.24; // local scroll duration for a single tile to finish its 90-deg flip
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const heroImg = document.querySelector('[data-hero-img]');
const heroCopy = document.querySelector('[data-hero-copy]');
const openEl = document.querySelector('[data-open]');
const beatEl = document.querySelector('[data-beat]');

const total = COLS * ROWS;
const maxDiag = COLS + ROWS - 2;
const rowLetters = 'ABCDE';
const tiles = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const isDark = (r + c) % 2 === 0;
    const el = document.createElement('div');
    el.className = isDark ? 'tile tile-dark' : 'tile tile-light';
    el.innerHTML = `<span class="tile-code">${rowLetters[r]}${c + 1}</span><span class="tile-mark"></span>`;
    board.appendChild(el);

    const [beatStart, beatEnd] = isDark ? DARK_BEAT : LIGHT_BEAT;
    const diag = isDark ? (r + c) / maxDiag : (maxDiag - (r + c)) / maxDiag;
    const start = beatStart + diag * (beatEnd - beatStart - TILE_DURATION);

    tiles.push({ el, isDark, start });
  }
}

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const state = { progress: 0 };

function apply(p) {
  let openCount = 0;

  tiles.forEach(({ el, isDark, start }) => {
    const raw = Math.max(0, Math.min(1, (p - start) / TILE_DURATION));
    const t = easeInOut(raw);
    if (raw > 0.65) openCount++;

    const angle = (isDark ? 92 : -92) * t;
    const alpha = raw > 0.84 ? Math.max(0, 1 - (raw - 0.84) / 0.16) : 1;

    gsap.set(el, {
      rotateY: isDark ? angle : 0,
      rotateX: isDark ? 0 : angle,
      scale: 1 - 0.08 * t,
      autoAlpha: alpha,
    });
  });

  gsap.set(heroImg, { scale: 1.12 - 0.12 * p });
  const copyFocus = Math.max(0.35, Math.min(1, 0.35 + p * 0.65));
  gsap.set(heroCopy, { scale: 0.94 + 0.06 * copyFocus, opacity: copyFocus });

  openEl.textContent = `${String(openCount).padStart(2, '0')} / ${total}`;
  if (p < 0.05) beatEl.textContent = 'BEAT 00 · CLOSED GRID';
  else if (p < 0.48) beatEl.textContent = 'BEAT 01 · DARK SQUARES FLIP';
  else if (p < 0.95) beatEl.textContent = 'BEAT 02 · LIGHT SQUARES FLIP';
  else beatEl.textContent = 'REVEALED · FULL HERO PLATE';
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});

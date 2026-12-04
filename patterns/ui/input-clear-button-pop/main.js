/**
 * Inline clear button. The × scales and un-rotates into place with a soft spring the moment
 * the field holds any text, folds away instantly on clear, and the handbook index below dims
 * non-matching rows so the filter reads as it types.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_DURATION = 1.5; // seconds the clear button takes to spring in
const POP_EASE = 'back.out(1.9)'; // spring on the clear button's arrival
const HIDE_DURATION = 0.35; // seconds the clear button takes to fold away
const FILTER_FADE = 0.45; // seconds a non-matching row takes to dim
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-search-input]');
const clear = document.querySelector('[data-clear]');
const rows = [...document.querySelectorAll('.hits li')];
const readout = document.querySelector('[data-readout]');

let shown = false;

function showClear() {
  shown = true;
  gsap.to(clear, {
    scale: 1,
    rotation: 0,
    opacity: 1,
    duration: POP_DURATION,
    ease: POP_EASE,
    pointerEvents: 'auto',
    overwrite: 'auto',
  });
}

function hideClear() {
  shown = false;
  gsap.to(clear, {
    scale: 0.4,
    rotation: -60,
    opacity: 0,
    duration: HIDE_DURATION,
    ease: 'power3.in',
    pointerEvents: 'none',
    overwrite: 'auto',
  });
}

function syncClear() {
  const shouldShow = input.value.length > 0;
  if (shouldShow === shown) return;
  if (shouldShow) showClear();
  else hideClear();
}

function applyFilter() {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let matches = 0;
  rows.forEach((row) => {
    const hay = row.dataset.title.toLowerCase();
    const hit = words.length === 0 || words.some((word) => hay.includes(word));
    if (hit) matches++;
    gsap.to(row, { opacity: hit ? 1 : 0.22, duration: FILTER_FADE, ease: 'power2.out', overwrite: 'auto' });
  });
  readout.textContent = `${matches} of ${rows.length}`;
}

input.addEventListener('input', () => {
  syncClear();
  applyFilter();
});

clear.addEventListener('click', () => {
  input.value = '';
  syncClear();
  applyFilter();
  input.focus();
});

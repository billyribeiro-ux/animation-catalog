/**
 * Watermark plate on a counter-slide. A plane 170% the size of the hero is filled
 * with outlined watermark tiles and visible only through a fixed radial mask. The
 * plane translates opposite to the pointer, so the marks drift backwards behind
 * the copy while the masked disc stays put.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILES = 26; // watermark repeats filling the plate
const SHIFT_X = 120; // max px the plate slides left/right
const SHIFT_Y = 72; // max px the plate slides up/down
const EASE = 0.09; // lerp factor; low values feel heavy
// ---------------------------------------------------------------------------------------------

const PHRASES = ['ATELIER NORD', 'ÉDITION 07', 'ARCHIVE', 'PLATE N° 046'];

const hero = document.querySelector('[data-hero]');
const tiles = document.querySelector('[data-tiles]');
const readoutX = document.querySelector('[data-px]');
const readoutY = document.querySelector('[data-py]');

const frag = document.createDocumentFragment();
for (let i = 0; i < TILES; i++) {
  const mark = document.createElement('span');
  mark.textContent = PHRASES[i % PHRASES.length];
  frag.appendChild(mark);
}
tiles.appendChild(frag);

const format = (value) => (value < 0 ? '' : '+') + value.toFixed(2);

let targetX = 0;
let targetY = 0;
let x = 0;
let y = 0;

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  targetX = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
  targetY = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
});

function frame() {
  x += (targetX - x) * EASE;
  y += (targetY - y) * EASE;
  tiles.style.transform = `translate3d(${(-x * SHIFT_X).toFixed(1)}px, ${(-y * SHIFT_Y).toFixed(1)}px, 0)`;
  readoutX.textContent = format(-x);
  readoutY.textContent = format(-y);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

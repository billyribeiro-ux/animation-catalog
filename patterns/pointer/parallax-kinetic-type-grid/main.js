/**
 * Kinetic type grid. Three planes of type sit at different depths over a poster:
 * an outlined word grid far back, a rotated serif couplet mid-field, and the sharp
 * headline in front. Each plane translates opposite to the pointer at its own
 * speed, so a hand movement shears the composition apart and lets it settle back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FAR_WORDS = ['TEMPO', 'RIFT', 'PULSE', 'STASIS', 'DRIFT', 'SWELL'];
const FAR_COUNT = 12; // outlined words filling the back plane
const FAR_SPEED = 16; // px the back plane travels per unit of pointer offset
const MID_SPEED = 42; // px the serif couplet travels
const NEAR_SPEED = 84; // px the headline travels
const EASE = 0.12; // lerp factor for every plane
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const far = document.querySelector('[data-far]');
const mid = document.querySelector('[data-mid]');
const near = document.querySelector('[data-near]');
const readoutX = document.querySelector('[data-rx]');
const readoutY = document.querySelector('[data-ry]');

const frag = document.createDocumentFragment();
for (let i = 0; i < FAR_COUNT; i++) {
  const word = document.createElement('span');
  word.textContent = FAR_WORDS[i % FAR_WORDS.length];
  frag.appendChild(word);
}
far.appendChild(frag);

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
  far.style.transform = `translate3d(${(-x * FAR_SPEED).toFixed(1)}px, ${(-y * FAR_SPEED * 0.7).toFixed(1)}px, 0)`;
  mid.style.transform = `translate3d(${(-x * MID_SPEED).toFixed(1)}px, ${(-y * MID_SPEED * 0.7).toFixed(1)}px, 0)`;
  near.style.transform = `translate3d(${(-x * NEAR_SPEED).toFixed(1)}px, ${(-y * NEAR_SPEED * 0.7).toFixed(1)}px, 0)`;
  readoutX.textContent = format(x);
  readoutY.textContent = format(y);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * Material-style indeterminate spinner. One SVG arc rotates around the ring while its
 * stroke-dasharray oscillates, so the arc breathes between a sliver and a wide hook with
 * round caps; a status line swaps phrases and an item counter ticks up beneath it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROT_SPEED = 320;    // average degrees per second of the arc's travel
const SPEED_WOBBLE = 130; // sinusoidal variation of that speed, degrees per second
const SWEEP_MIN = 12;     // smallest arc length, in pathLength units (0–100)
const SWEEP_MAX = 68;     // largest arc length
const OSC_HZ = 0.62;      // oscillations of the arc length per second
const ITEMS_PER_SECOND = 15; // library items processed per second
const PHRASE_GAP = 2.6;   // seconds between status phrases
// ---------------------------------------------------------------------------------------------

const PHRASES = ['Indexing photos…', 'Generating thumbnails…', 'Reading capture dates…', 'Almost ready…'];

const arc = document.querySelector('[data-arc]');
const statusEl = document.querySelector('[data-status]');
const countEl = document.querySelector('[data-count]');

let items = 214;
let phraseIndex = 0;
let angle = 0;
let last = performance.now();

setInterval(() => {
  statusEl.classList.add('out');
  setTimeout(() => {
    phraseIndex = (phraseIndex + 1) % PHRASES.length;
    statusEl.textContent = PHRASES[phraseIndex];
    statusEl.classList.remove('out');
  }, 360);
}, PHRASE_GAP * 1000);

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  angle = (angle + dt * (ROT_SPEED + SPEED_WOBBLE * Math.sin(t * 1.9))) % 360;
  const sweep = SWEEP_MIN + (SWEEP_MAX - SWEEP_MIN) * (0.5 + 0.5 * Math.sin(t * OSC_HZ * Math.PI * 2));
  arc.setAttribute('stroke-dasharray', `${sweep.toFixed(2)} ${(100 - sweep).toFixed(2)}`);
  arc.setAttribute('stroke-dashoffset', (-(angle / 3.6)).toFixed(2));

  items = Math.min(2431, items + dt * ITEMS_PER_SECOND);
  countEl.textContent = Math.floor(items).toLocaleString('en-US');

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

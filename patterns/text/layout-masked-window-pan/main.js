/**
 * Masked window pan. Two giant type strips — one solid, one outlined — pan endlessly in
 * opposite directions behind a centered frosted card. The card's backdrop blur turns the
 * streaming letterforms into soft light behind the copy, which stays fixed and legible.
 */
// --- Tunables ---------------------------------------------------------------------------------
const UNIT = 'VERRE — <span class="hl">LIGHT</span> — VERRE — GLASS — ';
const REPEATS = 4; // copies of the unit per strip; one unit = the seamless loop length
const SPEED_A = 80; // px/s the solid strip pans
const SPEED_B = 46; // px/s the outline strip pans
const DRIFT = 12; // px of vertical sway
const DRIFT_SPEED = 0.35; // rad/s of the sway
const START_AT = 5; // seconds into the loop the page appears, so frame one is mid-stream
// ---------------------------------------------------------------------------------------------

const stripA = document.querySelector('[data-strip="a"]');
const stripB = document.querySelector('[data-strip="b"]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const speedScale = reduced ? 0.25 : 1;

stripA.innerHTML = UNIT.repeat(REPEATS);
stripB.innerHTML = UNIT.repeat(REPEATS);

let unitA = 1;
let unitB = 1;
function measure() {
  unitA = Math.max(1, stripA.offsetWidth / REPEATS);
  unitB = Math.max(1, stripB.offsetWidth / REPEATS);
}
measure();

function frame(nowMs) {
  const t = START_AT + ((nowMs / 1000) * speedScale);
  const xa = -((t * SPEED_A) % unitA);
  const xb = -unitB + ((t * SPEED_B) % unitB);
  const ya = Math.sin(t * DRIFT_SPEED) * DRIFT;
  const yb = Math.cos(t * DRIFT_SPEED * 0.8) * DRIFT;
  stripA.style.transform =
    'translate3d(' + xa.toFixed(2) + 'px,' + ya.toFixed(2) + 'px,0)';
  stripB.style.transform =
    'translate3d(' + xb.toFixed(2) + 'px,' + yb.toFixed(2) + 'px,0)';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', measure);

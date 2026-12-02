/**
 * Ribbon Wrap Marquee.
 * Drives two intersecting diagonal text bands in opposite directions with seamless modulo
 * wrapping while CSS difference compositing creates crisp polarity inversion at the crossing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_A = 165; // pixels per second for the ascending diagonal ribbon
const SPEED_B = 195; // pixels per second for the descending diagonal ribbon
const ANGLE_DEG = 12; // symmetric tilt angle in degrees of the two intersecting ribbons
// ---------------------------------------------------------------------------------------------

const ribbonA = document.querySelector('[data-ribbon="a"]');
const ribbonB = document.querySelector('[data-ribbon="b"]');
const trackA = document.querySelector('[data-track="a"]');
const trackB = document.querySelector('[data-track="b"]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

ribbonA.style.transform = `translateY(-50%) rotate(${-ANGLE_DEG}deg)`;
ribbonB.style.transform = `translateY(-50%) rotate(${ANGLE_DEG}deg)`;

let loopA = 1;
let loopB = 1;
const startTime = performance.now();

function measure() {
  const groupA = trackA.firstElementChild;
  const groupB = trackB.firstElementChild;
  loopA = Math.max(1, groupA.getBoundingClientRect().width);
  loopB = Math.max(1, groupB.getBoundingClientRect().width);
}

function render(seconds) {
  const t = reduced ? 0 : seconds;
  // Ribbon A scrolls left; Ribbon B scrolls right in seamless modulo space.
  const xA = -((t * SPEED_A) % loopA);
  const xB = -loopB + ((t * SPEED_B) % loopB);

  trackA.style.transform = `translate3d(${xA.toFixed(2)}px, 0, 0)`;
  trackB.style.transform = `translate3d(${xB.toFixed(2)}px, 0, 0)`;
}

function frame(now) {
  render((now - startTime) / 1000);
  if (!reduced) requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  measure();
  render(0);
  if (!reduced) requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  measure();
  render((performance.now() - startTime) / 1000);
});

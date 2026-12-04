/**
 * Typing indicator dots. All three dots ride the same sine wave, each a fraction of a phase
 * behind its neighbour, and their opacity follows the same wave, so the group reads as one
 * smooth overlapping pulse rather than three independent bounces. Driven by
 * requestAnimationFrame so the wave never snaps between frames.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMPLITUDE = 11;    // px a dot lifts at the top of the wave
const PERIOD = 1.05;     // seconds for one full wave
const PHASE_STEP = 0.62; // radians between neighbouring dots
const MIN_OPACITY = 0.2; // opacity at the trough of the wave
const MIN_SCALE = 0.65;  // dot scale at the trough
const MAX_SCALE = 1.35;  // dot scale at the crest
// ---------------------------------------------------------------------------------------------

const dots = [...document.querySelectorAll('[data-dot]')];

function frame(nowMs) {
  const t = nowMs / 1000;
  dots.forEach((dot, index) => {
    const wave = Math.sin((t / PERIOD) * Math.PI * 2 - index * PHASE_STEP) * 0.5 + 0.5;
    const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * wave;
    dot.style.transform = `translateY(${(-AMPLITUDE * wave).toFixed(2)}px) scale(${scale.toFixed(3)})`;
    dot.style.opacity = (MIN_OPACITY + (1 - MIN_OPACITY) * wave).toFixed(3);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

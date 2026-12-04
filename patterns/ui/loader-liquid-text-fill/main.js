/**
 * Liquid text fill loader. The word LOADING is an SVG clip; inside it, two sine-surface
 * paths wobble and rise with the progress, bubbles climb the liquid, and the percentage and
 * brew-stage caption read off the same clock. The whole run is a pure function of time and
 * loops: rise, hold, drain, rest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 6.8; // seconds to fill from empty to full
const HOLD = 1.2; // seconds sitting at 100%
const DRAIN = 1.0; // seconds to empty again
const REST = 0.6; // seconds of quiet before the next pour
const TOP_Y = 62; // liquid surface y when full (viewBox units)
const EMPTY_Y = 334; // surface y when empty, just below the clip
const AMP = 7; // resting wave amplitude
// ---------------------------------------------------------------------------------------------

const LOOP = RISE + HOLD + DRAIN + REST;
const STAGES = ['grinding the beans', 'pulling the shot', 'steaming the milk', 'pouring the art', 'warming the cup', 'serving it hot'];

const liquid = document.querySelector('[data-liquid]');
const deep = document.querySelector('[data-deep]');
const bubbles = [...document.querySelectorAll('[data-bubble]')];
const pctEl = document.querySelector('[data-pct]');
const stageEl = document.querySelector('[data-stage]');
let lastShown = -1;

function progressAt(t) {
  if (t < RISE) return t / RISE;
  if (t < RISE + HOLD) return 1;
  if (t < RISE + HOLD + DRAIN) {
    const x = (t - RISE - HOLD) / DRAIN;
    return 1 - x * x;
  }
  return 0;
}

function wave(surfaceY, phase, amp) {
  let d = `M -60 ${surfaceY.toFixed(1)}`;
  for (let x = -60; x <= 1260; x += 30) {
    const y = surfaceY + amp * Math.sin(x * 0.012 + phase) + amp * 0.45 * Math.sin(x * 0.027 - phase * 1.7);
    d += ` L ${x} ${y.toFixed(1)}`;
  }
  d += ' L 1260 380 L -60 380 Z';
  return d;
}

function frame(now) {
  const t = (now / 1000) % LOOP;
  const p = progressAt(t);
  const surface = EMPTY_Y - (EMPTY_Y - TOP_Y) * p;
  const draining = t > RISE + HOLD && t < RISE + HOLD + DRAIN;
  const amp = draining ? 16 : AMP * (0.85 + 0.3 * Math.sin(now * 0.0004));

  liquid.setAttribute('d', wave(surface, now * 0.0021, amp));
  deep.setAttribute('d', wave(surface - 7, now * 0.0021 + 1.3, amp * 1.18));

  // bubbles climb from the body of the liquid up towards the surface; the clip hides them
  // whenever they would poke out above it
  const depth = Math.max(10, EMPTY_Y - surface - 26);
  bubbles.forEach((b, i) => {
    const speed = 26 + i * 9;
    const cycle = (now * 0.001 * speed + i * 97) % Math.max(depth, 30);
    const bx = 180 + i * 230 + Math.sin(now * 0.0012 + i * 2.1) * 26;
    const by = surface + 22 + depth - cycle;
    b.setAttribute('cx', bx.toFixed(1));
    b.setAttribute('cy', by.toFixed(1));
  });

  const shown = Math.round(p * 100);
  if (shown !== lastShown) {
    lastShown = shown;
    pctEl.textContent = String(shown);
    stageEl.textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(p * STAGES.length))];
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

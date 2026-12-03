/**
 * Projected-film flicker. Every film frame draws a new exposure from a held-step table, and
 * the draw lands on two paint channels at once: the still's brightness filter sinks and
 * recovers, and a black shade over the frame thickens with the dips — quantised to 24 fps,
 * which is what reads as projected film rather than as a dimmer. A faint transform breath
 * adds the weave of a print sitting in a worn gate. The exposure meter mirrors the table.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FPS = 24; // frames per second the flicker is quantised to
const CYCLE_MS = 1234; // ms per draw cycle — deliberately off-rhythm with any capture gap
const DRIFT = 0.06; // slow lamp wander layered over the frame-to-frame draw
const DIM = 0.22; // how far below full the brightness filter can sink
const SHADE_DEPTH = 0.26; // peak black-shade alpha at the deepest dip
const WEAVE = 0.012; // peak scale breath of the still (gate weave)
const EV_SCALE = 7.5; // readout gain: exposure delta to EV
// One exposure draw per film frame, cycling once per CYCLE_MS.
const LEVELS = [
  0.2, 0.75, 0.35, 0.9, 0.1, 0.6, 0.3, 0.97, 0.15, 0.8, 0.25, 0.88,
  0.05, 0.7, 0.4, 1, 0.18, 0.85, 0.32, 0.95, 0.08, 0.65, 0.45, 0.92,
];
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-film]');
const shade = document.querySelector('[data-shade]');
const evValue = document.querySelector('[data-ev-value]');
const fill = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const STEP = CYCLE_MS / FPS; // ms one draw holds

function render(now) {
  const index = Math.floor((now % CYCLE_MS) / STEP) % LEVELS.length;
  const drift = Math.sin((now / 1000) * 0.7) * DRIFT + Math.sin((now / 1000) * 0.19 + 1.3) * DRIFT * 0.6;
  const draw = clamp01(LEVELS[index] + drift);
  img.style.filter = `brightness(${(1 - DIM + DIM * draw).toFixed(3)})`;
  img.style.transform = `scale(${(1 + WEAVE * draw).toFixed(4)})`;
  shade.style.backgroundColor = `rgba(4, 4, 6, ${(SHADE_DEPTH * (1 - draw)).toFixed(3)})`;
  const delta = (draw - 0.6) * EV_SCALE;
  evValue.textContent = `${delta >= 0 ? '+' : '-'}${Math.abs(delta).toFixed(2)} EV`;
  fill.style.transform = `scaleX(${clamp01(draw).toFixed(3)})`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(500); // one calm reading, no loop
} else {
  const frame = (now) => {
    render(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

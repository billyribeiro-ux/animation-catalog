/**
 * Layered Parallax Triptych: three side-by-side vertical crops of a wide landscape drift along
 * staggered harmonic curves at distinct parallax speeds, breaking and rejoining the horizon
 * across the architectural gutters in a continuous loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_PERIOD = 5.4; // seconds for the fundamental drift cycle
const SPEEDS = [0.85, 1.35, 0.62]; // relative drift speed multiplier per vertical crop
const PHASES = [0.15, 1.9, 3.65]; // starting phase in radians so crops open clearly staggered
const DRIFT_X_PX = [92, 128, 76]; // horizontal pan amplitude in pixels per panel
const DRIFT_Y_PX = [16, 24, 14]; // vertical parallax breath amplitude in pixels
const PANEL_FLOAT_PX = [10, -14, 12]; // subtle vertical counter-drift of the window frames
// ---------------------------------------------------------------------------------------------

const triptych = document.querySelector('[data-triptych]');
const panels = [...document.querySelectorAll('[data-panel]')].map((el, index) => ({
  el,
  win: el.querySelector('[data-window]'),
  slice: el.querySelector('[data-slice]'),
  readout: el.querySelector('[data-readout]'),
  index,
  baseLeft: 0,
  panoW: 1,
}));

function layout() {
  const sampleWin = panels[0].win;
  const winW = Math.max(1, sampleWin.clientWidth);
  const maxAmp = Math.max(...DRIFT_X_PX);
  // Wide enough so all 3 crops fit side-by-side with generous margin on both ends for panning.
  const panoW = winW * 3 + maxAmp * 2.6;
  const sideMargin = maxAmp * 1.3;

  panels.forEach((p, idx) => {
    p.panoW = panoW;
    p.slice.style.width = `${panoW}px`;
    p.baseLeft = -(sideMargin + idx * winW);
  });
}

const start = performance.now();

function render(elapsedSec) {
  const omega = (Math.PI * 2) / BASE_PERIOD;
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    const angle = elapsedSec * omega * SPEEDS[i] + PHASES[i];
    const dx = Math.sin(angle) * DRIFT_X_PX[i];
    const dy = Math.cos(angle * 0.85 + i * 0.7) * DRIFT_Y_PX[i];
    const frameY = Math.sin(angle * 0.65) * PANEL_FLOAT_PX[i];

    p.slice.style.transform = `translate3d(${(p.baseLeft + dx).toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
    p.win.style.transform = `translate3d(0, ${frameY.toFixed(2)}px, 0)`;

    const sign = dx >= 0 ? '+' : '-';
    p.readout.textContent = `${sign}${Math.abs(dx).toFixed(1).padStart(4, '0')} px · ${SPEEDS[i].toFixed(2)}×`;
  }
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render((performance.now() - start) / 1000);
}).observe(triptych);

function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

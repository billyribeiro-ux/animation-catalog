/**
 * Analog vignette light leak.
 * Three seamless radial crimson, scarlet, and amber optical leaks drift organically in screen
 * blend mode across a high-contrast silver-gelatin monochrome plate with stepped film grain.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SEC = 4.6; // primary organic drift period in seconds
const CRIMSON_TRAVEL_X = 28; // horizontal % travel of the crimson edge leak
const AMBER_TRAVEL_X = 30; // horizontal % travel of the amber edge leak
const VERTICAL_SWAY = 18; // vertical % sway for the drifting blooms
const LEAK_STRENGTH = 0.96; // peak opacity of the screen-blended optical leaks
const GRAIN_FPS = 12; // frame rate for analog film-grain stepping
// ---------------------------------------------------------------------------------------------

const crimson = document.querySelector('[data-crimson]');
const amber = document.querySelector('[data-amber]');
const scarlet = document.querySelector('[data-scarlet]');
const grain = document.querySelector('[data-grain]');
const driftOut = document.querySelector('[data-drift]');
const bloomOut = document.querySelector('[data-bloom]');

let lastGrainStep = -1;

function render(nowSec) {
  const phase = (nowSec / CYCLE_SEC) * Math.PI * 2;
  const sub = phase * 0.72 + 1.2;

  const cx = Math.sin(phase) * CRIMSON_TRAVEL_X;
  const cy = Math.cos(sub) * VERTICAL_SWAY;
  const cScale = 1.0 + 0.2 * Math.sin(phase + 0.5);
  const cOp = LEAK_STRENGTH * (0.32 + 0.68 * (0.5 + 0.5 * Math.sin(phase + 0.3)));

  const ax = Math.cos(phase + 0.9) * AMBER_TRAVEL_X;
  const ay = Math.sin(sub + 1.1) * VERTICAL_SWAY;
  const aScale = 1.02 + 0.22 * Math.cos(phase - 0.4);
  const aOp = LEAK_STRENGTH * (0.28 + 0.72 * (0.5 + 0.5 * Math.cos(phase - 0.7)));

  const sx = Math.sin(phase * 0.9 + 2.3) * 26;
  const sy = Math.cos(phase * 0.8 + 0.6) * 14;
  const sOp = LEAK_STRENGTH * (0.22 + 0.66 * (0.5 + 0.5 * Math.sin(phase + 2.2)));

  crimson.style.transform = `translate3d(${cx.toFixed(2)}%, ${cy.toFixed(2)}%, 0) scale(${cScale.toFixed(3)})`;
  crimson.style.opacity = cOp.toFixed(3);

  amber.style.transform = `translate3d(${ax.toFixed(2)}%, ${ay.toFixed(2)}%, 0) scale(${aScale.toFixed(3)})`;
  amber.style.opacity = aOp.toFixed(3);

  scarlet.style.transform = `translate3d(${sx.toFixed(2)}%, ${sy.toFixed(2)}%, 0) scale(${(1.0 + 0.16 * Math.sin(phase + 1.5)).toFixed(3)})`;
  scarlet.style.opacity = sOp.toFixed(3);

  const grainStep = Math.floor(nowSec * GRAIN_FPS);
  if (grainStep !== lastGrainStep) {
    lastGrainStep = grainStep;
    const gx = ((grainStep * 37) % 19) - 9;
    const gy = ((grainStep * 53) % 17) - 8;
    grain.style.transform = `translate3d(${gx}%, ${gy}%, 0)`;
  }

  driftOut.textContent = cx >= 0 ? `+${cx.toFixed(1)}%` : `${cx.toFixed(1)}%`;
  bloomOut.textContent = ((cOp + aOp + sOp) / 3).toFixed(2);
}

render(0.2);

function tick(now) {
  render(now / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

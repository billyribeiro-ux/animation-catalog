/**
 * Venetian blinds. One slat angle, read off the pointer's height inside the window: high
 * pointer, slats tip open and the lamp behind them floods the wall with projected streaks;
 * low pointer, they close to slivers. The streak field and the room wash are plain gradient
 * layers whose opacity follows the same angle, so one value drives the whole scene.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLATS = 24; // slats in the headrail
const OPEN_ANGLE = 78; // degrees a slat tips at full open
const OPEN_LOW = 0.42; // pointer height in the window where slats are fully open
const OPEN_HIGH = 0.78; // pointer height where they are fully shut
const SWELL = 0.95; // how much closed slats swell to swallow the gaps
const FOLLOW = 0.1; // fraction of the remaining angle covered each frame
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('[data-window]');
const blinds = document.querySelector('[data-blinds]');
const streaks = document.querySelector('[data-streaks]');
const wash = document.querySelector('[data-wash]');
const glasslight = document.querySelector('[data-glasslight]');
const angleOut = document.querySelector('[data-angle]');
const dayOut = document.querySelector('[data-day]');

const slatEls = [];
for (let i = 0; i < SLATS; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  blinds.appendChild(slat);
  slatEls.push(slat);
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const map = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

let py = 40;
let angle = 0;

window.addEventListener('pointermove', (event) => {
  py = event.clientY;
});

function frame() {
  const rect = windowEl.getBoundingClientRect();
  // 0 at the headrail, 1 at the sill. The open range sits in the middle of the pane so a
  // short pointer travel sweeps the room from flood-lit to shut.
  const t = clamp((py - rect.top) / rect.height, 0, 1);
  const target = -OPEN_ANGLE * clamp(map(t, OPEN_LOW, OPEN_HIGH, 1, 0), 0, 1);
  angle += (target - angle) * FOLLOW;
  const open = clamp(-angle / OPEN_ANGLE, 0, 1);

  // Closed slats swell so their faces overlap and swallow the gaps entirely.
  const transform = `rotateX(${angle.toFixed(1)}deg) scaleY(${(1 + (1 - open) * SWELL).toFixed(3)})`;
  for (const slat of slatEls) slat.style.transform = transform;

  streaks.style.opacity = (open * 0.95).toFixed(3);
  wash.style.opacity = (open * 0.9).toFixed(3);
  glasslight.style.opacity = (open * 0.5).toFixed(3);
  angleOut.textContent = `−${Math.abs(angle).toFixed(0)}°`;
  dayOut.textContent = `${Math.round(open * 100)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

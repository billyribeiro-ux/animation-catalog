/**
 * Gradient hue flow.
 *
 * Continuously rotates four HSL color stops around the 360-degree hue wheel and feeds them
 * into a background-clipped display headline, keeping saturation and lightness balanced across
 * every phase of the rainbow loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SEC = 3.2; // seconds for a full 360-degree hue rotation
const STOP_SPREAD = 78; // degrees between consecutive gradient color stops
const START_HUE = 10; // initial base hue in degrees
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('[data-hue-title]');
const marker = document.querySelector('[data-marker]');
const degOut = document.querySelector('[data-deg]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startMs = performance.now();

function update(elapsedSec) {
  const hue = (START_HUE + (elapsedSec / CYCLE_SEC) * 360) % 360;
  title.style.setProperty('--h0', `${hue.toFixed(1)}deg`);
  title.style.setProperty('--h1', `${((hue + STOP_SPREAD) % 360).toFixed(1)}deg`);
  title.style.setProperty('--h2', `${((hue + STOP_SPREAD * 2) % 360).toFixed(1)}deg`);
  title.style.setProperty('--h3', `${((hue + STOP_SPREAD * 3) % 360).toFixed(1)}deg`);

  marker.style.left = `${((hue / 360) * 100).toFixed(2)}%`;
  degOut.textContent = `${String(Math.round(hue) % 360).padStart(3, '0')}°`;
}

update(0);

if (!reduced) {
  gsap.ticker.add(() => {
    update((performance.now() - startMs) / 1000);
  });
}

/**
 * Framed gallery mat zoom.
 *
 * The framed archival print breathes smoothly inside a 45-degree beveled cotton mat while a warm
 * gallery ceiling spotlight glides across the plaster wall, shifting both the glass reflection
 * and the frame's cast shadow in real time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_PERIOD = 4.6; // seconds for one full zoom & wall-spotlight sweep cycle
const ZOOM_RANGE = 0.16; // additional scale at peak inhale (1.00 -> 1.16)
const LIGHT_TRAVEL_PCT = 28; // horizontal spotlight swing from center (%)
const SHADOW_SHIFT_PX = 28; // max horizontal frame cast-shadow shift (px)
// ---------------------------------------------------------------------------------------------

const gallery = document.querySelector('[data-gallery]');
const printEl = document.querySelector('[data-print]');
const scaleEl = document.querySelector('[data-scale]');
const spotEl = document.querySelector('[data-spot]');

const startMs = performance.now();

function update() {
  const elapsed = (performance.now() - startMs) / 1000;
  const phase = (elapsed / BREATH_PERIOD) * Math.PI * 2;

  // Smooth cosine breath: starts near 1.00x at left light and rises smoothly across captures.
  const breath = 0.5 - 0.5 * Math.cos(phase);
  const scale = 1 + breath * ZOOM_RANGE;
  const panX = Math.sin(phase) * 1.4;
  const panY = (breath - 0.5) * -2.2;

  const spotX = 50 - Math.cos(phase) * LIGHT_TRAVEL_PCT;
  const spotY = 20 + Math.sin(phase * 0.5) * 8;
  const shadowX = ((50 - spotX) / LIGHT_TRAVEL_PCT) * SHADOW_SHIFT_PX;
  const sheenX = 18 + breath * 64;

  printEl.style.transform = `translate3d(${panX.toFixed(2)}%, ${panY.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
  gallery.style.setProperty('--spot-x', `${spotX.toFixed(2)}%`);
  gallery.style.setProperty('--spot-y', `${spotY.toFixed(2)}%`);
  gallery.style.setProperty('--shadow-x', `${shadowX.toFixed(1)}px`);
  gallery.style.setProperty('--sheen-x', `${sheenX.toFixed(1)}%`);

  scaleEl.textContent = `${scale.toFixed(2)}×`;
  spotEl.textContent = `${String(Math.round(spotX)).padStart(2, '0')}% · WARM 3000K`;
}

update();
gsap.ticker.add(update);

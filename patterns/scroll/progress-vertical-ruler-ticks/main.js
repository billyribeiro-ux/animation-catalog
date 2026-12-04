/**
 * Architectural ruler on the viewport edge.
 *
 * A fixed ruler strip runs down the left edge. Inside it, a tall tick track translates
 * vertically with scroll — 1px of scroll moves the ruler 1px, so the document itself becomes
 * the ruler's scale. Ticks repeat every 10/50/100px like millimetre markings, labels number
 * each centimetre, and a fixed red marker at mid-height reads the position, with a live
 * percentage chip riding on it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MINOR = 10; // px between minor ticks (1 scroll px = 1 ruler px)
const MED = 50; // px between medium ticks
const MAJOR = 100; // px between major ticks and labels
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const layers = [...document.querySelectorAll('[data-layer]')];
const labels = document.querySelector('[data-labels]');
const readout = document.querySelector('[data-readout]');

let trackH = 0;

function layout() {
  const range = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  trackH = window.innerHeight + range;
  track.style.height = `${trackH}px`;
  layers.forEach((layer) => (layer.style.height = `${trackH}px`));
  labels.textContent = '';
  for (let y = MAJOR; y < trackH; y += MAJOR) {
    const span = document.createElement('span');
    span.textContent = String(y).padStart(4, '0');
    span.style.top = `${y}px`;
    labels.appendChild(span);
  }
}

function frame() {
  const range = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const p = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
  track.style.transform = `translateY(${(-p * (trackH - window.innerHeight)).toFixed(1)}px)`;
  const text = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  if (readout.textContent !== text) readout.textContent = text;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);

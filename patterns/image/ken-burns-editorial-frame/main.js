/**
 * Ken Burns editorial frame: smoothly pans and zooms a high-contrast architectural plate across
 * curated focal stops while a thin crop reticle tracks the active point of interest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEG_DURATION = 2.6; // seconds to glide between consecutive focal keyframes
const KEYFRAMES = [
  { label: 'Stop 01 · West Arcade', scale: 1.10, panX: 4.5, panY: 3.5, focusX: 0.28, focusY: 0.34 },
  { label: 'Stop 02 · Crown Rhythm', scale: 1.44, panX: -8.5, panY: -5.0, focusX: 0.72, focusY: 0.42 },
  { label: 'Stop 03 · Lower Plinth', scale: 1.24, panX: -2.0, panY: 7.2, focusX: 0.48, focusY: 0.68 },
];
// ---------------------------------------------------------------------------------------------

const aperture = document.querySelector('[data-aperture]');
const plate = document.querySelector('[data-plate]');
const reticle = document.querySelector('[data-reticle]');
const tagEl = document.querySelector('[data-tag]');
const zoomEl = document.querySelector('[data-zoom]');
const coordsEl = document.querySelector('[data-coords]');
const phaseEl = document.querySelector('[data-phase]');
const stopTitleEl = document.querySelector('[data-stop-title]');

const TOTAL_CYCLE = LEG_DURATION * KEYFRAMES.length;
let startSec = null;

let boxW = 1;
let boxH = 1;

function measure() {
  boxW = Math.max(1, aperture.clientWidth);
  boxH = Math.max(1, aperture.clientHeight);
}

function easeInOutSine(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function render(nowSec) {
  if (startSec === null) startSec = nowSec;
  const raw = Math.max(0, nowSec - startSec);
  const elapsed = ((raw % TOTAL_CYCLE) + TOTAL_CYCLE) % TOTAL_CYCLE;
  const legFloat = elapsed / LEG_DURATION;
  const idxA = Math.floor(legFloat) % KEYFRAMES.length;
  const idxB = (idxA + 1) % KEYFRAMES.length;
  const localT = legFloat - Math.floor(legFloat);
  const eased = easeInOutSine(localT);

  const a = KEYFRAMES[idxA];
  const b = KEYFRAMES[idxB];

  const scale = lerp(a.scale, b.scale, eased);
  const panX = lerp(a.panX, b.panX, eased);
  const panY = lerp(a.panY, b.panY, eased);

  // Reticle tracks slightly ahead with a gentle cubic curve so its focal lock feels intentional.
  const retEase = localT * localT * (3 - 2 * localT);
  const fx = lerp(a.focusX, b.focusX, retEase);
  const fy = lerp(a.focusY, b.focusY, retEase);

  plate.style.transform = `translate3d(${panX.toFixed(2)}%, ${panY.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
  reticle.style.transform = `translate3d(${(fx * boxW).toFixed(1)}px, ${(fy * boxH).toFixed(1)}px, 0)`;

  const active = localT < 0.5 ? a : b;
  const activeIdx = localT < 0.5 ? idxA : idxB;
  tagEl.textContent = `F${activeIdx + 1} · ${scale.toFixed(2)}×`;
  zoomEl.textContent = `${scale.toFixed(2)}×`;
  coordsEl.textContent = `${Math.round(fx * 100)}%, ${Math.round(fy * 100)}%`;
  phaseEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(KEYFRAMES.length).padStart(2, '0')}`;
  stopTitleEl.textContent = active.label;
}

new ResizeObserver(measure).observe(aperture);
measure();
render(performance.now() / 1000);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

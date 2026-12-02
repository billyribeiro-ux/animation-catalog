/**
 * Image crop frame with damped zoom and clamped pan.
 *
 * Dragging inside the darkroom viewport pans the underlying photograph beneath a fixed
 * rule-of-thirds crop aperture with boundary clamping so the frame never exposes empty space.
 * Dragging also gently engages focus-zoom feedback, while the slider, mouse wheel and aspect
 * ratio pills animate framing changes smoothly with GSAP.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_W = 820; // base photo layer width in px at 1x zoom
const BASE_H = 512; // base photo layer height in px at 1x zoom
const INITIAL_ZOOM = 1.65; // opening magnification factor
const MIN_ZOOM = 1.05; // minimum zoom factor
const MAX_ZOOM = 2.6; // maximum zoom factor
const PAN_DAMP = 0.24; // interpolation factor for smooth damped pan/zoom follow
const DRAG_ZOOM_GAIN = 0.0014; // subtle extra magnification per px dragged to show zoom + pan together
// ---------------------------------------------------------------------------------------------

const viewportEl = document.querySelector('[data-viewport]');
const photoEl = document.querySelector('[data-photo]');
const frameEl = document.querySelector('[data-frame]');
const coordsEl = document.querySelector('[data-coords]');
const hudEl = document.querySelector('[data-hud]');
const zoomValEl = document.querySelector('[data-zoom-val]');
const zoomSlider = document.querySelector('[data-zoom-slider]');
const ratioValEl = document.querySelector('[data-ratio-val]');
const outSizeEl = document.querySelector('[data-out-size]');
const panBoxEl = document.querySelector('[data-pan-box]');
const ratioBtns = [...document.querySelectorAll('.ratio-btn')];

const frame = { w: 540, h: 360 };
const target = { x: 150, y: 10, zoom: INITIAL_ZOOM };
const current = { x: 150, y: 10, zoom: INITIAL_ZOOM };

let panning = false;
let startPtrX = 0;
let startPtrY = 0;
let startPanX = 0;
let startPanY = 0;
let startZoom = INITIAL_ZOOM;

function clampPan(x, y, zoom) {
  const scaledW = BASE_W * zoom;
  const scaledH = BASE_H * zoom;
  const maxX = Math.max(0, (scaledW - frame.w) * 0.5);
  const maxY = Math.max(0, (scaledH - frame.h) * 0.5);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

function minZoomForFrame() {
  return Math.max(MIN_ZOOM, frame.w / BASE_W + 0.02, frame.h / BASE_H + 0.02);
}

function formatSigned(val) {
  const n = Math.round(val);
  return n >= 0 ? `+${n}` : `${n}`;
}

function syncReadouts() {
  const xStr = formatSigned(current.x);
  const yStr = formatSigned(current.y);
  const zStr = `${current.zoom.toFixed(2)}×`;
  coordsEl.textContent = `X ${xStr} px · Y ${yStr} px · ${zStr}`;
  zoomValEl.textContent = zStr;
  panBoxEl.textContent = `${xStr}, ${yStr}`;
  zoomSlider.value = String(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current.zoom)).toFixed(2));
}

function applyTransform() {
  gsap.set(photoEl, { x: current.x, y: current.y, scale: current.zoom });
  syncReadouts();
}

function setZoom(nextZoom) {
  const lo = minZoomForFrame();
  target.zoom = Math.max(lo, Math.min(MAX_ZOOM, nextZoom));
  const clamped = clampPan(target.x, target.y, target.zoom);
  target.x = clamped.x;
  target.y = clamped.y;
}

viewportEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  panning = true;
  startPtrX = e.clientX;
  startPtrY = e.clientY;
  startPanX = target.x;
  startPanY = target.y;
  startZoom = target.zoom;
  viewportEl.classList.add('is-panning');
  hudEl.textContent = 'Reframing inside rule-of-thirds aperture…';
});

window.addEventListener('pointermove', (e) => {
  if (!panning) return;
  const dx = e.clientX - startPtrX;
  const dy = e.clientY - startPtrY;
  const dist = Math.hypot(dx, dy);
  const nextZoom = Math.min(MAX_ZOOM, startZoom + dist * DRAG_ZOOM_GAIN);
  target.zoom = nextZoom;
  const clamped = clampPan(startPanX + dx * 1.35, startPanY + dy * 1.35, nextZoom);
  target.x = clamped.x;
  target.y = clamped.y;
});

function stopPan() {
  if (!panning) return;
  panning = false;
  viewportEl.classList.remove('is-panning');
  hudEl.textContent = 'Drag image to pan · Scroll or slide to zoom';
}

window.addEventListener('pointerup', stopPan);
window.addEventListener('pointercancel', stopPan);

viewportEl.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    setZoom(target.zoom - e.deltaY * 0.0012);
  },
  { passive: false },
);

zoomSlider.addEventListener('input', () => setZoom(Number(zoomSlider.value)));
document.querySelector('[data-zoom-in]').addEventListener('click', () => setZoom(target.zoom + 0.2));
document.querySelector('[data-zoom-out]').addEventListener('click', () => setZoom(target.zoom - 0.2));

ratioBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    ratioBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    frame.w = Number(btn.dataset.w);
    frame.h = Number(btn.dataset.h);
    ratioValEl.textContent = btn.dataset.label;
    outSizeEl.textContent = `${Math.round(frame.w * 2.22)} × ${Math.round(frame.h * 2.22)}`;
    gsap.to(frameEl, { width: frame.w, height: frame.h, duration: 0.42, ease: 'power3.out' });
    setZoom(Math.max(target.zoom, minZoomForFrame()));
  });
});

document.querySelector('[data-reset]').addEventListener('click', () => {
  target.zoom = INITIAL_ZOOM;
  target.x = 150;
  target.y = 10;
  hudEl.textContent = 'Crop reset to default framing';
});

document.querySelector('[data-apply]').addEventListener('click', () => {
  hudEl.textContent = `Saved ${outSizeEl.textContent} crop at ${current.zoom.toFixed(2)}×`;
  gsap.fromTo(frameEl, { borderColor: '#34d399' }, { borderColor: 'rgba(255,255,255,0.92)', duration: 0.9 });
});

applyTransform();

gsap.ticker.add(() => {
  current.x += (target.x - current.x) * PAN_DAMP;
  current.y += (target.y - current.y) * PAN_DAMP;
  current.zoom += (target.zoom - current.zoom) * PAN_DAMP;
  applyTransform();
});

/**
 * Live type-scale slider. Pressing the track jumps the thumb there and dragging maps the
 * pointer to a modular-scale ratio; the displayed ratio chases the target through a lerp, so
 * the whole specimen — display line, subhead, body, caption — grows and re-lines smoothly
 * while the readout ticks in the corner. The nearest named musical interval highlights.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_RATIO = 1.1;
const MAX_RATIO = 1.55;
const BASE = 17; // px of the body step at ratio 1
const LERP = 0.12; // fraction of the remaining distance covered per frame
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const ratioEl = document.querySelector('[data-ratio]');
const pxEl = document.querySelector('[data-px]');
const sized = [...document.querySelectorAll('[data-size]')];
const ticks = [...document.querySelectorAll('.tick')];

let target = 1.25;
let shown = 1.25;
let dragging = false;
let rafId = 0;

const frac = (ratio) => (ratio - MIN_RATIO) / (MAX_RATIO - MIN_RATIO);

function apply() {
  const f = frac(shown);
  gsap.set(thumb, { x: f * track.clientWidth });
  gsap.set(fill, { scaleX: f });
  sized.forEach((el) => {
    const step = Number(el.dataset.size);
    el.style.fontSize = `${(BASE * (shown ** step)).toFixed(2)}px`;
  });
  ratioEl.textContent = shown.toFixed(3);
  pxEl.textContent = `${Math.round(BASE * shown)} px`;
  const nearest = ticks.reduce((a, b) =>
    Math.abs(Number(b.dataset.value) - shown) < Math.abs(Number(a.dataset.value) - shown) ? b : a
  );
  ticks.forEach((tick) => tick.classList.toggle('near', tick === nearest));
}

function frame() {
  shown += (target - shown) * LERP;
  if (Math.abs(target - shown) < 0.0004) {
    shown = target;
    apply();
    rafId = 0;
    return;
  }
  apply();
  rafId = requestAnimationFrame(frame);
}

function wake() {
  if (!rafId) rafId = requestAnimationFrame(frame);
}

function setFromPointer(event) {
  const rect = track.getBoundingClientRect();
  const f = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  target = MIN_RATIO + f * (MAX_RATIO - MIN_RATIO);
  wake();
}

zone.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  zone.setPointerCapture(event.pointerId);
  dragging = true;
  setFromPointer(event);
  gsap.to(thumb, { scale: 1.22, duration: 0.22, ease: 'back.out(2)', overwrite: 'auto' });
});
zone.addEventListener('pointermove', (event) => {
  if (dragging) setFromPointer(event);
});
const release = () => {
  if (!dragging) return;
  dragging = false;
  gsap.to(thumb, { scale: 1, duration: 0.45, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
};
zone.addEventListener('pointerup', release);
zone.addEventListener('pointercancel', release);

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') target = Math.max(MIN_RATIO, target - 0.01);
  else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') target = Math.min(MAX_RATIO, target + 0.01);
  else return;
  event.preventDefault();
  wake();
});

window.addEventListener('resize', wake);

apply();

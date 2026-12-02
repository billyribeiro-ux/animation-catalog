/**
 * Video Scrubber Control: a custom timeline bar lets visitors drag or click to scrub
 * video.currentTime directly, and gently glides the playhead while hovered so the
 * scrub motion can be previewed without holding a pointer down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // total frames in the clip for the frame readout
const HOVER_DRIFT_SPEED = 0.42; // normalized timeline progress per second while hovered
const SMOOTHING = 0.22; // playhead interpolation factor per frame
// ---------------------------------------------------------------------------------------------

const video = document.querySelector('[data-video]');
const scrubber = document.querySelector('[data-scrubber]');
const rail = document.querySelector('[data-rail]');
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');
const tcEl = document.querySelector('[data-tc]');
const frameEl = document.querySelector('[data-frame]');
const pctEl = document.querySelector('[data-pct]');

let target = 0;
let current = 0;
let dragging = false;
let hovering = false;
let lastTime = performance.now();

function setFromClientX(clientX) {
  const rect = rail.getBoundingClientRect();
  target = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
}

scrubber.addEventListener('pointerdown', (event) => {
  dragging = true;
  scrubber.setPointerCapture(event.pointerId);
  setFromClientX(event.clientX);
});

scrubber.addEventListener('pointermove', (event) => {
  if (dragging) setFromClientX(event.clientX);
});

scrubber.addEventListener('pointerup', () => {
  dragging = false;
});

scrubber.addEventListener('pointerenter', () => {
  hovering = true;
});

scrubber.addEventListener('pointerleave', () => {
  hovering = false;
  dragging = false;
});

function render(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (hovering && !dragging) {
    target = (target + dt * HOVER_DRIFT_SPEED) % 1;
  }

  current += (target - current) * SMOOTHING;

  gsap.set(fill, { scaleX: current });
  head.style.left = `${(current * 100).toFixed(2)}%`;

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1.6;
  const time = current * duration;
  if (video.readyState >= 2) {
    video.currentTime = time;
  }

  tcEl.textContent = `00:${time.toFixed(2).padStart(5, '0')}`;
  frameEl.textContent = `${String(Math.round(current * (FRAME_COUNT - 1))).padStart(2, '0')} / ${FRAME_COUNT - 1}`;
  pctEl.textContent = `${String(Math.round(current * 100)).padStart(2, '0')}%`;

  requestAnimationFrame(render);
}

requestAnimationFrame(render);

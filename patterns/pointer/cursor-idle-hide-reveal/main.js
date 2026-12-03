/**
 * Idle-hide and snap-reveal cursor.
 *
 * The custom reticle begins hidden so a cinema or gallery frame opens unobstructed. Any
 * pointer movement snaps it back instantly, resets a 2-second countdown arc around the
 * ring, and illuminates a soft halo; two seconds without movement fades it away cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_DELAY = 2.0; // seconds of stillness before the cursor fades out
const REVEAL_DURATION = 0.16; // seconds for the snap-back reveal on movement
const FADE_DURATION = 0.55; // seconds for the idle fade-out
const FOLLOW = 16; // pointer tracking smoothing rate
const RING_RADIUS = 34; // SVG circle radius inside the 76x76 viewBox
// ---------------------------------------------------------------------------------------------

const cursor = document.querySelector('[data-cursor]');
const arc = document.querySelector('[data-arc]');
const spot = document.querySelector('[data-spot]');
const cinema = document.querySelector('[data-cinema]');
const statusEl = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const timerEl = document.querySelector('[data-timer]');

const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
arc.setAttribute('stroke-dasharray', `${CIRCUMFERENCE}`);
arc.setAttribute('stroke-dashoffset', `${CIRCUMFERENCE}`);

let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let cx = px;
let cy = py;
let awake = false;
let lastMove = -Infinity;

gsap.set(cursor, { xPercent: -50, yPercent: -50, x: cx, y: cy, scale: 0.72, opacity: 0 });
gsap.set(spot, { xPercent: -50, yPercent: -50, opacity: 0 });

function reveal() {
  if (awake) return;
  awake = true;
  cinema.classList.add('is-awake');
  statusEl.classList.add('is-awake');
  gsap.killTweensOf([cursor, spot]);
  gsap.to(cursor, { opacity: 1, scale: 1, duration: REVEAL_DURATION, ease: 'back.out(1.7)' });
  gsap.to(spot, { opacity: 1, duration: 0.25, ease: 'power2.out' });
}

function hide() {
  if (!awake) return;
  awake = false;
  cinema.classList.remove('is-awake');
  statusEl.classList.remove('is-awake');
  statusText.textContent = 'Idle · Cursor Hidden';
  timerEl.textContent = `Idle threshold ${IDLE_DELAY.toFixed(1)}s`;
  gsap.killTweensOf([cursor, spot]);
  gsap.to(cursor, { opacity: 0, scale: 0.72, duration: FADE_DURATION, ease: 'power2.inOut' });
  gsap.to(spot, { opacity: 0, duration: FADE_DURATION, ease: 'power2.inOut' });
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  if (!awake) {
    cx = px;
    cy = py;
  }
  lastMove = performance.now();
  reveal();
});

window.addEventListener('pointerleave', hide);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  cx += (px - cx) * k;
  cy += (py - cy) * k;

  gsap.set(cursor, { x: cx, y: cy });

  const rect = cinema.getBoundingClientRect();
  gsap.set(spot, { x: cx - rect.left, y: cy - rect.top });

  if (awake) {
    const elapsed = (now - lastMove) / 1000;
    const remain = Math.max(0, IDLE_DELAY - elapsed);
    const ratio = remain / IDLE_DELAY;
    arc.setAttribute('stroke-dashoffset', `${(CIRCUMFERENCE * (1 - ratio)).toFixed(2)}`);
    statusText.textContent = `Active · ${remain.toFixed(1)}s`;
    timerEl.textContent = `Pointer ${Math.round(px)} × ${Math.round(py)} · Fades in ${remain.toFixed(1)}s`;
    if (elapsed >= IDLE_DELAY) hide();
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

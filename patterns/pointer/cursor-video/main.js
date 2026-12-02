/**
 * Cursor video preview: a floating pointer follower stays a compact amber dot at rest and
 * expands smoothly into a rounded looping video card when hovering a film row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.14; // cursor smoothing per frame
const PREVIEW_WIDTH = 340; // expanded video card width in px
const PREVIEW_HEIGHT = 212; // expanded video card height in px
const EXPAND_DURATION = 0.45; // seconds to morph between dot and video card
const TILT_FACTOR = 7; // max rotation in degrees from horizontal velocity
// ---------------------------------------------------------------------------------------------

const cursor = document.querySelector('[data-cursor]');
const video = document.querySelector('[data-video]');
const badge = document.querySelector('[data-badge]');
const labelEl = document.querySelector('[data-cursor-label]');
const timeEl = document.querySelector('[data-cursor-time]');
const rows = [...document.querySelectorAll('[data-reel]')];

const pointer = { x: window.innerWidth * 0.78, y: window.innerHeight * 0.22 };
const current = { x: pointer.x, y: pointer.y };
let activeRow = null;
let hoverStart = 0;

gsap.set(cursor, { xPercent: -50, yPercent: -50, x: current.x, y: current.y });

function expand(row) {
  activeRow = row;
  hoverStart = performance.now();
  labelEl.textContent = row.dataset.label || 'PREVIEW';
  const offset = parseFloat(row.dataset.start || '0');
  if (video.readyState >= 2) {
    video.currentTime = offset % (video.duration || 1.6);
  }
  video.play().catch(() => {});

  gsap.to(cursor, {
    width: PREVIEW_WIDTH,
    height: PREVIEW_HEIGHT,
    borderRadius: 14,
    backgroundColor: '#121318',
    duration: EXPAND_DURATION,
    ease: 'power3.out',
    overwrite: 'auto',
  });
  gsap.to([video, badge], {
    opacity: 1,
    duration: EXPAND_DURATION * 0.85,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}

function collapse() {
  activeRow = null;
  video.pause();
  gsap.to(cursor, {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: '#e8a849',
    duration: EXPAND_DURATION * 0.8,
    ease: 'power3.inOut',
    overwrite: 'auto',
  });
  gsap.to([video, badge], {
    opacity: 0,
    duration: 0.2,
    overwrite: 'auto',
  });
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

rows.forEach((row) => {
  row.addEventListener('pointerenter', () => expand(row));
  row.addEventListener('pointerleave', () => {
    if (activeRow === row) collapse();
  });
});

function tick(now) {
  const dx = pointer.x - current.x;
  const dy = pointer.y - current.y;
  current.x += dx * FOLLOW_LERP;
  current.y += dy * FOLLOW_LERP;

  const hoverSec = activeRow ? (now - hoverStart) / 1000 : 0;
  const floatY = activeRow ? Math.sin(hoverSec * 2.4) * 6 : 0;
  const tilt = gsap.utils.clamp(-TILT_FACTOR, TILT_FACTOR, dx * 0.14);

  gsap.set(cursor, {
    x: current.x,
    y: current.y + floatY,
    rotation: activeRow ? tilt + Math.sin(hoverSec * 1.6) * 1.5 : 0,
  });

  if (activeRow && video.readyState >= 2) {
    const t = video.currentTime;
    const secs = String(Math.floor(t)).padStart(2, '0');
    const frames = String(Math.floor((t % 1) * 30)).padStart(2, '0');
    timeEl.textContent = `${secs}:${frames}`;
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

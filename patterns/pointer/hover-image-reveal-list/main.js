/**
 * Hover Image Reveal List.
 *
 * Gliding across a five-entry typographic index floats a framed preview plate beside the
 * pointer, crossfading to the active project's artwork and tilting smoothly from pointer
 * velocity and horizontal position.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 11; // exponential pointer-follow responsiveness
const TILT_STRENGTH = 0.014; // degrees of tilt per px/s of horizontal pointer velocity
const POSITIONAL_TILT = 14; // subtle horizontal tilt sweep across the viewport in degrees
const MAX_TILT = 14; // clamp on preview plate rotation in degrees
const PLATE_OFFSET_X = 46; // horizontal offset placing the plate cleanly beside the pointer
const REVEAL_DURATION = 0.34; // seconds to reveal or swap preview imagery
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = [...document.querySelectorAll('[data-row]')];
const plate = document.querySelector('[data-plate]');
const imgs = [...document.querySelectorAll('[data-img]')];
const plateLabel = document.querySelector('[data-plate-label]');
const plateIndex = document.querySelector('[data-plate-index]');

let activeIndex = -1;
let visible = false;

const target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, rot: 0 };
const current = { x: target.x, y: target.y, rot: 0 };
let prevPointer = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function setRow(index) {
  if (index === activeIndex || index < 0 || index >= rows.length) return;
  activeIndex = index;

  list.classList.add('has-active');
  rows.forEach((row, i) => row.classList.toggle('is-active', i === index));
  plateLabel.textContent = rows[index].dataset.caption;
  plateIndex.textContent = `PLATE ${String(index + 1).padStart(2, '0')} / ${String(rows.length).padStart(2, '0')}`;

  imgs.forEach((img, i) => {
    gsap.to(img, {
      opacity: i === index ? 1 : 0,
      scale: i === index ? 1 : 1.06,
      duration: REVEAL_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });

  if (!visible) {
    visible = true;
    gsap.fromTo(
      plate,
      { autoAlpha: 0, scale: 0.88 },
      { autoAlpha: 1, scale: 1, duration: REVEAL_DURATION, ease: 'power3.out', overwrite: 'auto' },
    );
  }
}

function rowIndexFromPoint(clientY) {
  const rect = list.getBoundingClientRect();
  const rel = (clientY - rect.top) / Math.max(1, rect.height);
  return clamp(Math.floor(rel * rows.length), 0, rows.length - 1);
}

function handlePointer(event) {
  const now = performance.now() / 1000;
  const x = event.clientX;
  const y = event.clientY;
  const plateW = plate.offsetWidth || 340;
  const plateH = plate.offsetHeight || 256;

  let vx = 0;
  if (prevPointer) {
    const dt = Math.max(0.016, now - prevPointer.t);
    vx = (x - prevPointer.x) / dt;
  }
  prevPointer = { x, y, t: now };

  const goalX = clamp(x + PLATE_OFFSET_X, 24, window.innerWidth - plateW - 24);
  const goalY = clamp(y - plateH * 0.5, 24, window.innerHeight - plateH - 24);

  if (!visible) {
    current.x = goalX;
    current.y = goalY;
  }
  target.x = goalX;
  target.y = goalY;

  const posTilt = (x / Math.max(1, window.innerWidth) - 0.42) * POSITIONAL_TILT;
  target.rot = clamp(posTilt + vx * TILT_STRENGTH, -MAX_TILT, MAX_TILT);

  const rowEl = event.target.closest('[data-row]');
  const index = rowEl ? Number(rowEl.dataset.row) : rowIndexFromPoint(y);
  setRow(index);
}

list.addEventListener('pointerenter', handlePointer);
list.addEventListener('pointermove', handlePointer);
list.addEventListener('pointerleave', () => {
  visible = false;
  activeIndex = -1;
  prevPointer = null;
  list.classList.remove('has-active');
  rows.forEach((row) => row.classList.remove('is-active'));
  gsap.to(plate, { autoAlpha: 0, scale: 0.88, duration: 0.25, ease: 'power2.in', overwrite: 'auto' });
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Gently bleed velocity impulse back toward positional tilt
  const follow = 1 - Math.exp(-FOLLOW_LERP * dt);
  current.x += (target.x - current.x) * follow;
  current.y += (target.y - current.y) * follow;
  current.rot += (target.rot - current.rot) * follow;

  gsap.set(plate, {
    x: current.x,
    y: current.y,
    rotation: current.rot,
    force3D: true,
  });

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

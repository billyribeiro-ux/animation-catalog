/**
 * Drag turntable. Eight framed plates stand on a ring in CSS 3D. While the pointer is down
 * the ring's angle tracks the drag one-to-one; on release the last pointer speed becomes
 * angular velocity, friction bleeds it off, and the ring eases onto the nearest whole step
 * so one plate always settles facing front. Facing plates brighten; the caption follows.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 340;      // px from the ring centre to each plate
const DEG_PER_PX = 0.42; // ring degrees per pixel of pointer travel
const FRICTION = 2.6;    // share of angular velocity shed per second while coasting
const SNAP_RATE = 6.5;   // how fast the ring eases onto the nearest plate
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ring = document.querySelector('[data-ring]');
const titleEl = document.querySelector('[data-title]');
const metaEl = document.querySelector('[data-meta]');
const countEl = document.querySelector('[data-count]');

const WORKS = [
  ['Ember Field', 'oil on linen · 1974'],
  ['Tidal Study', 'silver gelatin · 1968'],
  ['Nielsen Deep', 'oil on panel · 1981'],
  ['Orchard Fog', 'chromogenic print · 1977'],
  ['Quarry Light', 'graphite and wash · 1971'],
  ['Salt Meridian', 'oil on linen · 1983'],
  ['North Window', 'silver gelatin · 1965'],
  ['Copper Season', 'oil on canvas · 1979'],
];

const pieces = WORKS.map(([title], index) => {
  const piece = document.createElement('figure');
  piece.className = 'piece';
  piece.innerHTML =
    `<div class="face front"><img src="/assets/abstract-0${index + 1}.jpg" alt="" /></div>` +
    `<div class="face back"><span>${title}</span></div>`;
  piece.style.transform = `rotateY(${(index * 360) / WORKS.length}deg) translateZ(${RADIUS}px)`;
  ring.appendChild(piece);
  return piece;
});
const faces = pieces.map((piece) => piece.querySelector('.front'));
const brightness = faces.map(() => -1);

const STEP = 360 / pieces.length;
const mod = (value, base) => ((value % base) + base) % base;

let angle = 0;
let omega = 0; // degrees per second
let dragging = false;
let lastX = 0;
let lastT = 0;
let current = -1;

function readout() {
  const index = mod(Math.round(-angle / STEP), pieces.length);
  if (index === current) return;
  current = index;
  titleEl.textContent = WORKS[index][0];
  metaEl.textContent = WORKS[index][1];
  countEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(pieces.length).padStart(2, '0')}`;
}

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  omega = 0;
  lastX = event.clientX;
  lastT = performance.now();
  stage.setPointerCapture(event.pointerId);
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dx = event.clientX - lastX;
  const dt = Math.max(4, now - lastT) / 1000;
  lastX = event.clientX;
  lastT = now;
  angle += dx * DEG_PER_PX;
  omega = 0.6 * omega + 0.4 * ((dx * DEG_PER_PX) / dt);
});

stage.addEventListener('pointerup', () => { dragging = false; });
stage.addEventListener('pointercancel', () => { dragging = false; });

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS, 50) / 1000;
  if (!dragging) {
    if (Math.abs(omega) > 14) {
      angle += omega * dt;
      omega -= omega * Math.min(1, FRICTION * dt);
    } else {
      omega = 0;
      const gap = Math.round(angle / STEP) * STEP - angle;
      if (Math.abs(gap) > 0.05) angle += gap * Math.min(1, SNAP_RATE * dt);
    }
  }
  ring.style.transform = `rotateY(${angle.toFixed(3)}deg)`;
  pieces.forEach((piece, index) => {
    const facing = Math.max(0, Math.cos(((index * STEP + angle) * Math.PI) / 180));
    const value = 0.36 + 0.64 * Math.pow(facing, 1.4);
    if (Math.abs(value - brightness[index]) > 0.004) {
      brightness[index] = value;
      faces[index].style.filter = `brightness(${value.toFixed(3)}) saturate(${(0.7 + 0.3 * facing).toFixed(3)})`;
    }
  });
  readout();
});

readout();

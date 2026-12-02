/**
 * Proximity rotate: a grid of directional needles rests at a uniform diagonal angle and smoothly
 * rotates toward the cursor as it enters each cell's proximity radius, scaling and tinting by
 * inverse distance while distant needles hold their resting orientation.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 9; // columns in the directional grid
const ROWS = 5; // rows in the directional grid
const PROXIMITY_RADIUS = 370; // px distance within which items rotate toward the cursor
const FALLOFF_POWER = 1.45; // curve exponent shaping how tightly proximity concentrates
const BASE_ANGLE = -45; // resting angle in degrees when the pointer is far away
const MAX_SCALE = 1.24; // peak scale boost at the cursor center
const DAMPING = 9; // exponential follow rate (higher tracks faster)
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const engagedEl = document.querySelector('[data-engaged]');
const coordsEl = document.querySelector('[data-coords]');

const aura = document.createElement('div');
aura.className = 'aura';
field.appendChild(aura);

const DEG = 180 / Math.PI;
const items = [];
const total = COLS * ROWS;

for (let i = 0; i < total; i++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.innerHTML =
    '<div class="needle"><svg viewBox="-24 -24 48 48" aria-hidden="true">' +
    '<line class="shaft" x1="-15" y1="0" x2="11" y2="0" />' +
    '<polygon class="head" points="18,0 7,-5.5 10,0 7,5.5" />' +
    '</svg></div><span class="pivot"></span>';
  field.appendChild(cell);
  items.push({
    cell,
    needle: cell.querySelector('.needle'),
    cx: 0,
    cy: 0,
    angle: BASE_ANGLE,
    prox: 0,
  });
}

const pointer = { x: 0, y: 0, active: false };
let fieldRect = field.getBoundingClientRect();

function measure() {
  fieldRect = field.getBoundingClientRect();
  for (const item of items) {
    const r = item.cell.getBoundingClientRect();
    item.cx = r.left + r.width * 0.5;
    item.cy = r.top + r.height * 0.5;
  }
}

function shortestDelta(fromDeg, toDeg) {
  let diff = ((toDeg - fromDeg + 180) % 360 + 360) % 360 - 180;
  return diff;
}

field.addEventListener('pointerenter', (e) => {
  pointer.active = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  field.classList.add('is-active');
});

field.addEventListener('pointermove', (e) => {
  pointer.active = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  field.classList.add('is-active');
  const rx = Math.round(e.clientX - fieldRect.left);
  const ry = Math.round(e.clientY - fieldRect.top);
  coordsEl.textContent = `${String(rx).padStart(3, '0')} , ${String(ry).padStart(3, '0')}`;
  aura.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
  field.classList.remove('is-active');
  coordsEl.textContent = '— , —';
});

function tick(_time, deltaMs) {
  const dt = Math.min(deltaMs / 1000, 0.25);
  const blend = 1 - Math.exp(-DAMPING * dt);
  let nearCount = 0;

  for (const item of items) {
    let targetProx = 0;
    let targetAngle = BASE_ANGLE;

    if (pointer.active) {
      const dx = pointer.x - item.cx;
      const dy = pointer.y - item.cy;
      const dist = Math.hypot(dx, dy);
      if (dist < PROXIMITY_RADIUS) {
        const linear = 1 - dist / PROXIMITY_RADIUS;
        targetProx = Math.pow(linear, FALLOFF_POWER);
        const aimAngle = Math.atan2(dy, dx) * DEG;
        targetAngle = BASE_ANGLE + shortestDelta(BASE_ANGLE, aimAngle) * Math.min(1, targetProx * 1.45);
      }
    }

    item.prox += (targetProx - item.prox) * blend;
    item.angle += shortestDelta(item.angle, targetAngle) * blend;

    if (item.prox > 0.24) nearCount++;
    item.cell.style.setProperty('--p', item.prox.toFixed(3));
    item.cell.classList.toggle('is-near', item.prox > 0.26);
    const scale = 1 + (MAX_SCALE - 1) * item.prox;
    item.needle.style.transform = `rotate(${item.angle.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  }

  engagedEl.textContent = `${String(nearCount).padStart(2, '0')} / ${total}`;
}

new ResizeObserver(measure).observe(field);
measure();
tick(0, 16);
gsap.ticker.add(tick);

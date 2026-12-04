/**
 * Pointer velocity gauge. Every pointer move yields an instantaneous speed in px/s; the
 * gauge attacks toward new speeds instantly and decays toward zero with a fixed half-life,
 * the way a damped analog movement settles. The derivative of the displayed speed drives a
 * segmented acceleration row, and a small sway keeps the needle alive when the pointer
 * rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 2400; // px/s at full deflection
const HALF_LIFE = 0.7; // seconds for the needle to fall halfway back to rest
const ACCEL_MAX = 2600; // px/s² at a full segment row
const SEGMENTS = 12; // segment row cells
const GAUGE_MIN = -120; // needle angle at zero, degrees from upright
const GAUGE_MAX = 120; // needle angle at full deflection
const RED_FROM = 2000; // px/s where the scale turns red
// ---------------------------------------------------------------------------------------------

const cluster = document.querySelector('[data-cluster]');
const ticks = document.querySelector('[data-ticks]');
const fill = document.querySelector('[data-fill]');
const needle = document.querySelector('[data-needle]');
const speedEl = document.querySelector('[data-speed]');
const accelEl = document.querySelector('[data-accel]');
const segsEl = document.querySelector('[data-segs]');
const statusEl = document.querySelector('[data-status]');

const NS = 'http://www.w3.org/2000/svg';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const segments = [];
for (let i = 0; i < SEGMENTS; i += 1) {
  const cell = document.createElement('i');
  segsEl.appendChild(cell);
  segments.push(cell);
}

// Scale: minor ticks every 100 px/s, major every 300, numerals every 600, red top end.
const angleAt = (value) => GAUGE_MIN + (GAUGE_MAX - GAUGE_MIN) * (value / MAX_SPEED);
for (let t = 0; t <= MAX_SPEED; t += 100) {
  const major = t % 300 === 0;
  const numeral = t % 600 === 0;
  const angle = (angleAt(t) * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const outer = 178;
  const inner = major ? 162 : 169;
  const hot = t >= RED_FROM;
  ticks.appendChild(
    (() => {
      const node = document.createElementNS(NS, 'line');
      node.setAttribute('x1', (260 + sin * inner).toFixed(2));
      node.setAttribute('y1', (190 - cos * inner).toFixed(2));
      node.setAttribute('x2', (260 + sin * outer).toFixed(2));
      node.setAttribute('y2', (190 - cos * outer).toFixed(2));
      node.setAttribute('stroke', hot ? '#e5484d' : major ? '#d9d4c8' : 'rgba(217, 212, 200, 0.32)');
      node.setAttribute('stroke-width', major ? 2 : 1);
      return node;
    })()
  );
  if (numeral) {
    const text = document.createElementNS(NS, 'text');
    text.textContent = String(t);
    text.setAttribute('x', (260 + sin * 142).toFixed(2));
    text.setAttribute('y', (190 - cos * 142).toFixed(2));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.setAttribute('font-family', MONO);
    text.setAttribute('font-size', 14);
    text.setAttribute('fill', hot ? '#e5484d' : '#9ba1ab');
    ticks.appendChild(text);
  }
}

let seen = false;
let lastX = 0;
let lastY = 0;
let lastAt = 0;
let instS = 0; // smoothed instantaneous speed from pointer events
let display = 0; // what the needle shows
let accel = 0; // smoothed derivative of the displayed speed
let previousDisplay = 0;

window.addEventListener('pointermove', (event) => {
  if (!seen) {
    seen = true;
    lastX = event.clientX;
    lastY = event.clientY;
    lastAt = event.timeStamp;
    return;
  }
  const dt = Math.max(0.004, (event.timeStamp - lastAt) / 1000);
  const distance = Math.hypot(event.clientX - lastX, event.clientY - lastY);
  const instant = Math.min(MAX_SPEED * 1.15, distance / dt);
  instS += (instant - instS) * 0.35;
  lastX = event.clientX;
  lastY = event.clientY;
  lastAt = event.timeStamp;
});

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000) || 0.016;
  previous = now;
  const t = now / 1000;

  instS *= Math.exp(-dt * 6);
  const decayed = display * Math.pow(0.5, dt / HALF_LIFE);
  display = Math.max(decayed, Math.min(instS, MAX_SPEED * 1.05));
  const rate = (display - previousDisplay) / dt;
  accel += (rate - accel) * 0.22;
  previousDisplay = display;

  // Damped-movement sway, scaled with how hard the needle is working.
  const sway = (Math.sin(t * 7.3) * 0.62 + Math.sin(t * 13.7) * 0.38) * (0.8 + display * 0.0012);
  const frac = Math.max(0, Math.min(1, display / MAX_SPEED));
  const angle = angleAt(display) + sway;
  needle.setAttribute('transform', `rotate(${angle.toFixed(2)} 260 190)`);
  fill.setAttribute('stroke-dasharray', `${(frac * 100).toFixed(2)} ${(100 - frac * 100).toFixed(2)}`);

  speedEl.textContent = String(Math.round(display)).padStart(4, '0');
  const sign = accel < 0 ? '-' : '+';
  accelEl.textContent = sign + String(Math.min(9999, Math.round(Math.abs(accel)))).padStart(4, '0');
  const level = Math.round(Math.max(0, Math.min(1, Math.abs(accel) / ACCEL_MAX)) * SEGMENTS);
  segments.forEach((cell, i) => cell.classList.toggle('on', i < level));
  segsEl.classList.toggle('neg', accel < 0);

  const state = display > 60 ? (accel > 140 ? 'Accelerating' : 'Tracking') : display > 8 ? 'Coasting' : 'Idle';
  statusEl.textContent = state;
  statusEl.classList.toggle('live', display > 60);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

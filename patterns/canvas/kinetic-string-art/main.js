/**
 * Kinetic string art: straight glowing chords connect moving anchor points around a circle
 * according to a continuously evolving modular multiplier k(t), weaving crisp cardioid,
 * nephroid, and higher-order parabolic caustic envelopes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANCHORS = 144; // number of anchor points around the circular loom
const K_START = 1.95; // initial modular multiplier (near cardioid k = 2)
const K_SPEED = 0.65; // multiplier drift per second so envelopes transform visibly
const ROTATE_SPEED = 0.22; // radians/sec global ring rotation
const LINE_ALPHA = 0.34; // opacity of each glowing silk chord
const PIN_EVERY = 3; // draw visible brass anchor pin every Nth point
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const multEl = document.querySelector('[data-mult]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cx = 820;
let cy = 360;
let radius = 260;
let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = width >= 920;
  cx = wide ? width * 0.64 : width * 0.5;
  cy = wide ? height * 0.5 : height * 0.62;
  radius = Math.min(width * (wide ? 0.31 : 0.42), height * 0.42);
  bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#1c1229');
  bgGrad.addColorStop(0.52, '#0d0916');
  bgGrad.addColorStop(1, '#07060c');
}

function render(t) {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer brass calibration halo
  ctx.strokeStyle = 'rgba(255, 210, 168, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.07, 0, Math.PI * 2);
  ctx.stroke();

  // Main loom ring
  ctx.strokeStyle = 'rgba(255, 194, 146, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Smoothly oscillating / advancing modular multiplier k(t) between 1.8 and 6.2
  const k = K_START + ((t * K_SPEED) % 4.6);
  const rot = t * ROTATE_SPEED;
  const step = (Math.PI * 2) / ANCHORS;

  // Draw glowing straight chords with additive compositing so intersections bloom into bright caustics
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 1.1;

  for (let i = 0; i < ANCHORS; i++) {
    const a1 = i * step + rot;
    const a2 = i * k * step + rot;
    const x1 = cx + Math.cos(a1) * radius;
    const y1 = cy + Math.sin(a1) * radius;
    const x2 = cx + Math.cos(a2) * radius;
    const y2 = cy + Math.sin(a2) * radius;

    // Warm copper-gold -> rose-magenta spectral progression around the circle
    const hue = (18 + (i / ANCHORS) * 320 + t * 18) % 360;
    const warmHue = hue < 180 ? 18 + (hue / 180) * 36 : 330 + ((hue - 180) / 180) * 48;
    ctx.strokeStyle = `hsla(${warmHue % 360}, 92%, 68%, ${LINE_ALPHA})`;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Secondary counter-phase accent chords weaving a subtle inner envelope
  const k2 = k * 0.5 + 1.0;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < ANCHORS; i += 2) {
    const a1 = i * step - rot * 0.6;
    const a2 = i * k2 * step - rot * 0.6;
    ctx.strokeStyle = 'rgba(255, 240, 214, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius);
    ctx.lineTo(cx + Math.cos(a2) * radius, cy + Math.sin(a2) * radius);
    ctx.stroke();
  }
  ctx.restore();

  // Moving perimeter anchor pins
  for (let i = 0; i < ANCHORS; i += PIN_EVERY) {
    const a = i * step + rot;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    ctx.fillStyle = i % 12 === 0 ? '#fff0dc' : 'rgba(255, 178, 122, 0.72)';
    ctx.beginPath();
    ctx.arc(px, py, i % 12 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  multEl.textContent = k.toFixed(2);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

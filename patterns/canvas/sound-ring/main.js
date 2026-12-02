/**
 * Sound Ring.
 *
 * Expanding acoustic rings radiate outward from a pulsing transducer core on a steady tempo.
 * Every ring is a pure function of wall-clock time: its radius grows smoothly while harmonic
 * angular modulation, dual echo trails and stroke attenuation convey air pressure decay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 7; // simultaneous rings active across the field
const PULSE_PERIOD = 1.05; // seconds between emitted pulses
const MAX_RADIUS_RATIO = 0.56; // expansion reach relative to viewport width
const HARMONIC_MODES = 6; // circumferential acoustic lobe count
const HARMONIC_AMP = 10; // maximum radial ripple in pixels
const SAMPLES = 128; // vertices around each modulated ring
const ACCENT = '#d4471e';
const INK = '#191613';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dbReadout = document.querySelector('[data-db]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Precomputed unit circle table to keep the frame loop allocation-free.
const cosTable = new Float32Array(SAMPLES + 1);
const sinTable = new Float32Array(SAMPLES + 1);
const angleTable = new Float32Array(SAMPLES + 1);
for (let i = 0; i <= SAMPLES; i++) {
  const a = (i / SAMPLES) * Math.PI * 2;
  angleTable[i] = a;
  cosTable[i] = Math.cos(a);
  sinTable[i] = Math.sin(a);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawModulatedRing(cx, cy, radius, amp, phase, strokeStyle, lineWidth, alpha) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i++) {
    const a = angleTable[i];
    const wave =
      Math.sin(a * HARMONIC_MODES + phase) * 0.65 +
      Math.cos(a * (HARMONIC_MODES + 3) - phase * 1.4) * 0.35;
    const r = Math.max(2, radius + wave * amp);
    const x = cx + cosTable[i] * r;
    const y = cy + sinTable[i] * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f3eee5';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.68;
  const cy = height * 0.5;
  const maxR = Math.max(width, height) * MAX_RADIUS_RATIO;
  const cycleSpan = RING_COUNT * PULSE_PERIOD;

  // Fine architectural polar guide lines behind the sound field
  ctx.save();
  ctx.strokeStyle = 'rgba(25, 22, 19, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - maxR, cy);
  ctx.lineTo(cx + maxR, cy);
  ctx.moveTo(cx, cy - maxR);
  ctx.lineTo(cx, cy + maxR);
  ctx.stroke();

  // Subtle calibrated radial measurement ticks
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = maxR * 0.72;
    const r1 = r0 + (i % 4 === 0 ? 12 : 5);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(25, 22, 19, 0.22)' : 'rgba(25, 22, 19, 0.09)';
    ctx.stroke();
  }

  // Beat pulse envelope at the transducer core
  const beatPhase = (now % PULSE_PERIOD) / PULSE_PERIOD;
  const kick = Math.exp(-beatPhase * 5.2);

  // Expanding sound rings (warmed up so the entire field is populated from t=0)
  for (let i = 0; i < RING_COUNT; i++) {
    const age = ((now + i * PULSE_PERIOD + 2.4) % cycleSpan) / cycleSpan;
    const eased = 1 - Math.pow(1 - age, 1.35);
    const radius = 26 + eased * (maxR - 26);
    const fade = Math.sin(Math.min(1, age * 5) * Math.PI * 0.5) * Math.pow(1 - age, 1.15);
    const amp = HARMONIC_AMP * Math.sin(age * Math.PI) * (0.6 + 0.4 * Math.cos(i * 1.3));
    const phase = now * 1.9 + i * 1.1;

    // Soft acoustic pressure fill on freshly emitted rings
    if (age < 0.42) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = ACCENT;
      ctx.globalAlpha = (1 - age / 0.42) * 0.065;
      ctx.fill();
    }

    // Secondary echo ring trailing slightly behind the primary crest
    drawModulatedRing(cx, cy, radius * 0.94, amp * 0.55, -phase * 0.8, INK, 1.1, fade * 0.28);

    // Primary modulated wavefront ring
    const isAccent = i % 2 === 0;
    const strokeW = (isAccent ? 3.2 : 2.1) * (1 - age * 0.65) + 0.8;
    drawModulatedRing(
      cx,
      cy,
      radius,
      amp,
      phase,
      isAccent ? ACCENT : INK,
      strokeW,
      fade * (isAccent ? 0.92 : 0.72),
    );

    // Phase node dots riding each active wavefront
    const nodeAngle = now * 0.55 * (i % 2 === 0 ? 1 : -1) + i * 1.05;
    const nx = cx + Math.cos(nodeAngle) * radius;
    const ny = cy + Math.sin(nodeAngle) * radius;
    ctx.beginPath();
    ctx.arc(nx, ny, 3.2 * (1 - age * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = isAccent ? ACCENT : INK;
    ctx.globalAlpha = fade * 0.85;
    ctx.fill();
  }

  // Pulsing central acoustic transducer
  const coreR = 16 + kick * 13;
  ctx.globalAlpha = 0.18 + kick * 0.24;
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR * 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(cx, cy, 5 + kick * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const db = -9.6 + kick * 8.4;
  dbReadout.textContent = `${db >= 0 ? '+' : '−'}${Math.abs(db).toFixed(1)} dB`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

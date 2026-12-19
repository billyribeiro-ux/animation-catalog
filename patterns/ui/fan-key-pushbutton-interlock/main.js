/**
 * Vintage desk fan push-key interlock.
 *
 * Three chrome keys share one brass interlock bar: engaging a speed slides the bar, pops the
 * sunken key out as the new key sinks, and the canvas-drawn brass blades trail into their new
 * speed. The RPM readout is tweened by the same value that drives the blade blur, so the
 * number always agrees with the drawing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SINK = 9; // px a sunk key cap travels into the plate
const KEY_SINK = 0.5; // seconds a key takes to sink or pop back out
const BAR_SLIDE = 0.5; // seconds the interlock bar takes to cross its window
const SPEED_RAMP = 1.3; // seconds the blades take to reach the new speed
const BLADE_TRAIL = 0.09; // seconds of motion blur drawn behind each blade
const TRAIL = 8; // ghost copies per blade
const SPIN = { low: 1.2, med: 2.6, high: 13 }; // blade revolutions per second per key
const RPM = { low: 900, med: 1170, high: 1560 }; // readout revolutions per minute per key
const BAR_X = { low: 0, med: 17, high: 34 }; // interlock bar rest position per key
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const rig = document.querySelector('[data-rig]');
const plate = document.querySelector('.plate');
const chip = document.querySelector('.readout');
const rpmEl = document.querySelector('[data-rpm]');
const labelEl = document.querySelector('[data-label]');
const caps = {
  low: document.querySelector('[data-key="low"] .cap'),
  med: document.querySelector('[data-key="med"] .cap'),
  high: document.querySelector('[data-key="high"] .cap'),
};
const LABEL = { low: 'LOW', med: 'MEDIUM', high: 'HIGH' };

const state = { revs: SPIN.med, rpm: RPM.med };
let engaged = 'med';

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let R = 100;
let bgGrad = null;
let sheen = null;
let housing = null;
let brass = null;
let hubGrad = null;
let phase = 0;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.66;
  cy = H * 0.42;
  R = Math.max(80, Math.min(H * 0.29, W * 0.22));

  bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bgGrad.addColorStop(0, '#0e211a');
  bgGrad.addColorStop(1, '#081510');
  sheen = ctx.createRadialGradient(cx - R, cy - R * 1.1, 20, cx - R, cy - R * 1.1, H * 1.35);
  sheen.addColorStop(0, 'rgba(140, 200, 170, 0.12)');
  sheen.addColorStop(1, 'rgba(140, 200, 170, 0)');
  housing = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.15, cx, cy, R * 1.05);
  housing.addColorStop(0, '#2e614d');
  housing.addColorStop(0.55, '#1b4636');
  housing.addColorStop(1, '#0f2a20');
  brass = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.08, cx, cy, R * 0.85);
  brass.addColorStop(0, '#f2d27c');
  brass.addColorStop(0.5, '#d3a440');
  brass.addColorStop(1, '#8a6416');
  hubGrad = ctx.createRadialGradient(cx - R * 0.05, cy - R * 0.06, 2, cx, cy, R * 0.17);
  hubGrad.addColorStop(0, '#f4f7f4');
  hubGrad.addColorStop(0.7, '#b9c2bd');
  hubGrad.addColorStop(1, '#7c8680');

  const top = Math.round(clamp(cy + R * 1.02, 8, H - plate.offsetHeight - 8));
  const left = Math.round(clamp(cx - plate.offsetWidth / 2, 8, W - plate.offsetWidth - 170));
  rig.style.top = `${top}px`;
  rig.style.left = `${left}px`;
  chip.style.left = `${plate.offsetWidth + 18}px`;
  chip.style.top = '44px';
}

function petal(a) {
  const r0 = R * 0.17;
  const r1 = R * 0.8;
  const sw = 0.66;
  const P = (r, ang) => [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
  ctx.beginPath();
  ctx.moveTo(...P(r0, a));
  ctx.quadraticCurveTo(...P((r0 + r1) * 0.55, a + sw * 0.18), ...P(r1, a + sw * 0.52));
  ctx.quadraticCurveTo(...P(r1 * 1.04, a + sw * 0.7), ...P(r1, a + sw * 0.88));
  ctx.quadraticCurveTo(...P((r0 + r1) * 0.6, a + sw * 0.78), ...P(r0, a + sw * 0.6));
  ctx.closePath();
  ctx.fill();
}

function draw() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  const deskY = Math.round(H * 0.935);
  const baseY = Math.round(H * 0.875);
  ctx.fillStyle = '#0a1a13';
  ctx.fillRect(0, deskY, W, H - deskY);
  ctx.fillStyle = 'rgba(210, 232, 220, 0.10)';
  ctx.fillRect(0, deskY, W, 2);

  // pedestal neck and foot
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.3, cy + R * 0.88);
  ctx.lineTo(cx - R * 0.2, baseY);
  ctx.lineTo(cx + R * 0.2, baseY);
  ctx.lineTo(cx + R * 0.3, cy + R * 0.88);
  ctx.closePath();
  ctx.fillStyle = '#16352a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 214, 202, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(cx - 178, baseY, 356, Math.max(26, deskY - baseY), 12);
  ctx.fillStyle = '#173a2d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 214, 202, 0.25)';
  ctx.stroke();

  // motor housing
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.94, 0, TAU);
  ctx.fillStyle = housing;
  ctx.fill();
  ctx.strokeStyle = '#081510';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.88, -2.5, -1.15);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // brass blades with a motion-blur trail
  const n = clamp((state.revs - SPIN.low) / (SPIN.high - SPIN.low), 0, 1);
  const baseA = lerp(0.95, 0.42, n);
  const spread = state.revs * BLADE_TRAIL * TAU;
  ctx.fillStyle = brass;
  for (let i = TRAIL - 1; i >= 0; i--) {
    const a = phase - (i / TRAIL) * spread;
    ctx.globalAlpha = Math.max(0.05, baseA * (1 - i / TRAIL));
    for (let k = 0; k < 4; k++) petal(a + (k * TAU) / 4);
  }
  ctx.globalAlpha = 1;

  // hub
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.165, 0, TAU);
  ctx.fillStyle = hubGrad;
  ctx.fill();
  ctx.strokeStyle = '#2a332e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.05, 0, TAU);
  ctx.fillStyle = '#8f9992';
  ctx.fill();
  ctx.strokeStyle = '#39443d';
  ctx.lineWidth = 1;
  ctx.stroke();

  // chrome grille: wires, rings, rim
  ctx.strokeStyle = 'rgba(216, 226, 222, 0.26)';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 24; k++) {
    const a = (k * TAU) / 24;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.17, cy + Math.sin(a) * R * 0.17);
    ctx.lineTo(cx + Math.cos(a) * R * 0.845, cy + Math.sin(a) * R * 0.845);
    ctx.stroke();
  }
  for (const rr of [0.28, 0.4, 0.52, 0.64, 0.76]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * rr + 1.6, 0, TAU);
    ctx.strokeStyle = 'rgba(6, 14, 11, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * rr, 0, TAU);
    ctx.strokeStyle = 'rgba(216, 226, 222, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.85, 0, TAU);
  ctx.strokeStyle = '#d9dfdb';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.8, 0, TAU);
  ctx.strokeStyle = 'rgba(8, 16, 13, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.875, -2.2, -0.6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

let last = performance.now();
let shownRpm = -1;
let shownLabel = '';

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  phase = (phase + state.revs * dt * TAU) % TAU;
  draw();
  const rpm = Math.round(state.rpm);
  if (rpm !== shownRpm) {
    shownRpm = rpm;
    rpmEl.textContent = String(rpm);
  }
  const best = engaged; // the readout names the key pressed, from the press, while the keys travel
  if (best !== shownLabel) {
    shownLabel = best;
    labelEl.textContent = LABEL[best];
  }
  requestAnimationFrame(frame);
}

function engage(name) {
  if (!SPIN[name] || name === engaged) return;
  const prev = engaged;
  engaged = name;
  document.querySelectorAll('.key').forEach((b) => b.classList.toggle('is-down', b.dataset.key === name));
  gsap
    .timeline()
    .to('[data-bar]', { x: BAR_X[name], duration: BAR_SLIDE, ease: 'power2.inOut' }, 0)
    .to(caps[name], { y: SINK, duration: KEY_SINK, ease: 'power1.inOut' }, 0)
    .to(caps[prev], { y: 0, duration: KEY_SINK * 0.95, ease: 'power1.inOut' }, 0.12)
    .to(state, { revs: SPIN[name], rpm: RPM[name], duration: SPEED_RAMP, ease: 'power2.inOut' }, 0.4);
}

document.querySelectorAll('.key').forEach((b) => b.addEventListener('click', () => engage(b.dataset.key)));

gsap.set(caps.med, { y: SINK });
gsap.set('[data-bar]', { x: BAR_X.med });
layout();
draw();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);

/**
 * Frame-sequence dial: the shutter animation is authored as 60 discrete procedural
 * frames of an iris diaphragm stopping down and opening again. Scroll progress is
 * quantised to a whole frame index, so the page behaves like a prerendered image
 * sequence — stepped, reversible, identical on every pass — while every frame is
 * still drawn live on one canvas.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAMES = 60; // frames in the sequence; scroll snaps to the nearest one
const BLADES = 10; // iris blades around the diaphragm
const SCRUB = 0.6; // seconds the sequence lags behind the scroll
const FSTOPS = ['f/1.4', 'f/2', 'f/2.8', 'f/4', 'f/5.6', 'f/8', 'f/11', 'f/16'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frameOut = document.querySelector('[data-frame]');
const apOut = document.querySelector('[data-ap]');
const ticksWrap = document.querySelector('[data-ticks]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const ticks = [];
for (let i = 0; i < FRAMES; i++) {
  const tick = document.createElement('i');
  ticksWrap.appendChild(tick);
  ticks.push(tick);
}

let w = 1;
let h = 1;
let cx = 0;
let cy = 0;
let R = 1;

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = w * 0.63;
  cy = h * 0.52;
  R = Math.min(w * 0.235, h * 0.37);
}

// Bokeh orbs seen through the glass: [dx, dy, radius] as fractions of the barrel radius.
const BOKEH = [
  [-0.34, -0.26, 0.14], [0.3, -0.4, 0.09], [0.52, 0.18, 0.12],
  [-0.1, 0.42, 0.1], [-0.52, 0.2, 0.07], [0.08, -0.06, 0.06], [-0.42, -0.48, 0.05],
];

function render() {
  const frame = Math.round(Math.min(1, Math.max(0, state.p)) * (FRAMES - 1));
  const phase = frame / (FRAMES - 1);
  const open = 0.5 - 0.5 * Math.cos(phase * TAU); // 0 closed, 1 wide open, back to 0
  const beta = phase * Math.PI * 3.5 + open * 1.4; // the blade carrier rotates as it opens
  const hole = R * (0.055 + 0.66 * open);
  const bladeRadius = R * 1.42;
  const ring = bladeRadius + hole; // blade centres sit past their radius, leaving the hole open

  ctx.clearRect(0, 0, w, h);

  // What the open lens looks at: a warm bloom with soft bokeh, visible only through the aperture.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, 0, TAU);
  ctx.clip();
  const bloom = ctx.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.02, cx, cy, R * 1.25);
  bloom.addColorStop(0, 'rgba(255, 216, 158, 0.95)');
  bloom.addColorStop(0.35, 'rgba(196, 122, 44, 0.55)');
  bloom.addColorStop(0.75, 'rgba(64, 40, 18, 0.35)');
  bloom.addColorStop(1, 'rgba(11, 12, 15, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6);
  for (const [dx, dy, r] of BOKEH) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffce8f';
    ctx.beginPath();
    ctx.arc(cx + dx * R, cy + dy * R, r * R, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The blades: overlapping discs on a rotating carrier; their union leaves the aperture hole.
  for (let i = 0; i < BLADES; i++) {
    const a = beta + (i * TAU) / BLADES;
    const bx = cx + Math.cos(a) * ring;
    const by = cy + Math.sin(a) * ring;
    const sheen = ctx.createRadialGradient(
      bx - (bx - cx) * 0.45, by - (by - cy) * 0.45, R * 0.02,
      bx, by, bladeRadius,
    );
    sheen.addColorStop(0, '#3b414b');
    sheen.addColorStop(0.45, '#22262d');
    sheen.addColorStop(1, '#14161a');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(bx, by, bladeRadius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(9, 10, 12, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();

  // The barrel: steel ring, knurled rim, bevels.
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.035, 0, TAU);
  ctx.strokeStyle = '#191c21';
  ctx.lineWidth = R * 0.1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.088, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 72; i++) {
    const a = (i * TAU) / 72;
    const r0 = R * 1.045;
    const r1 = R * 1.085;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = i % 2 ? 'rgba(255, 255, 255, 0.13)' : 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, 0, TAU);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Readouts — the whole point of the dial: one exact frame, one exact stop.
  frameOut.textContent = `${String(frame).padStart(3, '0')} / ${FRAMES}`;
  const stop = Math.round((1 - open) * (FSTOPS.length - 1));
  apOut.textContent = FSTOPS[Math.min(FSTOPS.length - 1, Math.max(0, stop))];
  if (frame !== lastFrame) {
    if (lastFrame >= 0) ticks[lastFrame].classList.remove('on');
    ticks[frame].classList.add('on');
    lastFrame = frame;
  }
}

// --- Scroll wiring: one scrubbed value, everything else derived from the frame index ----------
const state = { p: 0 };
let lastFrame = -1;

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function loop() {
  render();
  requestAnimationFrame(loop);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(loop);

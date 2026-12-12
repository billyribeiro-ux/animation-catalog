/**
 * Conductor downbeat cut.
 *
 * The page idles on a dim stage: house lights on, the conductor's baton held high. One click
 * holds the hall a beat longer, then the baton comes down in a single fast stroke with a
 * light trail; when it lands the scene cuts in one frame to the lit second half, and a
 * resonance ring is the only trace of the pass.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.55; // seconds of expectant hold after the click
const STROKE_AT = 0.6; // second the downstroke begins
const CUT_AT = 1.45; // second the hard cut lands on the new scene
const RING_END = 1.95; // second the resonance ring has fully faded
const RAISED = 0.62; // baton angle from vertical while the hall waits, radians
const STRUCK = 2.1; // baton angle at the landing, radians
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let S = 1;
let floorY = 1;
let bgA = null;
let bgB = null;
let glowB = null;
let coneA = null;
let poolA = null;
let poolB = null;
let started = false;
let clickAt = 0;
let trail = [];

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, canvas.clientWidth);
  H = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.6, Math.min(W / 1280, H / 720));
  floorY = H * 0.885;

  bgA = ctx.createLinearGradient(0, 0, 0, H);
  bgA.addColorStop(0, '#251b13');
  bgA.addColorStop(0.55, '#1b1510');
  bgA.addColorStop(1, '#130e0a');
  bgB = ctx.createLinearGradient(0, 0, 0, H);
  bgB.addColorStop(0, '#33200f');
  bgB.addColorStop(0.6, '#4a2c14');
  bgB.addColorStop(1, '#2a180c');
  glowB = ctx.createRadialGradient(W * 0.6, H * 0.4, 30 * S, W * 0.6, H * 0.4, 640 * S);
  glowB.addColorStop(0, 'rgba(255, 196, 120, 0.5)');
  glowB.addColorStop(1, 'rgba(255, 196, 120, 0)');
  coneA = ctx.createLinearGradient(0, 0, 0, floorY);
  coneA.addColorStop(0, 'rgba(255, 205, 140, 0.2)');
  coneA.addColorStop(1, 'rgba(255, 205, 140, 0.02)');
  poolA = ctx.createRadialGradient(0, 0, 10 * S, 0, 0, 250 * S);
  poolA.addColorStop(0, 'rgba(255, 210, 150, 0.3)');
  poolA.addColorStop(1, 'rgba(255, 210, 150, 0)');
  poolB = ctx.createRadialGradient(0, 0, 20 * S, 0, 0, 520 * S);
  poolB.addColorStop(0, 'rgba(255, 200, 130, 0.38)');
  poolB.addColorStop(1, 'rgba(255, 200, 130, 0)');
}

const armPoint = (x, y, angle, len) => [x + Math.sin(angle) * len, y - Math.cos(angle) * len];

function angleAt(t) {
  if (t <= STROKE_AT) return RAISED;
  const p = Math.min(1, (t - STROKE_AT) / (CUT_AT - STROKE_AT));
  return RAISED + (STRUCK - RAISED) * p * p;
}

function drawStand(x, lit) {
  const top = floorY - 250 * S;
  ctx.strokeStyle = 'rgba(8, 6, 4, 0.9)';
  ctx.lineWidth = 4 * S;
  ctx.beginPath();
  ctx.moveTo(x, floorY);
  ctx.lineTo(x, top);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, top - 24 * S);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.roundRect(-48 * S, -30 * S, 96 * S, 60 * S, 4 * S);
  ctx.fillStyle = lit ? 'rgba(244, 220, 160, 0.88)' : 'rgba(12, 9, 7, 0.95)';
  ctx.fill();
  ctx.strokeStyle = lit ? 'rgba(60, 40, 18, 0.5)' : 'rgba(255, 200, 140, 0.12)';
  ctx.lineWidth = 1.4 * S;
  ctx.stroke();
  if (lit) {
    ctx.strokeStyle = 'rgba(90, 60, 26, 0.45)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-34 * S, i * 12 * S);
      ctx.lineTo(34 * S, i * 12 * S);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Returns the baton tip so the stroke trail and the resonance ring can hang off it.
function drawConductor(cx, angle, bow, spread) {
  const fh = 440 * S;
  const headR = 26 * S;
  const headY = floorY - fh + headR + bow * 8 * S;
  const shoulderY = floorY - fh + 96 * S;
  const coatTop = shoulderY - 14 * S;
  const coatBottom = floorY - 26 * S;

  ctx.fillStyle = '#0f0b08';
  ctx.beginPath();
  ctx.roundRect(cx - 88 * S, floorY - 30 * S, 176 * S, 30 * S, 6 * S);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - 54 * S, coatTop, 108 * S, coatBottom - coatTop, [30 * S, 30 * S, 14 * S, 14 * S]);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 202, 142, 0.4)';
  ctx.lineWidth = 2.2 * S;
  ctx.beginPath();
  ctx.arc(cx, headY, headR, -1.1, 0.9);
  ctx.stroke();

  const srX = cx + 34 * S;
  const slX = cx - 34 * S;
  const shY = shoulderY + 4 * S;
  const handR = spread ? armPoint(srX, shY, 0.95, 118 * S) : armPoint(srX, shY, angle, 118 * S);
  const handL = spread ? armPoint(slX, shY, -0.95, 118 * S) : [slX - 120 * S, shY + 74 * S];
  const dir = spread ? 0.95 : angle;

  ctx.strokeStyle = '#0f0b08';
  ctx.lineCap = 'round';
  ctx.lineWidth = 16 * S;
  ctx.beginPath();
  ctx.moveTo(srX, shY);
  ctx.quadraticCurveTo((srX + handR[0]) / 2 + 12 * S, (shY + handR[1]) / 2, handR[0], handR[1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(slX, shY);
  ctx.quadraticCurveTo((slX + handL[0]) / 2 - 12 * S, (shY + handL[1]) / 2, handL[0], handL[1]);
  ctx.stroke();

  const base = armPoint(handR[0], handR[1], dir, -10 * S);
  const tip = armPoint(handR[0], handR[1], dir, 104 * S);
  ctx.strokeStyle = '#f3e6cf';
  ctx.lineWidth = 3 * S;
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(tip[0], tip[1], 2.6 * S, 0, Math.PI * 2);
  ctx.fill();
  return tip;
}

function drawSceneA(t, cx) {
  ctx.fillStyle = bgA;
  ctx.fillRect(0, 0, W, H);

  // Balcony arcs
  ctx.strokeStyle = 'rgba(255, 205, 150, 0.07)';
  ctx.lineWidth = 1.5;
  for (const r of [H * 1.15, H * 1.35]) {
    ctx.beginPath();
    ctx.arc(cx, -H * 1.05, r, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }

  // House lights, switched off one by one during the hold
  const count = 14;
  for (let i = 0; i < count; i++) {
    if (t > 0.05 + i * 0.035) continue;
    const x = W * 0.07 + (i * W * 0.86) / (count - 1);
    const y = 30 * S;
    ctx.fillStyle = 'rgba(255, 214, 150, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 9 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 228, 180, 0.95)';
    ctx.beginPath();
    ctx.arc(x, y, 3.2 * S, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spotlight cone, narrowed a little by the hold
  const narrow = 1 - Math.min(1, t / HOLD) * 0.16;
  const spread = 250 * S * narrow;
  ctx.fillStyle = coneA;
  ctx.beginPath();
  ctx.moveTo(cx - 30 * S, -20);
  ctx.lineTo(cx - spread, floorY);
  ctx.lineTo(cx + spread, floorY);
  ctx.closePath();
  ctx.fill();

  // Floor pool under the light
  ctx.save();
  ctx.translate(cx, floorY - 8 * S);
  ctx.scale(narrow, 0.16);
  ctx.fillStyle = poolA;
  ctx.fillRect(-250 * S, -60 * S, 500 * S, 70 * S);
  ctx.restore();

  drawStand(cx - 170 * S, false);
  const tip = drawConductor(cx, angleAt(t), Math.min(1, t / HOLD), false);

  // The pass dims the old scene as the stroke gathers
  const dim = Math.min(1, t / HOLD) * 0.34;
  if (dim > 0) {
    ctx.fillStyle = `rgba(5, 3, 8, ${dim})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Light trail behind the stroke
  if (t > STROKE_AT && t < CUT_AT) trail.push({ x: tip[0], y: tip[1], t });
  trail = trail.filter((p) => t - p.t < 0.3);
  for (let i = 1; i < trail.length; i++) {
    const a = 1 - (t - trail[i].t) / 0.3;
    ctx.strokeStyle = `rgba(255, 236, 200, ${0.5 * a})`;
    ctx.lineWidth = 2.6 * S;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
}

function drawSceneB(t, cx) {
  ctx.fillStyle = bgB;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);

  // Warm stage floor
  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(1, 0.14);
  ctx.fillStyle = poolB;
  ctx.fillRect(-520 * S, -60 * S, 1040 * S, 80 * S);
  ctx.restore();

  drawStand(cx - 170 * S, true);
  drawStand(cx + 170 * S, true);
  const tip = drawConductor(cx, STRUCK, 0, true);

  // Resonance ring from the point where the baton landed
  if (t < RING_END) {
    const p = (t - CUT_AT) / (RING_END - CUT_AT);
    ctx.strokeStyle = `rgba(255, 232, 190, ${(1 - p) * 0.5})`;
    ctx.lineWidth = 2.6 * S;
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], p * Math.hypot(W, H) * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function render(nowSec) {
  // The clock is made in seconds once, here.
  const t = started ? nowSec - clickAt : 0;
  const cx = W * 0.6;
  ctx.clearRect(0, 0, W, H);
  if (t < CUT_AT) drawSceneA(t, cx);
  else drawSceneB(t, cx);
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
render(0);
requestAnimationFrame(frame);
window.addEventListener('resize', layout);

const tl = gsap.timeline({ paused: true });
tl.to('.view-a .fade', { autoAlpha: 0, y: -10, duration: 0.22, ease: 'power2.in', stagger: 0.03 }, 1.28);
tl.fromTo(
  '.view-b .fade',
  { autoAlpha: 0, y: 12 },
  { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out', stagger: 0.04, immediateRender: false },
  1.52
);

document.querySelector('.trigger').addEventListener('click', () => {
  if (started) return;
  started = true;
  clickAt = performance.now() / 1000;
  trail = [];
  tl.play(0);
});

document.querySelector('.reset-view').addEventListener('click', () => {
  started = false;
  trail = [];
  tl.pause(0);
  gsap.set('.view-a .fade', { autoAlpha: 1, y: 0 });
  gsap.set('.view-b .fade', { autoAlpha: 0, y: 12 });
});

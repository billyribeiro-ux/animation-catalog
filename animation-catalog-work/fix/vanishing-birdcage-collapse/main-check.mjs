/**
 * Vanishing birdcage collapse. The brass cage is drawn on a 2D canvas as a pure function of
 * one collapse value q: first the whole cage snaps flat (scaleY toward a lit disc), then the
 * disc shrinks away inside a burst of shimmer sparks, and the next view fades in where the
 * cage stood — leaving its pool of warm stage light on the boards, with the faint ring of
 * its base. One click plays the pass; a second control rewinds it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CAGE_START = 0.35;    // seconds after the click before the cage begins to fold
const CAGE_TIME = 1.35;     // seconds from the first fold to fully vanished
const SQUASH_PORTION = 0.8; // share of the collapse spent snapping flat
const SPARKS = 26;          // shimmer sparks in the vanish burst
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const bItems = [...document.querySelectorAll('[data-b]')];
const plate = document.querySelector('[data-plate]');

let W = 1;
let H = 1;
let bgGrad, glowGrad, poolGrad, brassGrad;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  stage.width = Math.round(W * dpr);
  stage.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#191209');
  bgGrad.addColorStop(0.55, '#110c07');
  bgGrad.addColorStop(1, '#0b0806');
  glowGrad = ctx.createRadialGradient(W * 0.7, H * 0.42, 12, W * 0.7, H * 0.42, W * 0.44);
  glowGrad.addColorStop(0, 'rgba(255, 178, 92, 0.22)');
  glowGrad.addColorStop(1, 'rgba(255, 178, 92, 0)');
  poolGrad = ctx.createRadialGradient(W * 0.7, H * 0.855, 12, W * 0.7, H * 0.855, W * 0.3);
  poolGrad.addColorStop(0, 'rgba(255, 198, 122, 0.3)');
  poolGrad.addColorStop(1, 'rgba(255, 198, 122, 0)');
  brassGrad = ctx.createLinearGradient(W * 0.52, 0, W * 0.88, 0);
  brassGrad.addColorStop(0, '#6d4a1c');
  brassGrad.addColorStop(0.35, '#f3cf80');
  brassGrad.addColorStop(0.65, '#d19b3f');
  brassGrad.addColorStop(1, '#7d5520');
}
layout();
new ResizeObserver(layout).observe(stage);

const state = { q: 0 };
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

function drawBackdrop(now) {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255, 190, 120, 0.05)' : 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(W * (0.03 + i * 0.16), 0, W * 0.085, H);
  }
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 205, 140, 0.12)';
  ctx.fillRect(0, H * 0.845, W, 1);
  for (let k = 0; k < 16; k++) {
    const mx = W * 0.7 + Math.sin(now * 0.00016 * (k + 3) + k * 1.3) * (70 + k * 9);
    const my = H * (0.3 + ((k * 97) % 42) / 100) + Math.sin(now * 0.00026 + k * 2.1) * 16;
    ctx.globalAlpha = 0.05 + 0.05 * (0.5 + 0.5 * Math.sin(now * 0.0008 + k * 1.7));
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(mx, my, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCage(cx, baseY, h, halfW, sy, sx, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, baseY);
  ctx.scale(sx, sy);
  ctx.fillStyle = 'rgba(12, 8, 4, 0.6)';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.45, halfW * 0.92, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = brassGrad;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 12; i++) {
    const u = (i / 11) * 2 - 1;
    ctx.beginPath();
    ctx.moveTo(u * halfW * 0.3, -h);
    ctx.quadraticCurveTo(u * halfW * 1.22, -h * 0.52, u * halfW, 0);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  [0.2, 0.48, 0.76].forEach((f) => {
    const r = halfW * Math.sin(Math.PI * (0.12 + 0.76 * f));
    ctx.beginPath();
    ctx.ellipse(0, -h * (1 - f), r, Math.max(2, r * 0.2), 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  const capR = halfW * Math.sin(Math.PI * 0.2);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.9, capR, capR * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, halfW * 1.06, Math.max(3, h * 0.032), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0d0906';
  ctx.beginPath();
  ctx.ellipse(0, 0, halfW * 0.96, Math.max(2, h * 0.02), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9bd62';
  ctx.beginPath();
  ctx.arc(0, -h - 10, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -h - 16);
  ctx.lineTo(0, -h - 30);
  ctx.stroke();
  ctx.restore();
}

function drawShimmer(cx, baseY, h, halfW, sy, sx, vanish, q) {
  const shimmer = (q - 0.42) / 0.58;
  if (shimmer <= 0) return;
  const fly = easeInOut(Math.min(1, shimmer));
  const oy = baseY - h * sy * 0.5;
  ctx.strokeStyle = `rgba(255, 214, 140, ${(0.7 * (1 - vanish)).toFixed(3)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - h * sy * 0.35, halfW * 1.3 * sx * (0.72 + 0.5 * fly), Math.max(3, h * sy * 0.4 + 6), 0, 0, Math.PI * 2);
  ctx.stroke();
  const fade = Math.sin(Math.min(1, shimmer * 1.12) * Math.PI);
  const spread = 0.3 + 0.7 * fly;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  for (let k = 0; k < SPARKS; k++) {
    const ang = k * 2.39996 + 0.7;
    const wob = 0.6 + (((k * 13) % 17) / 17) * 0.5;
    const dist = 60 + ((k * 29) % 110);
    const px = cx + Math.cos(ang) * dist * spread * wob;
    const py = oy + Math.sin(ang) * dist * spread * 0.55 - fly * 34;
    const a = fade * (0.45 + ((k * 7) % 10) / 24);
    const s = 3 + ((k * 5) % 5);
    ctx.strokeStyle = `rgba(255, 232, 170, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(px - s, py);
    ctx.lineTo(px + s, py);
    ctx.moveTo(px, py - s);
    ctx.lineTo(px, py + s);
    ctx.stroke();
  }
  ctx.restore();
}

// The pool of warm light the stage keeps where the cage stood: an ellipse of light on the
// boards with the faint ring of the cage's base, revealed as the cage vanishes (the last
// third of the vanish, so the mid-collapse still is untouched). Drawn under the cage.
function drawPool(cx, baseY, h, halfW, vanish) {
  const reveal = easeInOut(Math.max(0, (vanish - 0.3) / 0.7));
  if (reveal <= 0.01) return;
  const rx = halfW * 1.38;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(1, 0.27);
  const pool = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  pool.addColorStop(0, `rgba(255, 216, 152, ${(0.62 * reveal).toFixed(3)})`);
  pool.addColorStop(0.5, `rgba(255, 192, 118, ${(0.34 * reveal).toFixed(3)})`);
  pool.addColorStop(1, 'rgba(255, 186, 110, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = `rgba(255, 218, 148, ${(0.55 * reveal).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, baseY, halfW * 1.06, Math.max(3, h * 0.032), 0, 0, Math.PI * 2);
  ctx.stroke();
}

function render(now) {
  drawBackdrop(now);
  const cx = W * 0.7;
  const baseY = H * 0.845;
  const h = H * 0.7;
  const halfW = Math.min(W * 0.17, h * 0.36);
  const q = state.q;
  const squash = Math.min(1, q / SQUASH_PORTION);
  const sy = 1 - 0.965 * easeInOut(squash);
  const vanish = Math.max(0, (q - SQUASH_PORTION) / (1 - SQUASH_PORTION));
  const alpha = 1 - easeInOut(vanish);
  const sx = 1 - 0.8 * easeInOut(vanish);
  ctx.fillStyle = poolGrad;
  ctx.fillRect(0, 0, W, H);
  drawPool(cx, baseY, h, halfW, vanish);
  if (alpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.32 * alpha;
    ctx.fillStyle = '#050302';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 6, halfW * 1.18 * sx, 10 + 30 * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawCage(cx, baseY, h, halfW, sy, sx, alpha);
  }
  drawShimmer(cx, baseY, h, halfW, sy, sx, vanish, q);
  requestAnimationFrame(render);
}
requestAnimationFrame(render);

// The pass: old copy leaves, the cage folds and vanishes, the new view rises in its place.
const tl = gsap.timeline({ paused: true });
tl.set(viewB, { opacity: 1 }, 0);
tl.to(viewA, { autoAlpha: 0, y: -34, duration: 0.34, ease: 'power2.in' }, 0.12);
tl.fromTo(state, { q: 0 }, { q: 1, duration: CAGE_TIME, ease: 'none' }, CAGE_START);
tl.fromTo(bItems[0], { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.4);
tl.fromTo(bItems[1], { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.48);
tl.fromTo(bItems[2], { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.56);
tl.fromTo(plate, { autoAlpha: 0, y: 30, scale: 0.95 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.4, ease: 'power2.out' }, 1.44);
tl.fromTo('[data-back]', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.56);

document.querySelector('[data-go]').addEventListener('click', () => tl.play(0));
document.querySelector('[data-back]').addEventListener('click', () => tl.pause(0));

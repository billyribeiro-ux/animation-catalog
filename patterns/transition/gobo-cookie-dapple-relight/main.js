/**
 * Gobo (cookie) relight. A break-up pattern slides into a hard profile beam and dapples the
 * page with drifting shadow blobs; the outgoing scene dissolves into the dapple and the
 * incoming scene sharpens out of it as the cookie pulls away again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOBS = 110; // irregular shadow clumps in the break-up pattern
const SLIDE = 0.3; // seconds the cookie takes to slide into the beam
const DISSOLVE = 0.4; // seconds the outgoing scene takes to dissolve into the dapple
const SHARPEN = 0.52; // seconds the incoming scene takes to sharpen out of it
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const blobs = [];
for (let i = 0; i < BLOBS; i++) {
  blobs.push({
    x: rnd(),
    y: rnd() * 0.92,
    r: 0.018 + rnd() * 0.06,
    ph: rnd() * Math.PI * 2,
    drift: 0.4 + rnd() * 0.8,
  });
}

const fx = { beam: 1, dapple: 0, slide: 0 };

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  if (fx.beam > 0.01) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(255, 214, 150, ${0.16 * fx.beam})`);
    g.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(W * 0.44, -H * 0.05);
    ctx.lineTo(W * 0.56, -H * 0.05);
    ctx.lineTo(W * 0.98, H);
    ctx.lineTo(W * 0.34, H);
    ctx.closePath();
    ctx.fill();
    const pool = ctx.createRadialGradient(W * 0.68, H * 0.62, 0, W * 0.68, H * 0.62, W * 0.3);
    pool.addColorStop(0, `rgba(255, 224, 170, ${0.13 * fx.beam})`);
    pool.addColorStop(1, 'rgba(255, 224, 170, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, W, H);
  }
  if (fx.dapple > 0.01) {
    const dx = (fx.slide - 1) * W * 0.16;
    ctx.fillStyle = 'rgba(58, 32, 14, 1)';
    for (const b of blobs) {
      const x = ((b.x * W + dx + Math.sin(now * 0.00025 * b.drift + b.ph) * W * 0.02) % W + W) % W;
      const y = b.y * H + Math.cos(now * 0.0002 * b.drift + b.ph) * H * 0.02;
      const r = b.r * W;
      ctx.globalAlpha = fx.dapple * 0.68;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + r * 0.7, y + r * 0.4, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - r * 0.5, y + r * 0.6, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function stage() {
  gsap.set(viewA, { autoAlpha: 1, filter: 'blur(0px)' });
  gsap.set(viewB, { autoAlpha: 0, filter: 'brightness(1.7) blur(12px)' });
  gsap.set(fx, { beam: 1, dapple: 0, slide: 0 });
}
stage();

const tl = gsap.timeline({ paused: true });
tl.to(fx, { beam: 1.5, duration: 0.25, ease: 'power2.out' }, 0);
tl.to(fx, { slide: 1, duration: SLIDE, ease: 'power2.out' }, 0.15);
tl.to(fx, { dapple: 1, duration: 0.37, ease: 'power2.out' }, 0.18);
tl.to(viewA, { autoAlpha: 0, filter: 'blur(6px)', duration: DISSOLVE, ease: 'power1.in' }, 0.5);
tl.fromTo(
  viewB,
  { autoAlpha: 0, filter: 'brightness(1.7) blur(12px)' },
  { autoAlpha: 1, filter: 'brightness(1) blur(0px)', duration: SHARPEN, ease: 'power2.out' },
  0.7
);
tl.to(fx, { dapple: 0, duration: 0.4, ease: 'power1.in' }, 0.9);
tl.to(fx, { beam: 0.16, duration: 0.35, ease: 'power1.inOut' }, 0.95);

document.querySelector('[data-go]').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  stage();
});

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

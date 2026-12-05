/**
 * Whirlpool drain swirl. Opening the drain spins the current view down a vortex at a fixed
 * screen point while a canvas draws dark water, logarithmic spiral arms and foam streak
 * particles orbiting into the centre; the next view then resurfaces, counter-spinning back
 * to rest as the vortex relaxes. The canvas runs continuously, so the ambient swirl is
 * alive before and after the transition.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAIN_POINT = { x: 0.62, y: 0.58 }; // where the whirlpool forms, as a viewport fraction
const IDLE_V = 0.12; // ambient vortex strength between runs
const MAX_V = 1.0; // strength at full drain
const FOAM_COUNT = 240; // orbiting streak particles
const ARMS = 5; // spiral arms traced on the water
const SPIN_TURNS = 520; // degrees the draining view rotates
const COUNTER_TURNS = -420; // degrees the resurfacing view starts at
const DRAIN_TIME = 1.35; // seconds the drain takes
const SURFACE_TIME = 1.15; // seconds the resurfacing takes
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('canvas.vortex');
const ctx = canvas.getContext('2d');
const oldView = document.querySelector('.view-old');
const nextView = document.querySelector('.view-next');
const drainBtn = document.querySelector('.drain-btn');
const resurface = document.querySelector('.resurface');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let maxR = 1;

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maxR = Math.hypot(W, H) * 0.62;
}
window.addEventListener('resize', resize);
resize();

const vortex = { v: IDLE_V };
let phase = 0;

// Foam streaks: angle, radius, and a per-particle drift factor.
const foam = [];
for (let i = 0; i < FOAM_COUNT; i++) {
  foam.push({
    a: Math.random() * Math.PI * 2,
    r: 24 + Math.random() * (maxR * 0.9),
    drift: 0.6 + Math.random() * 0.8,
  });
}

function drawVortex(dt) {
  const cx = W * DRAIN_POINT.x;
  const cy = H * DRAIN_POINT.y;
  const v = vortex.v;
  const R = maxR * (0.22 + 0.55 * v);

  ctx.clearRect(0, 0, W, H);

  // Dark water deepening towards the drain.
  const water = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  water.addColorStop(0, 'rgba(4, 20, 26, ' + (0.9 * v).toFixed(3) + ')');
  water.addColorStop(0.55, 'rgba(6, 28, 36, ' + (0.5 * v).toFixed(3) + ')');
  water.addColorStop(1, 'rgba(6, 28, 36, 0)');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  // Logarithmic spiral arms, rotating with the drain.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(phase);
  ctx.lineWidth = 1.4;
  for (let a = 0; a < ARMS; a++) {
    const base = (a / ARMS) * Math.PI * 2;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(222, 244, 248, ' + (0.1 + 0.16 * v).toFixed(3) + ')';
    let started = false;
    for (let s = 0; s <= 44; s++) {
      const th = (s / 44) * 4.2 * Math.PI;
      const r = 6 * Math.exp(0.148 * th) * (0.45 + 0.55 * v);
      if (r > R * 1.15) break;
      const x = Math.cos(th + base) * r;
      const y = Math.sin(th + base) * r * 0.88;
      if (started) ctx.lineTo(x, y);
      else {
        ctx.moveTo(x, y);
        started = true;
      }
    }
    ctx.stroke();
  }
  ctx.restore();

  // Foam particles: streaks orbiting faster as they near the drain.
  for (const p of foam) {
    const omega = 1.1 / (0.22 + p.r / 240);
    p.a += omega * dt * (0.5 + 2.1 * v);
    p.r -= (14 + 150 * v) * dt * p.drift;
    if (p.r < 12 || p.r > maxR * 1.02) {
      p.r = maxR * (0.6 + Math.random() * 0.42);
      p.a = Math.random() * Math.PI * 2;
    }
    const fade = Math.max(0, 1 - p.r / (R * 1.25));
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(228, 246, 250, ' + ((0.06 + 0.3 * v) * fade).toFixed(3) + ')';
    ctx.lineWidth = 1.3;
    ctx.arc(cx, cy, p.r, p.a - 0.4 - 0.35 * v, p.a);
    ctx.stroke();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  phase += dt * (0.4 + 2.6 * vortex.v);
  drawVortex(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

gsap.set(nextView, { autoAlpha: 0, scale: 0.02, rotation: COUNTER_TURNS });

let tl = null;

function drain() {
  if (tl) tl.kill();
  tl = gsap.timeline();

  tl.set(oldView, { autoAlpha: 1, scale: 1, rotation: 0 }, 0);
  tl.set(nextView, { autoAlpha: 0 }, 0);
  tl.set(resurface, { autoAlpha: 0 }, 0);

  // The vortex strengthens as the view spins into it.
  tl.to(vortex, { v: MAX_V, duration: 1.0, ease: 'power2.in' }, 0);
  tl.to(oldView, { scale: 0.02, rotation: SPIN_TURNS, duration: DRAIN_TIME, ease: 'power2.in' }, 0.12);
  tl.set(oldView, { autoAlpha: 0 }, 1.5);

  // The next view resurfaces, counter-spinning to rest.
  tl.set(nextView, { autoAlpha: 1, scale: 0.02, rotation: COUNTER_TURNS }, 1.52);
  tl.to(nextView, { scale: 1, rotation: 0, duration: SURFACE_TIME, ease: 'power3.out' }, 1.58);

  // The whirlpool relaxes back to its idle swirl.
  tl.to(vortex, { v: IDLE_V, duration: 1.25, ease: 'power2.out' }, 1.75);
  tl.to(resurface, { autoAlpha: 1, duration: 0.3 }, 2.55);
}

drainBtn.addEventListener('click', drain);
resurface.addEventListener('click', drain);

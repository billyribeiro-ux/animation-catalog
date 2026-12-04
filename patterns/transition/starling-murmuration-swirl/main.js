/**
 * Starling murmuration swirl transition.
 *
 * Two thousand canvas starlings converge from off-screen into a dense twisting band that
 * sweeps across the viewport; the old view leaves as the band passes and the next view is
 * standing behind it. The band then wheels back and relaxes into a slow ambient orbit
 * around the new hero. Every bird's position is a pure function of the timeline's progress
 * and the wall clock, so the sweep reads the same at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOCK = 2000;          // starlings in the swarm
const CONVERGE = 0.55;       // seconds to gather into the mass
const SWEEP = 1.05;          // seconds for the mass to cross the screen
const SETTLE = 0.7;          // seconds to wheel back and relax into an orbit
const TWIST = 7.5;           // radians each bird swings around the mass while it forms
const EXIT_AT = 0.55;        // second the old view starts leaving
const ENTER_AT = 0.95;       // second the new view starts arriving
const ANCHOR = [0.72, 0.4];  // where the flock comes to rest, as a fraction of the viewport
const COLORS = ['#1d2331', '#8892a6', '#f2b263'];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('#sky');
const ctx = canvas.getContext('2d');
const notesView = document.querySelector('.view--notes');
const aviaryView = document.querySelector('.view--aviary');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cssW = 1;
let cssH = 1;

function layout() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cssW * DPR);
  canvas.height = Math.round(cssH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

// Deterministic PRNG so the flock has the same shape on every visit.
let seed = 20261158;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const birds = [];
for (let i = 0; i < FLOCK; i++) {
  const roll = rand();
  birds.push({
    a0: rand() * Math.PI * 2,           // direction it starts from, off-screen
    eR: 0.45 + rand() * 0.45,           // how far off-screen it starts
    r0: 26 + rand() * 132,              // radius inside the swirling band
    ph: rand() * Math.PI * 2,           // personal phase in the band's rotation
    tone: roll < 0.55 ? 0 : roll < 0.8 ? 1 : 2,
  });
}

const move = { p: 0 };
let tEnd = -1;
let flying = false;

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;

// Position of one bird at timeline progress p (0 gathered nowhere, 1 mass formed,
// 2 mass swept across, 3 wheeling back). A second clock drives the ambient orbit after p 3.
function birdPos(b, p, now, out) {
  const diag = Math.hypot(cssW, cssH);
  const formed = clamp01(p);
  const swept = clamp01(p - 1);
  const settled = clamp01(p - 2);
  const swirl = Math.min(p, 3) * TWIST + (p >= 3 && tEnd > 0 ? (now - tEnd) * 0.5 : 0);

  // Centre of the mass: forms left of centre, sweeps off right, wheels back to the anchor.
  let cx = mix(cssW * 0.32, cssW * 1.35, swept);
  cx = mix(cx, cssW * ANCHOR[0], settled);
  let cy = mix(cssH * 0.45, cssH * ANCHOR[1], settled);

  const ang = b.ph + swirl;
  const breathe = 1 + 0.35 * Math.sin(b.ph * 3 + p * 5);
  const radius = b.r0 * breathe * (1 - 0.5 * settled);

  const tx = cx + Math.cos(ang) * radius;
  const ty = cy + Math.sin(ang) * radius * 0.55 + Math.sin(ang * 2 + b.ph) * cssH * 0.05;

  // Start point out past the viewport edge.
  const ex = cssW * 0.5 + Math.cos(b.a0) * diag * b.eR;
  const ey = cssH * 0.45 + Math.sin(b.a0) * diag * b.eR;

  out.x = mix(ex, tx, formed);
  out.y = mix(ey, ty, formed);
}

const pos = { x: 0, y: 0 };
const prev = { x: 0, y: 0 };

function draw(now) {
  ctx.clearRect(0, 0, cssW, cssH);
  const p = move.p;
  if (p <= 0.002) return;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.6;
  for (let tone = 0; tone < 3; tone++) {
    ctx.strokeStyle = COLORS[tone];
    ctx.beginPath();
    for (let i = 0; i < FLOCK; i++) {
      const b = birds[i];
      if (b.tone !== tone) continue;
      birdPos(b, p, now, pos);
      birdPos(b, Math.max(0, p - 0.014), now, prev);
      let dx = pos.x - prev.x;
      let dy = pos.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const stretch = 3.2 + b.r0 * 0.018;
      dx = (dx / len) * stretch;
      dy = (dy / len) * stretch;
      ctx.moveTo(pos.x - dx, pos.y - dy);
      ctx.lineTo(pos.x, pos.y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  draw(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// The flock's progress lives on one timeline so the mass, the sweep and the settle all
// share one clock. View swaps run on a second timeline in absolute seconds.
const flockTl = gsap.timeline({
  paused: true,
  onComplete() {
    tEnd = performance.now() / 1000;
  },
});
flockTl
  .to(move, { p: 1, duration: CONVERGE, ease: 'power2.inOut' }, 0)
  .to(move, { p: 2, duration: SWEEP, ease: 'power1.inOut' }, CONVERGE)
  .to(move, { p: 3, duration: SETTLE, ease: 'power2.out' }, CONVERGE + SWEEP);

const fx = gsap.timeline({ paused: true });
fx.to(notesView, { autoAlpha: 0, yPercent: -8, scale: 0.97, duration: 0.5, ease: 'power2.in' }, EXIT_AT)
  .fromTo(aviaryView, { autoAlpha: 0, scale: 1.04 }, { autoAlpha: 1, scale: 1, duration: 0.65, ease: 'power2.out', immediateRender: false }, ENTER_AT);

function resetViews() {
  gsap.set(notesView, { autoAlpha: 1, yPercent: 0, scale: 1 });
  gsap.set(aviaryView, { autoAlpha: 0, scale: 1.04 });
}

function release() {
  if (flying) return;
  flying = true;
  resetViews();
  tEnd = -1;
  flockTl.pause(0).play();
  fx.pause(0).play();
}

function recall() {
  flying = false;
  tEnd = -1;
  move.p = 0;
  flockTl.pause(0);
  fx.pause(0);
  resetViews();
}

document.querySelector('.flock-btn').addEventListener('click', release);
document.querySelector('.back-btn').addEventListener('click', recall);

/**
 * Starling murmuration swirl transition.
 *
 * Two thousand canvas starlings converge from off-screen into a dense twisting band; as
 * the band crosses the stage the old view is swept away beneath it and the next view is
 * standing behind. The band then breaks apart and every bird streams to a personal spot
 * on the new view, settling into a slow ambient orbit. Every bird's position is a pure
 * function of the timeline's progress and the wall clock, so the sweep reads the same at
 * any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOCK = 2400;          // starlings in the swarm
const CONVERGE = 0.45;       // seconds to gather into the mass
const SWEEP = 0.85;          // seconds for the mass to sweep across the stage
const SETTLE = 0.7;          // seconds for the flock to break apart and settle
const TWIST = 8;             // radians each bird swings around the mass while it forms
const EXIT_AT = 0.5;         // second the old view starts being swept away
const ENTER_AT = 0.7;        // second the new view starts arriving
const ANCHOR = [0.7, 0.4];   // centre of the settling area, as a fraction of the viewport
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
    r0: 26 + 230 * Math.pow(rand(), 1.4), // radius inside the swirling band, denser at core
    ph: rand() * Math.PI * 2,           // personal phase in the band's rotation
    ax: 0.2 + rand() * 0.62,            // settling spot, fraction of the viewport
    ay: 0.14 + rand() * 0.56,
    ar: 8 + rand() * 26,                // ambient orbit radius, px
    asp: 0.35 + rand() * 0.5,           // ambient orbit speed, rad/s
    tone: roll < 0.42 ? 0 : roll < 0.68 ? 1 : 2,
  });
}

const move = { p: 0 };
let flying = false;
let settleWall = Infinity; // wall-clock second the sweep ends and the dispersal begins

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;

// Position of one bird at timeline progress p (0 off-screen, 1 mass formed, 2 swept
// across, 3 settled into the ambient orbit). The orbit runs on the wall clock after the
// sweep, so the flock never stops moving.
function birdPos(b, p, now, out) {
  const diag = Math.hypot(cssW, cssH);
  const formed = clamp01(p);
  const swept = clamp01(p - 1);
  const settled = clamp01(p - 2);
  const swirl = Math.min(p, 2) * TWIST;

  // The band forms left of centre and crosses a short, readable arc.
  const cx = mix(cssW * 0.38, cssW * 0.78, swept);
  const cyBase = mix(cssH * 0.45, cssH * ANCHOR[1], swept);
  const ang = b.ph + swirl;
  const breathe = 1 + 0.35 * Math.sin(b.ph * 3 + p * 5);
  const radius = b.r0 * breathe;

  const tx = cx + Math.cos(ang) * radius;
  const ty = cyBase + Math.sin(ang) * radius * 0.6 + Math.sin(ang * 2 + b.ph) * cssH * 0.04;

  // Start point out past the viewport edge.
  const ex = cssW * 0.5 + Math.cos(b.a0) * diag * b.eR;
  const ey = cssH * 0.45 + Math.sin(b.a0) * diag * b.eR;

  const bx = mix(ex, tx, formed);
  const by = mix(ey, ty, formed);

  // Personal settling spot with a slow orbit on the new view.
  const clock = Math.max(0, now - settleWall);
  const ox = cssW * b.ax + Math.cos(clock * b.asp + b.ph) * b.ar;
  const oy = cssH * b.ay + Math.sin(clock * b.asp + b.ph) * b.ar * 0.8;
  const e = settled * settled * (3 - 2 * settled);

  out.x = mix(bx, ox, e);
  out.y = mix(by, oy, e);
}

const pos = { x: 0, y: 0 };
const prev = { x: 0, y: 0 };

function draw(now) {
  ctx.clearRect(0, 0, cssW, cssH);
  const p = move.p;
  if (p <= 0.002) return;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.7;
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
const flockTl = gsap.timeline({ paused: true });
flockTl
  .to(move, { p: 1, duration: CONVERGE, ease: 'power2.inOut' }, 0)
  .to(move, { p: 2, duration: SWEEP, ease: 'power1.inOut' }, CONVERGE)
  .to(move, { p: 3, duration: SETTLE, ease: 'power2.out' }, CONVERGE + SWEEP);

const fx = gsap.timeline({ paused: true });
fx.to(notesView, { autoAlpha: 0, xPercent: -12, duration: 0.4, ease: 'power2.in' }, EXIT_AT)
  .fromTo(aviaryView, { autoAlpha: 0, scale: 1.05 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'power2.out', immediateRender: false }, ENTER_AT);

function resetViews() {
  gsap.set(notesView, { autoAlpha: 1, xPercent: 0 });
  gsap.set(aviaryView, { autoAlpha: 0, scale: 1.05 });
}

function release() {
  if (flying) return;
  flying = true;
  resetViews();
  settleWall = performance.now() / 1000 + CONVERGE + SWEEP;
  flockTl.pause(0).play();
  fx.pause(0).play();
}

function recall() {
  flying = false;
  settleWall = Infinity;
  move.p = 0;
  flockTl.pause(0);
  fx.pause(0);
  resetViews();
}

document.querySelector('.flock-btn').addEventListener('click', release);
document.querySelector('.back-btn').addEventListener('click', recall);

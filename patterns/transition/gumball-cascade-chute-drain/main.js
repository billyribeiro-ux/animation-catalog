/**
 * Gumball cascade transition. A chute hatch opens and hundreds of glass gumballs pour across
 * the screen, piling with a real angle of repose on a height-map; mid-heap the view swaps
 * underneath, then the floor grate opens section by section and every ball drains out of the
 * frame. Pure canvas 2D with pre-rendered specular sprites.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-drain: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL = 480; // gumballs per pass
const POUR_AT = 0.06; // seconds in, when the pour starts
const POUR_TIME = 0.62; // seconds from first ball to last
const SWAP_AT = 0.5; // seconds in, when the view swaps beneath the heap
const GRATE_AT = 0.72; // seconds in, when the grate starts opening
const GRATE_SPAN = 0.21; // seconds for the grate to open left to right
const G_POUR = 3400; // gravity while pouring, px/s^2
const G_DRAIN = 5200; // gravity once the grate opens
const REPOSE = 7; // px height difference that makes a resting ball roll
const CELL = 12; // width of one height-map column
const GROUPS = 6; // grate sections that open left to right
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-pit]');
const ctx = canvas.getContext('2d');
const flap = document.querySelector('[data-flap]');
const bars = [...document.querySelectorAll('.grate i')];
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};
gsap.set(views.a, { zIndex: 2 });
gsap.set(views.b, { zIndex: 1 });

const COLORS = ['#ef4d5e', '#ffc247', '#57a8f0', '#8bd45c', '#b07ce8', '#ff8a4c'];

// One specular sprite per flavor, pre-rendered once so the frame loop only blits.
const sprites = COLORS.map((color) => {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const g = s.getContext('2d');
  g.beginPath();
  g.arc(48, 48, 46, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  let shade = g.createRadialGradient(33, 30, 6, 33, 30, 54);
  shade.addColorStop(0, 'rgba(255,255,255,0.9)');
  shade.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  shade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shade;
  g.beginPath();
  g.arc(48, 48, 46, 0, Math.PI * 2);
  g.fill();
  shade = g.createRadialGradient(52, 54, 16, 48, 48, 47);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = shade;
  g.beginPath();
  g.arc(48, 48, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.arc(31, 27, 6.5, 0, Math.PI * 2);
  g.fill();
  return s;
});

let W = 1;
let H = 1;
let cols = 1;
let heights = new Float32Array(1);
let balls = [];
let running = false;
let showingB = false;
let fromView = null;
let toView = null;
let startT = 0;
let spawned = 0;
let raf = 0;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(W / CELL);
  heights = new Float32Array(cols);
  heights.fill(H - 4);
}

function spawn() {
  const x = W / 2 + (Math.random() * 2 - 1) * W * 0.11 + (Math.random() * 2 - 1) * 90;
  balls.push({
    x,
    y: -30 - Math.random() * 60,
    vx: (x - W / 2) * 1.6 + (Math.random() * 2 - 1) * 160,
    vy: 160 + Math.random() * 260,
    r: (H / 720) * 15 * (0.8 + Math.random() * 0.5),
    c: (Math.random() * COLORS.length) | 0,
    settled: false,
    alive: true,
  });
  spawned += 1;
}

function groupOf(col) {
  return Math.min(GROUPS - 1, Math.floor((col / cols) * GROUPS));
}

function step(dt, t) {
  const sub = 3;
  const h = dt / sub;
  const g = t < GRATE_AT ? G_POUR : G_DRAIN;
  for (let s = 0; s < sub; s++) {
    // Spawn on schedule so the pour rate survives a slow shared gate.
    while (spawned < TOTAL && t >= POUR_AT + (spawned / TOTAL) * POUR_TIME) spawn();
    for (const b of balls) {
      if (!b.alive || b.settled) continue;
      b.vy += g * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (b.x < b.r) {
        b.x = b.r;
        b.vx *= -0.4;
      } else if (b.x > W - b.r) {
        b.x = W - b.r;
        b.vx *= -0.4;
      }
      const col = Math.max(0, Math.min(cols - 1, Math.floor(b.x / CELL)));
      if (b.y + b.r >= heights[col]) {
        // Angle of repose: roll toward a visibly lower neighbour before accepting rest.
        let dir = 0;
        if (col > 0 && heights[col - 1] > heights[col] + REPOSE) dir = -1;
        else if (col < cols - 1 && heights[col + 1] > heights[col] + REPOSE) dir = 1;
        if (dir !== 0) {
          b.x += dir * CELL * 0.65;
          b.vx = b.vx * 0.5 + dir * 90;
        } else {
          b.y = heights[col] - b.r;
          b.settled = true;
          b.vx = 0;
          b.vy = 0;
          heights[col] = Math.min(heights[col], b.y + b.r);
        }
      }
      if (b.y - b.r > H + 90) b.alive = false;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (const b of balls) {
    if (!b.alive) continue;
    ctx.drawImage(sprites[b.c], b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
}

function frame(now) {
  if (!running) return;
  const t = (now - startT) / 1000;
  const dt = Math.min(1 / 24, (now - (frame.last || now)) / 1000);
  frame.last = now;

  // Choreography, all read off the wall clock so a busy gate cannot drift it.
  if (t >= SWAP_AT && !frame.swapped) {
    frame.swapped = true;
    gsap.set(toView, { zIndex: 2 });
    gsap.set(fromView, { zIndex: 1 });
  }
  for (let i = 0; i < GROUPS; i++) {
    const openAt = GRATE_AT + (i / GROUPS) * GRATE_SPAN;
    if (t >= openAt && !frame.opened[i]) {
      frame.opened[i] = true;
      for (let c = 0; c < cols; c++) {
        if (groupOf(c) === i) heights[c] = H + 900;
      }
      for (const b of balls) {
        const col = Math.max(0, Math.min(cols - 1, Math.floor(b.x / CELL)));
        if (b.settled && groupOf(col) === i) {
          b.settled = false;
          b.vy = 60 + Math.random() * 160;
          b.vx += (Math.random() * 2 - 1) * 90;
        }
      }
      gsap.to(bars[i], { y: 30, rotation: 5, duration: 0.18, ease: 'power2.in' });
    }
  }

  step(dt, t);
  draw();

  const alive = balls.reduce((n, b) => n + (b.alive ? 1 : 0), 0);
  if (t > 1.9 && alive === 0) {
    running = false;
    return;
  }
  raf = requestAnimationFrame(frame);
}

function run() {
  if (running) return;
  running = true;
  // The page under the heap swaps: whatever is showing now goes under, the other comes forward.
  if (showingB) {
    fromView = views.b;
    toView = views.a;
  } else {
    fromView = views.a;
    toView = views.b;
  }
  showingB = !showingB;
  layout();
  balls = [];
  spawned = 0;
  frame.swapped = false;
  frame.opened = new Array(GROUPS).fill(false);
  frame.last = 0;
  gsap.set(flap, { rotation: 0 });
  gsap.set(bars, { y: 0, rotation: 0 });
  gsap.to(flap, { rotation: -104, duration: 0.16, ease: 'power2.out', delay: 0.05 });
  startT = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));

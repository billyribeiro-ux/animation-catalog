/**
 * Bubble column rise pop. Cracking the cap sends nine columns of bubbles climbing the
 * screen; each column wipes the old page away up to its own foam front via a staircase
 * clip-path, the bubbles wobble as they rise and pop into little rings at the surface
 * line, and the next view is left uncovered, settling in as the fizz dies down.
 *
 * Every position is a pure function of the wall clock (bubbles are integrated analytically
 * from their spawn time), so the choreography keeps its pace even when the browser renders
 * at a few frames per second.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 9; // vertical bubble columns
const RISE_TIME = 0.65; // seconds one column takes to reach the surface
const STAGGER = 0.05; // seconds between columns starting
const SURFACE_Y = 0.1; // surface line as a fraction of the viewport height
const BUBBLES_PER_COLUMN = 18; // live bubbles per column
const POUR_START = 0.1; // timeline second the first column starts climbing
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('canvas.fizz');
const ctx = canvas.getContext('2d');
const oldView = document.querySelector('.view-old');
const pourBtn = document.querySelector('.pour-btn');
const pourAgain = document.querySelector('.pour-again');
const risers = document.querySelectorAll('.rise');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let surfY = H * SURFACE_Y;

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  surfY = H * SURFACE_Y;
}
window.addEventListener('resize', resize);
resize();

const bands = [];
for (let i = 0; i < COLUMN_COUNT; i++) {
  bands.push({
    x0: (i / COLUMN_COUNT) * W,
    x1: ((i + 1) / COLUMN_COUNT) * W,
    start: POUR_START + i * STAGGER,
    rise: RISE_TIME + (i % 3) * 0.1,
    bubbles: [],
  });
}
const columnFront = (band, el) => 1 - Math.max(0, Math.min(1, (el - band.start) / band.rise));
const bandActive = (band, el) => el >= band.start && el < band.start + band.rise + 0.35;

// Bubbles are analytic: their y is derived from spawn time and rise speed, never from
// accumulated per-frame deltas.
function spawnBubble(band, el) {
  band.bubbles.push({
    x: band.x0 + 5 + Math.random() * (band.x1 - band.x0 - 10),
    y0: H + 8 - Math.random() * 24,
    t0: el,
    vy: (H / band.rise) * (0.85 + Math.random() * 0.5),
    wob: Math.random() * Math.PI * 2,
    r: 4 + Math.random() * 9,
  });
}

let runT = null; // wall-clock second of the crack, null until poured
let oldGone = false;
const rings = []; // pop circles, advanced by real elapsed time
const ambient = []; // faint idle bubbles before the pour
for (let i = 0; i < 14; i++) {
  ambient.push({ x: Math.random() * W, y: Math.random() * H, vy: 12 + Math.random() * 22, r: 1 + Math.random() * 1.6, wob: Math.random() * Math.PI * 2 });
}

function draw(nowSec, dt) {
  ctx.clearRect(0, 0, W, H);
  const el = runT === null ? -1 : nowSec - runT;
  let allDone = true;

  for (const band of bands) {
    const f = runT === null ? 1 : columnFront(band, el);
    if (f > 0) allDone = false;

    if (runT !== null && f < 1) {
      const frontY = f * H;
      // A wash of foam from the front down to the bottom of the column.
      const wash = ctx.createLinearGradient(0, frontY, 0, H);
      wash.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      wash.addColorStop(1, 'rgba(255, 255, 255, 0.06)');
      ctx.fillStyle = wash;
      ctx.fillRect(band.x0, frontY, band.x1 - band.x0, H - frontY);

      // The foam head that marks the erase line.
      if (f > 0.005) {
        for (let k = 0; k < 5; k++) {
          const hx = band.x0 + ((k + 0.5) / 5) * (band.x1 - band.x0);
          const hy = frontY + Math.sin(nowSec * 5 + k * 2.1) * 4;
          const hr = 8 + Math.sin(nowSec * 6 + k) * 2.5;
          ctx.beginPath();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.arc(hx, hy, hr, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = 'rgba(190, 148, 108, 0.45)';
          ctx.stroke();
        }
      }
    }

    // Climb, wobble, pop at the surface.
    const active = runT !== null && bandActive(band, el);
    if (active && band.bubbles.length < BUBBLES_PER_COLUMN) spawnBubble(band, el);
    for (let i = band.bubbles.length - 1; i >= 0; i--) {
      const b = band.bubbles[i];
      const y = b.y0 - b.vy * (el - b.t0);
      if (y <= surfY) {
        rings.push({ x: b.x, y: surfY, r: b.r, t: 0 });
        band.bubbles.splice(i, 1);
        if (active) spawnBubble(band, el);
        continue;
      }
      const bx = b.x + Math.sin(y * 0.02 + b.wob + nowSec * 2) * 8;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.arc(bx, y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(140, 98, 62, 0.5)';
      ctx.stroke();
      ctx.beginPath();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.arc(bx - b.r * 0.3, y - b.r * 0.3, b.r * 0.35, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
    }
  }

  // Pop rings expand and fade at the surface line.
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    ring.t += dt;
    const p = ring.t / 0.38;
    if (p >= 1) {
      rings.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.75 * (1 - p)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.arc(ring.x, ring.y, ring.r + p * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Idle micro-bubbles keep the pour button company before the crack.
  for (const a of ambient) {
    a.y -= a.vy * dt;
    if (a.y < -8) {
      a.y = H + 8;
      a.x = Math.random() * W;
    }
    ctx.beginPath();
    ctx.fillStyle = 'rgba(201, 80, 46, 0.14)';
    ctx.arc(a.x + Math.sin(nowSec + a.wob) * 4, a.y, a.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Staircase clip: above every foam front stays visible, below is erased.
  if (runT !== null && !oldGone) {
    const pts = ['0% 0%', '100% 0%'];
    for (let i = bands.length - 1; i >= 0; i--) {
      const f = Math.max(0, columnFront(bands[i], el));
      const xf = (((i + 1) / bands.length) * 100).toFixed(2);
      const xb = ((i / bands.length) * 100).toFixed(2);
      const y = (f * 100).toFixed(2);
      pts.push(xf + '% ' + y + '%', xb + '% ' + y + '%');
    }
    oldView.style.clipPath = 'polygon(' + pts.join(', ') + ')';
    if (allDone) {
      oldGone = true;
      oldView.style.display = 'none';
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.6, (now - last) / 1000);
  last = now;
  const nowSec = now / 1000;
  draw(nowSec, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

gsap.set(risers, { autoAlpha: 0, y: 30 });
gsap.set(pourAgain, { autoAlpha: 0 });

let tl = null;

function pour() {
  if (tl) tl.kill();
  runT = performance.now() / 1000;
  oldGone = false;
  oldView.style.display = '';
  oldView.style.clipPath = 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  bands.forEach((b) => {
    b.bubbles = [];
  });
  rings.length = 0;
  gsap.set(risers, { autoAlpha: 0, y: 30 });
  gsap.set(pourAgain, { autoAlpha: 0 });

  tl = gsap.timeline();
  tl.to(pourBtn, { autoAlpha: 0, duration: 0.2 }, 0);
  // The next view's copy waits until the fronts have washed past the text zone: rising
  // it in while the old page is still erasing overprints the two headlines band by band.
  tl.to(risers, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out', stagger: 0.05 }, POUR_START + 1.05);
  tl.to(pourAgain, { autoAlpha: 1, duration: 0.25 }, POUR_START + 1.35);
}

pourBtn.addEventListener('click', pour);
pourAgain.addEventListener('click', pour);

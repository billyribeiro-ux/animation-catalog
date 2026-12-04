/**
 * Ulam prime number spiral.
 *
 * Precomputes a square spiral of integers and a Sieve of Eratosthenes, then animates the
 * spiral expanding outward while highlighting long diagonal prime constellations with
 * luminous connecting segments.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 65; // odd integer: 65x65 = 4225 integers
const CYCLE_SECONDS = 7.0; // seconds for the spiral to expand and sweep
const WARMUP = 2.4; // seconds already elapsed on first paint
const MIN_DIAG_RUN = 4; // minimum consecutive primes on a diagonal to draw a constellation line
const PRIME_COLOR = '#56ccf2';
const CONSTELLATION_COLOR = '#f5c542';
// ---------------------------------------------------------------------------------------------

const TOTAL = GRID_SIZE * GRID_SIZE;
const HALF = Math.floor(GRID_SIZE / 2);

// Sieve of Eratosthenes
const isPrime = new Uint8Array(TOTAL + 1);
isPrime.fill(1);
isPrime[0] = 0;
isPrime[1] = 0;
for (let p = 2; p * p <= TOTAL; p++) {
  if (isPrime[p]) {
    for (let m = p * p; m <= TOTAL; m += p) isPrime[m] = 0;
  }
}

// Precompute spiral coordinates (gx, gy) in [-HALF, HALF] for n = 1..TOTAL
const gx = new Int16Array(TOTAL + 1);
const gy = new Int16Array(TOTAL + 1);
const gridPrime = new Uint8Array(GRID_SIZE * GRID_SIZE);
const gridIndex = new Int32Array(GRID_SIZE * GRID_SIZE);

{
  let x = 0;
  let y = 0;
  let dx = 1;
  let dy = 0;
  let segLen = 1;
  let segPassed = 0;
  let turns = 0;
  for (let n = 1; n <= TOTAL; n++) {
    gx[n] = x;
    gy[n] = y;
    const cell = (y + HALF) * GRID_SIZE + (x + HALF);
    gridPrime[cell] = isPrime[n];
    gridIndex[cell] = n;
    x += dx;
    y += dy;
    segPassed++;
    if (segPassed === segLen) {
      segPassed = 0;
      const tmp = dx;
      dx = -dy;
      dy = tmp;
      turns++;
      if (turns % 2 === 0) segLen++;
    }
  }
}

// Precompute diagonal prime runs (both +1,+1 and +1,-1 directions)
const diagonals = [];
function collectDiagonals(stepX, stepY) {
  const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const idx = r * GRID_SIZE + c;
      if (!gridPrime[idx] || visited[idx]) continue;
      // Walk backward to start of run
      let sc = c;
      let sr = r;
      while (
        sc - stepX >= 0 &&
        sc - stepX < GRID_SIZE &&
        sr - stepY >= 0 &&
        sr - stepY < GRID_SIZE &&
        gridPrime[(sr - stepY) * GRID_SIZE + (sc - stepX)]
      ) {
        sc -= stepX;
        sr -= stepY;
      }
      const run = [];
      let cc = sc;
      let rr = sr;
      while (
        cc >= 0 &&
        cc < GRID_SIZE &&
        rr >= 0 &&
        rr < GRID_SIZE &&
        gridPrime[rr * GRID_SIZE + cc]
      ) {
        const cell = rr * GRID_SIZE + cc;
        visited[cell] = 1;
        run.push({ x: cc - HALF, y: rr - HALF, n: gridIndex[cell] });
        cc += stepX;
        rr += stepY;
      }
      if (run.length >= MIN_DIAG_RUN) {
        let maxN = 0;
        for (let k = 0; k < run.length; k++) if (run[k].n > maxN) maxN = run[k].n;
        diagonals.push({
          x0: run[0].x,
          y0: run[0].y,
          x1: run[run.length - 1].x,
          y1: run[run.length - 1].y,
          maxN,
          len: run.length,
        });
      }
    }
  }
}
collectDiagonals(1, 1);
collectDiagonals(1, -1);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const nEl = document.querySelector('[data-n]');
const primesEl = document.querySelector('[data-primes]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let step = 8;
let glow = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width >= 900 ? width * 0.67 : width * 0.5;
  cy = height * 0.5;
  const span = Math.min(width * (width >= 900 ? 0.54 : 0.84), height * 0.84);
  step = span / GRID_SIZE;
  glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, step * HALF * 1.25);
  glow.addColorStop(0, 'rgba(86, 204, 242, 0.08)');
  glow.addColorStop(1, 'rgba(7, 10, 16, 0)');
}

function render(now) {
  const t = (now + WARMUP) % CYCLE_SECONDS;
  const phase = t / CYCLE_SECONDS;
  // Grow from 25% to 100% smoothly
  const progress = phase < 0.82 ? 0.25 + 0.75 * (phase / 0.82) : 1;
  const limit = Math.max(25, Math.floor(progress * TOTAL));

  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, width, height);

  // Subtle radial backdrop glow (cached from layout)
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Draw composite lattice points faintly + primes brightly
  const dotSize = Math.max(2, step * 0.44);
  const halfDot = dotSize * 0.5;
  let primeCount = 0;

  ctx.fillStyle = 'rgba(143, 155, 176, 0.11)';
  for (let n = 1; n <= limit; n++) {
    if (!isPrime[n]) {
      ctx.fillRect(cx + gx[n] * step - 0.75, cy + gy[n] * step - 0.75, 1.5, 1.5);
    }
  }

  ctx.fillStyle = PRIME_COLOR;
  for (let n = 2; n <= limit; n++) {
    if (isPrime[n]) {
      primeCount++;
      ctx.fillRect(cx + gx[n] * step - halfDot, cy + gy[n] * step - halfDot, dotSize, dotSize);
    }
  }

  // Highlight diagonal prime constellations
  const sweep = (now * 0.55) % 1;
  ctx.lineCap = 'round';
  for (let i = 0; i < diagonals.length; i++) {
    const d = diagonals[i];
    if (d.maxN > limit) continue;
    const pulse = 0.5 + 0.5 * Math.sin(now * 2.5 + i * 0.7);
    ctx.strokeStyle = CONSTELLATION_COLOR;
    ctx.globalAlpha = d.len >= 5 ? 0.55 + 0.35 * pulse : 0.25 + 0.25 * pulse;
    ctx.lineWidth = d.len >= 5 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + d.x0 * step, cy + d.y0 * step);
    ctx.lineTo(cx + d.x1 * step, cy + d.y1 * step);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Origin marker and active head pulse
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2.5, step * 0.38), 0, Math.PI * 2);
  ctx.fill();

  const hx = cx + gx[limit] * step;
  const hy = cy + gy[limit] * step;
  ctx.strokeStyle = CONSTELLATION_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx, hy, step * (0.8 + 0.4 * Math.sin(sweep * Math.PI * 2)), 0, Math.PI * 2);
  ctx.stroke();

  nEl.textContent = String(limit).padStart(4, '0');
  primesEl.textContent = String(primeCount).padStart(3, '0');
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

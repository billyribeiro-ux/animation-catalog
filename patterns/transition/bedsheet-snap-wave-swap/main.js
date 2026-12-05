/**
 * Bedsheet snap wave swap. A bedsheet wad at centre snaps open mid-air on click — the snap
 * wave travelling the fabric as a visible ripple — settles over the old page with its
 * corners tucked, the view swaps beneath, then the cloth billows away up-and-left with one
 * last yank wave, revealing the new page. Cloth dynamics on a 2D canvas grid.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 30;          // grid columns across the sheet
const ROWS = 18;          // grid rows down the sheet
const OVER = 0.05;        // overscan past each viewport edge
const SNAP_DUR = 0.44;    // seconds to snap open and blanket the page
const SWAP_AT = 0.46;     // seconds, the view swap beneath the sheet
const PEEL_AT = 0.56;     // seconds, the billow away starts
const PEEL_DUR = 0.52;    // seconds to leave the frame
const AMP = 0.12;         // snap wave height, as a share of viewport height
const WAVE_K = 0.05;      // wave number along the fabric
const DECAY = 0.0075;     // how quickly the wave dies with distance
const FLUTTER = 5;        // px of early flutter while the sheet is loose
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const button = document.querySelector('[data-action]');
const state = { snap: 0, peel: 0 };
let W = 2;
let H = 2;
let maxD = 1;
let xs = new Float32Array(COLS * ROWS);
let ys = new Float32Array(COLS * ROWS);
let pts = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  maxD = Math.hypot(W, H);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pts = [];
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      pts.push({
        bx: -OVER * W + (i / (COLS - 1)) * W * (1 + 2 * OVER),
        by: -OVER * H + (j / (ROWS - 1)) * H * (1 + 2 * OVER),
      });
    }
  }
}
window.addEventListener('resize', resize);
resize();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const outBack = (t) => {
  const u = t - 1;
  return 1 + 2.7 * u ** 3 + 1.7 * u ** 2;
};

function wad(now) {
  const cx = W * 0.5;
  const cy = H * 0.44;
  const b = 1 + Math.sin(now * 1.8) * 0.05;
  ctx.fillStyle = 'rgba(90, 76, 46, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 62 * b, 64 * b, 16 * b, 0, 0, Math.PI * 2);
  ctx.fill();
  const blobs = [
    [0, 0, 52], [40, 12, 34], [-36, 16, 30], [12, -26, 28], [-10, 26, 24],
  ];
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = '#f0ead9';
    ctx.beginPath();
    ctx.ellipse(cx + dx * b, cy + dy * b, r * b, r * 0.72 * b, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 128, 100, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  const g = state.snap;
  const p = state.peel;
  if (g <= 0 && p <= 0) {
    wad(now);
    return;
  }
  if (p >= 1) return;
  const s = 0.14 + 0.86 * outBack(Math.min(1, g));
  const snapT = Math.min(1, g / 0.9);
  const front = snapT * maxD * 1.1;
  const tx = -p * W * 1.18;
  const ty = -p * H * 1.22;
  const cx = W / 2;
  const cy = H / 2;
  const gx = W * 0.92;
  const gy = H * 0.02;
  for (let k = 0; k < pts.length; k++) {
    const pt = pts[k];
    let x = cx + (pt.bx - cx) * s + tx;
    let y = cy + (pt.by - cy) * s + ty;
    if (r0(gx, gy, x, y) < front) {
      const u = front - r0(gx, gy, x, y);
      const a = AMP * H * Math.exp(-u * DECAY) * (1 - snapT * 0.6);
      y -= Math.sin(u * WAVE_K) * a;
      x += Math.sin(u * WAVE_K * 0.6) * a * 0.3;
    }
    if (p > 0) {
      const r2 = r0(W, H, x, y);
      const f2 = p * maxD * 1.3;
      if (r2 < f2) {
        const u2 = f2 - r2;
        y -= Math.sin(u2 * 0.045) * H * 0.08 * Math.exp(-u2 * 0.01) * (1 - p);
      }
    }
    if (g < 1) y += Math.sin(pt.bx * 0.02 + now * 9) * FLUTTER * (1 - g);
    xs[k] = x;
    ys[k] = y;
  }
  for (let j = 0; j < ROWS - 1; j++) {
    for (let i = 0; i < COLS - 1; i++) {
      const k0 = j * COLS + i;
      const x00 = xs[k0];
      if (x00 < -80 && xs[k0 + 1] < -80 && xs[k0 + COLS] < -80 && xs[k0 + COLS + 1] < -80) continue;
      const y00 = ys[k0];
      if (y00 < -80 && ys[k0 + 1] < -80 && ys[k0 + COLS] < -80 && ys[k0 + COLS + 1] < -80) continue;
      const off = clamp((ys[k0] + ys[k0 + COLS + 1] - ys[k0 + 1] - ys[k0 + COLS]) * 0.35, -26, 26);
      const base = (i + j) % 2 ? 245 : 233;
      ctx.fillStyle = `rgb(${(base + off) | 0},${(base - 5 + off) | 0},${(base - 16 + off) | 0})`;
      ctx.beginPath();
      ctx.moveTo(x00, y00);
      ctx.lineTo(xs[k0 + 1], ys[k0 + 1]);
      ctx.lineTo(xs[k0 + COLS + 1], ys[k0 + COLS + 1]);
      ctx.lineTo(xs[k0 + COLS], ys[k0 + COLS]);
      ctx.closePath();
      ctx.fill();
    }
  }
  // hem
  ctx.strokeStyle = 'rgba(150, 138, 110, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const k = i;
    if (i) ctx.lineTo(xs[k], ys[k]);
    else ctx.moveTo(xs[k], ys[k]);
  }
  for (let j = 1; j < ROWS; j++) ctx.lineTo(xs[j * COLS + COLS - 1], ys[j * COLS + COLS - 1]);
  for (let i = COLS - 2; i >= 0; i--) ctx.lineTo(xs[(ROWS - 1) * COLS + i], ys[(ROWS - 1) * COLS + i]);
  for (let j = ROWS - 2; j >= 0; j--) ctx.lineTo(xs[j * COLS], ys[j * COLS]);
  ctx.closePath();
  ctx.stroke();
  // tucked corners while the sheet holds the page
  if (snapT > 0.9 && p <= 0) {
    ctx.fillStyle = 'rgba(140, 128, 100, 0.45)';
    const m = 46;
    const corners = [
      [0, 0, m, 0, 0, m], [W, 0, W - m, 0, W, m], [W, H, W, H - m, W - m, H], [0, H, m, H, 0, H - m],
    ];
    for (const [ax, ay, bx, by, cx2, cy2] of corners) {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx2, cy2);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function r0(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

function frame(ms) {
  draw(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let busy = false;
let forward = true;
button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  state.snap = 0;
  state.peel = 0;
  const showEl = forward ? viewB : viewA;
  const hideEl = forward ? viewA : viewB;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Snap the sheet' : 'Snap it back';
    },
  });
  tl.to(state, { snap: 1, duration: SNAP_DUR, ease: 'power2.out' }, 0);
  tl.set(showEl, { autoAlpha: 1 }, SWAP_AT);
  tl.set(hideEl, { autoAlpha: 0 }, SWAP_AT);
  tl.to(state, { peel: 1, duration: PEEL_DUR, ease: 'power1.inOut' }, PEEL_AT);
});

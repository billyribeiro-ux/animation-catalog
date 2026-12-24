/**
 * Membrane bulge + tear reveal.
 *
 * A charcoal rubber sheet lies taut over the page. A press bulges it into a soft dome that
 * catches a white specular highlight as the rubber thins, then the sheet splits at the press
 * point and tears open in a ragged star, revealing the saffron page beneath. The whole pass
 * is drawn on one 2D canvas: the sheet is a pre-rendered layer, the dome is layered radial
 * gradients, and the tear is punched with destination-out along a fixed ragged path.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GROW_END = 1.2; // s from the press until the dome is fully swollen
const PEAK_END = 1.44; // s when the dome has thinned to its white highlight
const CRACK_END = 1.62; // s when the first ragged split has nucleated
const BURST_END = 2.06; // s when the tear has run to the edges and comes to rest
const DOME_R_SHARE = 0.44; // dome radius, share of the smaller viewport side
const TEAR_R_SHARE = 0.72; // resting tear radius, share of the viewport diagonal
const MEMBRANE_ALPHA = 0.72; // opacity of the charcoal rubber over the page
// Ragged edge of the tear: per-vertex multipliers of the tear radius.
const RAGGED = [
  0.99, 0.9, 1.03, 0.93, 0.86, 1.01, 0.97, 0.88, 1.04, 0.92, 0.99, 0.87, 1.02, 0.95, 0.89, 1.04,
  0.96, 0.86, 1.0, 0.91, 1.03, 0.94, 0.88, 1.01, 0.97, 0.9,
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-membrane]');
const ctx = canvas.getContext('2d');
const surface = document.querySelector('[data-surface]');
const beneath = document.querySelector('[data-beneath]');

let W = 1;
let H = 1;
let base = null; // the smooth sheet, pre-rendered once per size
let tearR = 100;
let press = null; // { x, y, t0 } while the sheet is being pressed through

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutQuart = (t) => 1 - (1 - t) ** 4;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

function buildBase() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = W;
  canvas.height = H;
  tearR = TEAR_R_SHARE * Math.hypot(W, H);
  base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const b = base.getContext('2d');
  b.fillStyle = `rgba(29, 31, 35, ${MEMBRANE_ALPHA})`;
  b.fillRect(0, 0, W, H);
  // taut rubber catches a broad studio light, brightest upper left
  let g = b.createRadialGradient(W * 0.3, H * 0.14, 8, W * 0.3, H * 0.14, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  g = b.createRadialGradient(W * 0.85, H * 0.92, 8, W * 0.85, H * 0.92, Math.max(W, H) * 0.6);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  // wrinkles: deterministic creases, each with a lit upper edge
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  b.lineWidth = 1.3;
  for (let i = 0; i < 14; i++) {
    const x0 = rnd() * W;
    const y0 = rnd() * H;
    const x1 = rnd() * W;
    const y1 = rnd() * H;
    const cx = (x0 + x1) / 2 + (rnd() - 0.5) * W * 0.3;
    const cy = (y0 + y1) / 2 + (rnd() - 0.5) * H * 0.3;
    b.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    b.beginPath();
    b.moveTo(x0, y0);
    b.quadraticCurveTo(cx, cy, x1, y1);
    b.stroke();
    b.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    b.beginPath();
    b.moveTo(x0, y0 - 2);
    b.quadraticCurveTo(cx, cy - 2, x1, y1 - 2);
    b.stroke();
  }
  // the sheet is pinned at the frame's edges, so it sits deeper in tone there
  const deepen = (x0, y0, x1, y1) => {
    const eg = b.createLinearGradient(x0, y0, x1, y1);
    eg.addColorStop(0, 'rgba(8, 9, 11, 0.32)');
    eg.addColorStop(1, 'rgba(8, 9, 11, 0)');
    b.fillStyle = eg;
    b.fillRect(0, 0, W, H);
  };
  deepen(0, 0, 0, 90);
  deepen(0, H, 0, H - 90);
  deepen(0, 0, 90, 0);
  deepen(W, 0, W - 90, 0);
}

function drawDome(x, y, r, thin, fade) {
  // the fold where the sheet rises out of the plane
  let g = ctx.createRadialGradient(x, y, r * 0.82, x, y, r * 1.28);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.42, `rgba(0, 0, 0, ${0.36 * fade})`);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.3, y - r * 1.3, r * 2.6, r * 2.6);
  // stretched rubber pales as it thins
  g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
  g.addColorStop(0, `rgba(219, 224, 230, ${(0.38 + 0.38 * thin) * fade})`);
  g.addColorStop(0.55, `rgba(152, 158, 165, ${0.18 * fade})`);
  g.addColorStop(1, 'rgba(152, 158, 165, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // the highlight, held up and to the left like a key light
  const hx = x - r * 0.16;
  const hy = y - r * 0.2;
  g = ctx.createRadialGradient(hx, hy, 2, hx, hy, r * 0.56);
  g.addColorStop(0, `rgba(255, 255, 255, ${(0.12 + 0.9 * thin) * fade})`);
  g.addColorStop(0.35, `rgba(255, 255, 255, ${0.42 * thin * fade})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(hx - r * 0.6, hy - r * 0.6, r * 1.2, r * 1.2);
}

function tearPath(x, y, radius) {
  const path = new Path2D();
  const n = RAGGED.length;
  for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * Math.PI * 2 - Math.PI / 2;
    const r = radius * RAGGED[i % n];
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
  return path;
}

function frame(now) {
  ctx.clearRect(0, 0, W, H);
  if (base) ctx.drawImage(base, 0, 0);
  if (press) {
    const e = (now - press.t0) / 1000;
    const domeR = DOME_R_SHARE * Math.min(W, H);
    const grow = clamp01(e / GROW_END);
    const peak = clamp01((e - GROW_END) / (PEAK_END - GROW_END));
    const crack = clamp01((e - PEAK_END) / (CRACK_END - PEAK_END));
    const burst = clamp01((e - CRACK_END) / (BURST_END - CRACK_END));
    // the dome swells, thins to a highlight, then slackens as the sheet fails
    const fade = Math.max(0, 1 - burst * 1.5);
    if (fade > 0) {
      const thin = (0.45 * easeOutCubic(grow) + 0.55 * peak) * fade;
      drawDome(press.x, press.y, Math.max(6, domeR * easeOutCubic(grow)), thin, fade);
    }
    // crack nucleates small, then the tear runs to the edges
    if (crack > 0) {
      const reach = 0.06 * easeOutCubic(crack) + 0.94 * easeOutQuart(burst);
      const path = tearPath(press.x, press.y, Math.max(20, 20 + (tearR - 20) * reach));
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.fill(path);
      ctx.globalCompositeOperation = 'source-over';
      // the torn rim catches the light; brightest at the instant of splitting
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.24 + 0.5 * (1 - burst)})`;
      ctx.stroke(path);
      if (burst < 0.22) {
        const g = ctx.createRadialGradient(press.x, press.y, 1, press.x, press.y, 110);
        g.addColorStop(0, `rgba(255, 255, 255, ${0.9 * (1 - burst / 0.22)})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(press.x - 110, press.y - 110, 220, 220);
      }
    }
  }
  requestAnimationFrame(frame);
}

document.querySelector('.tear-btn').addEventListener('click', (event) => {
  press = { x: event.clientX, y: event.clientY, t0: performance.now() };
  // once the tear is wide, the old page gives way to the one beneath
  window.setTimeout(() => {
    surface.classList.add('is-off');
    beneath.classList.remove('is-off');
  }, (CRACK_END + 0.1) * 1000);
});

document.querySelector('.return-link').addEventListener('click', () => {
  canvas.style.transition = 'opacity 0.4s ease';
  canvas.style.opacity = '0';
  window.setTimeout(() => {
    press = null;
    beneath.classList.add('is-off');
    surface.classList.remove('is-off');
    canvas.style.opacity = '1';
  }, 420);
});

window.addEventListener('resize', buildBase);
buildBase();
requestAnimationFrame(frame);

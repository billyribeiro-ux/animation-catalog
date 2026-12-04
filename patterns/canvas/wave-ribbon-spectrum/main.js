/**
 * Translucent sine ribbons in parallax depth. Each band is a filled area between two
 * tapered sine edges, drawn additively over a deep indigo field. Depth is carried by
 * speed, thickness, amplitude and opacity: the furthest band crawls while the nearest one
 * runs. Everything is a pure function of the frame timestamp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBONS = 9; // bands stacked from the back
const POINTS = 130; // samples along an edge
const SPEED_MIN = 0.22; // phase drift of the furthest band, rad/s
const SPEED_MAX = 1.5; // phase drift of the nearest band, rad/s
const HUE = ['#7c6cff', '#4f7cff', '#39c2d7', '#43d99e', '#ffd166', '#ff9f5a', '#ff6b8b', '#b083f0', '#5eead4'];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

const bands = [];
for (let i = 0; i < RIBBONS; i++) {
  const d = RIBBONS === 1 ? 0 : i / (RIBBONS - 1);
  const hex = HUE[i % HUE.length];
  bands.push({
    y: 0.34 + d * 0.52,
    amp1: 0.035 + d * 0.05,
    amp2: 0.015 + d * 0.02,
    f1: 1.1 + d * 1.6,
    f2: 2.3 + d * 2.9,
    speed: SPEED_MIN + (SPEED_MAX - SPEED_MIN) * d,
    phase: i * 1.7,
    bobF: 0.25 + d * 0.45,
    bobP: i * 2.1,
    th: 0.018 + d * 0.05,
    fill: rgba(hex, 0.09 + d * 0.1),
    line: rgba(hex, 0.35 + d * 0.55),
    lw: 1 + d * 1.4,
  });
}

const edgeTop = new Float32Array(POINTS + 1);
const edgeBot = new Float32Array(POINTS + 1);
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let x0 = 0;
let span = 0;
let bgGrad = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  x0 = W * 0.06;
  span = W * 0.88;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#131024');
  bgGrad.addColorStop(0.55, '#1b1440');
  bgGrad.addColorStop(1, '#0d0a1e');
}

function frame(now) {
  const t = now / 1000;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    const yC = H * b.y + H * 0.015 * Math.sin(t * b.bobF + b.bobP);
    for (let c = 0; c <= POINTS; c++) {
      const u = c / POINTS;
      const wave =
        H * b.amp1 * Math.sin(u * b.f1 * TAU + t * b.speed + b.phase) +
        H * b.amp2 * Math.sin(u * b.f2 * TAU - t * b.speed * 1.7 + b.phase * 0.6);
      const th = H * b.th * (0.18 + 0.82 * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))));
      edgeTop[c] = yC + wave - th / 2;
      edgeBot[c] = yC + wave + th / 2;
    }
    ctx.beginPath();
    ctx.moveTo(x0, edgeTop[0]);
    for (let c = 1; c <= POINTS; c++) ctx.lineTo(x0 + (span * c) / POINTS, edgeTop[c]);
    for (let c = POINTS; c >= 0; c--) ctx.lineTo(x0 + (span * c) / POINTS, edgeBot[c]);
    ctx.closePath();
    ctx.fillStyle = b.fill;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0, edgeTop[0]);
    for (let c = 1; c <= POINTS; c++) ctx.lineTo(x0 + (span * c) / POINTS, edgeTop[c]);
    ctx.strokeStyle = b.line;
    ctx.lineWidth = b.lw;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);

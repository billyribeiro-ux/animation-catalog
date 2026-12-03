/**
 * Hundreds of tiny dark-silver iron filings align dynamically along moving invisible
 * bar-magnet dipole poles. Uses an analytic dipole field sum (north/south point charges)
 * so every filing snaps smoothly to the tangent of the magnetic flux.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 24; // grid spacing between filings in px
const FILING_LEN = 14; // length of each iron filing needle in px
const ORBIT_SPEED = 0.85; // angular speed of the invisible bar magnet
const POLE_SEP = 150; // half-length between north and south poles in px
const FILING_COLOR = '#262b33'; // dark-silver metallic stroke
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let filings = [];

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function buildFilings() {
  filings = [];
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      idx++;
      const jx = (hash(idx * 3.1) - 0.5) * SPACING * 0.55;
      const jy = (hash(idx * 5.7) - 0.5) * SPACING * 0.55;
      filings.push({
        x: c * SPACING + jx,
        y: r * SPACING + jy,
        len: FILING_LEN * (0.75 + hash(idx * 9.3) * 0.5),
      });
    }
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildFilings();
}

function render(now) {
  ctx.fillStyle = '#eceae4';
  ctx.fillRect(0, 0, width, height);

  // Moving invisible bar magnet rotating and drifting gently in the upper-right / center.
  const cx = width * 0.56 + Math.cos(now * 0.6) * width * 0.1;
  const cy = height * 0.46 + Math.sin(now * 0.8) * height * 0.1;
  const angle = now * ORBIT_SPEED;
  const dxPole = Math.cos(angle) * POLE_SEP;
  const dyPole = Math.sin(angle) * POLE_SEP;

  const poles = [
    { x: cx + dxPole, y: cy + dyPole, q: 1 },
    { x: cx - dxPole, y: cy - dyPole, q: -1 },
  ];

  ctx.lineCap = 'round';
  ctx.strokeStyle = FILING_COLOR;

  // Batch filings by field strength into two passes (subtle outer, crisp strong inner).
  ctx.lineWidth = 1.45;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  for (let i = 0; i < filings.length; i++) {
    const f = filings[i];
    let bx = 0;
    let by = 0;
    for (let p = 0; p < 2; p++) {
      const dx = f.x - poles[p].x;
      const dy = f.y - poles[p].y;
      const distSq = dx * dx + dy * dy + 650;
      const inv = poles[p].q / (distSq * Math.sqrt(distSq));
      bx += dx * inv;
      by += dy * inv;
    }
    const mag = Math.hypot(bx, by) || 1;
    const ux = (bx / mag) * (f.len * 0.5);
    const uy = (by / mag) * (f.len * 0.5);
    ctx.moveTo(f.x - ux, f.y - uy);
    ctx.lineTo(f.x + ux, f.y + uy);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

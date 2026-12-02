/**
 * Page curl corner flip.
 *
 * A geometric fold line sweeps diagonally from the bottom-right corner across the viewport.
 * The outgoing spread is clipped by `clip-path: polygon(...)` to the unpeeled half-plane, while a
 * synced 2D canvas renders the reflected curled-back paper flap with cylindrical highlight shading
 * and soft cast shadows over both the exposed and unpeeled spreads.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.45; // seconds for the corner peel to sweep completely across the spread
const FOLD_ANGLE_DEG = 41; // diagonal tilt of the fold crease in degrees
const IDLE_PEEL = 0.045; // subtle lifted corner dog-ear fraction before clicking
const SHADOW_WIDTH = 72; // px width of the cast shadow band beside the fold crease
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const spreads = [...document.querySelectorAll('[data-spread]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const PAPER_BACKS = [
  { base: '#dfd5c3', sheen: '#faf6ee', edge: '#b5a994' }, // reverse of cream spread
  { base: '#242830', sheen: '#434956', edge: '#101216' }, // reverse of dark ink spread
];
const BUTTON_LABELS = ['Turn Spread', 'Previous Spread'];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;
let activeIndex = 0;
let busy = false;
const state = { progress: IDLE_PEEL };

// Unit normal pointing from bottom-right toward top-left
const rad = (FOLD_ANGLE_DEG * Math.PI) / 180;
const ux = -Math.cos(rad);
const uy = -Math.sin(rad);

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  renderCurl(state.progress);
}

// Clip a convex polygon against the half-plane (p - p0)·n >= 0 (or <= 0 if keepPositive is false)
function clipHalfPlane(poly, p0x, p0y, keepPositive) {
  const out = [];
  const sign = keepPositive ? 1 : -1;
  const dist = (p) => ((p.x - p0x) * ux + (p.y - p0y) * uy) * sign;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dist(a);
    const db = dist(b);
    const aIn = da >= -1e-6;
    const bIn = db >= -1e-6;
    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!aIn && bIn) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

function renderCurl(t) {
  const topSpread = spreads[activeIndex];
  const rect = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  const maxSpan = width * Math.abs(ux) + height * Math.abs(uy);
  const d = t * maxSpan * 1.06;
  const p0x = width + ux * d;
  const p0y = height + uy * d;

  const remaining = clipHalfPlane(rect, p0x, p0y, true);
  const peeled = clipHalfPlane(rect, p0x, p0y, false);

  if (remaining.length >= 3) {
    const pts = remaining.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ');
    topSpread.style.clipPath = `polygon(${pts})`;
  } else {
    topSpread.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
  }

  ctx.clearRect(0, 0, width, height);
  if (peeled.length < 3 || t <= 0.002 || t >= 0.998) return;

  // Reflect peeled polygon across the fold line to form the curled-back underside flap
  const flap = peeled.map((p) => {
    const sd = (p.x - p0x) * ux + (p.y - p0y) * uy;
    return { x: p.x - 2 * sd * ux, y: p.y - 2 * sd * uy };
  });

  // Measure maximum distance from the fold crease to the free tip of the flap
  let maxDepth = 1;
  for (const p of flap) {
    const depth = (p.x - p0x) * ux + (p.y - p0y) * uy;
    if (depth > maxDepth) maxDepth = depth;
  }

  // 1. Cast shadow onto the uncovered spread underneath (bottom-right of fold crease)
  ctx.save();
  ctx.beginPath();
  peeled.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.clip();
  const underGrad = ctx.createLinearGradient(
    p0x,
    p0y,
    p0x - ux * SHADOW_WIDTH,
    p0y - uy * SHADOW_WIDTH,
  );
  underGrad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  underGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.14)');
  underGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = underGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 2. Soft drop shadow cast by the curled-back flap onto the remaining top spread
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = ux * 14;
  ctx.shadowOffsetY = uy * 14;
  ctx.beginPath();
  flap.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  const palette = PAPER_BACKS[activeIndex];
  const flapGrad = ctx.createLinearGradient(
    p0x,
    p0y,
    p0x + ux * Math.min(maxDepth, 260),
    p0y + uy * Math.min(maxDepth, 260),
  );
  flapGrad.addColorStop(0, palette.edge);
  flapGrad.addColorStop(0.14, palette.sheen);
  flapGrad.addColorStop(0.42, palette.base);
  flapGrad.addColorStop(1, palette.edge);
  ctx.fillStyle = flapGrad;
  ctx.fill();
  ctx.restore();

  // 3. Crisp paper-edge highlight along the lifted flap border
  ctx.save();
  ctx.beginPath();
  flap.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function flipPage() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % spreads.length;

  gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      renderCurl(state.progress);
    },
    onComplete() {
      spreads[activeIndex].classList.remove('is-top');
      spreads[activeIndex].style.clipPath = 'none';
      activeIndex = nextIndex;
      spreads[activeIndex].classList.add('is-top');
      label.textContent = BUTTON_LABELS[activeIndex];
      state.progress = IDLE_PEEL;
      renderCurl(state.progress);
      busy = false;
    },
  });
}

window.addEventListener('resize', resize);
trigger.addEventListener('click', flipPage);
resize();

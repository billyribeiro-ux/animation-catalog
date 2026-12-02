/**
 * Page turn corner transition.
 *
 * The bottom-right corner peels along a sweeping Bezier arc while the diagonal fold bisector
 * clips the outgoing DOM page via CSS clip-path and a 2D canvas paints the exact geometrically
 * reflected back flap with cylindrical curl shading and dual cast shadows.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // seconds for the corner to peel across the viewport
const CONTROL_X = 0.72; // Bezier control point X fraction shaping the mid-turn arc
const CONTROL_Y = 0.56; // Bezier control point Y fraction shaping the mid-turn arc
const SHADOW_WIDTH = 110; // max pixel spread of the crease shadow cast onto the incoming view
const OVERHANG_SPREAD = 32; // pixel offset of the layered drop shadow beneath the curled back flap
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const canvas = document.querySelector('[data-curl]');
const ctx = canvas.getContext('2d');
const triggers = [...document.querySelectorAll('[data-transition], [data-corner]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
window.addEventListener('resize', resize);

// Clip polygon against half-plane: keepSigned <= 0 keeps s <= 0, > 0 keeps s >= 0.
function clipHalfPlane(poly, mx, my, nx, ny, keepPositive) {
  const out = [];
  const sign = keepPositive ? 1 : -1;
  const dist = (p) => ((p.x - mx) * nx + (p.y - my) * ny) * sign;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dist(a);
    const db = dist(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

function tracePoly(poly) {
  ctx.beginPath();
  poly.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

function drawTurnFrame(outgoing, p, isDarkPage) {
  ctx.clearRect(0, 0, width, height);

  if (p <= 0.001) {
    outgoing.style.clipPath = 'none';
    return;
  }

  // Accelerated peel curve holds the sweeping diagonal curl prominently across mid-transition.
  const u = Math.pow(p, 1.55);
  const inv = 1 - u;

  const p0x = width;
  const p0y = height;
  const p1x = width * CONTROL_X;
  const p1y = height * CONTROL_Y;
  const p2x = -width * 1.25;
  const p2y = -height * 1.15;

  const px = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
  const py = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y;

  const dx = width - px;
  const dy = height - py;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    outgoing.style.clipPath = 'none';
    return;
  }

  const nx = dx / d;
  const ny = dy / d;
  const mx = (width + px) * 0.5;
  const my = (height + py) * 0.5;

  const rect = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];

  const frontPoly = clipHalfPlane(rect, mx, my, nx, ny, false);
  const peelPoly = clipHalfPlane(rect, mx, my, nx, ny, true);

  if (frontPoly.length < 3) {
    outgoing.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
  } else {
    outgoing.style.clipPath = `polygon(${frontPoly.map((q) => `${q.x.toFixed(1)}px ${q.y.toFixed(1)}px`).join(', ')})`;
  }

  if (peelPoly.length < 3) return;

  // Reflect peeled polygon across fold line to get the curled underside flap.
  const backPoly = peelPoly.map((q) => {
    const s = (q.x - mx) * nx + (q.y - my) * ny;
    return { x: q.x - 2 * s * nx, y: q.y - 2 * s * ny };
  });

  // 1. Cast shadow falling onto the newly revealed incoming view (s > 0).
  const shadowSpan = Math.min(SHADOW_WIDTH, d * 0.22);
  ctx.save();
  tracePoly(peelPoly);
  ctx.clip();
  const castGrad = ctx.createLinearGradient(mx, my, mx + nx * shadowSpan, my + ny * shadowSpan);
  castGrad.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
  castGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.16)');
  castGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = castGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 2. Layered fast drop shadow cast by the lifted back flap onto the outgoing page (s < 0).
  if (frontPoly.length >= 3) {
    ctx.save();
    tracePoly(frontPoly);
    ctx.clip();
    const layers = [
      { dist: OVERHANG_SPREAD, alpha: 0.08 },
      { dist: OVERHANG_SPREAD * 0.62, alpha: 0.13 },
      { dist: OVERHANG_SPREAD * 0.3, alpha: 0.18 },
    ];
    for (const layer of layers) {
      ctx.save();
      ctx.translate(-nx * layer.dist, -ny * layer.dist);
      tracePoly(backPoly);
      ctx.fillStyle = `rgba(0, 0, 0, ${layer.alpha})`;
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Curled paper back flap with cylindrical specular roll shading.
  let maxDepth = 1;
  for (const q of backPoly) {
    const depth = -((q.x - mx) * nx + (q.y - my) * ny);
    if (depth > maxDepth) maxDepth = depth;
  }

  ctx.save();
  tracePoly(backPoly);
  ctx.clip();

  const curlGrad = ctx.createLinearGradient(mx, my, mx - nx * maxDepth, my - ny * maxDepth);
  if (isDarkPage) {
    curlGrad.addColorStop(0, '#090b0f');
    curlGrad.addColorStop(0.07, '#3f485c');
    curlGrad.addColorStop(0.22, '#242a37');
    curlGrad.addColorStop(0.68, '#1a1f29');
    curlGrad.addColorStop(1, '#12161f');
  } else {
    curlGrad.addColorStop(0, '#b5aa98');
    curlGrad.addColorStop(0.06, '#fdfbf6');
    curlGrad.addColorStop(0.2, '#efe7d8');
    curlGrad.addColorStop(0.65, '#dfd4c1');
    curlGrad.addColorStop(1, '#cfc2ab');
  }
  ctx.fillStyle = curlGrad;
  ctx.fillRect(-width, -height, width * 3, height * 3);

  // Subtle faint printed reverse lines to read as thin paper stock.
  ctx.strokeStyle = isDarkPage ? 'rgba(255, 255, 255, 0.045)' : 'rgba(25, 22, 18, 0.05)';
  ctx.lineWidth = 1;
  const tx = -ny;
  const ty = nx;
  for (let step = 44; step < maxDepth; step += 28) {
    const cx = mx - nx * step;
    const cy = my - ny * step;
    ctx.beginPath();
    ctx.moveTo(cx - tx * 1600, cy - ty * 1600);
    ctx.lineTo(cx + tx * 1600, cy + ty * 1600);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp highlight rim around the curled paper edge.
  ctx.save();
  tracePoly(backPoly);
  ctx.strokeStyle = isDarkPage ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

let current = 0;
let busy = false;

function setBackground(index) {
  const bg = index === 0 ? '#f5f0e5' : '#12151d';
  document.documentElement.style.background = bg;
  document.body.style.background = bg;
}

function transitionTo(nextIndex) {
  if (busy || nextIndex === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[nextIndex];
  const isDarkOutgoing = current === 1;

  incoming.classList.add('is-under');
  outgoing.style.pointerEvents = 'none';

  const state = { p: 0 };

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      drawTurnFrame(outgoing, state.p, isDarkOutgoing);
    },
    onComplete() {
      ctx.clearRect(0, 0, width, height);
      outgoing.classList.remove('is-active');
      outgoing.style.clipPath = '';
      outgoing.style.pointerEvents = '';
      incoming.classList.remove('is-under');
      incoming.classList.add('is-active');
      current = nextIndex;
      setBackground(current);
      busy = false;
    },
  });
}

triggers.forEach((btn) => {
  btn.addEventListener('click', () => transitionTo((current + 1) % views.length));
});

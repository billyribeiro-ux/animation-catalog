/**
 * Paper corner curl page turn: the lower-right corner is pulled diagonally across the viewport,
 * computing the exact perpendicular-bisector crease line every frame. The outgoing DOM page is
 * clipped to the unpeeled half-plane while a 2D canvas paints the reflected curled paper flap
 * with cylindrical specular lighting and cast shadows onto both pages.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the corner curl to sweep across the entire viewport
const ARC_LIFT = 0.2; // vertical curve bow of the turning corner path (fraction of height)
const ROLL_BAND = 210; // px width of the cylindrical specular highlight roll along the crease
const CAST_DEPTH = 95; // px reach of the shadow cast onto the revealed underlying page
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const frontPage = document.querySelector('[data-page-front]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { progress: 0 };
let width = window.innerWidth;
let height = window.innerHeight;
let turned = false;
let isAnimating = false;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

// Clip a convex polygon against the half-plane (keepPositive ? s >= 0 : s <= 0).
function clipPolygon(poly, mx, my, nx, ny, keepPositive) {
  const out = [];
  const sign = keepPositive ? 1 : -1;
  const dist = (pt) => ((pt[0] - mx) * nx + (pt[1] - my) * ny) * sign;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dist(a);
    const db = dist(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function tracePoly(poly) {
  ctx.beginPath();
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
}

function render() {
  const t = state.progress;
  ctx.clearRect(0, 0, width, height);

  if (t <= 0.0005) {
    frontPage.style.clipPath = 'none';
    frontPage.style.pointerEvents = 'auto';
    return;
  }

  // Sweeping path of the lifted bottom-right corner across and past the top-left.
  const px = width - t * (width * 2.28);
  const py = height - Math.pow(t, 0.85) * (height * 1.32) - Math.sin(t * Math.PI) * (height * ARC_LIFT);

  const dx = width - px;
  const dy = height - py;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const nx = dx / len;
  const ny = dy / len;
  const mx = (width + px) * 0.5;
  const my = (height + py) * 0.5;

  const rect = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];

  const kept = clipPolygon(rect, mx, my, nx, ny, false);
  const peeled = clipPolygon(rect, mx, my, nx, ny, true);

  if (kept.length < 3) {
    frontPage.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
    frontPage.style.pointerEvents = 'none';
    return;
  }

  const clipStr = kept.map((pt) => `${pt[0].toFixed(1)}px ${pt[1].toFixed(1)}px`).join(', ');
  frontPage.style.clipPath = `polygon(${clipStr})`;

  if (peeled.length < 3) return;

  // Reflect every vertex of the peeled region across the crease to obtain the paper underside flap.
  let maxDist = 0;
  const flap = peeled.map((pt) => {
    const s = (pt[0] - mx) * nx + (pt[1] - my) * ny;
    if (s > maxDist) maxDist = s;
    return [pt[0] - 2 * s * nx, pt[1] - 2 * s * ny];
  });

  // 1. Cast shadow onto the revealed underlying page along +normal.
  ctx.save();
  tracePoly(peeled);
  ctx.clip();
  const shadowSpan = Math.min(CAST_DEPTH, maxDist + 16);
  const underGrad = ctx.createLinearGradient(mx, my, mx + nx * shadowSpan, my + ny * shadowSpan);
  underGrad.addColorStop(0, 'rgba(6, 8, 12, 0.62)');
  underGrad.addColorStop(0.35, 'rgba(6, 8, 12, 0.24)');
  underGrad.addColorStop(1, 'rgba(6, 8, 12, 0)');
  ctx.fillStyle = underGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 2. Soft drop shadow cast by the elevated curled flap onto the remaining front page.
  ctx.save();
  tracePoly(kept);
  ctx.clip();
  ctx.shadowColor = 'rgba(18, 14, 10, 0.34)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = -nx * 14;
  ctx.shadowOffsetY = -ny * 14;
  tracePoly(flap);
  ctx.fillStyle = '#e7dfd0';
  ctx.fill();
  ctx.restore();

  // 3. Cylindrical paper-curl underside fill with highlight ridge and subtle crease occlusion.
  ctx.save();
  tracePoly(flap);
  ctx.clip();
  const rollSpan = Math.max(80, Math.min(maxDist, ROLL_BAND * 2.2));
  const paperGrad = ctx.createLinearGradient(mx, my, mx - nx * rollSpan, my - ny * rollSpan);
  paperGrad.addColorStop(0, '#c6bba7');
  paperGrad.addColorStop(0.09, '#e7dfd0');
  paperGrad.addColorStop(0.24, '#fffdf8');
  paperGrad.addColorStop(0.46, '#ede5d5');
  paperGrad.addColorStop(0.82, '#ded5c3');
  paperGrad.addColorStop(1, '#cfc5b2');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle translucent ink ghosting across the curled paper underside.
  ctx.strokeStyle = 'rgba(26, 24, 22, 0.05)';
  ctx.lineWidth = 1;
  const tx = -ny;
  const ty = nx;
  for (let offset = -width; offset < width; offset += 22) {
    ctx.beginPath();
    ctx.moveTo(mx + tx * offset, my + ty * offset);
    ctx.lineTo(mx + tx * offset - nx * maxDist, my + ty * offset - ny * maxDist);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp paper edge stroke along the turned sheet perimeter.
  ctx.save();
  tracePoly(flap);
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function turnTo(toNext) {
  if (isAnimating || toNext === turned) return;
  isAnimating = true;
  if (toNext) frontPage.style.pointerEvents = 'none';

  gsap.to(state, {
    progress: toNext ? 1 : 0,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete() {
      turned = toNext;
      isAnimating = false;
      frontPage.style.pointerEvents = turned ? 'none' : 'auto';
    },
  });
}

resize();
window.addEventListener('resize', resize);
triggerBtn.addEventListener('click', () => turnTo(true));
backBtn.addEventListener('click', () => turnTo(false));

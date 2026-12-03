/**
 * Hover color invert blob: a smooth closed Catmull-Rom organic blob tracks the pointer with
 * velocity squash-and-stretch inside a mix-blend-mode: difference SVG layer, inverting bold
 * Swiss typography and chromatic rules on contact.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_RADIUS = 132; // average radius of the organic morphing blob in px
const LOBES = 10; // number of radial spline vertices forming the organic silhouette
const MORPH_AMP = 0.16; // amplitude of organic harmonic lobe oscillation
const MORPH_SPEED = 1.75; // angular velocity of continuous contour morphing
const SMOOTHING = 9.5; // exponential pointer follow responsiveness
const STRETCH_GAIN = 0.00028; // velocity-aligned elongation factor during pointer sweeps
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-svg]');
const blobPath = document.querySelector('[data-blob]');
const coordEl = document.querySelector('[data-coord]');

let width = window.innerWidth;
let height = window.innerHeight;

const target = { x: width * 0.74, y: height * 0.3 };
const pos = { x: width * 0.74, y: height * 0.3 };
const vel = { x: 0, y: 0 };

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
}

stage.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
});

stage.addEventListener('pointerleave', () => {
  target.x = width * 0.74;
  target.y = height * 0.3;
});

// Build a smooth closed cubic Bezier path through radial control vertices via Catmull-Rom tangents.
function buildOrganicPath(cx, cy, vx, vy, timeSec) {
  const speed = Math.hypot(vx, vy);
  const stretch = Math.min(0.28, speed * STRETCH_GAIN);
  const moveAngle = speed > 1 ? Math.atan2(vy, vx) : 0;

  const pts = [];
  for (let i = 0; i < LOBES; i++) {
    const theta = (i / LOBES) * Math.PI * 2;
    const wobble =
      0.52 * Math.sin(theta * 3 + timeSec * MORPH_SPEED) +
      0.32 * Math.cos(theta * 5 - timeSec * MORPH_SPEED * 0.78) +
      0.22 * Math.sin(theta * 2 + timeSec * MORPH_SPEED * 1.32);

    const align = Math.cos(theta - moveAngle);
    const directional = 1 + stretch * (align * align * 2 - 1);
    const r = BASE_RADIUS * (1 + MORPH_AMP * wobble) * directional;
    pts.push({
      x: cx + Math.cos(theta) * r,
      y: cy + Math.sin(theta) * r,
    });
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < LOBES; i++) {
    const p0 = pts[(i - 1 + LOBES) % LOBES];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % LOBES];
    const p3 = pts[(i + 2) % LOBES];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

function render(nowSec, dt) {
  const prevX = pos.x;
  const prevY = pos.y;
  const alpha = 1 - Math.exp(-SMOOTHING * dt);
  pos.x += (target.x - pos.x) * alpha;
  pos.y += (target.y - pos.y) * alpha;

  const invDt = 1 / Math.max(0.008, dt);
  vel.x += ((pos.x - prevX) * invDt - vel.x) * Math.min(1, dt * 12);
  vel.y += ((pos.y - prevY) * invDt - vel.y) * Math.min(1, dt * 12);

  blobPath.setAttribute('d', buildOrganicPath(pos.x, pos.y, vel.x, vel.y, nowSec));
  coordEl.textContent = `X ${String(Math.round(pos.x)).padStart(3, '0')} · Y ${String(Math.round(pos.y)).padStart(3, '0')}`;
}

resize();
render(performance.now() / 1000, 0.016);
window.addEventListener('resize', resize);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

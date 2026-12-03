/**
 * Concentric Polygon Tunnel.
 * Nested rotating hexagons zoom continuously toward the viewer along an exponential depth
 * curve, creating a crisp architectural infinite tunnel on an ivory backdrop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIDES = 6; // polygon sides (6 = hexagon)
const RING_COUNT = 24; // nested rings simultaneously visible
const ZOOM_SPEED = 0.58; // depth cycles per second
const ROTATION_SPEED = 0.42; // global tunnel rotation speed in rad/s
const DEPTH_TWIST = 1.65; // cumulative angular twist from far core to foreground
const DEPTH_CURVE = 4.6; // exponential perspective steepness
const COLORS = {
  bg: '#f3efe7',
  ink: '#121520',
  accent: '#d9481c',
  cobalt: '#274690',
  fillA: 'rgba(18, 21, 32, 0.035)',
  fillB: 'rgba(217, 72, 28, 0.045)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function polygonVertices(cx, cy, radius, angle) {
  const pts = [];
  for (let i = 0; i < SIDES; i++) {
    const a = angle + (i * Math.PI * 2) / SIDES;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

function render(nowMs) {
  const t = (nowMs - startTime) / 1000;
  const cx = width * 0.56;
  const cy = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.68;
  const minR = 14;
  const expScale = Math.exp(DEPTH_CURVE) - 1;

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  // Build rings ordered from farthest (z close to 0) to nearest (z close to 1)
  const rings = [];
  const shift = (t * ZOOM_SPEED) % 1;
  for (let i = 0; i < RING_COUNT; i++) {
    const z = (i + shift) / RING_COUNT; // 0 = far vanishing point, 1 = foreground
    const radius = minR + ((Math.exp(z * DEPTH_CURVE) - 1) / expScale) * (maxR - minR);
    const angle = t * ROTATION_SPEED + (1 - z) * DEPTH_TWIST;
    const isAccent = (i + Math.floor(t * ZOOM_SPEED * RING_COUNT)) % 4 === 0;
    rings.push({ z, radius, angle, isAccent, pts: polygonVertices(cx, cy, radius, angle) });
  }

  // Draw connecting vertex ribs between successive hexagons for 3D tunnel depth
  ctx.lineWidth = 1;
  for (let r = 0; r < rings.length - 1; r++) {
    const a = rings[r];
    const b = rings[r + 1];
    ctx.strokeStyle = `rgba(18, 21, 32, ${(0.06 + a.z * 0.22).toFixed(3)})`;
    ctx.beginPath();
    for (let v = 0; v < SIDES; v++) {
      ctx.moveTo(a.pts[v][0], a.pts[v][1]);
      ctx.lineTo(b.pts[v][0], b.pts[v][1]);
    }
    ctx.stroke();
  }

  // Draw concentric hexagons from back to front
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const pts = ring.pts;
    const alpha = Math.min(1, ring.z * 1.4) * (1 - Math.max(0, (ring.z - 0.92) / 0.08));

    ctx.beginPath();
    for (let v = 0; v < SIDES; v++) {
      if (v === 0) ctx.moveTo(pts[v][0], pts[v][1]);
      else ctx.lineTo(pts[v][0], pts[v][1]);
    }
    ctx.closePath();

    // Alternating subtle facet tint
    ctx.fillStyle = ring.isAccent ? COLORS.fillB : COLORS.fillA;
    ctx.fill();

    ctx.globalAlpha = Math.max(0.08, alpha);
    ctx.strokeStyle = ring.isAccent ? COLORS.accent : r % 3 === 0 ? COLORS.cobalt : COLORS.ink;
    ctx.lineWidth = 0.8 + ring.z * 2.8;
    ctx.stroke();

    // Small crisp vertex dots on foreground rings
    if (ring.z > 0.35) {
      ctx.fillStyle = ring.isAccent ? COLORS.accent : COLORS.ink;
      const dotR = 1.4 + ring.z * 2.2;
      for (let v = 0; v < SIDES; v++) {
        ctx.beginPath();
        ctx.arc(pts[v][0], pts[v][1], dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  // Crisp focal vanishing hexagon core
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

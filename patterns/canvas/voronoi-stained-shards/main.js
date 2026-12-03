/**
 * Voronoi Stained Shards.
 * Drifting seed points partition the canvas into exact jewel-toned Voronoi polygons via
 * Sutherland-Hodgman half-plane clipping, framed by beveled inner highlights and dark leaded seams.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SITE_COUNT = 32; // number of Voronoi shards
const DRIFT_SPEED = 0.68; // speed of seed point orbits
const LEAD_WIDTH = 5; // thickness of dark leaded came lines in CSS px
const BEVEL_INSET = 0.11; // inner glass bevel inset fraction
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Rich jewel-toned stained glass palette: [h, s, l] base hues.
const JEWELS = [
  [212, 74, 34], // cathedral sapphire
  [164, 68, 30], // deep emerald
  [346, 70, 36], // ruby crimson
  [272, 54, 36], // royal amethyst
  [36, 82, 44],  // amber topaz
  [188, 74, 34], // peacock teal
  [230, 62, 30], // midnight cobalt
  [14, 76, 40],  // burnt carnelian
];

let seed = 8831;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Stratified grid initialization so shards fill the viewport evenly without clumping.
const sites = [];
const cols = 8;
const rows = 4;
for (let i = 0; i < SITE_COUNT; i++) {
  const gx = i % cols;
  const gy = Math.floor(i / cols);
  const jewel = JEWELS[i % JEWELS.length];
  sites.push({
    bx: (gx + 0.5 + (rand() - 0.5) * 0.55) / cols,
    by: (gy + 0.5 + (rand() - 0.5) * 0.55) / rows,
    ax: 0.055 + rand() * 0.065,
    ay: 0.075 + rand() * 0.085,
    fx: 0.7 + rand() * 0.9,
    fy: 0.65 + rand() * 0.85,
    px: rand() * Math.PI * 2,
    py: rand() * Math.PI * 2,
    hue: jewel[0] + (rand() - 0.5) * 14,
    sat: jewel[1] + (rand() - 0.5) * 10,
    lit: jewel[2] + (rand() - 0.5) * 8,
    x: 0,
    y: 0,
  });
}

// Clip a convex polygon against the half-plane (p - mid) · normal >= 0.
function clipPolygon(poly, mx, my, nx, ny) {
  const out = [];
  const count = poly.length;
  if (count === 0) return out;

  let prev = poly[count - 1];
  let prevDot = (prev[0] - mx) * nx + (prev[1] - my) * ny;
  let prevInside = prevDot >= 0;

  for (let i = 0; i < count; i++) {
    const curr = poly[i];
    const currDot = (curr[0] - mx) * nx + (curr[1] - my) * ny;
    const currInside = currDot >= 0;

    if (currInside !== prevInside) {
      const denom = prevDot - currDot;
      const t = denom === 0 ? 0 : prevDot / denom;
      out.push([
        prev[0] + (curr[0] - prev[0]) * t,
        prev[1] + (curr[1] - prev[1]) * t,
      ]);
    }
    if (currInside) out.push(curr);

    prev = curr;
    prevDot = currDot;
    prevInside = currInside;
  }
  return out;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = (now + 1.5) * DRIFT_SPEED;
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, width, height);

  // Update drifting seed positions inside padded bounds.
  for (let i = 0; i < SITE_COUNT; i++) {
    const s = sites[i];
    const nx = s.bx + Math.sin(t * s.fx + s.px) * s.ax;
    const ny = s.by + Math.cos(t * s.fy + s.py) * s.ay;
    s.x = Math.max(-width * 0.04, Math.min(width * 1.04, nx * width));
    s.y = Math.max(-height * 0.04, Math.min(height * 1.04, ny * height));
  }

  // Sweeping warm cathedral backlight source to bring jewel facets to life.
  const beamX = width * (0.5 + 0.34 * Math.sin(t * 0.85));
  const beamY = height * (0.42 + 0.24 * Math.cos(t * 0.62));
  const beamSpan = Math.max(width, height) * 0.72;

  const pad = 8;
  const bounds = [
    [-pad, -pad],
    [width + pad, -pad],
    [width + pad, height + pad],
    [-pad, height + pad],
  ];

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (let i = 0; i < SITE_COUNT; i++) {
    const si = sites[i];
    let poly = bounds;

    for (let j = 0; j < SITE_COUNT; j++) {
      if (i === j) continue;
      const sj = sites[j];
      const mx = (si.x + sj.x) * 0.5;
      const my = (si.y + sj.y) * 0.5;
      const nx = si.x - sj.x;
      const ny = si.y - sj.y;
      poly = clipPolygon(poly, mx, my, nx, ny);
      if (poly.length < 3) break;
    }

    if (poly.length < 3) continue;

    // Polygon centroid for lighting and inner bevel calculation.
    let cx = 0;
    let cy = 0;
    for (let k = 0; k < poly.length; k++) {
      cx += poly[k][0];
      cy += poly[k][1];
    }
    cx /= poly.length;
    cy /= poly.length;

    const dist = Math.hypot(cx - beamX, cy - beamY);
    const glow = Math.max(0, 1 - dist / beamSpan);
    const lit = Math.min(62, si.lit + glow * 22);
    const sat = Math.min(92, si.sat + glow * 10);

    // Draw main jewel shard fill.
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) {
      ctx.lineTo(poly[k][0], poly[k][1]);
    }
    ctx.closePath();

    ctx.fillStyle = `hsl(${si.hue.toFixed(1)}, ${sat.toFixed(1)}%, ${lit.toFixed(1)}%)`;
    ctx.fill();

    // Inner glass bevel highlight facet.
    ctx.beginPath();
    for (let k = 0; k < poly.length; k++) {
      const ix = poly[k][0] + (cx - poly[k][0]) * BEVEL_INSET;
      const iy = poly[k][1] + (cy - poly[k][1]) * BEVEL_INSET;
      if (k === 0) ctx.moveTo(ix, iy);
      else ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fillStyle = `hsla(${(si.hue + 10).toFixed(1)}, ${Math.min(96, sat + 8).toFixed(1)}%, ${Math.min(76, lit + 12).toFixed(1)}%, ${(0.22 + glow * 0.26).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `hsla(${(si.hue + 14).toFixed(1)}, 90%, 84%, ${(0.18 + glow * 0.25).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Thick dark leaded seam border.
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) {
      ctx.lineTo(poly[k][0], poly[k][1]);
    }
    ctx.closePath();
    ctx.strokeStyle = '#0c0d11';
    ctx.lineWidth = LEAD_WIDTH;
    ctx.stroke();

    // Subtle metallic pewter sheen along the lead ridge.
    ctx.strokeStyle = 'rgba(185, 195, 215, 0.11)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

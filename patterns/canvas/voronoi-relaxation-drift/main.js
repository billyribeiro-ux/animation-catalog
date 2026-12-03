/**
 * Animated 2D Voronoi tessellation with exact half-plane clipping, gentle Lloyd relaxation
 * and orbital drift. Glowing edges and subtle seed dots sit over a dark canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SITE_COUNT = 34; // number of Voronoi cells
const DRIFT_SPEED = 0.55; // angular speed of orbital drift
const DRIFT_AMP = 56; // pixel amplitude of site drift
const RELAX_STRENGTH = 0.035; // pull toward cell centroid each step
const EDGE_COLOR = '#63e6be'; // primary glowing ridge color
const SEED_RADIUS = 2.6; // radius of seed dots
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let sites = [];

// Deterministic PRNG so initial composition is balanced every load.
let rngState = 4219;
function rand() {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
}

// Pre-rendered glow dot sprite to avoid per-frame radial gradients.
const glowSprite = document.createElement('canvas');
glowSprite.width = 48;
glowSprite.height = 48;
const gCtx = glowSprite.getContext('2d');
const grad = gCtx.createRadialGradient(24, 24, 0, 24, 24, 24);
grad.addColorStop(0, 'rgba(99, 230, 190, 0.95)');
grad.addColorStop(0.28, 'rgba(99, 230, 190, 0.35)');
grad.addColorStop(1, 'rgba(99, 230, 190, 0)');
gCtx.fillStyle = grad;
gCtx.fillRect(0, 0, 48, 48);

function initSites() {
  rngState = 4219;
  sites = [];
  const cols = Math.ceil(Math.sqrt(SITE_COUNT * (width / Math.max(1, height))));
  const rows = Math.ceil(SITE_COUNT / cols);
  for (let i = 0; i < SITE_COUNT; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const bx = ((col + 0.2 + rand() * 0.6) / cols) * width;
    const by = ((row + 0.2 + rand() * 0.6) / rows) * height;
    sites.push({
      x: bx,
      y: by,
      bx,
      by,
      phaseX: rand() * Math.PI * 2,
      phaseY: rand() * Math.PI * 2,
      freqX: 0.6 + rand() * 0.7,
      freqY: 0.6 + rand() * 0.7,
      hueShift: rand(),
    });
  }
}

// Sutherland-Hodgman clip of polygon against half-plane (p - mid) · n <= 0
function clipPolygon(poly, mx, my, nx, ny) {
  const out = [];
  const len = poly.length;
  if (len === 0) return out;
  let prev = poly[len - 1];
  let prevDot = (prev[0] - mx) * nx + (prev[1] - my) * ny;
  for (let i = 0; i < len; i++) {
    const curr = poly[i];
    const currDot = (curr[0] - mx) * nx + (curr[1] - my) * ny;
    if (currDot <= 0) {
      if (prevDot > 0) {
        const t = prevDot / (prevDot - currDot);
        out.push([prev[0] + (curr[0] - prev[0]) * t, prev[1] + (curr[1] - prev[1]) * t]);
      }
      out.push(curr);
    } else if (prevDot <= 0) {
      const t = prevDot / (prevDot - currDot);
      out.push([prev[0] + (curr[0] - prev[0]) * t, prev[1] + (curr[1] - prev[1]) * t]);
    }
    prev = curr;
    prevDot = currDot;
  }
  return out;
}

function computeCell(index, pad) {
  let poly = [
    [-pad, -pad],
    [width + pad, -pad],
    [width + pad, height + pad],
    [-pad, height + pad],
  ];
  const a = sites[index];
  for (let j = 0; j < sites.length; j++) {
    if (j === index) continue;
    const b = sites[j];
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const nx = b.x - a.x;
    const ny = b.y - a.y;
    poly = clipPolygon(poly, mx, my, nx, ny);
    if (poly.length < 3) break;
  }
  return poly;
}

function polygonCentroid(poly) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(area) < 1e-4) return null;
  const f = 1 / (3 * area);
  return [cx * f, cy * f];
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initSites();
}

function render(now) {
  const t = now * DRIFT_SPEED;

  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, width, height);

  // Update positions with smooth orbital drift + relaxation toward previous centroids.
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    const tx = s.bx + Math.cos(t * s.freqX + s.phaseX) * DRIFT_AMP;
    const ty = s.by + Math.sin(t * s.freqY + s.phaseY) * DRIFT_AMP;
    s.x += (tx - s.x) * 0.12;
    s.y += (ty - s.y) * 0.12;
  }

  const cells = new Array(sites.length);
  for (let i = 0; i < sites.length; i++) {
    const poly = computeCell(i, 40);
    cells[i] = poly;
    const c = polygonCentroid(poly);
    if (c) {
      sites[i].x += (c[0] - sites[i].x) * RELAX_STRENGTH;
      sites[i].y += (c[1] - sites[i].y) * RELAX_STRENGTH;
    }
  }

  // Draw subtle cell fills so each polygon has depth.
  for (let i = 0; i < cells.length; i++) {
    const poly = cells[i];
    if (poly.length < 3) continue;
    const s = sites[i];
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + s.phaseX);
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0], poly[k][1]);
    ctx.closePath();
    const shade = 12 + Math.round(pulse * 12 + s.hueShift * 8);
    ctx.fillStyle = `rgba(${shade}, ${shade + 14}, ${shade + 24}, 0.55)`;
    ctx.fill();
  }

  // Soft outer glow pass for Voronoi edges.
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(99, 230, 190, 0.18)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let i = 0; i < cells.length; i++) {
    const poly = cells[i];
    if (poly.length < 3) continue;
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0], poly[k][1]);
    ctx.closePath();
  }
  ctx.stroke();

  // Crisp inner edge pass.
  ctx.strokeStyle = EDGE_COLOR;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  // Seed dots with pre-rendered glow sprite.
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    ctx.drawImage(glowSprite, s.x - 16, s.y - 16, 32, 32);
    ctx.fillStyle = '#e6fff7';
    ctx.beginPath();
    ctx.arc(s.x, s.y, SEED_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

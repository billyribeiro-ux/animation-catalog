/**
 * Delaunay-like triangulated low-poly mesh shimmering under shifting directional studio lights.
 * Vertices lie on a jittered grid split along each quad's shorter diagonal, gently oscillating in
 * height so surface normals tilt across twin warm and cool studio key lights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 18; // horizontal grid subdivisions
const ROWS = 10; // vertical grid subdivisions
const JITTER = 0.34; // vertex irregularity relative to cell size
const WAVE_AMP = 44; // z-height wave amplitude for facet tilt
const WAVE_SPEED = 1.45; // surface undulation speed (rad/sec)
const LIGHT_SPEED = 0.95; // studio key light sweep speed (rad/sec)
const SPECULAR_POWER = 14; // sharpness of metallic facet glints
const EDGE_ALPHA = 0.14; // subtle faceted edge highlight opacity
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const azimuthEl = document.querySelector('[data-azimuth]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Deterministic vertex jitter & phase offsets
let seed = 31337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const vertCount = (COLS + 1) * (ROWS + 1);
const baseU = new Float32Array(vertCount);
const baseV = new Float32Array(vertCount);
const phaseA = new Float32Array(vertCount);
const phaseB = new Float32Array(vertCount);
const vx = new Float32Array(vertCount);
const vy = new Float32Array(vertCount);
const vz = new Float32Array(vertCount);

for (let r = 0; r <= ROWS; r++) {
  for (let c = 0; c <= COLS; c++) {
    const idx = r * (COLS + 1) + c;
    const edgeX = c === 0 || c === COLS;
    const edgeY = r === 0 || r === ROWS;
    const jx = edgeX ? 0 : (rand() - 0.5) * 2 * JITTER;
    const jy = edgeY ? 0 : (rand() - 0.5) * 2 * JITTER;
    // Slight bleed outside viewport so triangles fill cleanly edge-to-edge
    baseU[idx] = ((c + jx) / COLS) * 1.12 - 0.06;
    baseV[idx] = ((r + jy) / ROWS) * 1.12 - 0.06;
    phaseA[idx] = rand() * Math.PI * 2;
    phaseB[idx] = 0.7 + rand() * 0.9;
  }
}

// Build Delaunay-like triangulation by splitting each quad along its shorter diagonal
const tris = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i00 = r * (COLS + 1) + c;
    const i10 = i00 + 1;
    const i01 = i00 + (COLS + 1);
    const i11 = i01 + 1;
    const d1 = Math.hypot(baseU[i00] - baseU[i11], baseV[i00] - baseV[i11]);
    const d2 = Math.hypot(baseU[i10] - baseU[i01], baseV[i10] - baseV[i01]);
    if (d1 < d2) {
      tris.push([i00, i10, i11], [i00, i11, i01]);
    } else {
      tris.push([i00, i10, i01], [i10, i11, i01]);
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(t) {
  // Update displaced 3D vertex positions
  const driftX = width * 0.012;
  const driftY = height * 0.012;
  for (let i = 0; i < vertCount; i++) {
    const u = baseU[i];
    const v = baseV[i];
    const w1 = Math.sin(u * 5.2 + v * 3.1 - t * WAVE_SPEED + phaseA[i] * 0.35);
    const w2 = Math.cos(u * 3.4 - v * 6.0 + t * WAVE_SPEED * 0.8 * phaseB[i]);
    vx[i] = u * width + w2 * driftX;
    vy[i] = v * height + w1 * driftY;
    vz[i] = (w1 * 0.65 + w2 * 0.45) * WAVE_AMP;
  }

  // Twin sweeping directional studio lights: warm champagne key + cool steel-cyan rim
  const kAng = t * LIGHT_SPEED + 0.4;
  const lx1 = Math.cos(kAng) * 0.72;
  const ly1 = Math.sin(kAng * 0.85) * 0.58 - 0.15;
  const lz1 = 0.56;
  const lLen1 = Math.hypot(lx1, ly1, lz1);
  const L1x = lx1 / lLen1;
  const L1y = ly1 / lLen1;
  const L1z = lz1 / lLen1;

  const rAng = -t * LIGHT_SPEED * 0.75 + 2.4;
  const lx2 = Math.cos(rAng) * 0.75;
  const ly2 = Math.sin(rAng) * 0.6;
  const lz2 = 0.45;
  const lLen2 = Math.hypot(lx2, ly2, lz2);
  const L2x = lx2 / lLen2;
  const L2y = ly2 / lLen2;
  const L2z = lz2 / lLen2;

  // Halfway vectors for Blinn-Phong specular (view vector is (0, 0, 1))
  const h1Len = Math.hypot(L1x, L1y, L1z + 1);
  const H1x = L1x / h1Len;
  const H1y = L1y / h1Len;
  const H1z = (L1z + 1) / h1Len;

  const h2Len = Math.hypot(L2x, L2y, L2z + 1);
  const H2x = L2x / h2Len;
  const H2y = L2y / h2Len;
  const H2z = (L2z + 1) / h2Len;

  // Moving studio spotlight position on canvas plane for subtle distance falloff
  const spotX = width * (0.5 + Math.cos(kAng) * 0.34);
  const spotY = height * (0.46 + Math.sin(kAng * 0.85) * 0.28);
  const spotRadius = Math.max(width, height) * 0.72;

  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.75;

  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const ax = vx[a], ay = vy[a], az = vz[a];
    const bx = vx[b], by = vy[b], bz = vz[b];
    const cx = vx[c], cy = vy[c], cz = vz[c];

    // Cross product (b - a) x (c - a) gives facet normal
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    if (nz < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    const mx = (ax + bx + cx) / 3;
    const my = (ay + by + cy) / 3;
    const dSpot = Math.hypot(mx - spotX, my - spotY) / spotRadius;
    const falloff = Math.max(0.28, 1 - dSpot * 0.72);

    const diff1 = Math.max(0, nx * L1x + ny * L1y + nz * L1z) * falloff;
    const diff2 = Math.max(0, nx * L2x + ny * L2y + nz * L2z);
    const spec1 = Math.pow(Math.max(0, nx * H1x + ny * H1y + nz * H1z), SPECULAR_POWER) * falloff;
    const spec2 = Math.pow(Math.max(0, nx * H2x + ny * H2y + nz * H2z), SPECULAR_POWER * 0.8);

    // Titanium dark slate base + warm champagne key + cool steel-blue fill
    const r = Math.min(255, Math.round(14 + diff1 * 96 + diff2 * 24 + spec1 * 185 + spec2 * 48));
    const g = Math.min(255, Math.round(18 + diff1 * 76 + diff2 * 48 + spec1 * 155 + spec2 * 96));
    const bl = Math.min(255, Math.round(27 + diff1 * 56 + diff2 * 82 + spec1 * 115 + spec2 * 145));

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = `rgb(${r},${g},${bl})`;
    ctx.fill();

    // Subtle crisp facet seam catching specular glint
    const glint = Math.min(0.65, EDGE_ALPHA + spec1 * 0.45 + spec2 * 0.25);
    ctx.strokeStyle = `rgba(244, 224, 198, ${glint.toFixed(3)})`;
    ctx.stroke();
  }

  const deg = Math.round((((kAng * 180) / Math.PI) % 360 + 360) % 360);
  azimuthEl.textContent = `KEY ${String(deg).padStart(3, '0')}° · ${tris.length} FACETS`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

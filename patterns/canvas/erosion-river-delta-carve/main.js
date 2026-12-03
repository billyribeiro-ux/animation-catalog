/**
 * Hydraulic erosion and river delta deposition on a 2D heightmap.
 *
 * Simulated rain droplets flow downhill with inertia, eroding highland channels when water
 * flows fast and depositing alluvial sediment when reaching the flat coastal basin, gradually
 * carving dendritic river networks and pushing a golden silt delta out to sea.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 240; // terrain grid columns
const GRID_H = 148; // terrain grid rows
const SEA_LEVEL = 0.27; // normalized elevation of the coastal basin
const DROPS_PER_SEC = 1800; // rainfall droplets simulated per wall-clock second
const WARMUP_DROPS = 900; // droplets pre-simulated before the first frame
const ERODE_RATE = 0.28; // fraction of capacity deficit carved per step
const DEPOSIT_RATE = 0.34; // fraction of excess sediment dropped per step
const INERTIA = 0.32; // directional persistence of flowing droplets
const EVAPORATE = 0.018; // water volume lost per droplet step
const CYCLE_DROPS = 26000; // droplets before smoothly resetting the basin
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dropsOut = document.querySelector('[data-drops]');
const sedOut = document.querySelector('[data-sediment]');

const bufCanvas = document.createElement('canvas');
bufCanvas.width = GRID_W;
bufCanvas.height = GRID_H;
const bctx = bufCanvas.getContext('2d');
const imgData = bctx.createImageData(GRID_W, GRID_H);
const pixels = imgData.data;

const size = GRID_W * GRID_H;
const heightMap = new Float32Array(size);
const baseMap = new Float32Array(size);
const waterMap = new Float32Array(size);
const depositMap = new Float32Array(size);

let rngState = 133791;
const rand = () => {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
};

// Deterministic 2D value noise for ridge construction.
const hash2 = (ix, iy) => {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const noise2 = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};

const fbm = (x, y) => {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let o = 0; o < 5; o++) {
    sum += amp * noise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
};

let totalDrops = 0;
let deltaMass = 0;

function initTerrain() {
  rngState = 48271;
  totalDrops = 0;
  deltaMass = 0;
  for (let y = 0; y < GRID_H; y++) {
    const ny = y / (GRID_H - 1);
    for (let x = 0; x < GRID_W; x++) {
      const nx = x / (GRID_W - 1);
      // Mountain spine on upper-center/left sloping toward a coastal bay on lower-right.
      const ridgeDist = Math.hypot((nx - 0.42) * 1.1, (ny - 0.16) * 1.45);
      const massif = Math.max(0, 1 - ridgeDist * 1.05);
      const slope = (1 - nx * 0.62) * (1 - ny * 0.72);
      const n = fbm(nx * 5.2 + 2.1, ny * 3.8 + 4.3);
      const detail = Math.abs(fbm(nx * 10.5 + 8.3, ny * 8.0 + 1.7) - 0.5) * 0.18;
      // Carve a slight bay at bottom-right so rivers converge into an unmistakable delta.
      const bay = Math.exp(-(((nx - 0.84) / 0.26) ** 2 + ((ny - 0.78) / 0.28) ** 2)) * 0.34;
      let h = 0.14 + slope * 0.46 + massif * 0.34 + n * 0.26 - detail - bay;
      h = Math.max(0.03, Math.min(1, h));
      const idx = y * GRID_W + x;
      heightMap[idx] = h;
      baseMap[idx] = h;
      waterMap[idx] = 0;
      depositMap[idx] = 0;
    }
  }
}

function sampleGrad(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const i00 = iy * GRID_W + ix;
  const h00 = heightMap[i00];
  const h10 = heightMap[i00 + 1];
  const h01 = heightMap[i00 + GRID_W];
  const h11 = heightMap[i00 + GRID_W + 1];
  const gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy;
  const gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
  const h = h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy;
  return { gx, gy, h };
}

function depositAt(ix, iy, amount, isDelta) {
  const idx = iy * GRID_W + ix;
  heightMap[idx] += amount;
  depositMap[idx] += amount * (isDelta ? 2.4 : 0.7);
  if (isDelta) deltaMass += amount;
}

function erodeBrush(ix, iy, amount) {
  // Small 3x3 weighted kernel avoids single-pixel needles and carves smooth river valleys.
  const center = amount * 0.44;
  const side = amount * 0.1;
  const diag = amount * 0.04;
  const i = iy * GRID_W + ix;
  heightMap[i] = Math.max(0.02, heightMap[i] - center);
  if (ix > 1) heightMap[i - 1] = Math.max(0.02, heightMap[i - 1] - side);
  if (ix < GRID_W - 2) heightMap[i + 1] = Math.max(0.02, heightMap[i + 1] - side);
  if (iy > 1) heightMap[i - GRID_W] = Math.max(0.02, heightMap[i - GRID_W] - side);
  if (iy < GRID_H - 2) heightMap[i + GRID_W] = Math.max(0.02, heightMap[i + GRID_W] - side);
  if (ix > 1 && iy > 1) heightMap[i - GRID_W - 1] = Math.max(0.02, heightMap[i - GRID_W - 1] - diag);
  if (ix < GRID_W - 2 && iy > 1) heightMap[i - GRID_W + 1] = Math.max(0.02, heightMap[i - GRID_W + 1] - diag);
  if (ix > 1 && iy < GRID_H - 2) heightMap[i + GRID_W - 1] = Math.max(0.02, heightMap[i + GRID_W - 1] - diag);
  if (ix < GRID_W - 2 && iy < GRID_H - 2) heightMap[i + GRID_W + 1] = Math.max(0.02, heightMap[i + GRID_W + 1] - diag);
}

function simulateDrop() {
  // Concentrate rainfall on the upper highland massif.
  let x = (0.26 + rand() * 0.56) * (GRID_W - 4) + 2;
  let y = (0.04 + rand() * 0.58) * (GRID_H - 4) + 2;
  let dx = 0;
  let dy = 0;
  let speed = 1;
  let water = 1;
  let sediment = 0;

  for (let step = 0; step < 72; step++) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 1 || ix >= GRID_W - 2 || iy < 1 || iy >= GRID_H - 2) break;

    const { gx, gy, h } = sampleGrad(x, y);
    dx = dx * INERTIA - gx * (1 - INERTIA);
    dy = dy * INERTIA - gy * (1 - INERTIA);
    const len = Math.hypot(dx, dy);
    if (len < 1e-5) {
      const a = rand() * Math.PI * 2;
      dx = Math.cos(a);
      dy = Math.sin(a);
    } else {
      dx /= len;
      dy /= len;
    }

    const nx = x + dx;
    const ny = y + dy;
    if (nx < 1 || nx >= GRID_W - 2 || ny < 1 || ny >= GRID_H - 2) break;

    const next = sampleGrad(nx, ny);
    const dh = next.h - h;
    const idx = iy * GRID_W + ix;
    waterMap[idx] = Math.min(1.6, waterMap[idx] + 0.045 * water);

    // Reaching the sea level rapidly dumps carried silt to form a fan delta.
    if (next.h <= SEA_LEVEL + 0.015) {
      if (sediment > 0.0001) {
        const dropAmt = sediment * 0.42;
        depositAt(ix, iy, dropAmt, true);
        // Fan deposition slightly outward so the delta branches laterally.
        const sx = Math.max(1, Math.min(GRID_W - 2, Math.round(nx + (rand() - 0.5) * 3)));
        const sy = Math.max(1, Math.min(GRID_H - 2, Math.round(ny + (rand() - 0.5) * 3)));
        depositAt(sx, sy, dropAmt * 0.75, true);
        sediment -= dropAmt;
      }
      speed *= 0.72;
      if (speed < 0.14 || sediment < 0.0004) break;
    } else {
      const capacity = Math.max(-dh, 0.008) * speed * water * 4.4;
      if (sediment > capacity || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - capacity) * DEPOSIT_RATE;
        sediment -= amt;
        depositAt(ix, iy, amt, h < SEA_LEVEL + 0.09);
      } else {
        const amt = Math.min((capacity - sediment) * ERODE_RATE, -dh * 0.9 + 0.004);
        erodeBrush(ix, iy, amt);
        sediment += amt;
      }
      speed = Math.sqrt(Math.max(0.06, speed * speed + Math.max(0, -dh) * 5.2));
    }

    water *= 1 - EVAPORATE;
    x = nx;
    y = ny;
    if (water < 0.08) break;
  }
  totalDrops++;
}

function renderTerrainBuffer() {
  for (let y = 0; y < GRID_H; y++) {
    const row = y * GRID_W;
    for (let x = 0; x < GRID_W; x++) {
      const idx = row + x;
      const h = heightMap[idx];
      const w = waterMap[idx];
      const dep = depositMap[idx];
      // Decay water trail gently so active channels glow brighter than abandoned ones.
      waterMap[idx] = w * 0.988;

      const hx0 = heightMap[row + Math.max(0, x - 1)];
      const hx1 = heightMap[row + Math.min(GRID_W - 1, x + 1)];
      const hy0 = heightMap[Math.max(0, y - 1) * GRID_W + x];
      const hy1 = heightMap[Math.min(GRID_H - 1, y + 1) * GRID_W + x];
      const nx = (hx0 - hx1) * 14;
      const ny = (hy0 - hy1) * 14;
      const shade = Math.max(0.38, Math.min(1.38, 0.84 + nx * 0.55 + ny * 0.45));

      let r;
      let g;
      let b;

      if (h < SEA_LEVEL) {
        const depth = Math.min(1, (SEA_LEVEL - h) / 0.22);
        // Coastal turquoise shallow shoal to deep pelagic slate.
        r = 16 + (1 - depth) * 28;
        g = 50 + (1 - depth) * 62;
        b = 64 + (1 - depth) * 62;
        if (dep > 0.008) {
          const silt = Math.min(0.85, dep * 9.5);
          r = r * (1 - silt) + 206 * silt;
          g = g * (1 - silt) + 162 * silt;
          b = b * (1 - silt) + 98 * silt;
        }
      } else {
        const elev = Math.min(1, (h - SEA_LEVEL) / (1 - SEA_LEVEL));
        if (elev < 0.24) {
          const t = elev / 0.24;
          r = 56 + t * 44;
          g = 78 + t * 32;
          b = 62 + t * 14;
        } else if (elev < 0.62) {
          const t = (elev - 0.24) / 0.38;
          r = 100 + t * 56;
          g = 110 + t * 32;
          b = 76 + t * 28;
        } else {
          const t = (elev - 0.62) / 0.38;
          r = 156 + t * 66;
          g = 142 + t * 68;
          b = 104 + t * 88;
        }

        // Alluvial silt deposit tinting on lowlands and delta fans.
        if (dep > 0.006) {
          const silt = Math.min(0.85, dep * 8.2);
          r = r * (1 - silt) + 224 * silt;
          g = g * (1 - silt) + 178 * silt;
          b = b * (1 - silt) + 110 * silt;
        }

        r *= shade;
        g *= shade;
        b *= shade;

        // Subtle topographic contour lines every 0.08 elevation.
        const contour = (h * 12.5) % 1;
        if (contour < 0.065) {
          r *= 0.87;
          g *= 0.88;
          b *= 0.89;
        }
      }

      // Carved water channels and braided streams.
      const carve = Math.max(0, baseMap[idx] - h);
      const river = Math.min(1, w * 1.15 + carve * 7.5);
      if (river > 0.09) {
        const mix = Math.min(0.95, (river - 0.09) * 1.25);
        const rr = 38 + mix * 72;
        const rg = 152 + mix * 78;
        const rb = 198 + mix * 54;
        r = r * (1 - mix) + rr * mix;
        g = g * (1 - mix) + rg * mix;
        b = b * (1 - mix) + rb * mix;
      }

      const p = idx * 4;
      pixels[p] = Math.max(0, Math.min(255, r));
      pixels[p + 1] = Math.max(0, Math.min(255, g));
      pixels[p + 2] = Math.max(0, Math.min(255, b));
      pixels[p + 3] = 255;
    }
  }
  bctx.putImageData(imgData, 0, 0);
}

// Rain streaks overlay for atmospheric motion.
const rainCount = 65;
const rain = Array.from({ length: rainCount }, (_, i) => ({
  x: (i * 0.6180339) % 1,
  y: ((i * 0.381966) + 0.13) % 1,
  len: 14 + (i % 5) * 5,
  speed: 0.45 + (i % 7) * 0.07,
}));

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

function draw(nowSec) {
  ctx.drawImage(bufCanvas, 0, 0, width, height);

  // Subtle slanting rain streaks over the upper mountain watershed.
  ctx.strokeStyle = 'rgba(180, 232, 248, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < rainCount; i++) {
    const r = rain[i];
    const rx = ((r.x + nowSec * 0.04) % 0.72 + 0.24) * width;
    const ry = ((r.y + nowSec * r.speed) % 0.85) * height;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - r.len * 0.22, ry + r.len);
  }
  ctx.stroke();

  dropsOut.textContent = totalDrops.toLocaleString('en-US');
  sedOut.textContent = `${(deltaMass * 0.42).toFixed(1)} km²`;
}

initTerrain();
for (let i = 0; i < WARMUP_DROPS; i++) simulateDrop();
renderTerrainBuffer();

new ResizeObserver(resize).observe(hero);
resize();
draw(0);

let lastMs = performance.now();
let dropCarry = 0;

function frame(nowMs) {
  const dt = Math.min(0.6, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  dropCarry += dt * DROPS_PER_SEC;
  const count = Math.min(1400, Math.floor(dropCarry));
  dropCarry -= count;

  if (totalDrops >= CYCLE_DROPS) {
    initTerrain();
    for (let i = 0; i < WARMUP_DROPS; i++) simulateDrop();
  }
  for (let i = 0; i < count; i++) simulateDrop();

  renderTerrainBuffer();
  draw(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

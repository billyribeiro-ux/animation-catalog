/**
 * Fluid blob attract: four soft glowing metaballs evaluated as a fast 2D scalar isosurface
 * field drift toward the pointer at staggered speeds and merge smoothly via liquid bridges
 * whenever they draw close.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_WIDTH = 280; // internal scalar-field width (scaled smoothly across viewport)
const THRESHOLD = 1.0; // isosurface potential where liquid body boundary forms
const EDGE_SOFTNESS = 0.24; // feather width around the glowing metaball boundary
const ATTRACT_RATES = [3.6, 2.7, 3.1, 2.2]; // staggered drift speeds for the 4 blobs (1/s)
const ORBIT_OFFSET = 14; // small organic offset around pointer so merged shape stays lively
const BLOB_RADII = [19.5, 17.5, 18.5, 16.5]; // base radii of the four droplets in field pixels
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cohesionEl = document.querySelector('[data-cohesion]');
const stateEl = document.querySelector('[data-state]');

let fw = FIELD_WIDTH;
let fh = 158;
let imageData = null;
let pixels = null;

const palette = [
  [255, 86, 124], // warm coral
  [255, 164, 68], // molten amber
  [158, 96, 255], // electric violet
  [244, 82, 198], // rose magenta
];

const restFractions = [
  [0.49, 0.28],
  [0.79, 0.26],
  [0.56, 0.74],
  [0.82, 0.7],
];

const blobs = palette.map((color, i) => ({
  x: 0,
  y: 0,
  restX: 0,
  restY: 0,
  r: BLOB_RADII[i],
  r2: BLOB_RADII[i] * BLOB_RADII[i],
  rate: ATTRACT_RATES[i],
  color,
  phase: i * 1.57 + 0.4,
}));

const pointer = { active: false, fx: 0, fy: 0 };

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  fw = FIELD_WIDTH;
  fh = Math.max(80, Math.round((FIELD_WIDTH * h) / w));
  canvas.width = fw;
  canvas.height = fh;
  imageData = ctx.createImageData(fw, fh);
  pixels = imageData.data;

  blobs.forEach((b, i) => {
    b.restX = restFractions[i][0] * fw;
    b.restY = restFractions[i][1] * fh;
    if (!pointer.active) {
      b.x = b.restX;
      b.y = b.restY;
    }
  });
}

new ResizeObserver(layout).observe(stage);
layout();

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  pointer.fx = ((event.clientX - rect.left) / rect.width) * fw;
  pointer.fy = ((event.clientY - rect.top) / rect.height) * fh;
  pointer.active = true;
}

stage.addEventListener('pointermove', onPointerMove, { passive: true });
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const sec = now * 0.001;

  // Drift each blob smoothly toward the pointer cluster or back to resting formation
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const follow = 1 - Math.exp(-b.rate * dt);
    const orbitX = Math.cos(sec * 0.85 + b.phase) * ORBIT_OFFSET;
    const orbitY = Math.sin(sec * 0.72 + b.phase) * ORBIT_OFFSET;
    const tx = pointer.active ? pointer.fx + orbitX : b.restX + orbitX * 0.3;
    const ty = pointer.active ? pointer.fy + orbitY : b.restY + orbitY * 0.3;
    b.x += (tx - b.x) * follow;
    b.y += (ty - b.y) * follow;
  }

  // Evaluate 4-body metaball potential across the low-res field buffer
  const bgR = 7;
  const bgG = 6;
  const bgB = 11;
  const lowEdge = THRESHOLD - EDGE_SOFTNESS * 0.5;
  const highEdge = THRESHOLD + EDGE_SOFTNESS * 0.5;
  const b0 = blobs[0], b1 = blobs[1], b2 = blobs[2], b3 = blobs[3];
  const c0 = b0.color, c1 = b1.color, c2 = b2.color, c3 = b3.color;

  let idx = 0;
  for (let py = 0; py < fh; py++) {
    const dy0 = py - b0.y, dy1 = py - b1.y, dy2 = py - b2.y, dy3 = py - b3.y;
    const dy02 = dy0 * dy0 + 10;
    const dy12 = dy1 * dy1 + 10;
    const dy22 = dy2 * dy2 + 10;
    const dy32 = dy3 * dy3 + 10;

    for (let px = 0; px < fw; px++) {
      const dx0 = px - b0.x, dx1 = px - b1.x, dx2 = px - b2.x, dx3 = px - b3.x;
      const w0 = b0.r2 / (dx0 * dx0 + dy02);
      const w1 = b1.r2 / (dx1 * dx1 + dy12);
      const w2 = b2.r2 / (dx2 * dx2 + dy22);
      const w3 = b3.r2 / (dx3 * dx3 + dy32);
      const sum = w0 + w1 + w2 + w3;

      if (sum < 0.08) {
        pixels[idx++] = bgR;
        pixels[idx++] = bgG;
        pixels[idx++] = bgB;
        pixels[idx++] = 255;
        continue;
      }

      const inv = 1 / sum;
      const cr = (w0 * c0[0] + w1 * c1[0] + w2 * c2[0] + w3 * c3[0]) * inv;
      const cg = (w0 * c0[1] + w1 * c1[1] + w2 * c2[1] + w3 * c3[1]) * inv;
      const cb = (w0 * c0[2] + w1 * c1[2] + w2 * c2[2] + w3 * c3[2]) * inv;

      const aura = Math.min(0.46, sum * sum * 0.36);
      const body = smoothstep(lowEdge, highEdge, sum);
      const core = smoothstep(1.55, 3.1, sum) * 0.68;
      const rim = body * (1 - smoothstep(highEdge, highEdge + 0.42, sum)) * 0.32;
      const mix = Math.min(1, aura + body * 0.94);

      const litR = cr + (255 - cr) * (core + rim);
      const litG = cg + (236 - cg) * (core + rim);
      const litB = cb + (244 - cb) * (core + rim);

      pixels[idx++] = Math.min(255, Math.round(bgR + (litR - bgR) * mix));
      pixels[idx++] = Math.min(255, Math.round(bgG + (litG - bgG) * mix));
      pixels[idx++] = Math.min(255, Math.round(bgB + (litB - bgB) * mix));
      pixels[idx++] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Measure average pairwise proximity to display fluid cohesion percentage
  let pairSum = 0;
  let pairs = 0;
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      pairSum += Math.hypot(blobs[i].x - blobs[j].x, blobs[i].y - blobs[j].y);
      pairs++;
    }
  }
  const avgDist = pairSum / pairs;
  const cohesion = Math.max(0, Math.min(100, Math.round((1 - (avgDist - 22) / 68) * 100)));
  cohesionEl.textContent = `${String(cohesion).padStart(2, '0')}%`;
  stateEl.textContent = cohesion > 68 ? 'COALESCED' : cohesion > 26 ? 'MERGING' : 'SEPARATED';

  requestAnimationFrame(frame);
}

frame(lastTime);

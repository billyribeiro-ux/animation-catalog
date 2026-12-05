/**
 * Metaball lava lamp. Every wax blob is an inverse-square field source; the shared field is
 * evaluated per pixel on a low-resolution buffer, thresholded into a soft-edged body and
 * upscaled with smoothing. Blobs heat over the coil, rise, cool under the cap and sink, and
 * because the field is summed before the threshold, neighbours stretch, bridge and split
 * like real wax.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_COUNT = 9;    // wax blobs in the lamp
const FIELD_W = 300;     // low-res field width; height follows the hero aspect
const EDGE_LOW = 0.92;   // field value where wax begins
const EDGE_HIGH = 1.3;   // field value where wax is fully solid
const HALO = 0.42;       // field value where the warm halo around the wax begins
const RISE = 0.16;       // buoyant acceleration of fully hot wax, hero heights per second^2
const DRAG = 1.5;        // per-second velocity damping
const HEAT_RATE = 0.2;   // heat gained per second over the heater
const COOL_RATE = 0.12;  // heat lost per second near the cap
const NEUTRAL = 0.45;    // temperature at which wax is neutrally buoyant
const WANDER = 0.024;    // sideways wander amplitude, fraction of width
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const field = document.createElement('canvas');
const fctx = field.getContext('2d');
const fieldW = FIELD_W;
let fieldH = 168;
let image = null;
let bgR = new Float32Array(0);
let bgG = new Float32Array(0);
let bgB = new Float32Array(0);
let W = 1;
let H = 1;

// Deterministic stream so the lamp is composed the same way on every load.
let seed = 20260601;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const blobs = [];
for (let i = 0; i < BLOB_COUNT; i++) {
  blobs.push({
    x: 0.4 + rand() * 0.48, // fraction of width; kept right of the copy block
    y: rand(),               // fraction of height
    r: 0.05 + rand() * 0.036, // fraction of height
    vy: 0,
    temp: 0.25 + rand() * 0.45,
    w1: 0.5 + rand() * 0.7,
    w2: 1.1 + rand() * 0.9,
    p1: rand() * Math.PI * 2,
    p2: rand() * Math.PI * 2,
  });
}
// Per-frame scratch in field coordinates, refilled before each paint.
const bx = new Float32Array(BLOB_COUNT);
const by = new Float32Array(BLOB_COUNT);
const br2 = new Float32Array(BLOB_COUNT);
const bcut = new Float32Array(BLOB_COUNT);

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  fieldH = Math.max(120, Math.min(420, Math.round((fieldW * H) / W)));
  field.width = fieldW;
  field.height = fieldH;
  image = fctx.createImageData(fieldW, fieldH);
  bgR = new Float32Array(fieldH);
  bgG = new Float32Array(fieldH);
  bgB = new Float32Array(fieldH);
  for (let y = 0; y < fieldH; y++) {
    const warm = (y / (fieldH - 1)) ** 2; // the solvent glows above the coil
    bgR[y] = 26 + 46 * warm;
    bgG[y] = 11 + 17 * warm;
    bgB[y] = 8 + 9 * warm;
  }
}

function step(dt, t) {
  const aspect = W / H;
  for (const b of blobs) {
    if (b.y > 0.74) b.temp = Math.min(1, b.temp + HEAT_RATE * dt);
    else if (b.y < 0.2) b.temp = Math.max(0, b.temp - COOL_RATE * dt);
    else b.temp = Math.max(0, b.temp - COOL_RATE * 0.25 * dt);
    b.vy += (NEUTRAL - b.temp) * RISE * dt;
    b.vy *= Math.max(0, 1 - DRAG * dt);
    b.y += b.vy * dt;
    const top = 0.12 + b.r;
    const bottom = 0.9 - b.r;
    if (b.y < top) {
      b.y = top;
      b.vy = Math.abs(b.vy) * 0.35;
    }
    if (b.y > bottom) {
      b.y = bottom;
      b.vy = -Math.abs(b.vy) * 0.35;
    }
  }
  // Soft repulsion keeps neighbouring centres distinct so pairs visibly bridge and split.
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      const a = blobs[i];
      const c = blobs[j];
      const dx = (c.x - a.x) * aspect;
      const dy = c.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = (a.r + c.r) * 0.55;
      const md2 = min * min;
      if (d2 > 1e-6 && d2 < md2) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.18;
        const px = (dx / aspect) * push;
        const py = dy * push;
        a.x -= px;
        a.y -= py;
        c.x += px;
        c.y += py;
      }
    }
  }
}

function paint(t) {
  const n = blobs.length;
  for (let i = 0; i < n; i++) {
    const b = blobs[i];
    bx[i] = (b.x + WANDER * (Math.sin(t * b.w1 + b.p1) + 0.6 * Math.sin(t * b.w2 + b.p2))) * fieldW;
    by[i] = b.y * fieldH;
    const r = b.r * fieldH;
    br2[i] = r * r;
    bcut[i] = 22 * r * r;
  }
  const data = image.data;
  const band = EDGE_HIGH - EDGE_LOW;
  let p = 0;
  for (let y = 0; y < fieldH; y++) {
    const r0 = bgR[y];
    const g0 = bgG[y];
    const b0 = bgB[y];
    const heat = 1.12 - 0.3 * (y / fieldH); // wax reads hotter near the coil
    for (let x = 0; x < fieldW; x++, p += 4) {
      let f = 0;
      for (let i = 0; i < n; i++) {
        const dx = x - bx[i];
        const dy = y - by[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < bcut[i]) f += br2[i] / d2;
      }
      let r;
      let g;
      let bl;
      if (f <= HALO) {
        r = r0;
        g = g0;
        bl = b0;
      } else if (f < EDGE_LOW) {
        const k = (f - HALO) / (EDGE_LOW - HALO);
        r = r0 + (210 - r0) * k * 0.3;
        g = g0 + (96 - g0) * k * 0.3;
        bl = b0 + (26 - b0) * k * 0.3;
      } else {
        let s = (f - EDGE_LOW) / band;
        if (s > 1) s = 1;
        const soft = s * s * (3 - 2 * s);
        let core = (f - 1.18) / 1.4;
        if (core < 0) core = 0;
        else if (core > 1) core = 1;
        r = (44 + 152 * soft + 59 * core) * heat;
        g = (10 + 52 * soft + 130 * core) * heat;
        bl = (7 + 15 * soft + 84 * core) * heat;
        if (r > 255) r = 255;
        if (g > 255) g = 255;
        if (bl > 255) bl = 255;
        r = r * soft + r0 * (1 - soft);
        g = g * soft + g0 * (1 - soft);
        bl = bl * soft + b0 * (1 - soft);
      }
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = bl;
      data[p + 3] = 255;
    }
  }
  fctx.putImageData(image, 0, 0);
  ctx.drawImage(field, 0, 0, W, H);
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = last ? Math.min(0.25, t - last) : 0.016;
  last = t;
  const n = Math.max(1, Math.ceil(dt / 0.033)); // wall-clock sub-steps: real speed at any fps
  const h = dt / n;
  for (let i = 0; i < n; i++) step(h, t);
  paint(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);

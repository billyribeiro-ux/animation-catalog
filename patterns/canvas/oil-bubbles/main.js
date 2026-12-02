/**
 * Oil bubbles rising and merging via a 2D implicit metaball scalar field.
 *
 * The field is evaluated on a compact 320x180 offscreen pixel buffer (keeping CPU cost tiny)
 * and blitted smoothly across the full-bleed stage. Analytical field gradients shade each
 * globule with translucent amber-vermilion refraction, bright inner rims and specular glints.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 320; // offscreen metaball buffer width (scaled up smoothly)
const FIELD_H = 180; // offscreen metaball buffer height
const BUBBLE_COUNT = 16; // number of rising oil globules
const RISE_SPEED = 0.22; // base vertical rise speed in normalized heights per second
const ISO_THRESHOLD = 1.0; // scalar level where the oil meniscus forms
const EDGE_SOFTNESS = 0.14; // antialiasing feather across the meniscus boundary
const MERGE_PULL = 0.18; // subtle cohesion pulling neighboring globules into bridges
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const fieldCanvas = document.createElement('canvas');
fieldCanvas.width = FIELD_W;
fieldCanvas.height = FIELD_H;
const fctx = fieldCanvas.getContext('2d');
const img = fctx.createImageData(FIELD_W, FIELD_H);
const pixels = img.data;

let width = 1280;
let height = 720;

// Precomputed ambient backdrop colors per row to keep the inner loop super fast.
const bgR = new Uint8Array(FIELD_H);
const bgG = new Uint8Array(FIELD_H);
const bgB = new Uint8Array(FIELD_H);
for (let y = 0; y < FIELD_H; y++) {
  const v = y / (FIELD_H - 1);
  bgR[y] = Math.round(18 + v * 26);
  bgG[y] = Math.round(10 + v * 8);
  bgB[y] = Math.round(24 + v * 14);
}

// Deterministic globule descriptors positioned across the right two-thirds, with varied radii
// and staggered speeds so distinct bubbles constantly overtake, bridge and coalesce cleanly.
const bubbles = [
  { x0: 0.57, y0: 0.66, r: 16, speed: 1.05, amp: 0.032, freq: 1.2, phase: 0.2 },
  { x0: 0.63, y0: 0.80, r: 13, speed: 1.44, amp: 0.026, freq: 1.4, phase: 1.7 },
  { x0: 0.54, y0: 0.24, r: 18, speed: 0.86, amp: 0.034, freq: 0.9, phase: 2.5 },
  { x0: 0.77, y0: 0.42, r: 17, speed: 1.16, amp: 0.03, freq: 1.1, phase: 0.8 },
  { x0: 0.84, y0: 0.56, r: 13, speed: 1.52, amp: 0.028, freq: 1.6, phase: 3.1 },
  { x0: 0.71, y0: 0.14, r: 16, speed: 0.92, amp: 0.025, freq: 1.0, phase: 4.4 },
  { x0: 0.46, y0: 0.48, r: 11, speed: 1.32, amp: 0.028, freq: 1.5, phase: 1.1 },
  { x0: 0.90, y0: 0.24, r: 13, speed: 1.14, amp: 0.022, freq: 1.3, phase: 5.0 },
  { x0: 0.64, y0: 0.04, r: 11, speed: 1.56, amp: 0.026, freq: 1.7, phase: 2.2 },
  { x0: 0.80, y0: 0.88, r: 16, speed: 0.98, amp: 0.032, freq: 1.0, phase: 3.7 },
  { x0: 0.49, y0: 0.86, r: 10, speed: 1.46, amp: 0.022, freq: 1.8, phase: 0.5 },
  { x0: 0.68, y0: 0.50, r: 10, speed: 1.64, amp: 0.03, freq: 1.5, phase: 2.9 },
  { x0: 0.88, y0: 0.72, r: 11, speed: 1.36, amp: 0.02, freq: 1.2, phase: 4.1 },
  { x0: 0.42, y0: 0.20, r: 9, speed: 1.18, amp: 0.02, freq: 1.4, phase: 1.9 },
  { x0: 0.93, y0: 0.48, r: 11, speed: 1.08, amp: 0.018, freq: 1.1, phase: 5.6 },
  { x0: 0.58, y0: 0.40, r: 9, speed: 1.58, amp: 0.024, freq: 1.9, phase: 3.4 },
].slice(0, BUBBLE_COUNT);

// Working arrays (allocated once) for frame-evaluated bubble positions and squared radii.
const bx = new Float32Array(bubbles.length);
const by = new Float32Array(bubbles.length);
const br2 = new Float32Array(bubbles.length);

function evaluatePositions(t) {
  const n = bubbles.length;
  for (let i = 0; i < n; i++) {
    const b = bubbles[i];
    // Seamless wrap over [-0.18, 1.18] so bubbles enter at the warm base and exit cleanly
    const rawY = b.y0 - t * RISE_SPEED * b.speed;
    const span = 1.36;
    const normY = (((rawY + 0.18) % span) + span) % span - 0.18;
    const normX = b.x0 + Math.sin(t * b.freq + b.phase) * b.amp;
    bx[i] = normX * FIELD_W;
    by[i] = normY * FIELD_H;
    // Slight thermal expansion near the warm bottom
    const pulse = 1 + 0.09 * Math.sin(t * 1.8 + b.phase);
    const r = b.r * pulse;
    br2[i] = r * r;
  }

  // Gentle cohesion when two bubbles pass near each other, accentuating liquid necking
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dx = bx[j] - bx[i];
      const dy = by[j] - by[i];
      const d2 = dx * dx + dy * dy;
      const reach = (br2[i] + br2[j]) * 3.8;
      if (d2 > 16 && d2 < reach) {
        const pull = (1 - d2 / reach) * MERGE_PULL;
        bx[i] += dx * pull;
        by[i] += dy * pull;
        bx[j] -= dx * pull;
        by[j] -= dy * pull;
      }
    }
  }
}

function render(t) {
  evaluatePositions(t);
  const n = bubbles.length;
  const invSoft = 1 / EDGE_SOFTNESS;
  const minIso = ISO_THRESHOLD - EDGE_SOFTNESS;

  let ptr = 0;
  for (let y = 0; y < FIELD_H; y++) {
    const baseR = bgR[y];
    const baseG = bgG[y];
    const baseB = bgB[y];
    for (let x = 0; x < FIELD_W; x++) {
      let field = 0;
      let gx = 0;
      let gy = 0;

      for (let i = 0; i < n; i++) {
        const dx = x - bx[i];
        const dy = y - by[i];
        const r2 = br2[i];
        const d2 = dx * dx + dy * dy + 1.0;
        const contrib = r2 / d2;
        field += contrib;
        // Softened denominator removes center-point singularities for smooth dome normals
        const sd = d2 + r2 * 0.65;
        const gScale = (r2 * r2) / (sd * sd);
        gx += dx * gScale;
        gy += dy * gScale;
      }

      if (field < minIso) {
        // Subtle warm halo bleed in the dark liquid around each globule
        const halo = Math.min(1, field * 0.68);
        const h2 = halo * halo;
        pixels[ptr] = Math.min(255, baseR + h2 * 72);
        pixels[ptr + 1] = Math.min(255, baseG + h2 * 22);
        pixels[ptr + 2] = Math.min(255, baseB + h2 * 26);
        pixels[ptr + 3] = 255;
      } else {
        // Inside or across the antialiased meniscus boundary
        let alpha = (field - minIso) * invSoft;
        if (alpha > 1) alpha = 1;
        alpha = alpha * alpha * (3 - 2 * alpha);

        // Smooth 3D liquid dome normal (curved meniscus near rim, gentle crown inside)
        const depth = Math.min(1, (field - ISO_THRESHOLD) * 0.46);
        const gLen = Math.hypot(gx, gy);
        const slope = Math.min(0.92, gLen * 2.6);
        const invG = gLen > 0.0001 ? slope / gLen : 0;
        const nx = gx * invG;
        const ny = gy * invG;
        const nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));

        // Upper-left key light and warm translucent Fresnel rim
        const ndotl = Math.max(0, -(nx * 0.52 + ny * 0.62) + nz * 0.58);
        const spec = Math.max(0, -(nx * 0.66 + ny * 0.72) + nz * 0.22);
        const specHi = Math.pow(spec, 6);
        const fresnel = Math.pow(1 - nz, 1.9);
        const rim = Math.pow(1 - depth, 2.0);

        // Rich backlit vermilion-to-amber-gold oil shading
        let oilR = 178 + ndotl * 64 + rim * 44 + specHi * 70;
        let oilG = 46 + ndotl * 88 + fresnel * 66 + rim * 56 + specHi * 115;
        let oilB = 22 + rim * 36 + fresnel * 34 + specHi * 96;

        const outR = baseR + (oilR - baseR) * alpha;
        const outG = baseG + (oilG - baseG) * alpha;
        const outB = baseB + (oilB - baseB) * alpha;

        pixels[ptr] = outR > 255 ? 255 : outR;
        pixels[ptr + 1] = outG > 255 ? 255 : outG;
        pixels[ptr + 2] = outB > 255 ? 255 : outB;
        pixels[ptr + 3] = 255;
      }
      ptr += 4;
    }
  }

  fctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fieldCanvas, 0, 0, width, height);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

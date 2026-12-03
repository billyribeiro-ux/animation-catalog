/**
 * Animated 2D Voronoi-edge water caustics mesh on a shallow sunlit pool floor.
 *
 * Orbiting Voronoi cell centers evaluate the nearest and second-nearest distances (F1, F2)
 * on a compact offscreen buffer. Sharp luminance ridges where (F2 - F1) approaches zero mimic
 * real refracted sunlight filaments, upscaled smoothly onto the full viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 216; // offscreen caustic buffer width
const FIELD_H = 122; // offscreen caustic buffer height
const CELL_COUNT = 24; // orbiting Voronoi caustic nuclei
const ORBIT_SPEED = 0.88; // radians per second for cell motion
const RIDGE_SHARP = 7.4; // sharpness of bright Voronoi edge filaments
const DISPERSION = 0.018; // subtle chromatic blue-cyan fringe offset
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const buf = document.createElement('canvas');
buf.width = FIELD_W;
buf.height = FIELD_H;
const bctx = buf.getContext('2d');
const img = bctx.createImageData(FIELD_W, FIELD_H);
const pixels = img.data;

// Deterministic PRNG for evenly spaced Voronoi nuclei.
let rngState = 77319;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

// Seed Voronoi cells on a jittered grid so no huge empty gaps form.
const cols = 6;
const rows = 4;
const seeds = Array.from({ length: CELL_COUNT }, (_, i) => {
  const gx = (i % cols + 0.5) / cols;
  const gy = (Math.floor(i / cols) + 0.5) / rows;
  return {
    bx: gx,
    by: gy,
    rx: 0.055 + rand() * 0.055,
    ry: 0.065 + rand() * 0.065,
    wx: (0.7 + rand() * 0.8) * (rand() < 0.5 ? 1 : -1),
    wy: (0.7 + rand() * 0.8) * (rand() < 0.5 ? 1 : -1),
    px: rand() * Math.PI * 2,
    py: rand() * Math.PI * 2,
  };
});

const sx = new Float32Array(CELL_COUNT);
const sy = new Float32Array(CELL_COUNT);
const aspect = FIELD_W / FIELD_H;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = now * ORBIT_SPEED;
  for (let i = 0; i < CELL_COUNT; i++) {
    const s = seeds[i];
    sx[i] = ((s.bx + Math.cos(t * s.wx + s.px) * s.rx) % 1 + 1) % 1;
    sy[i] = ((s.by + Math.sin(t * s.wy + s.py) * s.ry) % 1 + 1) % 1;
  }

  let ptr = 0;
  for (let y = 0; y < FIELD_H; y++) {
    const ny = y / FIELD_H;
    // Slight sunlit shallow-to-deep vertical gradient across the pool floor.
    const depthTint = 1 - ny * 0.28;
    for (let x = 0; x < FIELD_W; x++) {
      const nx = x / FIELD_W;
      // Subtle organic wave warp so Voronoi borders shimmer like liquid refractions.
      const wx = nx + Math.sin(ny * 10 + t * 1.35) * 0.012;
      const wy = ny + Math.cos(nx * 12 - t * 1.15) * 0.012;

      let d1 = 99;
      let d2 = 99;
      for (let i = 0; i < CELL_COUNT; i++) {
        let dx = wx - sx[i];
        if (dx > 0.5) dx -= 1;
        else if (dx < -0.5) dx += 1;
        let dy = wy - sy[i];
        if (dy > 0.5) dy -= 1;
        else if (dy < -0.5) dy += 1;
        // Aspect-corrected Euclidean distance squared.
        const ax = dx * aspect;
        const dist = ax * ax + dy * dy;
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }

      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      const ridgeA = Math.max(0, 1 - edge * RIDGE_SHARP);
      const caustic = ridgeA * ridgeA * ridgeA;

      // Secondary subtle shimmer ridge for layered sunlight refraction.
      const ridgeB = Math.max(0, 1 - Math.abs(edge - DISPERSION) * (RIDGE_SHARP * 1.15));
      const fringe = ridgeB * ridgeB * 0.42;

      const baseR = 8 * depthTint;
      const baseG = 78 * depthTint + 18 * (1 - Math.min(1, d1 * 6));
      const baseB = 114 * depthTint + 26 * (1 - Math.min(1, d1 * 6));

      pixels[ptr++] = Math.min(255, baseR + caustic * 215 + fringe * 40);
      pixels[ptr++] = Math.min(255, baseG + caustic * 195 + fringe * 115);
      pixels[ptr++] = Math.min(255, baseB + caustic * 160 + fringe * 135);
      pixels[ptr++] = 255;
    }
  }

  bctx.putImageData(img, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buf, 0, 0, width, height);

  // Subtle sunlit surface glint bloom in upper-right corner.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(130, 238, 255, 0.08)';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

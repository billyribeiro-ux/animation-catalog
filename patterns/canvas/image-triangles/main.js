/**
 * Image triangles. Rebuilds an image from a jittered grid of triangles whose interior vertices
 * breathe in a travelling wave, shading each facet from the sampled image color.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const SAMPLE_W = 240;
const SAMPLE_H = 150;
const COLS = 24; // horizontal grid subdivisions
const ROWS = 14; // vertical grid subdivisions
const JITTER = 0.36; // random vertex offset as a fraction of cell size
const WAVE_AMP = 14; // vertex motion amplitude in CSS pixels
const WAVE_SPEED = 1.6; // radians per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let pixels = null;

// Pre-generate deterministic vertex grid with jitter and phase.
const vertices = [];
let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let r = 0; r <= ROWS; r++) {
  for (let c = 0; c <= COLS; c++) {
    const edge = r === 0 || r === ROWS || c === 0 || c === COLS;
    const jx = edge ? 0 : (rand() - 0.5) * JITTER * 2;
    const jy = edge ? 0 : (rand() - 0.5) * JITTER * 2;
    vertices.push({
      u: (c + jx) / COLS,
      v: (r + jy) / ROWS,
      edge,
      phase: rand() * Math.PI * 2,
      x: 0,
      y: 0,
    });
  }
}

const triangles = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i0 = r * (COLS + 1) + c;
    const i1 = i0 + 1;
    const i2 = i0 + (COLS + 1);
    const i3 = i2 + 1;
    if ((r + c) % 2 === 0) {
      triangles.push([i0, i1, i3], [i0, i3, i2]);
    } else {
      triangles.push([i0, i1, i2], [i1, i3, i2]);
    }
  }
}

function sampleImage(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  pixels = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, width, height);
  if (!pixels) return;

  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    if (v.edge) {
      v.x = v.u * width;
      v.y = v.v * height;
    } else {
      const wave = now * WAVE_SPEED + v.u * 5 + v.v * 3 + v.phase;
      v.x = v.u * width + Math.cos(wave) * WAVE_AMP;
      v.y = v.v * height + Math.sin(wave * 0.9) * WAVE_AMP;
    }
  }

  for (let i = 0; i < triangles.length; i++) {
    const [a, b, c] = triangles[i];
    const va = vertices[a];
    const vb = vertices[b];
    const vc = vertices[c];

    const cu = (va.x + vb.x + vc.x) / (3 * width);
    const cv = (va.y + vb.y + vc.y) / (3 * height);
    const sx = Math.max(0, Math.min(SAMPLE_W - 1, Math.floor(cu * SAMPLE_W)));
    const sy = Math.max(0, Math.min(SAMPLE_H - 1, Math.floor(cv * SAMPLE_H)));
    const p = (sy * SAMPLE_W + sx) * 4;

    // Subtle facet lighting from triangle orientation
    const tilt = ((vb.x - va.x) * (vc.y - va.y) - (vb.y - va.y) * (vc.x - va.x)) * 0.00008;
    const shade = Math.max(0.82, Math.min(1.18, 1 + Math.sin(tilt + now * 0.8) * 0.14));
    const r = Math.min(255, Math.round(pixels[p] * shade));
    const g = Math.min(255, Math.round(pixels[p + 1] * shade));
    const bl = Math.min(255, Math.round(pixels[p + 2] * shade));

    const fill = `rgb(${r},${g},${bl})`;
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(va.x, va.y);
    ctx.lineTo(vb.x, vb.y);
    ctx.lineTo(vc.x, vc.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => sampleImage(img);
if (img.complete && img.naturalWidth > 0) sampleImage(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

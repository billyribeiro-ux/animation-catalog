/**
 * Chladni sand plate. The classic square-plate vibration function F(x,y) = cos(nπx)cos(mπy)
 * − cos(mπx)cos(nπy) is evaluated per pixel on a small offscreen plate; sand brightness is a
 * sharp peak where F crosses zero, so grains pile up on the stationary nodal lines. The
 * harmonic pair glides between modes, and a travelling shimmer keeps the sand alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MODES = [ // [n, m] harmonic pairs the plate morphs through
  [2, 3],
  [4, 3],
  [1, 4],
  [3, 2],
  [5, 2],
];
const HOLD = 1.4; // seconds a mode holds still
const MORPH = 2.4; // seconds to glide to the next mode
const PLATE = 300; // offscreen plate resolution, scaled up by CSS-style blit
const SHARP = 6.5; // higher = sand hugs the nodal lines tighter
const SHIMMER = 0.12; // depth of the travelling sparkle across the sand
const WARMUP = 2.0; // seconds of age the scene starts with
const SAND = [233, 214, 158];
const PLATE_BG = [21, 16, 9];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const plate = document.createElement('canvas');
plate.width = PLATE;
plate.height = PLATE;
const plateCtx = plate.getContext('2d');
const image = plateCtx.createImageData(PLATE, PLATE);
const data = image.data;

// Precompute the axis coordinates and the static grain of the sand.
const px = new Float32Array(PLATE);
for (let i = 0; i < PLATE; i++) px[i] = (Math.PI * i) / (PLATE - 1);
const grain = new Float32Array(PLATE * PLATE);
let state = 5;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};
for (let i = 0; i < grain.length; i++) grain[i] = 0.6 + random() * 0.8;
const cosA = new Float32Array(PLATE);
const cosB = new Float32Array(PLATE);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(time) {
  // Where in the hold-morph cycle we are, and which harmonic pair we are gliding between.
  const seg = HOLD + MORPH;
  const index = Math.floor(time / seg) % MODES.length;
  const next = (index + 1) % MODES.length;
  const u = time % seg;
  const raw = u < HOLD ? 0 : (u - HOLD) / MORPH;
  const s = raw * raw * (3 - 2 * raw);
  const n = MODES[index][0] + (MODES[next][0] - MODES[index][0]) * s;
  const m = MODES[index][1] + (MODES[next][1] - MODES[index][1]) * s;

  // Four cosines per frame instead of four per pixel: evaluate on the axes, multiply in the loop.
  for (let i = 0; i < PLATE; i++) {
    cosA[i] = Math.cos(n * px[i]);
    cosB[i] = Math.cos(m * px[i]);
  }

  const sharp2 = SHARP * SHARP;
  const pr = PLATE_BG[0];
  const pg = PLATE_BG[1];
  const pb = PLATE_BG[2];
  const sr = SAND[0] - pr;
  const sg = SAND[1] - pg;
  const sb = SAND[2] - pb;
  for (let y = 0; y < PLATE; y++) {
    const ay = cosA[y];
    const by = cosB[y];
    const row = y * PLATE;
    for (let x = 0; x < PLATE; x++) {
      const f = ay * cosB[x] - by * cosA[x];
      let v = (grain[row + x] / (1 + sharp2 * f * f)) * 1.15;
      v *= 1 - SHIMMER + SHIMMER * Math.sin(time * 5 + (row + x) * 0.045);
      if (v > 1) v = 1;
      if (v < 0) v = 0;
      const j = (row + x) << 2;
      data[j] = pr + sr * v;
      data[j + 1] = pg + sg * v;
      data[j + 2] = pb + sb * v;
      data[j + 3] = 255;
    }
  }
  plateCtx.putImageData(image, 0, 0);

  ctx.fillStyle = '#0e0b08';
  ctx.fillRect(0, 0, width, height);

  // The plate sits in the open space right of the copy block.
  const side = Math.min(width, height) * 0.68;
  const cx = width * (width > 900 ? 0.64 : 0.5);
  const cy = height * (width > 900 ? 0.5 : 0.62);
  const left = cx - side / 2;
  const top = cy - side / 2;
  ctx.drawImage(plate, left, top, side, side);

  // Plate chrome: bronze frame, corner screws and a caption.
  ctx.strokeStyle = 'rgba(216, 180, 94, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left - 10.5, top - 10.5, side + 21, side + 21);
  ctx.strokeStyle = 'rgba(216, 180, 94, 0.55)';
  for (const [sx, sy] of [
    [left - 10, top - 10],
    [left + side + 10, top - 10],
    [left - 10, top + side + 10],
    [left + side + 10, top + side + 10],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy - 3);
    ctx.lineTo(sx + 3, sy + 3);
    ctx.stroke();
  }
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(216, 180, 94, 0.6)';
  ctx.textAlign = 'center';
  ctx.fillText(`MODE (${n.toFixed(1)}, ${m.toFixed(1)})`, cx, top + side + 34);
  ctx.textAlign = 'left';

  const drive = 180 + Math.round(40 * (0.5 + 0.5 * Math.sin(time * 0.6)));
  readout.textContent = `MODE (${n.toFixed(1)}, ${m.toFixed(1)}) · MORPH ${String(Math.round(s * 100)).padStart(3, '0')}% · DRIVE ${drive} Hz`;
}

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(WARMUP);
requestAnimationFrame(frame);

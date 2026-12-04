/**
 * Water ripple refraction. The headline is painted once to an offscreen texture; a height
 * field runs the classic two-buffer wave equation, and every frame the scene is re-rendered
 * by sampling the texture along the local gradient of the surface — glyphs bend and split
 * as the rings pass through them, with a specular glint where the wave is steepest. Pointer
 * passes drop stones; after an idle moment, rain keeps the surface alive on its own.
 */

// --- Tunables ---------------------------------------------------------------------------------
const W = 480; // simulation width; the buffer is stretched to the viewport by CSS
const H = 270; // simulation height
const REFRACT = 5; // px of texture offset per unit of surface slope
const SHINE = 6; // specular glint strength on steep wave fronts
const DAMP = 0.985; // wave decay per step
const DROP = -420; // pointer-stone energy (negative = depresses the surface)
const PLOP = 1100; // press-stone energy
const AMBIENT = -260; // raindrop energy
const STONE_GAP = 70; // ms between pointer stones
// ---------------------------------------------------------------------------------------------

const pool = document.querySelector('[data-pool]');
const readout = document.querySelector('[data-readout]');
const ctx = pool.getContext('2d');
pool.width = W;
pool.height = H;

let prev = new Float32Array(W * H);
let cur = new Float32Array(W * H);
const out = ctx.createImageData(W, H);
const outPx = out.data;
let tex = null;

const texCanvas = document.createElement('canvas');
texCanvas.width = W;
texCanvas.height = H;
const tctx = texCanvas.getContext('2d');

function drawTexture() {
  const g = tctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d3547');
  g.addColorStop(0.55, '#0a2733');
  g.addColorStop(1, '#051821');
  tctx.fillStyle = g;
  tctx.fillRect(0, 0, W, H);
  const v = tctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.72);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(2, 10, 14, 0.55)');
  tctx.fillStyle = v;
  tctx.fillRect(0, 0, W, H);
  tctx.textAlign = 'center';
  tctx.textBaseline = 'alphabetic';
  tctx.fillStyle = '#d9edf5';
  tctx.font = '800 64px "Mona Sans Var", sans-serif';
  tctx.fillText('STILL', W / 2, H * 0.42);
  tctx.fillText('WATER', W / 2, H * 0.42 + 66);
  tctx.fillStyle = '#9cc4d2';
  tctx.font = 'italic 400 17px "Lora Var", serif';
  tctx.fillText('a study in refraction', W / 2, H * 0.42 + 106);
  tex = tctx.getImageData(0, 0, W, H).data;
}
drawTexture();
document.fonts.ready.then(drawTexture);

function drop(x, y, strength, radius) {
  const r2 = radius * radius;
  const x0 = Math.max(1, Math.floor(x - radius));
  const x1 = Math.min(W - 2, Math.ceil(x + radius));
  const y0 = Math.max(1, Math.floor(y - radius));
  const y1 = Math.min(H - 2, Math.ceil(y + radius));
  for (let i = y0; i <= y1; i++) {
    for (let j = x0; j <= x1; j++) {
      const dx = j - x;
      const dy = i - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < r2) cur[i * W + j] += strength * (1 - d2 / r2);
    }
  }
}

function step() {
  for (let i = 1; i < H - 1; i++) {
    const row = i * W;
    const up = row - W;
    const down = row + W;
    for (let j = 1; j < W - 1; j++) {
      const s = (prev[up + j] + prev[down + j] + prev[row + j - 1] + prev[row + j + 1]) * 0.5 - cur[row + j];
      cur[row + j] = s * DAMP;
    }
  }
  const t = prev;
  prev = cur;
  cur = t;
}

let stones = 0;
let lastT = 0;
let nextRain = 1400;
let lastStone = 0;

function render() {
  for (let i = 1; i < H - 1; i++) {
    const row = i * W;
    const up = row - W;
    const down = row + W;
    for (let j = 1; j < W - 1; j++) {
      const gx = prev[row + j - 1] - prev[row + j + 1];
      const gy = prev[up + j] - prev[down + j];
      let sx = (j + gx * REFRACT) | 0;
      if (sx < 0) sx = 0;
      else if (sx > W - 1) sx = W - 1;
      let sy = (i + gy * REFRACT) | 0;
      if (sy < 0) sy = 0;
      else if (sy > H - 1) sy = H - 1;
      const ti = (sy * W + sx) * 4;
      const lum = (gx + gy) * SHINE * 26;
      const o = (row + j) * 4;
      outPx[o] = Math.max(0, Math.min(255, tex[ti] + lum));
      outPx[o + 1] = Math.max(0, Math.min(255, tex[ti + 1] + lum));
      outPx[o + 2] = Math.max(0, Math.min(255, tex[ti + 2] + lum));
      outPx[o + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

function frame(nowMs) {
  const dt = lastT ? Math.min(120, nowMs - lastT) : 16;
  lastT = nowMs;

  if (nowMs >= nextRain) {
    nextRain = nowMs + 900 + Math.random() * 1400;
    drop(20 + Math.random() * (W - 40), 20 + Math.random() * (H - 40), AMBIENT, 3);
  }

  const steps = Math.max(1, Math.min(4, Math.round(dt / 18)));
  for (let s = 0; s < steps; s++) step();
  render();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const hero = document.querySelector('[data-hero]');
hero.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (now - lastStone < STONE_GAP) return;
  lastStone = now;
  const x = (event.clientX / window.innerWidth) * W;
  const y = (event.clientY / window.innerHeight) * H;
  drop(x, y, DROP, 2.6);
  stones++;
  readout.textContent = `stones ${String(stones).padStart(3, '0')}`;
});
hero.addEventListener('pointerdown', (event) => {
  const x = (event.clientX / window.innerWidth) * W;
  const y = (event.clientY / window.innerHeight) * H;
  drop(x, y, PLOP, 5);
  stones++;
  readout.textContent = `stones ${String(stones).padStart(3, '0')}`;
});

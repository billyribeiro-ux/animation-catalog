/**
 * Displacement-map ripple. A smooth noise texture is the displacement map: every frame each
 * pixel of a half-resolution buffer is re-sampled from the photograph at an offset read from
 * the drifting map, so the whole surface refracts like water. Pointer movements drop stones
 * whose expanding wavefronts add their own radial displacement to the field.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAP_SCALE = 0.011; // noise frequency over the work buffer
const MAP_DRIFT = 0.32; // noise-space speed of the map
const AMP_X = 26; // px of horizontal refraction at half-res
const AMP_Y = 16; // px of vertical refraction
const RING_SPEED = 85; // px/s wavefront speed at half-res
const RING_LIFE = 2.6; // seconds a stone lives
const RING_DECAY = 1.15; // per-second amplitude decay
const STONE_GAP = 48; // px of pointer travel that spawns a stone
const WORK_W = 520; // half-res displacement buffer width
const WORK_H = 260; // half-res displacement buffer height
const IMAGE_URL = '/assets/abstract-07.jpg';
const NOISE_URL = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('.panel');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;
const noiseImg = new Image();
noiseImg.src = NOISE_URL;

const NW = 256;
const NH = 128;
const noise = new Float32Array(NW * NH);
const work = document.createElement('canvas');
work.width = WORK_W;
work.height = WORK_H;
const wctx = work.getContext('2d');
let base = null;
const out = wctx.createImageData(WORK_W, WORK_H);

const RW = Math.ceil(WORK_W / 8) + 2;
const RH = Math.ceil(WORK_H / 8) + 2;
const ringDX = new Float32Array(RW * RH);
const ringDY = new Float32Array(RW * RH);
const rings = [];
let W = 1;
let H = 1;
let lastStone = { x: -999, y: -999, t: 0 };
let nextAmbient = 0.5;
let lastRead = '';

function bakeNoise() {
  const s = document.createElement('canvas');
  s.width = NW;
  s.height = NH;
  const sc = s.getContext('2d');
  sc.drawImage(noiseImg, 0, 0, NW, NH);
  const d = sc.getImageData(0, 0, NW, NH).data;
  for (let i = 0; i < noise.length; i++) noise[i] = d[i * 4] / 255;
}

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

function spawnStone(x, y, t) {
  // x, y arrive in panel px; rings live in work-buffer px.
    rings.push({ x: (x / W) * WORK_W, y: (y / H) * WORK_H, t0: t, a: 24 });
  if (rings.length > 5) rings.shift();
}

panel.addEventListener('pointermove', (e) => {
  const box = panel.getBoundingClientRect();
  const x = e.clientX - box.left;
  const y = e.clientY - box.top;
  const now = performance.now() / 1000;
  const dx = x - lastStone.x;
  const dy = y - lastStone.y;
  if (dx * dx + dy * dy > STONE_GAP * STONE_GAP || now - lastStone.t > 0.4) {
    lastStone = { x, y, t: now };
    spawnStone(x, y, now);
  }
});

function noiseAt(u, v) {
  return noise[(v % NH | 0) * NW + (u % NW | 0)];
}

function render(t) {
  // Ring field on an 8px grid: radial displacement from every live wavefront.
  ringDX.fill(0);
  ringDY.fill(0);
  for (const ring of rings) {
    const age = t - ring.t0;
    if (age < 0 || age > RING_LIFE) continue;
    const front = age * RING_SPEED;
    const amp = ring.a * Math.exp(-age * RING_DECAY);
    const gx = ring.x / 8;
    const gy = ring.y / 8;
    for (let gyi = 0; gyi < RH; gyi++) {
      const ddy = gyi * 8 - ring.y;
      for (let gxi = 0; gxi < RW; gxi++) {
        const ddx = gxi * 8 - ring.x;
        const d = Math.sqrt(ddx * ddx + ddy * ddy) || 0.001;
        const band = d - front;
        const g = Math.exp(-(band * band) / 1250) * amp * Math.exp(-d / 170);
        if (g < 0.02) continue;
        const idx = gyi * RW + gxi;
        ringDX[idx] += (ddx / d) * g;
        ringDY[idx] += (ddy / d) * g;
      }
    }
  }
  while (rings.length && t - rings[0].t0 > RING_LIFE) rings.shift();
  if (t > nextAmbient) {
    nextAmbient = t + 2.4 + Math.random() * 1.2;
    spawnStone(Math.random() * W, Math.random() * H, t);
  }

  // Per-pixel displacement: sample the photo offset by the drifting map plus the ring field.
  const o = out.data;
  let i4 = 0;
  for (let y = 0; y < WORK_H; y++) {
    const v = y * MAP_SCALE + t * MAP_DRIFT * 0.62;
    const rowR = (y >> 3) * RW;
    for (let x = 0; x < WORK_W; x++) {
      const u = x * MAP_SCALE + t * MAP_DRIFT;
      const rf = rowR + (x >> 3);
      let sx = (x + (noiseAt(u, v) - 0.5) * AMP_X + ringDX[rf]) | 0;
      let sy = (y + (noiseAt(u + 13.7, v + 5.3) - 0.5) * AMP_Y + ringDY[rf]) | 0;
      if (sx < 0) sx = 0;
      else if (sx >= WORK_W) sx = WORK_W - 1;
      if (sy < 0) sy = 0;
      else if (sy >= WORK_H) sy = WORK_H - 1;
      const si = (sy * WORK_W + sx) * 4;
      o[i4] = base[si];
      o[i4 + 1] = base[si + 1];
      o[i4 + 2] = base[si + 2];
      o[i4 + 3] = 255;
      i4 += 4;
    }
  }
  wctx.putImageData(out, 0, 0);
  ctx.drawImage(work, 0, 0, W, H);

  const read = 'map drift 26 px/s \u00b7 stones ' + rings.length;
  if (read !== lastRead) {
    lastRead = read;
    readout.textContent = read;
  }
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

Promise.all([img.decode(), noiseImg.decode()]).then(() => {
  bakeNoise();
  const k = Math.max(WORK_W / img.width, WORK_H / img.height);
  wctx.drawImage(img, (WORK_W - img.width * k) / 2, (WORK_H - img.height * k) / 2, img.width * k, img.height * k);
  base = wctx.getImageData(0, 0, WORK_W, WORK_H).data;
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(frame);
});

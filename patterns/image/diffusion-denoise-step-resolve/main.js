/**
 * Diffusion denoise, step by step. The plate starts as pure static: every pixel carries
 * a private reveal order and a noise value, both drawn from a seeded PRNG. Scroll runs
 * the sampler schedule — at step t a pixel whose order has come up snaps to the image
 * (with a soft grainy boundary), while the still-unresolved pixels keep their noise at
 * a decaying amplitude. A step counter, a sigma bar and a seed chip sit beside the
 * frame; clicking re-rolls the seed, rebuilds the noise and re-derives from step 0.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 24;        // sampler steps the scroll maps onto
const SOFT = 0.055;      // width of the grainy boundary around a pixel's reveal order
const RESIDUAL = 26;     // residual noise amplitude left on resolved pixels late in the run
const REPLAY_S = 1.5;    // seconds a re-rolled derivation takes to catch up
const SW = 480;          // process resolution
const SH = 300;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const plate = document.querySelector('[data-plate]');
const rerollBtn = document.querySelector('[data-reroll]');
const seedEl = document.querySelector('[data-seed]');
const stepEl = document.querySelector('[data-step]');
const sigmaEl = document.querySelector('[data-sigma]');
const sigmaVal = document.querySelector('[data-sigmav]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = SW * SH;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth01 = (t) => t * t * (3 - 2 * t);

let imgPix = null;   // target photograph, cover-cropped to the plate
let thr = null;      // per-pixel reveal order, 0..1
let noise = null;    // per-pixel static colour
let fine = null;     // per-pixel residual grain
let seed = 0x3f2a91;
let W = 2;
let H = 2;
let scrollT = 0;
let drawnT = -1;
let replay = { t: 1, active: false };
let lastStepText = '';

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function coverDraw(g, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function buildNoise() {
  const rnd = mulberry32(seed);
  thr = new Float32Array(N);
  noise = new Uint8ClampedArray(N * 3);
  fine = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    thr[i] = rnd();
    noise[i * 3] = rnd() * 255;
    noise[i * 3 + 1] = rnd() * 255;
    noise[i * 3 + 2] = rnd() * 255;
    fine[i] = rnd() * 255;
  }
  const hex = `0x${seed.toString(16).toUpperCase().padStart(6, '0')}`;
  seedEl.textContent = `seed ${hex}`;
}

async function buildImage() {
  const img = new Image();
  img.src = '/assets/depth-color.jpg';
  try {
    await img.decode();
  } catch {
    // whatever decoded is used
  }
  const off = document.createElement('canvas');
  off.width = SW;
  off.height = SH;
  const g = off.getContext('2d');
  if (img.width) {
    coverDraw(g, img, SW, SH);
  } else {
    g.fillStyle = '#2c3542';
    g.fillRect(0, 0, SW, SH);
  }
  imgPix = g.getImageData(0, 0, SW, SH).data;
}

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(2, Math.round(box.width * DPR));
  H = Math.max(2, Math.round(box.height * DPR));
  canvas.width = W;
  canvas.height = H;
}

const out = new ImageData(SW, SH);
const proc = document.createElement('canvas');
proc.width = SW;
proc.height = SH;
const procCtx = proc.getContext('2d');

function draw(t) {
  if (!imgPix || !thr) return;
  const d = out.data;
  const w = SOFT;
  for (let i = 0; i < N; i++) {
    const j = i * 4;
    const a = t >= 0.999 ? 1 : t <= 0 ? 0 : smooth01((t - (thr[i] - w)) / (w * 2));
    const amp = 0.22 + 0.78 * (1 - t);
    const grain = ((fine[i] / 255) - 0.5) * RESIDUAL * (1 - t) * 2 * a;
    d[j] = imgPix[j] * a + noise[i * 3] * amp * (1 - a) + grain;
    d[j + 1] = imgPix[j + 1] * a + noise[i * 3 + 1] * amp * (1 - a) + grain;
    d[j + 2] = imgPix[j + 2] * a + noise[i * 3 + 2] * amp * (1 - a) + grain;
    d[j + 3] = 255;
  }
  procCtx.putImageData(out, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(proc, 0, 0, W, H);

  const step = Math.round(t * STEPS);
  const text = String(step).padStart(2, '0');
  if (text !== lastStepText) {
    lastStepText = text;
    stepEl.textContent = text;
    sigmaEl.style.transform = `scaleX(${(1 - t).toFixed(4)})`;
    sigmaVal.textContent = (9.84 * (1 - t) + 0.03).toFixed(2);
  }
}

function frame(now) {
  if (replay.active) {
    replay.t = Math.min(1, replay.t + Math.min(0.05, (now - (frame.last || now)) / 1000) / REPLAY_S);
    if (replay.t >= 1) replay.active = false;
  }
  frame.last = now;
  const t = replay.active ? replay.t * scrollT : scrollT;
  if (Math.abs(t - drawnT) > 0.0004) {
    drawnT = t;
    draw(t);
  }
  requestAnimationFrame(frame);
}

function progress() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp(window.scrollY / max, 0, 1);
}

window.addEventListener('scroll', () => {
  scrollT = progress();
}, { passive: true });

function reroll() {
  seed = (Math.random() * 0xffffff) | 0;
  buildNoise();
  replay.t = 0;
  replay.active = true;
  drawnT = -1;
}
plate.addEventListener('click', reroll);
rerollBtn.addEventListener('click', reroll);

layout();
buildImage().then(() => {
  buildNoise();
  scrollT = progress();
  drawnT = -1;
  draw(scrollT);
});
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  layout();
  drawnT = -1;
});

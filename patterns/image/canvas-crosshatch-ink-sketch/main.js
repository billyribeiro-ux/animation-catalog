/**
 * Crosshatch ink sketch. The image's luminance grid is compiled once into thousands of short
 * pen strokes in three directional passes (45° mid tones, 135° shade, 15° deep dark). The
 * passes sweep across the sheet in turn, laying strokes into a persistent ink layer; the
 * finished sketch is then re-drawn every frame with a small hand-held wobble, so the page
 * keeps a draughtsman's tremor while it rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-05.jpg';
const CELL = 9; // px tooth of the paper: one stroke per cell per pass
const PASSES = [
  { angle: 45, from: 0.35, to: 2.25, min: 0.2 }, // mid tone sweep
  { angle: 135, from: 2.25, to: 4.1, min: 0.46 }, // counter-diagonal for shade
  { angle: 15, from: 4.1, to: 5.7, min: 0.72 }, // last rake across deep dark
];
const STROKE_ALPHA = 0.85; // ceiling for a single stroke's ink
const STROKE_LEN = 1.75; // stroke length in cells
const WOBBLE_X = 0.8; // px of horizontal hand tremor
const WOBBLE_Y = 0.55; // px of vertical hand tremor
const WOBBLE_HZ = 0.9; // tremor frequency
const PAPER = '#f8f3e7'; // sheet colour under the ink
const INK = 'rgba(44, 37, 29, 1)'; // stroke colour, alpha applied per stroke
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('.mat');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let passes = [];
let paper = null;
let ink = null;
let inkCtx = null;
let sheenSprite = null;
let ready = false;

let seed = 4411;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function build() {
  width = Math.max(2, canvas.clientWidth);
  height = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sample = document.createElement('canvas');
  sample.width = width;
  sample.height = height;
  const sctx = sample.getContext('2d');
  drawCover(sctx, img, width, height);
  const data = sctx.getImageData(0, 0, width, height).data;

  seed = 4411;
  passes = PASSES.map((p) => ({ ...p, strokes: [], ptr: 0 }));
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * CELL;
      const cy = (r + 0.5) * CELL;
      const xi = Math.max(0, Math.min(width - 1, Math.round(cx)));
      const yi = Math.max(0, Math.min(height - 1, Math.round(cy)));
      const k = (yi * width + xi) * 4;
      const lum = (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255;
      const d = 1 - lum;
      const sweep = (cx / width) * 0.8 + rand() * 0.2;
      for (const pass of passes) {
        if (d < pass.min) continue;
        const strength = Math.max(0, Math.min(1, (d - pass.min) / 0.3));
        const theta = ((pass.angle + (rand() - 0.5) * 6) * Math.PI) / 180;
        const len = CELL * STROKE_LEN;
        const ox = (rand() - 0.5) * CELL * 0.9;
        const oy = (rand() - 0.5) * CELL * 0.9;
        const sx = cx + ox - (Math.cos(theta) * len) / 2;
        const sy = cy + oy - (Math.sin(theta) * len) / 2;
        pass.strokes.push({
          tDraw: sweep,
          x1: sx,
          y1: sy,
          x2: sx + Math.cos(theta) * len,
          y2: sy + Math.sin(theta) * len,
          alpha: (0.35 + 0.65 * strength) * STROKE_ALPHA,
          width: 0.9 + rand() * 0.5,
        });
      }
    }
  }
  for (const pass of passes) pass.strokes.sort((a, b) => a.tDraw - b.tDraw);

  // Paper: tone, weave, a faint vignette of handling.
  paper = document.createElement('canvas');
  paper.width = canvas.width;
  paper.height = canvas.height;
  const pctx = paper.getContext('2d');
  pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pctx.fillStyle = PAPER;
  pctx.fillRect(0, 0, width, height);
  pctx.globalAlpha = 0.05;
  pctx.fillStyle = pctx.createPattern(noiseImg, 'repeat');
  pctx.fillRect(0, 0, width, height);
  pctx.globalAlpha = 1;
  const vig = pctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.72);
  vig.addColorStop(0, 'rgba(70, 52, 26, 0)');
  vig.addColorStop(1, 'rgba(70, 52, 26, 0.07)');
  pctx.fillStyle = vig;
  pctx.fillRect(0, 0, width, height);

  // Ink accumulates here; strokes are only ever drawn once.
  ink = document.createElement('canvas');
  ink.width = canvas.width;
  ink.height = canvas.height;
  inkCtx = ink.getContext('2d');
  inkCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  inkCtx.lineCap = 'round';
  inkCtx.strokeStyle = INK;

  // Graphite-tip sheen sprite that follows the sweeps.
  sheenSprite = document.createElement('canvas');
  sheenSprite.width = 120;
  sheenSprite.height = 120;
  const sp = sheenSprite.getContext('2d');
  const sg = sp.createRadialGradient(60, 60, 0, 60, 60, 60);
  sg.addColorStop(0, 'rgba(40, 30, 18, 0.14)');
  sg.addColorStop(1, 'rgba(40, 30, 18, 0)');
  sp.fillStyle = sg;
  sp.fillRect(0, 0, 120, 120);

  ready = true;
}

function render(now) {
  const t = now / 1000;
  let tipX = -1;
  let tipY = 0;
  let tipA = 0;
  for (const pass of passes) {
    const sweep = Math.max(0, Math.min(1, (t - pass.from) / (pass.to - pass.from)));
    const strokes = pass.strokes;
    while (pass.ptr < strokes.length && strokes[pass.ptr].tDraw <= sweep) {
      const s = strokes[pass.ptr++];
      inkCtx.globalAlpha = s.alpha;
      inkCtx.lineWidth = s.width;
      inkCtx.beginPath();
      inkCtx.moveTo(s.x1, s.y1);
      inkCtx.lineTo(s.x2, s.y2);
      inkCtx.stroke();
    }
    if (sweep > 0 && sweep < 1) {
      tipX = sweep * width;
      tipY = height * 0.5 + Math.sin(t * 2.1) * height * 0.2;
      tipA = 1;
    }
  }

  const wobX = Math.sin(t * WOBBLE_HZ * Math.PI * 2) * WOBBLE_X;
  const wobY = Math.cos(t * WOBBLE_HZ * Math.PI * 2 * 0.8) * WOBBLE_Y;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(paper, 0, 0, width, height);
  ctx.drawImage(ink, wobX, wobY, width, height);
  if (tipA > 0) {
    ctx.drawImage(sheenSprite, tipX - 60, tipY - 60, 120, 120);
  }
}

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
const img = new Image();
let imgReady = false;
let noiseReady = false;
let started = false;
function maybeStart() {
  if (started || !imgReady || !noiseReady) return;
  started = true;
  build();
  render(0);
  const loop = (now) => {
    render(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
img.onload = () => {
  imgReady = true;
  maybeStart();
};
noiseImg.onload = () => {
  noiseReady = true;
  maybeStart();
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) build();
  }, 220);
});

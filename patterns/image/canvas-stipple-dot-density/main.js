/**
 * Weighted stipple. The plate's darkness field is compiled once; dots are then drawn by
 * rejection sampling, admitted with probability proportional to darkness^1.55 and sized by
 * the same tone, so ink clusters in the dark regions and thins to almost nothing in the
 * lights. The impressions land in a shuffled order over a few seconds — bare paper
 * condensing into a monochrome print — and a faint grain of paper flecks keeps the plate
 * shimmering afterwards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-02.jpg';
const BUILD = 3.2; // seconds for every impression to land
const BUILD_DELAY = 0.15; // seconds before the first impression
const PULSE_SPEED = 4.6; // rad/s of the settled ink-density breathing (short period so stills differ)
const DOTS_PER_KPX = 110; // dots per thousand canvas pixels (peak density)
const BUILD_EASE = 1.9; // ease-in on admissions — early stops stay near-bare paper so stills differ
const DARK_GAMMA = 1.55; // how strongly darkness gates admission
const R_BASE = 0.55; // smallest dot radius, px
const R_TONE = 1.15; // extra radius granted by full darkness
const R_NOISE = 0.45; // extra random radius
const FLECKS = 150; // paper flecks drawn per frame after the build
const INK = '#181310'; // plate ink
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const countOut = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let dots = [];
let darkIdx = [];
let lightIdx = [];
let ptr = 0;
let total = 0;
let paper = null;
let plate = null;
let plateCtx = null;
let completeAt = 0;

let seed = 70014;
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
  sample.width = 260;
  sample.height = Math.max(2, Math.round((260 * height) / width));
  drawCover(sample.getContext('2d'), img, sample.width, sample.height);
  const data = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height).data;
  const darknessAt = (x, y) => {
    const xi = Math.max(0, Math.min(sample.width - 1, Math.round((x / width) * sample.width)));
    const yi = Math.max(0, Math.min(sample.height - 1, Math.round((y / height) * sample.height)));
    const k = (yi * sample.width + xi) * 4;
    const lum = (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255;
    return 1 - lum;
  };

  seed = 70014;
  const target = Math.round((width * height * DOTS_PER_KPX) / 1000);
  dots = [];
  let guard = 0;
  while (dots.length < target && guard < target * 40) {
    guard++;
    const x = rand() * width;
    const y = rand() * height;
    const d = darknessAt(x, y);
    if (rand() >= Math.pow(d, DARK_GAMMA)) continue;
    dots.push({ x, y, r: R_BASE + R_TONE * d + rand() * R_NOISE, d });
  }
  // Shuffled admission order: the print condenses everywhere at once.
  for (let i = dots.length - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    const tmp = dots[i];
    dots[i] = dots[j];
    dots[j] = tmp;
  }
  darkIdx = [];
  lightIdx = [];
  dots.forEach((d, i) => (d.d > 0.45 ? darkIdx : lightIdx).push(i));
  total = dots.length;
  countOut.textContent = `0 / ${total.toLocaleString('en-US')} impressions`;
  ptr = 0;
  completeAt = 0;

  // Bare paper: newsprint tone, grain, gentle press unevenness.
  paper = document.createElement('canvas');
  paper.width = canvas.width;
  paper.height = canvas.height;
  const pctx = paper.getContext('2d');
  pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pctx.fillStyle = '#f6f0e2';
  pctx.fillRect(0, 0, width, height);
  pctx.globalAlpha = 0.05;
  pctx.fillStyle = pctx.createPattern(noiseImg, 'repeat');
  pctx.fillRect(0, 0, width, height);
  pctx.globalAlpha = 0.04;
  for (let i = 0; i < 9; i++) {
    const bx = rand() * width;
    const by = rand() * height;
    const br = (0.12 + rand() * 0.2) * Math.min(width, height);
    const g = pctx.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, 'rgba(120, 100, 70, 0.5)');
    g.addColorStop(1, 'rgba(120, 100, 70, 0)');
    pctx.fillStyle = g;
    pctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  pctx.globalAlpha = 1;

  // The plate accumulates ink here, once per impression.
  plate = document.createElement('canvas');
  plate.width = canvas.width;
  plate.height = canvas.height;
  plateCtx = plate.getContext('2d');
  plateCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plateCtx.fillStyle = INK;
}

function render(now) {
  const t = now / 1000;
  const buildT = Math.min(1, Math.max(0, (t - BUILD_DELAY) / BUILD));
  const target = Math.round(Math.pow(buildT, BUILD_EASE) * total);
  if (ptr < target) {
    for (; ptr < target; ptr++) {
      const d = dots[ptr];
      plateCtx.beginPath();
      plateCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      plateCtx.fill();
    }
    if (!completeAt && ptr >= total) completeAt = t;
    countOut.textContent = `${ptr.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} impressions`;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(paper, 0, 0, width, height);
  // Once the print is down, the plate's inking breathes: the whole dot field fades toward
  // paper and back so any two stills a beat apart show clearly different densities.
  if (completeAt) {
    ctx.globalAlpha = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * PULSE_SPEED));
  }
  ctx.drawImage(plate, 0, 0, width, height);
  ctx.globalAlpha = 1;

  // Paper flecks twinkling inside the dark clusters — the print breathing.
  if (completeAt) {
    ctx.fillStyle = 'rgba(246, 240, 226, 0.55)';
    for (let i = 0; i < FLECKS; i++) {
      const d = dots[darkIdx[(Math.random() * darkIdx.length) | 0]];
      if (!d) continue;
      ctx.beginPath();
      ctx.arc(d.x + (Math.random() - 0.5) * 2, d.y + (Math.random() - 0.5) * 2, 0.5 + Math.random() * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(24, 19, 16, 0.28)';
    for (let i = 0; i < 60; i++) {
      const d = dots[lightIdx[(Math.random() * lightIdx.length) | 0]];
      if (!d) continue;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 0.4 + Math.random() * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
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
  let startAt = null; // anchor the build clock to the first frame, not the page origin
  const loop = (now) => {
    if (startAt === null) startAt = now;
    render(now - startAt);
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
    if (img.complete && img.naturalWidth) {
      const finished = total > 0 && ptr >= total;
      build();
      if (finished) {
        for (; ptr < total; ptr++) {
          const d = dots[ptr];
          plateCtx.beginPath();
          plateCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          plateCtx.fill();
        }
        countOut.textContent = `${total.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} impressions`;
        completeAt = performance.now() / 1000;
      }
    }
  }, 220);
});

/**
 * CFA demosaic. The photograph opens as its raw RGGB Bayer lattice — every sensel a single
 * green, red or blue site — and scroll drives a bilinear interpolation front out from the
 * centre until true colour fills the plate. The corner badge flips from RAW to RGB when the
 * demosaic completes. Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const MOSAIC_W = 320; // sensels across the lattice
const MOSAIC_H = 200; // sensels down the lattice
const RAW_BOOST_G = 1.3; // raw green sites are shown bright so the lattice reads
const RAW_BOOST_RB = 1.55; // red and blue sites sit sparse on the lattice
const FRONT_FEATHER = 26; // px of soft edge on the interpolation front
const BADGE_COVERAGE = 0.99; // share of the plate demosaiced when the badge flips
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('.copy');
const badgeEl = document.querySelector('[data-badge]');
const demuxEl = document.querySelector('[data-demux]');
const temp = document.createElement('canvas');
const tctx = temp.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let lastP = 0;
let ready = false;

const img = new Image();
img.src = IMAGE_SRC;
let mosaicCanvas = null;
let demuxCanvas = null;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  temp.width = canvas.width;
  temp.height = canvas.height;
  tctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = copyEl.getBoundingClientRect();
  const left = Math.max(W * 0.38, box.right + 24);
  plate = {
    x: left,
    y: H * 0.08,
    w: Math.max(80, W - left - Math.round(W * 0.035)),
    h: H * 0.84,
  };
}

function drawCover(image, rect, c = ctx) {
  const s = Math.max(rect.w / image.width, rect.h / image.height);
  const dw = image.width * s;
  const dh = image.height * s;
  c.drawImage(image, rect.x + (rect.w - dw) / 2, rect.y + (rect.h - dh) / 2, dw, dh);
}

function build() {
  const work = document.createElement('canvas');
  work.width = MOSAIC_W;
  work.height = MOSAIC_H;
  const wc = work.getContext('2d');
  wc.drawImage(img, 0, 0, MOSAIC_W, MOSAIC_H);
  const src = wc.getImageData(0, 0, MOSAIC_W, MOSAIC_H).data;
  const n = MOSAIC_W * MOSAIC_H;
  const kind = new Uint8Array(n); // 0 R, 1 G, 2 B
  const chan = new Float32Array(n); // the value each sensel recorded
  for (let y = 0; y < MOSAIC_H; y++) {
    for (let x = 0; x < MOSAIC_W; x++) {
      const i = y * MOSAIC_W + x;
      const k = i * 4;
      const evenRow = y % 2 === 0;
      kind[i] = evenRow ? (x % 2 === 0 ? 0 : 1) : (x % 2 === 1 ? 2 : 1);
      chan[i] = kind[i] === 0 ? src[k] : kind[i] === 1 ? src[k + 1] : src[k + 2];
    }
  }

  // the raw lattice view: one channel per site, everything else zero
  mosaicCanvas = document.createElement('canvas');
  mosaicCanvas.width = MOSAIC_W;
  mosaicCanvas.height = MOSAIC_H;
  const mctx = mosaicCanvas.getContext('2d');
  const mOut = mctx.createImageData(MOSAIC_W, MOSAIC_H);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    const v = Math.min(255, chan[i] * (kind[i] === 1 ? RAW_BOOST_G : RAW_BOOST_RB));
    mOut.data[k] = kind[i] === 0 ? v : 0;
    mOut.data[k + 1] = kind[i] === 1 ? v : 0;
    mOut.data[k + 2] = kind[i] === 2 ? v : 0;
    mOut.data[k + 3] = 255;
  }
  mctx.putImageData(mOut, 0, 0);

  // bilinear demosaic over the same lattice
  const R = new Float32Array(n);
  const G = new Float32Array(n);
  const B = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (kind[i] === 0) R[i] = chan[i];
    else if (kind[i] === 1) G[i] = chan[i];
    else B[i] = chan[i];
  }
  const at = (x, y) => (x < 0 || x >= MOSAIC_W || y < 0 || y >= MOSAIC_H ? -1 : y * MOSAIC_W + x);
  const mix = (arr, list) => {
    let s = 0;
    let c = 0;
    for (const j of list) {
      if (j >= 0) {
        s += arr[j];
        c++;
      }
    }
    return c ? s / c : 0;
  };
  const ortho = (x, y) => [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
  const diag = (x, y) => [at(x - 1, y - 1), at(x + 1, y - 1), at(x - 1, y + 1), at(x + 1, y + 1)];
  for (let y = 0; y < MOSAIC_H; y++) {
    for (let x = 0; x < MOSAIC_W; x++) {
      const i = y * MOSAIC_W + x;
      const kk = kind[i];
      if (kk !== 1) G[i] = mix(G, ortho(x, y));
      if (kk === 1) {
        if (y % 2 === 0) {
          R[i] = mix(R, [at(x - 1, y), at(x + 1, y)]);
          B[i] = mix(B, [at(x, y - 1), at(x, y + 1)]);
        } else {
          R[i] = mix(R, [at(x, y - 1), at(x, y + 1)]);
          B[i] = mix(B, [at(x - 1, y), at(x + 1, y)]);
        }
      } else if (kk === 0) {
        B[i] = mix(B, diag(x, y));
      } else {
        R[i] = mix(R, diag(x, y));
      }
    }
  }
  demuxCanvas = document.createElement('canvas');
  demuxCanvas.width = MOSAIC_W;
  demuxCanvas.height = MOSAIC_H;
  const dctx = demuxCanvas.getContext('2d');
  const dOut = dctx.createImageData(MOSAIC_W, MOSAIC_H);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    dOut.data[k] = Math.min(255, R[i] * 1.12);
    dOut.data[k + 1] = Math.min(255, G[i] * 1.12);
    dOut.data[k + 2] = Math.min(255, B[i] * 1.12);
    dOut.data[k + 3] = 255;
  }
  dctx.putImageData(dOut, 0, 0);
}

function render(p) {
  lastP = clamp(p, 0, 1);
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(0, 0, W, H);
  if (!ready) {
    demuxEl.textContent = '0%';
    return;
  }

  const cx = plate.x + plate.w / 2;
  const cy = plate.y + plate.h / 2;
  const maxR = Math.hypot(plate.w, plate.h) * 0.56;
  const R = maxR * smooth(lastP);
  const cov = Math.min(1, (Math.PI * R * R) / (plate.w * plate.h));

  ctx.save();
  ctx.beginPath();
  ctx.rect(plate.x, plate.y, plate.w, plate.h);
  ctx.clip();

  ctx.imageSmoothingEnabled = false;
  drawCover(mosaicCanvas, plate);
  ctx.imageSmoothingEnabled = true;

  if (R > 2) {
    tctx.clearRect(0, 0, W, H);
    drawCover(demuxCanvas, plate, tctx);
    const g = tctx.createRadialGradient(cx, cy, Math.max(0, R - FRONT_FEATHER), cx, cy, R);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    tctx.globalCompositeOperation = 'destination-in';
    tctx.fillStyle = g;
    tctx.fillRect(cx - R - 2, cy - R - 2, (R + 2) * 2, (R + 2) * 2);
    tctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(temp, 0, 0, W, H);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(121, 242, 160, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  badgeEl.classList.toggle('demuxed', cov >= BADGE_COVERAGE);
  demuxEl.textContent = `${Math.round(cov * 100)}%`;
}

layout();
render(0);

img.onload = () => {
  build();
  ready = true;
  render(lastP);
};

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  render(lastP);
});

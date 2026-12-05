/**
 * Isotherm contour lines. The image's luminance is read as a pressure field: a low-
 * resolution colour-banded fill sits under marching-squares contour lines that are redrawn
 * every frame while the isotherms breathe slowly around their nominal values, like a
 * living weather map.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/depth-map.jpg';
const GRID_W = 190; // field resolution across the viewport
const LEVELS = 12; // number of contour values
const BREATH = 0.02; // how far a level drifts around its nominal value
const BREATH_SPEED = 0.5; // rad/s of the breathing
const BREATH_STAGGER = 0.6; // phase offset from one level to the next
const PALETTE = ['#20325e', '#2b4d68', '#316b68', '#5d8a52', '#a8963e', '#bd7a33', '#b4451f'];
const INDEX_EVERY = 3; // every Nth line is drawn as a heavier index contour
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let gw = 0;
let gh = 0;
let cellW = 1;
let cellH = 1;
let field = null;
let bandCanvas = null;
let bandCtx = null;
let bandImg = null;
const bandColors = [];

const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
for (let i = 0; i <= LEVELS; i++) {
  const t = (i / LEVELS) * (PALETTE.length - 1);
  const k = Math.min(PALETTE.length - 2, Math.floor(t));
  const f = t - k;
  const a = hexToRgb(PALETTE[k]);
  const b = hexToRgb(PALETTE[k + 1]);
  bandColors.push([0, 1, 2].map((c) => Math.round(a[c] + (b[c] - a[c]) * f)));
}

// Marching squares: corners TL=8 TR=4 BR=2 BL=1; edges 0=top 1=right 2=bottom 3=left.
const CASES = {
  1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 5: [[3, 0], [2, 1]], 6: [[0, 2]],
  7: [[3, 0]], 8: [[3, 0]], 9: [[0, 2]], 10: [[0, 1], [3, 2]], 11: [[0, 1]],
  12: [[3, 1]], 13: [[2, 1]], 14: [[3, 2]],
};

function build() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gw = GRID_W;
  gh = Math.max(10, Math.round((GRID_W * H) / W));
  const off = document.createElement('canvas');
  off.width = gw;
  off.height = gh;
  const oc = off.getContext('2d');
  const s = Math.max(gw / imgEl.width, gh / imgEl.height);
  oc.drawImage(imgEl, (gw - imgEl.width * s) / 2, (gh - imgEl.height * s) / 2, imgEl.width * s, imgEl.height * s);
  const data = oc.getImageData(0, 0, gw, gh).data;
  const raw = new Float32Array(gw * gh);
  for (let p = 0, i = 0; p < raw.length; p++, i += 4) {
    raw[p] = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  }
  field = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < gh && xx >= 0 && xx < gw) {
            sum += raw[yy * gw + xx];
            n++;
          }
        }
      }
      field[y * gw + x] = sum / n;
    }
  }
  bandCanvas = document.createElement('canvas');
  bandCanvas.width = gw;
  bandCanvas.height = gh;
  bandCtx = bandCanvas.getContext('2d');
  bandImg = bandCtx.createImageData(gw, gh);
  cellW = W / gw;
  cellH = H / gh;
}

function paint(t) {
  const levels = [];
  for (let i = 0; i < LEVELS; i++) {
    levels.push((i + 0.7) / (LEVELS + 0.4) + BREATH * Math.sin(t * BREATH_SPEED + i * BREATH_STAGGER));
  }
  const d = bandImg.data;
  for (let p = 0, i = 0; p < field.length; p++, i += 4) {
    const l = field[p];
    let b = 0;
    while (b < LEVELS && levels[b] < l) b++;
    const col = bandColors[b];
    d[i] = col[0];
    d[i + 1] = col[1];
    d[i + 2] = col[2];
    d[i + 3] = 225;
  }
  bandCtx.putImageData(bandImg, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bandCanvas, 0, 0, W, H);

  // faint graticule
  ctx.strokeStyle = 'rgba(223, 232, 238, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 1; k < 6; k++) {
    const x = (W * k) / 6;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let k = 1; k < 4; k++) {
    const y = (H * k) / 4;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  for (let i = 0; i < LEVELS; i++) {
    const index = i % INDEX_EVERY === INDEX_EVERY - 1;
    ctx.beginPath();
    for (let y = 0; y < gh - 1; y++) {
      for (let x = 0; x < gw - 1; x++) {
        const a = field[y * gw + x] - levels[i];
        const b = field[y * gw + x + 1] - levels[i];
        const c2 = field[(y + 1) * gw + x + 1] - levels[i];
        const dd = field[(y + 1) * gw + x] - levels[i];
        const code = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c2 > 0 ? 2 : 0) | (dd > 0 ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const top = [x + a / (a - b), y];
        const right = [x + 1, y + b / (b - c2)];
        const bottom = [x + dd / (dd - c2), y + 1];
        const left = [x, y + a / (a - dd)];
        const pts = [top, right, bottom, left];
        for (const [e1, e2] of CASES[code]) {
          const p1 = pts[e1];
          const p2 = pts[e2];
          ctx.moveTo(p1[0] * cellW, p1[1] * cellH);
          ctx.lineTo(p2[0] * cellW, p2[1] * cellH);
        }
      }
    }
    ctx.globalAlpha = index ? 0.9 : 0.42;
    ctx.lineWidth = index ? 1.5 : 1;
    ctx.strokeStyle = index ? '#eef3f6' : '#d7e2ea';
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  if (field) {
    paint(now / 1000);
    clockEl.textContent = `${new Date().toUTCString().slice(17, 25)} UTC`;
  }
  requestAnimationFrame(frame);
}

const imgEl = new Image();
imgEl.onload = () => {
  build();
  requestAnimationFrame(frame);
};
imgEl.src = IMAGE_URL;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (imgEl.complete) build();
  }, 180);
});

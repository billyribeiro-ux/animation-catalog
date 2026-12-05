/**
 * Liquid-paint flood fill.
 *
 * The linework is rendered once to an offscreen plate and downsampled to a coarse cell grid
 * where each cell is labelled with its enclosed region (boundary cells are ink). A click
 * breadth-first searches the clicked region from the seed, gives every cell a reveal time of
 * BFS-order × spread plus a little noise, and paints cells into a coarse colour buffer as
 * their times pass. The buffer is scaled up with smoothing under the crisp ink plate, so the
 * wet front wobbles organically across the region without ever crossing a boundary line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 3; // px of artwork per fill cell
const SPREAD = 1.9; // seconds for a pour to cross its whole region
const WOBBLE = 0.24; // seconds of timing noise, makes the front organic
const PALETTE = [
  { name: 'indigo', rgb: [69, 84, 156] },
  { name: 'ochre', rgb: [217, 161, 59] },
  { name: 'vermilion', rgb: [201, 79, 46] },
  { name: 'sage', rgb: [125, 154, 106] },
  { name: 'rose', rgb: [199, 106, 138] },
];
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const note = document.querySelector('[data-note]');
const paletteEl = document.querySelector('[data-palette]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1;
let H = 1;
let lw = 1;
let lh = 1;
let inkCanvas = null;
let fillCanvas = null;
let fillCtx = null;
let fillImg = null;
let regionOf = null;
let stamp = null;
let noise = null;
let gen = 0;
let current = 0;
const fills = [];
const ripples = [];
const poured = [];
let dirty = true;

function drawArt() {
  const g = inkCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H); // plate stays transparent outside the ink; paper comes from .art-frame
  g.strokeStyle = '#2b2620';
  g.lineWidth = 3.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const path = (fn) => {
    g.beginPath();
    fn();
    g.stroke();
  };
  // sun
  path(() => g.arc(W * 0.79, H * 0.17, H * 0.105, 0, TAU));
  path(() => g.arc(W * 0.79, H * 0.17, H * 0.058, 0, TAU));
  // clouds as clustered puffs
  const cloud = (cx, cy, s) => {
    path(() => g.arc(cx, cy, s, 0, TAU));
    path(() => g.arc(cx + s * 0.95, cy - s * 0.2, s * 0.72, 0, TAU));
    path(() => g.arc(cx - s * 0.9, cy - s * 0.12, s * 0.62, 0, TAU));
  };
  cloud(W * 0.21, H * 0.15, H * 0.052);
  cloud(W * 0.44, H * 0.1, H * 0.04);
  // birds
  path(() => {
    g.moveTo(W * 0.55, H * 0.16);
    g.quadraticCurveTo(W * 0.57, H * 0.135, W * 0.59, H * 0.16);
    g.quadraticCurveTo(W * 0.61, H * 0.135, W * 0.63, H * 0.16);
  });
  path(() => {
    g.moveTo(W * 0.63, H * 0.22);
    g.quadraticCurveTo(W * 0.645, H * 0.2, W * 0.66, H * 0.22);
    g.quadraticCurveTo(W * 0.675, H * 0.2, W * 0.69, H * 0.22);
  });
  // three stacked hills; each stroke closes to the bottom edge, so bands form between them
  const hill = (y0, segs) => {
    g.beginPath();
    g.moveTo(-6, y0 * H);
    for (const s of segs) g.bezierCurveTo(s[0] * W, s[1] * H, s[2] * W, s[3] * H, s[4] * W, s[5] * H);
    g.lineTo(W + 6, H + 6);
    g.lineTo(-6, H + 6);
    g.closePath();
    g.stroke();
  };
  hill(0.335, [
    [0.12, 0.30, 0.24, 0.365, 0.34, 0.315],
    [0.46, 0.27, 0.60, 0.335, 0.72, 0.295],
    [0.84, 0.27, 0.95, 0.32, 1.06, 0.285],
  ]);
  hill(0.52, [
    [0.10, 0.48, 0.20, 0.55, 0.32, 0.51],
    [0.45, 0.485, 0.58, 0.555, 0.70, 0.505],
    [0.83, 0.475, 0.94, 0.535, 1.06, 0.49],
  ]);
  hill(0.70, [
    [0.10, 0.66, 0.22, 0.73, 0.36, 0.685],
    [0.50, 0.66, 0.66, 0.725, 0.80, 0.675],
    [0.90, 0.66, 0.98, 0.705, 1.06, 0.665],
  ]);
  // tree on the middle hill
  path(() => {
    g.moveTo(W * 0.185, H * 0.53);
    g.lineTo(W * 0.185, H * 0.37);
    g.moveTo(W * 0.207, H * 0.53);
    g.lineTo(W * 0.207, H * 0.38);
  });
  path(() => g.arc(W * 0.196, H * 0.315, H * 0.055, 0, TAU));
  path(() => g.arc(W * 0.16, H * 0.35, H * 0.042, 0, TAU));
  path(() => g.arc(W * 0.233, H * 0.35, H * 0.042, 0, TAU));
  // river winding down the front hill
  path(() => {
    g.moveTo(W * 0.58, H * 0.7);
    g.bezierCurveTo(W * 0.70, H * 0.77, W * 0.5, H * 0.83, W * 0.62, H * 0.9);
    g.bezierCurveTo(W * 0.7, H * 0.945, W * 0.58, H * 0.98, W * 0.66, H * 1.03);
  });
  path(() => {
    g.moveTo(W * 0.68, H * 0.71);
    g.bezierCurveTo(W * 0.80, H * 0.78, W * 0.6, H * 0.85, W * 0.73, H * 0.92);
    g.bezierCurveTo(W * 0.81, H * 0.965, W * 0.69, H * 1.0, W * 0.77, H * 1.05);
  });
  // grass ticks on the front band
  for (let i = 0; i < 9; i++) {
    const x = W * (0.08 + i * 0.105);
    path(() => {
      g.moveTo(x, H * 0.755);
      g.quadraticCurveTo(x + 4, H * 0.73, x + 9, H * 0.75);
    });
  }
}

function labelRegions() {
  const low = document.createElement('canvas');
  low.width = lw;
  low.height = lh;
  const g = low.getContext('2d');
  g.fillStyle = '#fdfbf6';
  g.fillRect(0, 0, lw, lh);
  g.drawImage(inkCanvas, 0, 0, lw, lh);
  const data = g.getImageData(0, 0, lw, lh).data;
  regionOf = new Int32Array(lw * lh).fill(-1);
  const total = lw * lh;
  const queue = new Int32Array(total);
  let region = 0;
  for (let seed = 0; seed < total; seed++) {
    if (regionOf[seed] !== -1) continue;
    const lum = data[seed * 4] * 0.299 + data[seed * 4 + 1] * 0.587 + data[seed * 4 + 2] * 0.114;
    if (lum < 150) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = seed;
    regionOf[seed] = region;
    while (head < tail) {
      const c = queue[head++];
      const x = c % lw;
      const y = (c / lw) | 0;
      if (x > 0 && regionOf[c - 1] === -1) {
        const l2 = data[(c - 1) * 4] * 0.299 + data[(c - 1) * 4 + 1] * 0.587 + data[(c - 1) * 4 + 2] * 0.114;
        if (l2 >= 150) {
          regionOf[c - 1] = region;
          queue[tail++] = c - 1;
        }
      }
      if (x < lw - 1 && regionOf[c + 1] === -1) {
        const l2 = data[(c + 1) * 4] * 0.299 + data[(c + 1) * 4 + 1] * 0.587 + data[(c + 1) * 4 + 2] * 0.114;
        if (l2 >= 150) {
          regionOf[c + 1] = region;
          queue[tail++] = c + 1;
        }
      }
      if (y > 0 && regionOf[c - lw] === -1) {
        const l2 = data[(c - lw) * 4] * 0.299 + data[(c - lw) * 4 + 1] * 0.587 + data[(c - lw) * 4 + 2] * 0.114;
        if (l2 >= 150) {
          regionOf[c - lw] = region;
          queue[tail++] = c - lw;
        }
      }
      if (y < lh - 1 && regionOf[c + lw] === -1) {
        const l2 = data[(c + lw) * 4] * 0.299 + data[(c + lw) * 4 + 1] * 0.587 + data[(c + lw) * 4 + 2] * 0.114;
        if (l2 >= 150) {
          regionOf[c + lw] = region;
          queue[tail++] = c + lw;
        }
      }
    }
    region++;
  }
}

function layout() {
  W = Math.max(1, frame.clientWidth);
  H = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lw = Math.ceil(W / CELL);
  lh = Math.ceil(H / CELL);
  inkCanvas = document.createElement('canvas');
  inkCanvas.width = Math.round(W * DPR);
  inkCanvas.height = Math.round(H * DPR);
  drawArt();
  labelRegions();
  fillCanvas = document.createElement('canvas');
  fillCanvas.width = lw;
  fillCanvas.height = lh;
  fillCtx = fillCanvas.getContext('2d');
  fillImg = fillCtx.createImageData(lw, lh);
  stamp = new Int32Array(lw * lh);
  noise = new Float32Array(lw * lh);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random();
  fills.length = 0;
  ripples.length = 0;
  poured.length = 0;
  dirty = true;
}

function seedCell(cx, cy) {
  if (regionOf[cy * lw + cx] >= 0) return cy * lw + cx;
  for (let rr = 1; rr <= 40; rr++) {
    for (let dy = -rr; dy <= rr; dy++) {
      for (let dx = -rr; dx <= rr; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
        if (regionOf[y * lw + x] >= 0) return y * lw + x;
      }
    }
  }
  return -1;
}

function pour(x, y) {
  const cx = Math.max(0, Math.min(lw - 1, (x / CELL) | 0));
  const cy = Math.max(0, Math.min(lh - 1, (y / CELL) | 0));
  const start = seedCell(cx, cy);
  if (start < 0) return;
  const region = regionOf[start];
  gen++;
  const cells = [];
  const queue = [start];
  stamp[start] = gen;
  for (let qi = 0; qi < queue.length; qi++) {
    const c = queue[qi];
    cells.push(c);
    const px = c % lw;
    const py = (c / lw) | 0;
    if (px > 0 && regionOf[c - 1] === region && stamp[c - 1] !== gen) {
      stamp[c - 1] = gen;
      queue.push(c - 1);
    }
    if (px < lw - 1 && regionOf[c + 1] === region && stamp[c + 1] !== gen) {
      stamp[c + 1] = gen;
      queue.push(c + 1);
    }
    if (py > 0 && regionOf[c - lw] === region && stamp[c - lw] !== gen) {
      stamp[c - lw] = gen;
      queue.push(c - lw);
    }
    if (py < lh - 1 && regionOf[c + lw] === region && stamp[c + lw] !== gen) {
      stamp[c + lw] = gen;
      queue.push(c + lw);
    }
  }
  const total = cells.length;
  const times = new Float32Array(total);
  for (let i = 0; i < total; i++) times[i] = (i / total) * SPREAD + noise[(i * 131) % noise.length] * WOBBLE;
  const pal = PALETTE[current];
  fills.push({ cells, times, base: pal.rgb, idx: 0, start: performance.now() / 1000 });
  ripples.push({ x, y, t0: performance.now() / 1000 });
  poured.push(pal.name);
  const shown = poured.slice(-3).join(', ');
  note.innerHTML = `poured ${poured.length} region${poured.length > 1 ? 's' : ''} — latest <b>${shown}</b>`;
  dirty = true;
}

frame.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  pour(e.clientX - rect.left, e.clientY - rect.top);
});

PALETTE.forEach((pal, i) => {
  const btn = document.createElement('button');
  btn.className = 'swatch' + (i === current ? ' active' : '');
  btn.style.background = `rgb(${pal.rgb.join(',')})`;
  btn.setAttribute('aria-label', pal.name);
  btn.addEventListener('click', () => {
    current = i;
    [...paletteEl.children].forEach((el, j) => el.classList.toggle('active', j === i));
  });
  paletteEl.appendChild(btn);
});

function compose(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fillCanvas, 0, 0, W, H);
  ctx.drawImage(inkCanvas, 0, 0, W, H);
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const q = (t - rp.t0) / 0.7;
    if (q >= 1) {
      ripples.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(43, 38, 32, ${0.35 * (1 - q)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 6 + q * 66, 0, TAU);
    ctx.stroke();
  }
}

let last = performance.now();
function frameLoop(nowMs) {
  const t = nowMs / 1000;
  let painted = false;
  for (let fi = fills.length - 1; fi >= 0; fi--) {
    const fill = fills[fi];
    const elapsed = t - fill.start;
    const data = fillImg.data;
    while (fill.idx < fill.cells.length && fill.times[fill.idx] <= elapsed) {
      const c = fill.cells[fill.idx];
      const jit = 0.9 + noise[(c * 7 + gen) % noise.length] * 0.18;
      const o = c * 4;
      data[o] = Math.min(255, fill.base[0] * jit);
      data[o + 1] = Math.min(255, fill.base[1] * jit);
      data[o + 2] = Math.min(255, fill.base[2] * jit);
      data[o + 3] = 255;
      fill.idx++;
      painted = true;
    }
    if (fill.idx >= fill.cells.length) fills.splice(fi, 1);
  }
  if (painted) {
    fillCtx.putImageData(fillImg, 0, 0);
    dirty = true;
  }
  if (dirty || ripples.length) {
    compose(t);
    dirty = false;
  }
  last = nowMs;
  requestAnimationFrame(frameLoop);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frameLoop);

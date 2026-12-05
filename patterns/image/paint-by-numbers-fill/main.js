/**
 * Paint-by-numbers fill. The photograph is cut into numbered cells by colour clustering
 * (k-means), small fragments are union-merged into their strongest neighbour until a
 * handful of dozen cells remain, and an outline layer is baked from the region borders.
 * Scroll runs one brush pass per cell in reading order: a pale wash inks to its colour
 * behind a wet edge, the numeral dissolves as the brush covers it, and the final
 * stretch crispens the paint into the photograph. A tally counts the painted cells.
 */

// --- Tunables ---------------------------------------------------------------------------------
const K = 36;             // colour clusters the picture is cut into
const ITERATIONS = 8;     // k-means passes
const SAMPLE_STEP = 3;    // stride when sampling pixels for k-means
const REGION_TARGET = 44; // cells the picture is reduced to
const BRUSH_SPAN = 0.105; // share of the scroll one brush pass takes
const PALE_MIX = 0.8;     // how much paper shows in an unpainted cell
const PHOTO_FROM = 0.9;   // scroll fraction where the paint crisps into the photograph
const NUM_MIN = 240;      // cells at least this big get a numeral (process pixels)
const SW = 480;           // process resolution
const SH = 300;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const totalEl = document.querySelector('[data-total]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const smooth01 = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const smooth = (a, b, x) => smooth01((x - a) / (b - a));
const N = SW * SH;

let regionOf = new Int16Array(N);
let rank = new Float32Array(N);
let winA = null;
let winSpan = null;
let colR = null;
let colG = null;
let colB = null;
let paleR = null;
let paleG = null;
let paleB = null;
let centroids = [];
let proc = null;
let procCtx = null;
let procData = null;
let outline = null;
let photo = null;
let photoImg = null;
let W = 2;
let H = 2;
let drawnP = -1;

function coverDraw(g, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function quantize(data) {
  const samples = [];
  for (let i = 0; i < N; i += SAMPLE_STEP) samples.push(i);
  const centers = [];
  for (let c = 0; c < K; c++) {
    const i = samples[Math.floor((c / K) * samples.length)];
    centers.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
  }
  for (let it = 0; it < ITERATIONS; it++) {
    const acc = centers.map(() => [0, 0, 0, 0]);
    for (let s = 0; s < samples.length; s++) {
      const i = samples[s];
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const dr = r - centers[c][0];
        const dg = g - centers[c][1];
        const db = b - centers[c][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      acc[best][0] += r;
      acc[best][1] += g;
      acc[best][2] += b;
      acc[best][3]++;
    }
    for (let c = 0; c < centers.length; c++) {
      if (acc[c][3] > 0) {
        centers[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
      }
    }
  }
  const labels = new Int16Array(N);
  for (let i = 0; i < N; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    let best = 0;
    let bestD = Infinity;
    for (let c = 0; c < centers.length; c++) {
      const dr = r - centers[c][0];
      const dg = g - centers[c][1];
      const db = b - centers[c][2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    labels[i] = best;
  }
  return labels;
}

// Connected same-label runs.
function componentsOf(labels) {
  const comp = new Int16Array(N).fill(-1);
  const sizes = [];
  const stack = new Int32Array(N);
  for (let start = 0; start < N; start++) {
    if (comp[start] !== -1) continue;
    const id = sizes.length;
    let size = 0;
    let top = 0;
    stack[top++] = start;
    comp[start] = id;
    while (top > 0) {
      const i = stack[--top];
      size++;
      const x = i % SW;
      const y = (i / SW) | 0;
      if (x > 0 && comp[i - 1] === -1 && labels[i - 1] === labels[i]) { comp[i - 1] = id; stack[top++] = i - 1; }
      if (x < SW - 1 && comp[i + 1] === -1 && labels[i + 1] === labels[i]) { comp[i + 1] = id; stack[top++] = i + 1; }
      if (y > 0 && comp[i - SW] === -1 && labels[i - SW] === labels[i]) { comp[i - SW] = id; stack[top++] = i - SW; }
      if (y < SH - 1 && comp[i + SW] === -1 && labels[i + SW] === labels[i]) { comp[i + SW] = id; stack[top++] = i + SW; }
    }
    sizes.push(size);
  }
  return { comp, sizes };
}

// Union small fragments into their strongest neighbouring cell until the picture is a
// handful of dozen regions. Comp ids double as labels afterwards — only equality counts.
function reduceRegions(labels, target) {
  const rootOf = [];
  const find = (x) => {
    while (rootOf[x] !== x) {
      rootOf[x] = rootOf[rootOf[x]];
      x = rootOf[x];
    }
    return x;
  };
  let alive = 0;
  for (let round = 0; round < 7; round++) {
    const { comp, sizes } = componentsOf(labels);
    rootOf.length = 0;
    for (let i = 0; i < sizes.length; i++) rootOf.push(i);
    alive = sizes.length;
    if (alive <= target) break;
    // Adjacency between components (right and down pairs cover every border).
    const adj = new Map();
    const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
    for (let i = 0; i < N; i++) {
      if (i % SW < SW - 1 && comp[i + 1] !== comp[i]) {
        const k = key(comp[i], comp[i + 1]);
        adj.set(k, (adj.get(k) || 0) + 1);
      }
      if (i + SW < N && comp[i + SW] !== comp[i]) {
        const k = key(comp[i], comp[i + SW]);
        adj.set(k, (adj.get(k) || 0) + 1);
      }
    }
    const sizeAt = new Map();
    for (let id = 0; id < sizes.length; id++) {
      const r = find(id);
      sizeAt.set(r, (sizeAt.get(r) || 0) + sizes[id]);
    }
    const avg = N / alive;
    const threshold = Math.max(140, Math.round(avg * (0.32 + 0.5 * round)));
    const order = [...sizes.keys()].sort((a, b) => sizes[a] - sizes[b]);
    for (const id of order) {
      if (alive <= target) break;
      const root = find(id);
      if (sizeAt.get(root) >= threshold) continue;
      // Strongest neighbouring root.
      let bestRoot = -1;
      let bestVotes = 0;
      for (const [k, votes] of adj) {
        const a = Math.floor(k / 65536);
        const b = k % 65536;
        const ra = find(a);
        const rb = find(b);
        if (ra === root && rb !== root && votes > bestVotes) { bestVotes = votes; bestRoot = rb; }
        else if (rb === root && ra !== root && votes > bestVotes) { bestVotes = votes; bestRoot = ra; }
      }
      if (bestRoot === -1) continue;
      rootOf[root] = bestRoot;
      sizeAt.set(bestRoot, (sizeAt.get(bestRoot) || 0) + sizeAt.get(root));
      sizeAt.delete(root);
      alive--;
    }
    for (let i = 0; i < N; i++) labels[i] = find(comp[i]);
  }
  return labels;
}

function buildRegions(finalLabels, data) {
  const { comp, sizes } = componentsOf(finalLabels);
  const stats = sizes.map(() => ({ r: 0, g: 0, b: 0, sx: 0, sy: 0, n: 0 }));
  for (let i = 0; i < N; i++) {
    const s = stats[comp[i]];
    s.r += data[i * 4];
    s.g += data[i * 4 + 1];
    s.b += data[i * 4 + 2];
    s.sx += i % SW;
    s.sy += (i / SW) | 0;
    s.n++;
  }
  const raw = stats.map((s, id) => ({
    n: sizes[id],
    r: s.r / s.n,
    g: s.g / s.n,
    b: s.b / s.n,
    cx: s.sx / s.n,
    cy: s.sy / s.n,
    id,
  }));
  // Reading order: top to bottom, left to right — like a painter works the board.
  raw.sort((a, b) => a.cy * 2.2 + a.cx * 0.4 - (b.cy * 2.2 + b.cx * 0.4));
  const orderOf = new Int16Array(raw.length);
  raw.forEach((reg, i) => {
    orderOf[reg.id] = i;
  });
  regions = raw;
  regionOf = new Int16Array(N);
  rank = new Float32Array(N);
  const counters = new Int32Array(raw.length);
  const jitter = new Float32Array(N);
  let s = 21;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < N; i++) jitter[i] = rnd();
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      regionOf[i] = orderOf[comp[i]];
      counters[orderOf[comp[i]]]++;
      rank[i] = (counters[orderOf[comp[i]]] + jitter[i] * 2) / (raw[orderOf[comp[i]]].n + 2);
    }
  }
  const n = raw.length;
  winA = new Float32Array(n);
  winSpan = new Float32Array(n);
  colR = new Float32Array(n);
  colG = new Float32Array(n);
  colB = new Float32Array(n);
  paleR = new Float32Array(n);
  paleG = new Float32Array(n);
  paleB = new Float32Array(n);
  centroids = [];
  const paper = [246, 240, 227];
  for (let i = 0; i < n; i++) {
    const reg = raw[i];
    winA[i] = n > 1 ? (i / (n - 1)) * (1 - BRUSH_SPAN) : 0;
    winSpan[i] = BRUSH_SPAN;
    colR[i] = reg.r;
    colG[i] = reg.g;
    colB[i] = reg.b;
    paleR[i] = reg.r + (paper[0] - reg.r) * PALE_MIX;
    paleG[i] = reg.g + (paper[1] - reg.g) * PALE_MIX;
    paleB[i] = reg.b + (paper[2] - reg.b) * PALE_MIX;
    if (reg.n >= NUM_MIN) centroids.push({ x: reg.cx, y: reg.cy, n: i });
  }
  totalEl.textContent = String(n).padStart(2, '0');
}

let regions = [];

function bakeOutline(finalLabels) {
  outline = document.createElement('canvas');
  outline.width = SW;
  outline.height = SH;
  const g = outline.getContext('2d');
  const img = g.createImageData(SW, SH);
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      const edge =
        (x > 0 && finalLabels[i - 1] !== finalLabels[i]) ||
        (y > 0 && finalLabels[i - SW] !== finalLabels[i]);
      const j = i * 4;
      if (edge) {
        img.data[j] = 52;
        img.data[j + 1] = 42;
        img.data[j + 2] = 30;
        img.data[j + 3] = 200;
      } else {
        img.data[j + 3] = 0;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(2, Math.round(box.width * DPR));
  H = Math.max(2, Math.round(box.height * DPR));
  canvas.width = W;
  canvas.height = H;
  photo = null;
}

async function build() {
  const img = new Image();
  img.src = '/assets/depth-color.jpg';
  try {
    await img.decode();
  } catch {
    // fall through with whatever decoded
  }
  if (img.width) photoImg = img;
  proc = document.createElement('canvas');
  proc.width = SW;
  proc.height = SH;
  procCtx = proc.getContext('2d');
  if (img.width) coverDraw(procCtx, img, SW, SH);
  const base = procCtx.getImageData(0, 0, SW, SH);
  const labels = quantize(base.data);
  const finalLabels = reduceRegions(labels, REGION_TARGET);
  buildRegions(finalLabels, base.data);
  bakeOutline(finalLabels);
  procData = procCtx.createImageData(SW, SH);
  drawnP = -1;
}

function draw(p) {
  if (!procData) return;
  const data = procData.data;
  const n = winA.length;
  let done = 0;
  for (let rid = 0; rid < n; rid++) {
    if (p >= winA[rid] + winSpan[rid]) done++;
  }
  for (let i = 0; i < N; i++) {
    const rid = regionOf[i];
    let lp = (p - winA[rid]) / winSpan[rid];
    lp = lp < 0 ? 0 : lp > 1 ? 1 : lp;
    let r = paleR[rid];
    let g = paleG[rid];
    let b = paleB[rid];
    if (lp > 0) {
      const t = lp >= 0.85 ? 1 : lp <= 0.1 ? 0 : smooth01((lp - 0.1) / 0.75);
      r += (colR[rid] - r) * t;
      g += (colG[rid] - g) * t;
      b += (colB[rid] - b) * t;
      if (lp < 1) {
        const d = lp - rank[i];
        if (d < 0.05) {
          const wet = (1 - (d < 0 ? 0 : d) / 0.05) * 0.3;
          r -= r * wet;
          g -= g * wet;
          b -= b * wet;
        }
      }
    }
    const j = i * 4;
    data[j] = r;
    data[j + 1] = g;
    data[j + 2] = b;
    data[j + 3] = 255;
  }
  procCtx.putImageData(procData, 0, 0);

  const photoT = smooth(PHOTO_FROM, 0.995, p);
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(proc, 0, 0, W, H);

  ctx.globalAlpha = 1 - smooth(0.88, 0.97, p);
  if (ctx.globalAlpha > 0.01) ctx.drawImage(outline, 0, 0, W, H);
  ctx.globalAlpha = 1;

  if (photoT < 0.995) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const scale = W / SW;
    ctx.font = `600 ${Math.max(9, Math.round(11 * scale))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    for (const c of centroids) {
      let lp = (p - winA[c.n]) / winSpan[c.n];
      lp = lp < 0 ? 0 : lp > 1 ? 1 : lp;
      if (lp >= 0.98) continue;
      const x = c.x * scale;
      const y = c.y * scale;
      ctx.globalAlpha = (1 - lp) * (1 - photoT);
      ctx.lineWidth = Math.max(2, 3 * scale * 0.6);
      ctx.strokeStyle = 'rgba(246, 240, 227, 0.85)';
      ctx.strokeText(String(c.n + 1), x, y);
      ctx.fillStyle = 'rgba(56, 44, 28, 0.9)';
      ctx.fillText(String(c.n + 1), x, y);
    }
    ctx.globalAlpha = 1;
  }

  if (!photo && photoImg) {
    photo = document.createElement('canvas');
    photo.width = W;
    photo.height = H;
    coverDraw(photo.getContext('2d'), photoImg, W, H);
  }
  if (photoT > 0.001 && photo) {
    ctx.globalAlpha = photoT;
    ctx.drawImage(photo, 0, 0);
    ctx.globalAlpha = 1;
  }

  countEl.textContent = String(done).padStart(2, '0');
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
}

function progress() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / max));
}

function frame() {
  const p = progress();
  if (Math.abs(p - drawnP) > 0.0006) {
    drawnP = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

layout();
build().then(() => {
  layout();
  drawnP = -1;
});
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  layout();
  drawnP = -1;
});

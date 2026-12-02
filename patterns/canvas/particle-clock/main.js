/**
 * A clock drawn by particles. The readout has eight cells (six digits and two colons) and each
 * owns a pool of particles; a digit is a grid of points sampled from its glyph. When a digit
 * changes, every new point claims the nearest point it replaces, so that particle flies the
 * short way, while particles nobody claims scatter and fade until they are needed again. At
 * rest the particles shimmer, and the colons close and open once a second.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 4.6; // px: pitch of the point grid inside a glyph at 1280×720
const DOT = 0.42; // particle radius as a share of GAP
const FLIGHT = 0.62; // seconds a particle takes to reach its new point
const STAGGER = 0.22; // seconds between the first and the last departure
const ARC = 34; // px: sideways bow of a particle's path
const SHIMMER = 0.9; // px: how far a resting particle wanders
const BREATH = 0.42; // how far the colons close up on each tick; 0 keeps them still
const TINTS = ['#f4f1ea', '#ff7a59']; // hours and minutes, then seconds
const WEIGHT = 800; // font weight of the digits
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

await document.fonts.load(`${WEIGHT} 100px 'Mona Sans Var'`);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;
const ease = (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);
const pad = (value) => String(value).padStart(2, '0');
const reading = new Int32Array(8); // digit shown by each cell after the latest tick

const mask = document.createElement('canvas');
const mctx = mask.getContext('2d', { willReadFrequently: true });

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let baseline = 0;
let pitch = GAP;
let TOTAL = 0;
let cells = [];
// Particle state, one array per property.
let px;
let py;
let sx;
let sy;
let hx;
let hy;
let cellX;
let localX;
let localY;
let anchor;
let arc;
let phase;
let dot;
let fade;
let driftX;
let driftY;
let t0;
let tone;
let spare;
let colon;

/** Grid points inside one glyph, centred on the cell and measured from the baseline. */
function sample(text, fontPx, advance) {
  const w = Math.ceil(advance) + Math.ceil(pitch);
  const h = Math.ceil(fontPx * 1.3);
  mask.width = w;
  mask.height = h;
  mctx.font = `${WEIGHT} ${fontPx}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  mctx.textAlign = 'center';
  mctx.textBaseline = 'alphabetic';
  mctx.fillStyle = '#fff';
  mctx.fillText(text, w / 2, fontPx);
  const data = mctx.getImageData(0, 0, w, h).data;
  const out = [];
  for (let y = pitch / 2; y < h; y += pitch) {
    const row = Math.floor(y) * w;
    for (let x = pitch / 2; x < w; x += pitch) {
      if (data[(row + Math.floor(x)) * 4 + 3] > 120) out.push(x - w / 2, y - fontPx);
    }
  }
  return Float32Array.from(out);
}

function build() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  if (w === W && h === H && TOTAL) return;
  W = w;
  H = h;
  unit = Math.max(0.5, Math.min(H / 720, W / 1280));
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  pitch = GAP * unit;

  const face = (size) => `${WEIGHT} ${size}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  mctx.font = face(100);
  let wide = 0;
  for (const glyph of '0123456789') wide = Math.max(wide, mctx.measureText(glyph).width);
  const slim = mctx.measureText(':').width;
  // Size the digits so the whole readout fits the width; every cell is as wide as the widest digit.
  const fontPx = Math.min(((W * 0.86) / (wide * 6.36 + slim * 2.6)) * 100, H * 0.52);
  mctx.font = face(fontPx);
  const cap = mctx.measureText('0').actualBoundingBoxAscent || fontPx * 0.72;
  const cellW = (wide * fontPx * 1.06) / 100;
  const colonW = (slim * fontPx * 1.3) / 100;
  baseline = H * 0.47 + cap / 2;

  const glyphs = [];
  let most = 0;
  for (let d = 0; d < 10; d++) {
    const points = sample(String(d), fontPx, (wide * fontPx) / 100);
    glyphs.push(points);
    most = Math.max(most, points.length / 2);
  }
  const dots = sample(':', fontPx, (slim * fontPx) / 100);

  const now = new Date();
  const text = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  cells = [];
  let left = (W - (cellW * 6 + colonW * 2)) / 2;
  let base = 0;
  for (let c = 0; c < 8; c++) {
    const isColon = text[c] === ':';
    const width = isColon ? colonW : cellW;
    const max = isColon ? dots.length / 2 : most;
    cells.push({
      cx: left + width / 2,
      isColon,
      digit: isColon ? -1 : +text[c],
      points: isColon ? dots : glyphs[+text[c]],
      glyphs,
      owner: new Int32Array(max), // particle that owns each current point
      next: new Int32Array(max),
      taken: new Uint8Array(max),
      queue: new Int32Array(max),
      spares: new Int32Array(max),
      spareCount: 0,
      base,
      max,
      top: 0,
      bottom: 0,
    });
    left += width;
    base += max;
  }
  TOTAL = base;
  px = new Float32Array(TOTAL);
  py = new Float32Array(TOTAL);
  sx = new Float32Array(TOTAL);
  sy = new Float32Array(TOTAL);
  hx = new Float32Array(TOTAL);
  hy = new Float32Array(TOTAL);
  cellX = new Float32Array(TOTAL);
  localX = new Float32Array(TOTAL);
  localY = new Float32Array(TOTAL);
  anchor = new Float32Array(TOTAL);
  arc = new Float32Array(TOTAL);
  phase = new Float32Array(TOTAL);
  dot = new Float32Array(TOTAL);
  fade = new Float32Array(TOTAL);
  driftX = new Float32Array(TOTAL);
  driftY = new Float32Array(TOTAL);
  t0 = new Float32Array(TOTAL);
  tone = new Uint8Array(TOTAL);
  spare = new Uint8Array(TOTAL);
  colon = new Uint8Array(TOTAL);

  for (let c = 0; c < 8; c++) {
    const cell = cells[c];
    const count = cell.points.length / 2;
    let high = 0;
    let highN = 0;
    let low = 0;
    let lowN = 0;
    for (let i = 0; i < count; i++) {
      const y = cell.points[i * 2 + 1];
      if (y < 0) {
        high += y;
        highN++;
      } else {
        low += y;
        lowN++;
      }
    }
    cell.top = highN ? high / highN : 0;
    cell.bottom = lowN ? low / lowN : 0;
    for (let i = 0; i < cell.max; i++) {
      const p = cell.base + i;
      phase[p] = Math.random() * TAU;
      dot[p] = pitch * DOT * (0.8 + Math.random() * 0.4);
      colon[p] = cell.isColon ? 1 : 0;
      cellX[p] = cell.cx;
      tone[p] = c >= 6 ? 1 : 0;
      arc[p] = driftX[p] = driftY[p] = 0;
      t0[p] = -10;
      if (i < count) {
        cell.owner[i] = p;
        spare[p] = 0;
        fade[p] = 1;
        localX[p] = cell.points[i * 2];
        localY[p] = cell.points[i * 2 + 1];
        anchor[p] = localY[p] < 0 ? cell.top : cell.bottom;
        hx[p] = px[p] = sx[p] = cell.cx + localX[p];
        hy[p] = py[p] = sy[p] = baseline + localY[p];
      } else {
        cell.spares[cell.spareCount++] = p;
        spare[p] = 1;
        fade[p] = 0;
        localX[p] = localY[p] = anchor[p] = 0;
        hx[p] = px[p] = sx[p] = cell.cx;
        hy[p] = py[p] = sy[p] = baseline;
      }
    }
  }
  document.querySelector('[data-dots]').textContent = TOTAL.toLocaleString('en-US');
  lastStamp = Math.floor(Date.now() / 1000);
}

/** A particle takes a new point: it leaves from where it is and bows sideways on the way. */
function settle(p, x, y, time) {
  spare[p] = 0;
  fade[p] = 1;
  sx[p] = px[p];
  sy[p] = py[p];
  hx[p] = x;
  hy[p] = y;
  t0[p] = time + Math.random() * STAGGER;
  arc[p] = (Math.random() - 0.5) * 2 * ARC * unit;
}

function retarget(cell, points, time) {
  const prev = cell.points;
  const m = prev.length / 2;
  const n = points.length / 2;
  const owner = cell.owner;
  const claim = cell.next;
  const { taken, queue, spares } = cell;
  taken.fill(0);
  let waiting = 0;
  for (let i = 0; i < n; i++) {
    const tx = points[i * 2];
    const ty = points[i * 2 + 1];
    let best = -1;
    let bestD = Infinity;
    for (let j = 0; j < m; j++) {
      if (taken[j]) continue;
      const dx = prev[j * 2] - tx;
      const dy = prev[j * 2 + 1] - ty;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    if (best === -1) {
      queue[waiting++] = i; // no point left to replace: a spare particle will be called in
      continue;
    }
    taken[best] = 1;
    claim[i] = owner[best];
    settle(owner[best], cell.cx + tx, baseline + ty, time);
  }
  for (let j = 0; j < m; j++) {
    if (taken[j]) continue;
    const p = owner[j];
    spare[p] = 1;
    driftX[p] = (Math.random() - 0.5) * 90 * unit;
    driftY[p] = (Math.random() - 0.5) * 90 * unit;
    spares[cell.spareCount++] = p;
  }
  for (let q = 0; q < waiting; q++) {
    const i = queue[q];
    const p = spares[--cell.spareCount];
    claim[i] = p;
    settle(p, cell.cx + points[i * 2], baseline + points[i * 2 + 1], time);
  }
  cell.points = points;
  cell.owner = claim;
  cell.next = owner;
}

function tick(time) {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  reading[0] = (hours / 10) | 0;
  reading[1] = hours % 10;
  reading[2] = -1; // the colons never change
  reading[3] = (minutes / 10) | 0;
  reading[4] = minutes % 10;
  reading[5] = -1;
  reading[6] = (seconds / 10) | 0;
  reading[7] = seconds % 10;
  for (let c = 0; c < 8; c++) {
    const cell = cells[c];
    if (cell.isColon || reading[c] === cell.digit) continue;
    cell.digit = reading[c];
    retarget(cell, cell.glyphs[reading[c]], time);
  }
}

let last = performance.now();
let lastStamp = -1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const stamp = Date.now();
  const second = Math.floor(stamp / 1000);
  if (second !== lastStamp) {
    lastStamp = second;
    tick(time);
  }
  const breath = 1 - BREATH * 0.5 * (1 - Math.cos(((stamp % 1000) / 1000) * TAU));
  const sway = SHIMMER * unit;

  for (let p = 0; p < TOTAL; p++) {
    if (spare[p]) {
      fade[p] = Math.max(0, fade[p] - dt * 2.4);
      px[p] += driftX[p] * dt;
      py[p] += driftY[p] * dt;
      continue;
    }
    const q = (time - t0[p]) / FLIGHT;
    if (q < 1) {
      const e = ease(Math.max(0, q));
      const dx = hx[p] - sx[p];
      const dy = hy[p] - sy[p];
      const len = Math.sqrt(dx * dx + dy * dy) + 0.01;
      const bow = Math.sin(Math.PI * e) * arc[p];
      px[p] = sx[p] + dx * e - (dy / len) * bow;
      py[p] = sy[p] + dy * e + (dx / len) * bow;
    } else if (colon[p]) {
      px[p] = cellX[p] + localX[p] * breath;
      py[p] = baseline + anchor[p] + (localY[p] - anchor[p]) * breath;
    } else {
      px[p] = hx[p] + Math.sin(time * 1.9 + phase[p]) * sway;
      py[p] = hy[p] + Math.cos(time * 2.3 + phase[p] * 1.7) * sway;
    }
  }

  // Six passes: two tints by three brightnesses (at rest, scattering, nearly gone).
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (let bucket = 0; bucket < 6; bucket++) {
    const tint = bucket % 2;
    const level = (bucket / 2) | 0;
    ctx.globalAlpha = level === 0 ? 1 : level === 1 ? 0.5 : 0.22;
    ctx.fillStyle = TINTS[tint];
    ctx.beginPath();
    for (let p = 0; p < TOTAL; p++) {
      if (tone[p] !== tint) continue;
      const resting = !spare[p];
      const lit = fade[p];
      if (level === 0 ? !resting : resting || lit <= 0 || (lit >= 0.5) !== (level === 1)) continue;
      const r = dot[p];
      ctx.moveTo(px[p] + r, py[p]);
      ctx.arc(px[p], py[p], r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

build();
new ResizeObserver(build).observe(hero);

{
  const now = new Date();
  document.querySelector('[data-date]').textContent = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(now);
  const offset = -now.getTimezoneOffset();
  document.querySelector('[data-zone]').textContent = `UTC${offset < 0 ? '−' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}
requestAnimationFrame(frame);

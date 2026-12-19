/**
 * Pixel spreadsheet. The photograph is sampled into spreadsheet cells that print their own
 * hex code and R, G, B figures in mono type, with column letters and row numbers aligned to
 * the live grid. Scroll zooms the sheet out — 16px cells shrink to single-pixel resolution
 * until the figures dissolve into the photograph — then dives into a second region under
 * the formula bar, where an average over a selected range settles the read.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/abstract-02.jpg';
const TRACK_VH = 520; // page height in viewport heights
const CELL_START = 16; // photo pixels per cell at scroll 0
const CELL_MID = 8; // photo pixels per cell when the whole photograph first fits
const CELL_END = 1; // photo pixels per cell at the deepest zoom-out
const WINDOW_START = 384; // photo pixels across the viewport at scroll 0
const ZOOM_OUT_END = 0.4; // scroll progress when the whole photograph is on screen
const DISSOLVE_END = 0.62; // scroll progress when the figures have merged into the photo
const REGION2 = { cx: 1150, cy: 300, windowW: 512, cell: 16 }; // the second region
const LIVE_MIN = 15.5; // smallest on-screen cell (px) still drawn as live text
const LIVE_MAX_COUNT = 3400; // live text cells drawn per frame, at most
// ---------------------------------------------------------------------------------------------

const PHOTO_W = 1600;
const PHOTO_H = 1000;
const FORMULA_H = 46;
const STRIP_H = 18;
const STATUS_H = 28;
const GUTTER_W = 36;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const hex2 = (v) => v.toString(16).toUpperCase().padStart(2, '0');
const hexOf = (r, g, b) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
const colName = (n) => {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = (n - 1 - m) / 26;
  }
  return s;
};

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nameEl = document.querySelector('[data-name]');
const formulaEl = document.querySelector('[data-formula]');
const resultEl = document.querySelector('[data-result]');
const cellsEl = document.querySelector('[data-cells]');
const zoomEl = document.querySelector('[data-zoom]');
const track = document.querySelector('[data-track]');

track.style.height = `${TRACK_VH}vh`;

let W = 320;
let H = 240;
const view = { x: GUTTER_W, y: FORMULA_H + STRIP_H, w: 100, h: 100 };

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.w = Math.max(8, W - GUTTER_W);
  view.h = Math.max(8, H - FORMULA_H - STRIP_H - STATUS_H);
}
layout();
window.addEventListener('resize', () => {
  layout();
  if (levels) buildTextureStart();
});

// --- Image sampling ---------------------------------------------------------------------------
const img = new Image();
img.src = PHOTO_URL;
let levels = null;
const tex = document.createElement('canvas');
const texCtx = tex.getContext('2d');
let texReady = false;
let texRow = 0;
let texRows = 0;
let texScale = 1;
let texY0 = 0;

function buildLevels() {
  const off = document.createElement('canvas');
  off.width = PHOTO_W;
  off.height = PHOTO_H;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
  const data = octx.getImageData(0, 0, PHOTO_W, PHOTO_H).data;
  const mk = (step) => {
    const cols = Math.ceil(PHOTO_W / step);
    const rows = Math.ceil(PHOTO_H / step);
    const grid = new Float32Array(cols * rows * 3);
    const cnt = new Float32Array(cols * rows);
    for (let y = 0; y < PHOTO_H; y++) {
      const gy = Math.min(rows - 1, (y / step) | 0);
      for (let x = 0; x < PHOTO_W; x++) {
        const i = (y * PHOTO_W + x) * 4;
        const gi = (gy * cols + Math.min(cols - 1, (x / step) | 0)) * 3;
        grid[gi] += data[i];
        grid[gi + 1] += data[i + 1];
        grid[gi + 2] += data[i + 2];
        cnt[gi / 3]++;
      }
    }
    for (let i = 0; i < cnt.length; i++) {
      const c = cnt[i] || 1;
      grid[i * 3] /= c;
      grid[i * 3 + 1] /= c;
      grid[i * 3 + 2] /= c;
    }
    return { cols, rows, step, grid };
  };
  levels = { 8: mk(8), 16: mk(16) };
}

function sampleAt(step, px, py) {
  const g = levels[step];
  const gx = clamp(Math.floor(px / g.step), 0, g.cols - 1);
  const gy = clamp(Math.floor(py / g.step), 0, g.rows - 1);
  const i = (gy * g.cols + gx) * 3;
  return [g.grid[i], g.grid[i + 1], g.grid[i + 2]];
}

// The merged sheet: every 8px cell of the whole photograph printed as a two-digit hex
// figure, built a few rows at a time so the first frame never waits for it.
function buildTextureStart() {
  texScale = view.w / PHOTO_W;
  tex.width = Math.max(8, Math.round(view.w));
  tex.height = Math.max(8, Math.round(view.h));
  texCtx.clearRect(0, 0, tex.width, tex.height);
  texY0 = 500 - view.h / texScale / 2;
  texRows = Math.ceil(view.h / texScale / 8);
  texRow = 0;
  texReady = false;
}

function buildTextureChunk() {
  if (texReady || !levels) return;
  const token = Math.max(3, 8 * texScale * 0.95);
  texCtx.font = `500 ${token.toFixed(1)}px ${MONO}`;
  texCtx.textAlign = 'center';
  texCtx.textBaseline = 'middle';
  const cols = Math.ceil(PHOTO_W / 8);
  const end = Math.min(texRows, texRow + 6);
  for (let j = texRow; j < end; j++) {
    for (let i = 0; i < cols; i++) {
      const r = sampleAt(8, i * 8 + 4, texY0 + j * 8 + 4);
      const lum = Math.round((r[0] + r[1] + r[2]) / 3);
      texCtx.fillStyle = `rgb(${r[0] | 0},${r[1] | 0},${r[2] | 0})`;
      texCtx.fillText(hex2(lum), (i * 8 + 4) * texScale, (j * 8 + 4) * texScale);
    }
  }
  texRow = end;
  if (texRow >= texRows) texReady = true;
}

// --- Scroll state -----------------------------------------------------------------------------
function stateAt(p) {
  let windowW, S, cx, cy;
  if (p <= ZOOM_OUT_END) {
    const u = smooth(p / ZOOM_OUT_END);
    windowW = WINDOW_START * Math.pow(PHOTO_W / WINDOW_START, u);
    S = CELL_START * Math.pow(CELL_MID / CELL_START, u);
    cx = lerp(950, 800, u);
    cy = lerp(560, 500, u);
  } else if (p <= DISSOLVE_END) {
    const u = smooth((p - ZOOM_OUT_END) / (DISSOLVE_END - ZOOM_OUT_END));
    windowW = PHOTO_W;
    S = CELL_MID * Math.pow(CELL_END / CELL_MID, u);
    cx = 800;
    cy = 500;
  } else {
    const u = smooth((p - DISSOLVE_END) / (1 - DISSOLVE_END));
    windowW = PHOTO_W * Math.pow(REGION2.windowW / PHOTO_W, u);
    S = CELL_END * Math.pow(REGION2.cell / CELL_END, u);
    cx = lerp(800, REGION2.cx, u);
    cy = lerp(500, REGION2.cy, u);
  }
  const scale = view.w / windowW;
  const halfW = view.w / (2 * scale);
  const halfH = view.h / (2 * scale);
  cx = clamp(cx, halfW, PHOTO_W - halfW);
  cy = clamp(cy, halfH, PHOTO_H - halfH);
  return { S, cx, cy, scale, halfW, halfH, cell: scale * S };
}

// --- Drawing ----------------------------------------------------------------------------------
function drawCells(st, alpha) {
  const { scale, halfW, halfH, S, cell } = st;
  const sx = st.cx - halfW;
  const sy = st.cy - halfH;
  const c0 = Math.floor(sx / S);
  const c1 = Math.ceil((sx + halfW * 2) / S);
  const r0 = Math.floor(sy / S);
  const r1 = Math.ceil((sy + halfH * 2) / S);
  if ((c1 - c0) * (r1 - r0) > LIVE_MAX_COUNT) return;
  const level = S >= 12 ? 16 : 8;
  const twoLine = cell >= 40;

  ctx.globalAlpha = alpha;
  for (let r = r0; r < r1; r++) {
    const vy = view.y + (r * S - sy) * scale;
    for (let c = c0; c < c1; c++) {
      const vx = view.x + (c * S - sx) * scale;
      const s = sampleAt(level, (c + 0.5) * S, (r + 0.5) * S);
      ctx.fillStyle = `rgb(${s[0] | 0},${s[1] | 0},${s[2] | 0})`;
      ctx.fillRect(vx - 0.3, vy - 0.3, cell + 0.6, cell + 0.6);
    }
  }
  if (cell >= 24) {
    ctx.strokeStyle = 'rgba(24, 20, 14, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = c0; c <= c1; c++) {
      const vx = Math.round(view.x + (c * S - sx) * scale) + 0.5;
      ctx.moveTo(vx, view.y);
      ctx.lineTo(vx, view.y + view.h);
    }
    for (let r = r0; r <= r1; r++) {
      const vy = Math.round(view.y + (r * S - sy) * scale) + 0.5;
      ctx.moveTo(view.x, vy);
      ctx.lineTo(view.x + view.w, vy);
    }
    ctx.stroke();
  }
  if (cell >= 16) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const f1 = twoLine ? cell * 0.215 : cell * 0.2;
    ctx.font = `500 ${f1.toFixed(1)}px ${MONO}`;
    for (let r = r0; r < r1; r++) {
      const cy0 = view.y + ((r + 0.5) * S - sy) * scale;
      for (let c = c0; c < c1; c++) {
        const cx0 = view.x + ((c + 0.5) * S - sx) * scale;
        const s = sampleAt(level, (c + 0.5) * S, (r + 0.5) * S);
        const rr = Math.round(s[0]);
        const gg = Math.round(s[1]);
        const bb = Math.round(s[2]);
        const lum = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
        ctx.fillStyle = lum > 145 ? 'rgba(22, 18, 12, 0.9)' : 'rgba(249, 245, 237, 0.92)';
        ctx.fillText(hexOf(rr, gg, bb), cx0, cy0 - (twoLine ? cell * 0.17 : 0));
        if (twoLine) {
          ctx.font = `500 ${(cell * 0.14).toFixed(1)}px ${MONO}`;
          ctx.fillText(
            `${rr} ${String(gg).padStart(3, '0')} ${String(bb).padStart(3, '0')}`,
            cx0,
            cy0 + cell * 0.22
          );
          ctx.font = `500 ${f1.toFixed(1)}px ${MONO}`;
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

function selection(st) {
  const cc = clamp(Math.floor(st.cx / 16), 2, PHOTO_W / 16 - 4);
  const rr = clamp(Math.floor(st.cy / 16), 2, PHOTO_H / 16 - 3);
  const cA = cc - 2;
  const cB = cc + 3;
  const rA = rr - 2;
  const rB = rr + 2;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (let r = rA; r <= rB; r++) {
    for (let c = cA; c <= cB; c++) {
      const s = sampleAt(16, (c + 0.5) * 16, (r + 0.5) * 16);
      sr += s[0];
      sg += s[1];
      sb += s[2];
    }
  }
  const n = 30;
  return {
    cA,
    cB,
    rA,
    rB,
    name: `${colName(cA + 1)}${rA + 1}:${colName(cB + 1)}${rB + 1}`,
    avgHex: hexOf(Math.round(sr / n), Math.round(sg / n), Math.round(sb / n)),
  };
}

function drawSelection(st, p) {
  if (p <= 0.78 || st.cell < 22 || !levels) return;
  const sel = selection(st);
  const { scale, halfW, halfH } = st;
  const sx = st.cx - halfW;
  const sy = st.cy - halfH;
  const x0 = view.x + (sel.cA * 16 - sx) * scale;
  const y0 = view.y + (sel.rA * 16 - sy) * scale;
  const w = (sel.cB - sel.cA + 1) * 16 * scale;
  const h = (sel.rB - sel.rA + 1) * 16 * scale;
  ctx.fillStyle = 'rgba(184, 69, 26, 0.1)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(x0, y0, w, h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#b8451a';
  [[x0, y0], [x0 + w - 6, y0], [x0, y0 + h - 6], [x0 + w - 6, y0 + h - 6]].forEach(([hx, hy]) =>
    ctx.fillRect(hx, hy, 6, 6)
  );
}

function drawStrips(st) {
  const { scale, halfW, halfH, S, cell } = st;
  const sx = st.cx - halfW;
  const sy = st.cy - halfH;
  ctx.fillStyle = 'rgba(247, 244, 238, 0.94)';
  ctx.fillRect(0, FORMULA_H, W, STRIP_H);
  ctx.fillRect(0, FORMULA_H, GUTTER_W, H - FORMULA_H - STATUS_H);
  ctx.strokeStyle = 'rgba(23, 21, 15, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, FORMULA_H + STRIP_H - 0.5);
  ctx.lineTo(W, FORMULA_H + STRIP_H - 0.5);
  ctx.moveTo(GUTTER_W - 0.5, FORMULA_H);
  ctx.lineTo(GUTTER_W - 0.5, H - STATUS_H);
  ctx.stroke();
  if (cell >= 22) {
    ctx.font = `500 9.5px ${MONO}`;
    ctx.fillStyle = 'rgba(23, 21, 15, 0.62)';
    const c0 = Math.floor(sx / S);
    const c1 = Math.ceil((sx + halfW * 2) / S);
    const r0 = Math.floor(sy / S);
    const r1 = Math.ceil((sy + halfH * 2) / S);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let c = c0; c < c1; c++) {
      const x = view.x + ((c + 0.5) * S - sx) * scale;
      if (x > GUTTER_W + 8 && x < W - 8) ctx.fillText(colName(c + 1), x, FORMULA_H + STRIP_H / 2);
    }
    ctx.textAlign = 'right';
    for (let r = r0; r < r1; r++) {
      const y = view.y + ((r + 0.5) * S - sy) * scale;
      if (y > FORMULA_H + STRIP_H + 8 && y < H - STATUS_H - 8) {
        ctx.fillText(String(r + 1), GUTTER_W - 7, y);
      }
    }
  }
}

function setText(el, str) {
  if (el.textContent !== str) el.textContent = str;
}

function updateChrome(st, p) {
  if (!levels) return;
  const zone = p < 0.31 ? 0 : p < 0.78 ? 1 : 2;
  if (zone === 0) {
    const c = Math.floor((st.cx - st.halfW) / 16);
    const r = Math.floor((st.cy - st.halfH) / 16);
    const cn = `${colName(c + 1)}${r + 1}`;
    setText(nameEl, cn);
    setText(formulaEl, `=CELL("hex", ${cn})`);
    const s = sampleAt(16, (c + 0.5) * 16, (r + 0.5) * 16);
    setText(resultEl, hexOf(Math.round(s[0]), Math.round(s[1]), Math.round(s[2])));
  } else if (zone === 1) {
    setText(nameEl, `A1:${colName(Math.ceil(PHOTO_W / 8))}${Math.ceil(PHOTO_H / 8)}`);
    setText(formulaEl, `=TEXTIFY(A1:${colName(Math.ceil(PHOTO_W / 8))}${Math.ceil(PHOTO_H / 8)}, "hex")`);
    setText(resultEl, '25,000 CELLS');
  } else {
    const sel = selection(st);
    setText(nameEl, sel.name);
    setText(formulaEl, `=AVG(${sel.name})`);
    setText(resultEl, sel.avgHex);
  }
  const cellTxt = `CELL ${st.S >= 10 ? Math.round(st.S) : st.S.toFixed(1)} PX · ${Math.ceil(
    PHOTO_W / st.S
  )}×${Math.ceil(PHOTO_H / st.S)} GRID`;
  setText(cellsEl, cellTxt);
  setText(zoomEl, `ZOOM ${Math.round(st.scale * 100)}%`);
}

function draw(p) {
  const st = stateAt(p);
  ctx.fillStyle = '#efe9dd';
  ctx.fillRect(0, 0, W, H);
  if (!levels) return;

  const { scale, halfW, halfH, cell } = st;
  const sx = st.cx - halfW;
  const sy = st.cy - halfH;

  // The photograph, cover-fitted to the sheet.
  const ta01 = clamp((cell - 1.2) / 8, 0, 1);
  ctx.globalAlpha = 1 - 0.65 * ta01;
  ctx.drawImage(img, sx, sy, halfW * 2, halfH * 2, view.x, view.y, view.w, view.h);
  ctx.globalAlpha = 1;

  const liveA = smooth((cell - LIVE_MIN) / 3.5);
  const texA = (0.42 + 0.58 * ta01) * (1 - liveA);

  // The merged sheet of hex figures, anchored to photo coordinates.
  if (texReady && texA > 0.01) {
    const destX = view.x + (0 - sx) * scale;
    const destY = view.y + (texY0 - sy) * scale;
    ctx.globalAlpha = texA;
    ctx.drawImage(tex, destX, destY, PHOTO_W * scale, (view.h / texScale) * scale);
    ctx.globalAlpha = 1;
  }

  if (liveA > 0.01) drawCells(st, liveA);
  drawSelection(st, p);
  drawStrips(st);
  updateChrome(st, p);
}

// --- Loop -------------------------------------------------------------------------------------
function progress() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp((window.scrollY || window.pageYOffset || 0) / max, 0, 1);
}

let started = false;
function start() {
  if (started) return;
  started = true;
  buildLevels();
  buildTextureStart();
}
if (img.complete && img.naturalWidth) start();
else {
  img.onload = start;
  img.onerror = start;
}

function frame() {
  buildTextureChunk();
  draw(progress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

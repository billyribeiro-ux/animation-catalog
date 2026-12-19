/**
 * E-ink capsule redraw flash. Pressing NEXT PAGE plays the electrophoretic refresh of a
 * reader screen: a full grey flash holds, then a field of black and white microcapsules
 * releases from the bottom of the sheet and dithers into the incoming layout, and the
 * capsule overlay finally snaps away to reveal the crisp new article underneath. The
 * capsule field is a pure canvas grid; its target luminance is sampled once from the
 * incoming view (headline glyphs, image plate, text blocks) so the drift resolves into
 * the page that is actually arriving.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PASS_MS = 1950; // total redraw duration
const FLASH_HOLD = 560; // ms the full grey flash holds before capsules release
const FLASH_FADE = 380; // ms the grey wash takes to drain away
const WIPE = 620; // ms of release stagger from the bottom of the sheet to the top
const RESOLVE_MS = 340; // ms one capsule takes to settle into its new tone
const SWAP_MS = 360; // ms into the pass when the DOM view changes underneath
const SNAP_MS = 1560; // ms when the capsule overlay starts snapping away
const CELL = 8; // px per microcapsule cell
const FLASH_GREY = 0.64; // capsule luminance while the grey flash holds
// ---------------------------------------------------------------------------------------------

const screenEl = document.querySelector('[data-screen]');
const cv = document.querySelector('[data-overlay]');
const ctx = cv.getContext('2d');
const sheets = [...document.querySelectorAll('[data-sheet]')];
const pageEl = document.querySelector('[data-page]');
const nextBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');

const IMGS = ['/assets/abstract-05.jpg', '/assets/abstract-07.jpg'].map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let maps = null;

const pass = { t: 0 };
let busy = false;
let swapped = false;
let target = 1;
let current = 0;

const fract = (x) => x - Math.floor(x);
const hash = (x, y, s) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const palette = [];
function grey(v) {
  const i = Math.max(0, Math.min(32, Math.round(v * 32)));
  if (!palette[i]) {
    const g = Math.round(14 + 228 * (i / 32));
    palette[i] = `rgb(${g},${g - 3},${g - 9})`;
  }
  return palette[i];
}

function layout() {
  W = Math.max(320, screenEl.clientWidth);
  H = Math.max(240, screenEl.clientHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
}

// Measure the ink zones of a sheet (it may be display:none) relative to the screen.
function measureRects(sheet) {
  const base = screenEl.getBoundingClientRect();
  const prevDisplay = sheet.style.display;
  sheet.style.display = 'flex';
  sheet.style.visibility = 'hidden';
  const grab = (sel) =>
    [...sheet.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    });
  const zones = { blocks: grab('[data-ink-block]'), texts: grab('[data-ink-text]'), plates: grab('[data-plate]') };
  sheet.style.display = prevDisplay;
  sheet.style.visibility = '';
  return zones;
}

function wrapFill(tctx, text, x, y, maxW, lh) {
  const words = String(text).split(/\s+/).filter(Boolean);
  let line = '';
  let yy = y;
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (tctx.measureText(test).width > maxW && line) {
      tctx.fillText(line, x, yy);
      line = wd;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) tctx.fillText(line, x, yy);
}

function buildMap(i) {
  const gw = Math.max(8, Math.round(W / CELL));
  const gh = Math.max(6, Math.round(H / CELL));
  const n = gw * gh;
  const map = { gw, gh, lum: new Float32Array(n), h1: new Float32Array(n), h2: new Float32Array(n), h3: new Float32Array(n) };
  for (let iy = 0; iy < gh; iy++) {
    for (let ix = 0; ix < gw; ix++) {
      const k = iy * gw + ix;
      map.h1[k] = hash(ix, iy, 1);
      map.h2[k] = hash(ix, iy, 2);
      map.h3[k] = hash(ix, iy, 3);
    }
  }

  const off = document.createElement('canvas');
  off.width = gw;
  off.height = gh;
  const octx = off.getContext('2d');
  octx.fillStyle = '#f0eee6';
  octx.fillRect(0, 0, gw, gh);

  const zones = measureRects(sheets[i]);
  const cell = (v) => v / CELL;

  // Text blocks resolve as soft dark masses.
  for (const z of zones.blocks) {
    octx.fillStyle = 'rgba(70, 66, 56, 0.82)';
    octx.fillRect(cell(z.x), cell(z.y), Math.max(1, cell(z.w)), Math.max(1, cell(z.h)));
  }

  // Headlines, kickers, bylines and folios resolve as real letterforms, downsampled.
  for (const z of zones.texts) {
    const tw = Math.max(4, Math.round(z.w));
    const th = Math.max(4, Math.round(z.h * 1.35));
    const tc = document.createElement('canvas');
    tc.width = tw;
    tc.height = th;
    const tctx = tc.getContext('2d');
    const cs = getComputedStyle(z.el);
    tctx.fillStyle = '#1a1916';
    tctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    wrapFill(tctx, z.el.textContent, 0, parseFloat(cs.fontSize), tw, parseFloat(cs.fontSize) * 1.12);
    octx.drawImage(tc, cell(z.x), cell(z.y), Math.max(1, cell(z.w)), Math.max(1, cell(z.h * 1.35)));
  }

  // The image plate resolves as a dithered photograph.
  const img = IMGS[i];
  if (img.complete && img.naturalWidth) {
    for (const z of zones.plates) {
      const dx = cell(z.x);
      const dy = cell(z.y);
      const dw = Math.max(1, cell(z.w));
      const dh = Math.max(1, cell(z.h));
      const s = Math.max(dw / img.naturalWidth, dh / img.naturalHeight);
      const sw = dw / s;
      const sh = dh / s;
      octx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, dx, dy, dw, dh);
    }
  }

  const data = octx.getImageData(0, 0, gw, gh).data;
  for (let k = 0; k < n; k++) {
    const r = data[k * 4];
    const g = data[k * 4 + 1];
    const b = data[k * 4 + 2];
    let v = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    v += (map.h2[k] - 0.5) * 0.05;
    map.lum[k] = clamp01(v);
  }
  return map;
}

function render(ms) {
  if (!maps) return;
  const map = maps[target];
  const alpha = ms <= SNAP_MS ? 1 : Math.max(0, 1 - (ms - SNAP_MS) / (PASS_MS - 60 - SNAP_MS));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (alpha <= 0) return;

  // The full grey flash.
  const fa = ms < FLASH_HOLD ? 1 : Math.max(0, 1 - (ms - FLASH_HOLD) / FLASH_FADE);
  if (fa > 0) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#a8a69c';
    ctx.fillRect(0, 0, W, H);
  }

  // Microcapsules release bottom-up and dither into the incoming pattern.
  ctx.globalAlpha = alpha;
  const start0 = FLASH_HOLD - 140;
  const size = CELL + 0.6;
  let idx = 0;
  for (let iy = 0; iy < map.gh; iy++) {
    const delay = (1 - (iy + 0.5) / map.gh) * WIPE;
    const y = iy * CELL;
    for (let ix = 0; ix < map.gw; ix++, idx++) {
      const start = start0 + delay + map.h1[idx] * 130;
      const k = clamp01((ms - start) / RESOLVE_MS);
      const kk = k * k * (3 - 2 * k);
      const v = FLASH_GREY + (map.lum[idx] - FLASH_GREY) * kk;
      const j = (1 - kk) * CELL * 1.1;
      ctx.fillStyle = grey(v);
      ctx.fillRect(ix * CELL + (map.h2[idx] - 0.5) * j, y + (map.h3[idx] - 0.5) * j, size, size);
    }
  }

  ctx.fillStyle = 'rgba(45, 44, 40, 0.9)';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('REFRESH — PARTIAL', W - 18, 30);
  ctx.textAlign = 'left';
}

function activate(i) {
  current = i;
  sheets.forEach((s, k) => s.classList.toggle('active', k === i));
  pageEl.textContent = String(i + 1).padStart(2, '0');
}

const tl = gsap.timeline({
  paused: true,
  onComplete() {
    cv.style.visibility = 'hidden';
    busy = false;
  },
});
tl.to(pass, {
  t: PASS_MS,
  duration: PASS_MS / 1000,
  ease: 'none',
  onUpdate() {
    render(pass.t);
    if (!swapped && pass.t >= SWAP_MS) {
      swapped = true;
      activate(target);
    }
  },
});

function show(i) {
  if (busy || i === current || !maps) return;
  busy = true;
  target = i;
  swapped = false;
  cv.style.visibility = 'visible';
  tl.restart();
}

nextBtn.addEventListener('click', () => show(1));
backBtn.addEventListener('click', () => show(0));

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    layout();
    if (!busy && maps) maps = [buildMap(0), buildMap(1)];
  }, 160);
});

layout();

Promise.all([
  document.fonts.ready,
  ...IMGS.map((img) => (img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; img.onerror = res; }))),
]).then(() => {
  maps = [buildMap(0), buildMap(1)];
});

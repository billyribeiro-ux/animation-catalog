/**
 * Matrix rain decode on a 2D canvas.
 *
 * The frame is a grid of glyph-sized cells. On click the glyph rain ramps up over the dimmed
 * current photograph, then a resolve line sweeps down the frame: rows above the line are drawn
 * from the incoming photograph, rows below stay under the rain, and a bright glyph band marks
 * the decode edge. The rain thins and dies once the last row resolves.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  '/assets/abstract-04.jpg',
  '/assets/abstract-08.jpg',
  '/assets/abstract-06.jpg',
];
const GLYPHS = '0123456789ABCDEFXYZ<>/*+-=|$#%&@!?;:^~'.split('');
const TRAIL = 11; // glyphs of falling trail behind each column head
const FALL_MIN = 7; // rows per second, slowest column
const FALL_MAX = 15; // rows per second, fastest column
const RAIN_IN = 0.55; // seconds for the rain to ramp up
const DECODE_START = 0.45; // seconds after click when the resolve line starts
const DECODE_TIME = 1.35; // seconds for the resolve line to cross the frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAL = Array.from({ length: 12 }, (_, i) => `rgba(74, 222, 128, ${(((i + 1) / 12) * 0.85).toFixed(3)})`);

let W = 1;
let H = 1;
let cell = 24;
let cols = 1;
let rows = 1;
let columns = [];
let offs = new Array(PLATES.length).fill(null);
let cur = 0;
let nxt = 1;
let dirty = true;
const state = { density: 0, decode: -1, animating: false };

const images = PLATES.map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});

const hash = (c, r, tick) =>
  Math.abs((c * 73856093) ^ (r * 19349663) ^ (tick * 83492791)) % GLYPHS.length;

function buildOff(img) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(W * DPR));
  off.height = Math.max(1, Math.round(H * DPR));
  const c = off.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return off;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.max(1, Math.round(W * DPR));
  canvas.height = Math.max(1, Math.round(H * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cell = Math.max(16, Math.min(30, Math.round(Math.min(W, H) / 28)));
  cols = Math.ceil(W / cell);
  rows = Math.ceil(H / cell) + TRAIL;
  columns = Array.from({ length: cols }, () => ({
    head: Math.random() * -rows,
    speed: FALL_MIN + Math.random() * (FALL_MAX - FALL_MIN),
  }));
  images.forEach((img, i) => {
    if (img.complete && img.naturalWidth) offs[i] = buildOff(img);
  });
  dirty = true;
}

function render(t, dtMs) {
  const dt = Math.min(0.05, dtMs / 1000);
  ctx.fillStyle = '#020504';
  ctx.fillRect(0, 0, W, H);
  const decY = state.decode < 0 ? -1e4 : state.decode * (H + cell * 2) - cell;
  const offA = offs[cur];
  const offB = offs[nxt];
  const glyphFont = `${Math.round(cell * 0.82)}px ${MONO}`;

  // Row pass: decoded rows above the line, rain-dimmed rows below, glyphs at the edge.
  ctx.font = glyphFont;
  ctx.textAlign = 'center';
  for (let y = 0; y < H; y += cell) {
    const mid = y + cell / 2;
    const band = Math.abs(mid - decY) <= cell * 1.35;
    if (mid < decY - cell && offB) {
      ctx.drawImage(offB, 0, y * DPR, W * DPR, cell * DPR, 0, y, W, cell);
    } else {
      if (offA) ctx.drawImage(offA, 0, y * DPR, W * DPR, cell * DPR, 0, y, W, cell);
      ctx.fillStyle = 'rgba(2, 10, 6, 0.78)';
      ctx.fillRect(0, y, W, cell);
    }
    if (band && state.decode >= 0) {
      const gr = Math.floor(y / cell);
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = c % 9 === 0 ? '#eafff0' : 'rgba(94, 255, 148, 0.9)';
        ctx.fillText(GLYPHS[hash(c, gr, Math.floor(t * 6))], c * cell + cell / 2, y + cell * 0.78);
      }
    }
  }

  // Resolve line glow.
  if (state.decode >= 0 && decY > 0 && decY < H) {
    const grad = ctx.createLinearGradient(0, decY - cell, 0, decY + cell);
    grad.addColorStop(0, 'rgba(94, 255, 148, 0)');
    grad.addColorStop(0.5, 'rgba(94, 255, 148, 0.26)');
    grad.addColorStop(1, 'rgba(94, 255, 148, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, decY - cell, W, cell * 2);
  }

  // The rain.
  const active = Math.floor(cols * (0.3 + 0.7 * state.density));
  if (state.density > 0.01 && active > 0) {
    for (let c = 0; c < active; c++) {
      const col = columns[c];
      col.head += col.speed * dt;
      if (col.head - TRAIL > rows) {
        col.head = Math.random() * -6;
        col.speed = FALL_MIN + Math.random() * (FALL_MAX - FALL_MIN);
      }
      const headRow = Math.floor(col.head);
      const tick = Math.floor(t * 4);
      for (let k = 0; k < TRAIL; k++) {
        const r = headRow - k;
        if (r < 0 || r >= rows) continue;
        if (k === 0) ctx.fillStyle = '#eafff0';
        else {
          const a = Math.pow(1 - k / TRAIL, 1.5) * state.density * 0.85;
          ctx.fillStyle = PAL[Math.max(0, Math.min(11, Math.round(a * 12) - 1))];
        }
        ctx.fillText(GLYPHS[hash(c, r, tick)], c * cell + cell / 2, r * cell + cell * 0.78);
      }
    }
  }
}

function advance() {
  if (state.animating) return;
  nxt = (cur + 1) % PLATES.length;
  state.decode = 0;
  state.animating = true;
  const tl = gsap.timeline({
    onComplete() {
      cur = nxt;
      state.animating = false;
      dirty = true;
      readout.textContent = 'decode complete — click to re-run';
    },
  });
  tl.to(state, { density: 1, duration: RAIN_IN, ease: 'power2.out' }, 0)
    .fromTo(
      state,
      { decode: 0 },
      {
        decode: 1,
        duration: DECODE_TIME,
        ease: 'power1.inOut',
        immediateRender: false,
        onUpdate() {
          readout.textContent = `decoding ${String(Math.round(state.decode * 100)).padStart(3, '0')}%`;
        },
      },
      DECODE_START
    )
    .to(state, { density: 0.16, duration: 0.6, ease: 'power1.inOut' }, DECODE_START + DECODE_TIME - 0.15)
    .to(state, { density: 0, duration: 0.35 }, '>');
}

const ready = Promise.all(
  images.map(
    (img) =>
      new Promise((resolve) => {
        if (img.complete && img.naturalWidth) resolve();
        else {
          img.onload = resolve;
          img.onerror = resolve;
        }
      })
  )
);
ready.then(() => {
  images.forEach((img, i) => {
    if (img.naturalWidth) offs[i] = buildOff(img);
  });
  dirty = true;
});

gsap.ticker.add((t, dtMs) => {
  if (state.animating) render(t, dtMs);
  else if (dirty) {
    render(t, 0);
    dirty = false;
  }
});

stage.addEventListener('click', advance);
window.addEventListener('resize', layout);
layout();

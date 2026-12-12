/**
 * Dye transfer, pass by pass. A press drum carries three swollen dye matrices across
 * blank paper one after another; each pass lays one ink separation (cyan, magenta,
 * yellow) behind the drum with multiply blending, so full chroma only appears where
 * the passes cross. The print is a pure function of the clock, so it loops and seeks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 10.0; // seconds for the whole cycle, reset fade included
const PASSES = [
  // one dye pass each: ink, roll direction, start and end in seconds
  { name: 'CYAN', from: 'left', start: 1.4, end: 2.2, rgb: [0, 159, 213] },
  { name: 'MAGENTA', from: 'right', start: 3.0, end: 3.8, rgb: [214, 28, 118] },
  { name: 'YELLOW', from: 'left', start: 5.2, end: 6.0, rgb: [255, 200, 0] },
];
const HOLD_END = 9.6; // the finished print holds until this second, then fades back
const INK_GAMMA = 0.8; // gamma on each separation; below 1 lifts pale inks
const WET_BAND = 30; // px of wet dye gradient riding the drum's front
const PHOTO = '/assets/depth-color.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const passEl = document.querySelector('[data-pass]');
const pctEl = document.querySelector('[data-pct]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const pad3 = (v) => String(Math.max(0, Math.round(v))).padStart(3, '0');

let W = 1;
let H = 1;
let sheet = { x: 0, y: 0, w: 0, h: 0 };
let drumW = 76;
let paperTex = null;
let layers = {}; // ink name -> canvas holding its white-to-ink separation
let photo = null;

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sheet = { x: W * 0.2656, y: H * 0.2917, w: W * 0.6094, h: H * 0.625 };
  drumW = Math.max(56, W * 0.0594);
  buildPaper();
  if (photo) buildInks();
}

function buildPaper() {
  const w = Math.max(2, Math.round(sheet.w));
  const h = Math.max(2, Math.round(sheet.h));
  paperTex = document.createElement('canvas');
  paperTex.width = w;
  paperTex.height = h;
  const p = paperTex.getContext('2d');
  p.fillStyle = '#fcf8ee';
  p.fillRect(0, 0, w, h);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1400; i++) {
    p.fillStyle = rnd() > 0.5 ? 'rgba(120, 100, 70, 0.05)' : 'rgba(90, 80, 60, 0.04)';
    p.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 1.4);
  }
}

function buildInks() {
  const w = Math.max(2, Math.round(sheet.w));
  const h = Math.max(2, Math.round(sheet.h));
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sc = src.getContext('2d');
  const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
  const dw = photo.naturalWidth * scale;
  const dh = photo.naturalHeight * scale;
  sc.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);
  const data = sc.getImageData(0, 0, w, h).data;
  layers = {};
  for (const pass of PASSES) {
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const lc = layer.getContext('2d');
    const out = lc.createImageData(w, h);
    const o = out.data;
    for (let i = 0; i < data.length; i += 4) {
      for (let k = 0; k < 3; k++) {
        let ink = 1 - data[i + k] / 255;
        ink = Math.min(1, Math.pow(ink, INK_GAMMA) * 1.08);
        o[i + k] = 255 - ink * (255 - pass.rgb[k]);
      }
      o[i + 3] = 255;
    }
    lc.putImageData(out, 0, 0);
    layers[pass.name] = layer;
  }
}

const front = (pass, t) => smooth((t - pass.start) / (pass.end - pass.start));

function drumX(t) {
  if (t < PASSES[0].start) return sheet.x;
  for (const p of PASSES) {
    if (t <= p.end) {
      const f = front(p, t);
      return p.from === 'left' ? lerp(sheet.x, sheet.x + sheet.w, f) : lerp(sheet.x + sheet.w, sheet.x, f);
    }
  }
  return sheet.x + sheet.w;
}

function inkAt(t) {
  for (const p of PASSES) if (t >= p.start && t < p.end) return p.rgb;
  for (const p of PASSES) if (t < p.start) return p.rgb;
  return PASSES[PASSES.length - 1].rgb;
}

function drawDrum(cx, rgb, t) {
  const top = sheet.y - 15;
  const h = sheet.h + 30;
  ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
  ctx.fillRect(cx - drumW / 2 - 6, sheet.y - 21, drumW + 12, 9);
  ctx.fillRect(cx - drumW / 2 - 6, sheet.y + sheet.h + 12, drumW + 12, 9);
  const grad = ctx.createLinearGradient(cx - drumW / 2, 0, cx + drumW / 2, 0);
  grad.addColorStop(0, '#211c15');
  grad.addColorStop(0.16, '#463e31');
  grad.addColorStop(0.42, '#c9bfae');
  grad.addColorStop(0.55, '#a89d8a');
  grad.addColorStop(0.85, '#393227');
  grad.addColorStop(1, '#181410');
  roundRect(cx - drumW / 2, top, drumW, h, 9);
  ctx.fillStyle = grad;
  ctx.fill();
  roundRect(cx - drumW / 2 + 7, top + 6, drumW - 14, h - 12, 6);
  ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.5)`;
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let i = -1; i <= 1; i++) ctx.fillRect(cx + i * 12 - 1, top + 10, 2, h - 20);
  ctx.globalAlpha = 0.10 + 0.06 * Math.sin(t * 2.1);
  roundRect(cx - drumW / 2 + 10, top + 8, 6, h - 16, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.globalAlpha = 1;
}

function updateChip(t) {
  let label;
  let pct;
  const rollingIndex = PASSES.findIndex((p) => t >= p.start && t < p.end);
  if (rollingIndex >= 0) {
    label = `PASS ${rollingIndex + 1} — ${PASSES[rollingIndex].name}`;
    pct = Math.floor(front(PASSES[rollingIndex], t) * 100);
  } else {
    const done = PASSES.filter((p) => t >= p.end).length;
    if (t < PASSES[0].start) {
      label = 'PAPER LOADED';
      pct = 0;
    } else if (t >= HOLD_END || done >= PASSES.length) {
      label = 'FULL CHROMA';
      pct = 100;
    } else {
      label = `PASS ${done} SEATED`;
      pct = 100;
    }
  }
  passEl.textContent = label;
  pctEl.textContent = `${pad3(pct)}%`;
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const reset = t >= HOLD_END ? 1 - (t - HOLD_END) / (LOOP - HOLD_END) : 1;
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(45, 32, 14, 0.30)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#fcf8ee';
  roundRect(sheet.x, sheet.y, sheet.w, sheet.h, 4);
  ctx.fill();
  ctx.restore();
  if (paperTex) ctx.drawImage(paperTex, sheet.x, sheet.y);

  ctx.save();
  roundRect(sheet.x, sheet.y, sheet.w, sheet.h, 4);
  ctx.clip();

  for (const p of PASSES) {
    if (t < p.start) continue;
    const f = front(p, t);
    if (f <= 0) continue;
    const w0 = sheet.w * f;
    const x0 = p.from === 'left' ? sheet.x : sheet.x + sheet.w - w0;
    const layer = layers[p.name];
    if (layer) {
      const srcW = Math.min(layer.width, Math.max(1, Math.round(w0)));
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = reset;
      ctx.drawImage(layer, 0, 0, srcW, layer.height, x0, sheet.y, w0, sheet.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (f < 1 && WET_BAND > 0) {
      const fx = p.from === 'left' ? x0 + w0 : x0;
      const b0 = p.from === 'left' ? fx - WET_BAND : fx;
      const c = p.rgb;
      const grad = ctx.createLinearGradient(b0, 0, b0 + WET_BAND, 0);
      grad.addColorStop(0, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0)`);
      grad.addColorStop(1, `rgba(${c[0]}, ${c[1]}, ${c[2]}, 0.30)`);
      ctx.globalAlpha = reset;
      ctx.fillStyle = grad;
      ctx.fillRect(b0, sheet.y, WET_BAND, sheet.h);
      ctx.globalAlpha = 1;
    }
  }

  const done = PASSES.filter((p) => t >= p.end).length;
  if (done > 0) {
    ctx.fillStyle = `rgba(74, 52, 24, ${0.05 * done * reset})`;
    ctx.fillRect(sheet.x, sheet.y, 8, sheet.h);
    ctx.fillRect(sheet.x + sheet.w - 8, sheet.y, 8, sheet.h);
    ctx.fillRect(sheet.x, sheet.y, sheet.w, 6);
    ctx.fillRect(sheet.x, sheet.y + sheet.h - 6, sheet.w, 6);
  }
  ctx.restore();

  ctx.fillStyle = '#2c261d';
  ctx.fillRect(sheet.x - 46, sheet.y - 21, sheet.w + 92, 9);
  ctx.fillRect(sheet.x - 46, sheet.y + sheet.h + 12, sheet.w + 92, 9);
  ctx.fillStyle = 'rgba(255, 246, 228, 0.14)';
  ctx.fillRect(sheet.x - 46, sheet.y - 21, sheet.w + 92, 2);
  ctx.fillRect(sheet.x - 46, sheet.y + sheet.h + 12, sheet.w + 92, 2);

  drawDrum(drumX(t), inkAt(t), t);
  updateChip(t);
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

photo = new Image();
photo.onload = () => {
  buildInks();
};
photo.src = PHOTO;

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

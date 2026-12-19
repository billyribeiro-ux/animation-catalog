/**
 * Leather tooling bench. A cased veg-tan hide rests on a dark bench; a swivel knife cuts
 * the photograph's contour lines into it, a mat stamp darkens the shadow masses strike by
 * strike, the case dries, and a saddle-sheen polish leaves the tooled relief landscape
 * reading out of the hide. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 78; // sample cells across the hide
const ROWS = 48; // sample cells down the hide
const CUT_AT = 1.75; // s, swivel knife starts
const CUT_SPAN = 0.85; // s over which cut starts spread
const CUT_DUR = 0.1; // s a groove takes to darken
const STAMP_AT = 2.78; // s, mat stamp starts (darkest cells first)
const STAMP_SPAN = 0.8;
const STAMP_DUR = 0.12;
const DRY_AT = 3.7; // s, the case dries back
const DRY_DUR = 0.35;
const POLISH_AT = 4.05; // s, saddle sheen sweeps
const POLISH_DUR = 0.27;
const HOLD_END = 8.5; // s, finished plate holds until here
const FADE_DUR = 0.35;
const LOOP = 8.85;
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, p) => a + (b - a) * p;
const easeOutC = (p) => 1 - Math.pow(1 - p, 3);
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

function mix(h1, h2, p) {
  const a = parseInt(h1.slice(1), 16);
  const b = parseInt(h2.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, p));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, p));
  const bl = Math.round(lerp(a & 255, b & 255, p));
  return `rgb(${r},${g},${bl})`;
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const cutEl = document.querySelector('[data-cut]');
const stampEl = document.querySelector('[data-stamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 8;
let H = 8;
let benchC = null;
let speckleC = null;
const hide = { x: 0, y: 0, w: 0, h: 0 };
let cw = 1;
let ch = 1;
let lum = null;
let cuts = [];
let stamps = [];
let cutStarts = [];
let stampStarts = [];

function fallbackLum(r, c) {
  return clamp(0.88 - (r / ROWS) * 0.75 + 0.1 * Math.sin(c * 0.35 + r * 0.5), 0.06, 0.95);
}

function buildCells() {
  const rng = mulberry32(91002);
  cuts = [];
  stamps = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const L = lum[r * COLS + c];
      const dv = r + 1 < ROWS ? Math.abs(L - lum[(r + 1) * COLS + c]) : 0;
      const dh = c + 1 < COLS ? Math.abs(L - lum[r * COLS + c + 1]) : 0;
      if (dv > 0.1) {
        cuts.push({ horiz: true, cx: hide.x + (c + 0.5) * cw, cy: hide.y + (r + 1) * ch });
      }
      if (dh > 0.1) {
        cuts.push({ horiz: false, cx: hide.x + (c + 1) * cw, cy: hide.y + (r + 0.5) * ch });
      }
      if (L < 0.62) {
        const deep = L < 0.28;
        const dots = [];
        const n = L < 0.45 ? (deep ? 3 : 2) : 0;
        for (let i = 0; i < n; i++) {
          dots.push([
            ((rng() - 0.5) * cw * 0.7),
            ((rng() - 0.5) * ch * 0.7),
            deep ? 2.2 : 1.8,
          ]);
        }
        stamps.push({ x: hide.x + (c + 0.5) * cw, y: hide.y + (r + 0.5) * ch, L, deep, dots });
      }
    }
  }
  cuts.sort((a, b) => (a.cy - b.cy) || (a.cx - b.cx));
  stamps.sort((a, b) => a.L - b.L); // darkest masses first
  cuts.forEach((cut, i) => {
    cut.start = CUT_AT + (i / Math.max(1, cuts.length - 1)) * CUT_SPAN;
  });
  stamps.forEach((st, i) => {
    st.start = STAMP_AT + (i / Math.max(1, stamps.length - 1)) * STAMP_SPAN;
  });
  cutStarts = cuts.map((c) => c.start);
  stampStarts = stamps.map((s) => s.start);
}

function renderBench() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const b = c.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.fillStyle = '#221812';
  b.fillRect(0, 0, W, H);
  const ph = Math.max(64, Math.round(H / 9));
  for (let i = 0; i * ph < H + ph; i++) {
    if (i % 2) {
      b.fillStyle = 'rgba(12, 8, 5, 0.5)';
      b.fillRect(0, i * ph, W, ph);
    }
    b.fillStyle = 'rgba(8, 5, 3, 0.8)';
    b.fillRect(0, i * ph, W, 2);
  }
  const rng = mulberry32(44021);
  b.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  b.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    const y = rng() * H;
    b.beginPath();
    b.moveTo(0, y);
    for (let x = 0; x < W; x += 100) b.lineTo(x + 100, y + Math.sin(x * 0.017 + i * 2.2) * 4);
    b.stroke();
  }
  const pool = b.createRadialGradient(W * 0.44, H * 0.14, 0, W * 0.44, H * 0.14, W * 0.55);
  pool.addColorStop(0, 'rgba(255, 178, 96, 0.13)');
  pool.addColorStop(1, 'rgba(255, 178, 96, 0)');
  b.fillStyle = pool;
  b.fillRect(0, 0, W, H);
  const vig = b.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(6, 4, 2, 0)');
  vig.addColorStop(1, 'rgba(6, 4, 2, 0.55)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
  return c;
}

function renderSpeckle() {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(hide.w));
  c.height = Math.max(8, Math.round(hide.h));
  const b = c.getContext('2d');
  const rng = mulberry32(51500);
  for (let i = 0; i < 1500; i++) {
    b.fillStyle = 'rgba(60, 35, 12, 0.16)';
    b.beginPath();
    b.arc(rng() * hide.w, rng() * hide.h, 1, 0, Math.PI * 2);
    b.fill();
  }
  for (let i = 0; i < 420; i++) {
    b.fillStyle = 'rgba(255, 230, 190, 0.1)';
    b.beginPath();
    b.arc(rng() * hide.w, rng() * hide.h, 1.1, 0, Math.PI * 2);
    b.fill();
  }
  return c;
}

function layout() {
  W = Math.max(8, window.innerWidth);
  H = Math.max(8, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  hide.w = Math.round(W * 0.594);
  hide.h = Math.round(H * 0.653);
  hide.x = Math.round(W * 0.358);
  hide.y = Math.round(H * 0.289);
  const iw = hide.w - 52;
  const ih = hide.h - 44;
  cw = iw / COLS;
  ch = ih / ROWS;
  benchC = renderBench();
  speckleC = renderSpeckle();
  lum = new Float32Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) lum[r * COLS + c] = fallbackLum(r, c);
  }
  buildCells();
}

function phase(t) {
  return {
    dry: clamp((t - DRY_AT) / DRY_DUR, 0, 1),
    polish: clamp((t - POLISH_AT) / POLISH_DUR, 0, 1),
  };
}

function drawHideShadow() {
  ctx.save();
  ctx.translate(hide.x + hide.w / 2, hide.y + hide.h - 6);
  ctx.scale(1, 0.16);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, hide.w * 0.56);
  g.addColorStop(0, 'rgba(5, 3, 2, 0.5)');
  g.addColorStop(1, 'rgba(5, 3, 2, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-hide.w * 0.62, -hide.w * 0.62, hide.w * 1.24, hide.w * 1.24);
  ctx.restore();
}

function drawHide(t, ph) {
  ctx.fillStyle = mix('#b18754', '#caa271', ph.dry);
  ctx.beginPath();
  ctx.roundRect(hide.x, hide.y, hide.w, hide.h, 18);
  ctx.fill();
  if (speckleC) ctx.drawImage(speckleC, hide.x, hide.y, hide.w, hide.h);
  if (ph.dry < 1) {
    const wet = 1 - ph.dry;
    const wx = hide.x + hide.w * (0.38 + 0.1 * Math.sin(t * 0.8));
    const wy = hide.y + hide.h * 0.34;
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, hide.w * 0.46);
    g.addColorStop(0, `rgba(255, 240, 214, ${0.13 * wet})`);
    g.addColorStop(1, 'rgba(255, 240, 214, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(hide.x, hide.y, hide.w, hide.h);
    ctx.strokeStyle = `rgba(74, 44, 18, ${0.5 * wet})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(hide.x + 8, hide.y + 8, hide.w - 16, hide.h - 16, 14);
    ctx.stroke();
  }
  if (ph.polish > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(hide.x, hide.y, hide.w, hide.h, 18);
    ctx.clip();
    const px = hide.x + hide.w * (0.15 + 0.55 * easeOutC(ph.polish));
    const halfW = hide.w * 0.3;
    const g = ctx.createLinearGradient(px - halfW, 0, px + halfW, 0);
    g.addColorStop(0, 'rgba(255, 240, 214, 0)');
    g.addColorStop(0.5, `rgba(255, 240, 214, ${0.24 * ph.polish})`);
    g.addColorStop(1, 'rgba(255, 240, 214, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(hide.x, hide.y, hide.w, hide.h);
    ctx.restore();
    ctx.strokeStyle = `rgba(255, 240, 214, ${0.5 * ph.polish})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hide.x + 3, hide.y + 3, hide.w - 6, hide.h - 6, 16);
    ctx.stroke();
  }
}

function drawCuts(t, ph) {
  for (const cut of cuts) {
    const a = clamp((t - cut.start) / CUT_DUR, 0, 1);
    if (a <= 0) continue;
    ctx.globalAlpha = 0.85 * a;
    ctx.fillStyle = '#38200e';
    if (cut.horiz) ctx.fillRect(cut.cx - cw * 0.62, cut.cy - 1.4, cw * 1.24, 2.8);
    else ctx.fillRect(cut.cx - 1.4, cut.cy - ch * 0.62, 2.8, ch * 1.24);
    ctx.globalAlpha = (0.38 + 0.3 * ph.polish) * a;
    ctx.fillStyle = '#f2d7a6';
    if (cut.horiz) ctx.fillRect(cut.cx - cw * 0.62, cut.cy + 1.2, cw * 1.24, 1.2);
    else ctx.fillRect(cut.cx + 1.2, cut.cy - ch * 0.62, 1.2, ch * 1.24);
  }
  ctx.globalAlpha = 1;
}

function drawStamps(t) {
  for (const st of stamps) {
    const a = clamp((t - st.start) / 0.1, 0, 1);
    if (a <= 0) continue;
    if (st.dots.length) {
      ctx.globalAlpha = a;
      ctx.fillStyle = st.deep ? '#4e2f14' : '#6a4526';
      for (const [ox, oy, r] of st.dots) {
        ctx.beginPath();
        ctx.arc(st.x + ox, st.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.globalAlpha = 0.12 * a;
      ctx.fillStyle = '#77502c';
      ctx.fillRect(st.x - cw * 0.5, st.y - ch * 0.5, cw, ch);
    }
  }
  ctx.globalAlpha = 1;
  const spacing = STAMP_SPAN / Math.max(1, stamps.length - 1);
  const j = Math.floor((t - STAMP_AT) / spacing);
  if (j >= 0 && j < stamps.length) {
    const p = (t - stamps[j].start) / STAMP_DUR;
    if (p >= 0 && p <= 1) {
      ctx.globalAlpha = (1 - p) * 0.55;
      ctx.strokeStyle = '#3a2109';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(stamps[j].x, stamps[j].y, 6 + 9 * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawKnife(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.translate(6, -26);
  ctx.rotate(0.55);
  ctx.fillStyle = '#4a3120';
  ctx.beginPath();
  ctx.roundRect(-3.5, -76, 7, 78, 3.5);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#aeb4bd';
  ctx.beginPath();
  ctx.roundRect(-7, -40, 14, 34, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(52, 58, 66, 0.5)';
  ctx.fillRect(-7, -14, 14, 3);
  ctx.fillStyle = '#8f959e';
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.lineTo(3, -8);
  ctx.lineTo(1.5, 0);
  ctx.lineTo(-1.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStampTool(x, y, dip) {
  ctx.save();
  ctx.translate(x, y + dip);
  ctx.save();
  ctx.translate(5, -30);
  ctx.rotate(0.5);
  ctx.fillStyle = '#54381f';
  ctx.beginPath();
  ctx.roundRect(-3, -64, 6, 66, 3);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#b6bcc5';
  ctx.beginPath();
  ctx.roundRect(-8, -36, 16, 32, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 58, 66, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let yy = -32; yy < -6; yy += 4.5) {
    ctx.moveTo(-8, yy);
    ctx.lineTo(8, yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#6a717a';
  ctx.fillRect(-7, -4, 14, 4);
  ctx.restore();
}

function drawResting() {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(hide.x + hide.w * 0.62 + 3, hide.y - 36, 34, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hide.x + hide.w * 0.8 + 3, hide.y - 33, 32, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(hide.x + hide.w * 0.62, hide.y - 46);
  ctx.rotate(1.35);
  ctx.fillStyle = '#aeb4bd';
  ctx.beginPath();
  ctx.roundRect(-7, -20, 14, 34, 4);
  ctx.fill();
  ctx.fillStyle = '#4a3120';
  ctx.beginPath();
  ctx.roundRect(-3, -58, 6, 44, 3);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(hide.x + hide.w * 0.8, hide.y - 40);
  ctx.rotate(1.2);
  ctx.fillStyle = '#b6bcc5';
  ctx.beginPath();
  ctx.roundRect(-8, -24, 16, 32, 3);
  ctx.fill();
  ctx.fillStyle = '#54381f';
  ctx.beginPath();
  ctx.roundRect(-3, -56, 6, 40, 3);
  ctx.fill();
  ctx.restore();
}

function drawTools(t) {
  const dip = 0;
  const inCut = t >= CUT_AT - 0.12 && t <= CUT_AT + CUT_SPAN + 0.12;
  const inStamp = t >= STAMP_AT - 0.12 && t <= STAMP_AT + STAMP_SPAN + 0.12;
  if (inCut && cuts.length) {
    const i = clamp(Math.round(((t - CUT_AT) / CUT_SPAN) * (cuts.length - 1)), 0, cuts.length - 1);
    drawKnife(cuts[i].cx, cuts[i].cy);
  } else if (inStamp && stamps.length) {
    const spacing = STAMP_SPAN / Math.max(1, stamps.length - 1);
    const j = clamp(Math.round((t - STAMP_AT) / spacing), 0, stamps.length - 1);
    const p = clamp((t - stamps[j].start) / STAMP_DUR, 0, 1);
    drawStampTool(stamps[j].x, stamps[j].y, 7 * Math.sin(Math.PI * p));
  } else {
    drawResting();
  }
  return dip;
}

function countDone(starts, t, dur) {
  let n = 0;
  for (const s of starts) {
    if (s + dur > t) break;
    n++;
  }
  return n;
}

let lastStage = '';
let lastCut = '';
let lastStamp = '';

function updateDom(t) {
  const stage =
    t < CUT_AT ? 'Casing'
      : t < STAMP_AT ? 'Cutting'
        : t < DRY_AT ? 'Stamping'
          : t < POLISH_AT ? 'Drying'
            : t < POLISH_AT + POLISH_DUR ? 'Finishing' : 'Finished';
  const cutTxt = `cut ${countDone(cutStarts, t, CUT_DUR)} / ${cuts.length}`;
  const stampTxt = `stamp ${countDone(stampStarts, t, 0.1)} / ${stamps.length}`;
  if (stage !== lastStage) {
    stageEl.textContent = stage;
    lastStage = stage;
  }
  if (cutTxt !== lastCut) {
    cutEl.textContent = cutTxt;
    lastCut = cutTxt;
  }
  if (stampTxt !== lastStamp) {
    stampEl.textContent = stampTxt;
    lastStamp = stampTxt;
  }
}

function render(ms) {
  const t = (ms / 1000) % LOOP;
  const fade = t > HOLD_END ? Math.max(0, 1 - (t - HOLD_END) / FADE_DUR) : 1;
  const ph = phase(t);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.drawImage(benchC, 0, 0, W, H);
  drawHideShadow();
  drawHide(t, ph);
  drawCuts(t, ph);
  drawStamps(t);
  drawTools(t);
  ctx.restore();
  updateDom(t);
}

// The photograph: a layered landscape, sampled once at grid resolution.
const photo = new Image();
photo.onload = () => {
  const c = document.createElement('canvas');
  c.width = COLS;
  c.height = ROWS;
  const g = c.getContext('2d');
  g.drawImage(photo, 0, 0, COLS, ROWS);
  let data;
  try {
    data = g.getImageData(0, 0, COLS, ROWS).data;
  } catch (err) {
    return;
  }
  for (let i = 0; i < COLS * ROWS; i++) {
    const o = i * 4;
    lum[i] = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
  }
  buildCells();
  if (t0 >= 0) render(performance.now() - t0);
};
photo.src = '/assets/depth-color.jpg';

layout();
let t0 = -1;
function frame(now) {
  render(now - t0);
  requestAnimationFrame(frame);
}
render(0);
document.fonts.ready.then(() => {
  t0 = performance.now();
  render(0);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', () => {
  layout();
  render(t0 >= 0 ? performance.now() - t0 : 0);
});

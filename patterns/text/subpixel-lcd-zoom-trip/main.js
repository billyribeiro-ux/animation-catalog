/**
 * Subpixel LCD zoom trip. A white word rests as solid ink, zooms in until its stroke edges
 * resolve into bare RGB stripe pixels — each logical LCD pixel drawn as red, green and blue
 * bars from the glyph's sampled coverage — then eases back and the type heals to solid ink.
 * The stripe grid, the zoom and the heal are all pure functions of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'TYPE';
const REST = 1; // scale of the solid word at rest
const PEAK = 7.5; // zoom scale at the deepest stop
const SETTLED = 1.45; // scale the word heals back to
const BASE_PX = 6; // screen pixels of one logical LCD pixel at scale 1
const LOOP = 10; // seconds of the zoom loop
const FONT_PX = 300;
const T_ZOOM = 2.0; // zoom in begins
const T_PEAK = 5.0; // full depth reached
const T_HOLD = 6.0; // pull-back begins
const T_SETTLE = 7.0; // healed, holding
const T_BACK = 9.4; // ease back to rest
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const scaleEl = document.querySelector('[data-scale]');
const headEl = document.querySelector('.head');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const FONT = `800 ${FONT_PX}px "Mona Sans Var"`;
let W = 1;
let H = 1;
let glow = null;
let scan = null;
let cov = null;
let covW = 0;
let covH = 0;
let glyphW = 1;
let glyphH = 1;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

function scaleAt(t) {
  if (t < T_ZOOM) return REST;
  if (t < T_PEAK) return REST + (PEAK - REST) * easeInOut((t - T_ZOOM) / (T_PEAK - T_ZOOM));
  if (t < T_HOLD) return PEAK;
  if (t < T_SETTLE) return PEAK + (SETTLED - PEAK) * easeInOut((t - T_HOLD) / (T_SETTLE - T_HOLD));
  if (t < T_BACK) return SETTLED;
  return SETTLED + (REST - SETTLED) * easeInOut((t - T_BACK) / (LOOP - T_BACK));
}

function stripeAlpha(s) {
  const x = clamp01((s - 2.0) / 1.3);
  return x * x * (3 - 2 * x);
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  glow = ctx.createRadialGradient(W * 0.5, H * 0.44, 10, W * 0.5, H * 0.44, W * 0.6);
  glow.addColorStop(0, 'rgba(235,240,255,0.07)');
  glow.addColorStop(1, 'rgba(235,240,255,0)');
  const p = document.createElement('canvas');
  p.width = 1;
  p.height = 4;
  const pc = p.getContext('2d');
  pc.fillStyle = 'rgba(255,255,255,0.045)';
  pc.fillRect(0, 0, 1, 1);
  scan = ctx.createPattern(p, 'repeat');
}
window.addEventListener('resize', layout);
layout();

// Rasterise the word once and keep its alpha channel as the coverage field.
async function buildCoverage() {
  try {
    await Promise.race([
      document.fonts.load(FONT),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    /* fall back to whatever face resolves */
  }
  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d');
  pctx.font = FONT;
  const tw = pctx.measureText(WORD).width;
  covW = Math.ceil(tw + 80);
  covH = Math.ceil(FONT_PX * 1.4);
  probe.width = covW;
  probe.height = covH;
  pctx.font = FONT;
  pctx.fillStyle = '#fff';
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  pctx.fillText(WORD, covW / 2, covH / 2);
  cov = pctx.getImageData(0, 0, covW, covH).data;
  glyphW = tw;
  glyphH = FONT_PX * 0.72;
}

function sample(gx, gy) {
  const ix = Math.round(covW / 2 + gx);
  const iy = Math.round(covH / 2 + gy);
  if (ix < 0 || iy < 0 || ix >= covW || iy >= covH) return 0;
  return cov[(iy * covW + ix) * 4 + 3] / 255;
}

// One logical LCD pixel at a time: three vertical lamps coloured by the glyph coverage.
function drawStripes(s, sa, px, py) {
  const cell = BASE_PX * s;
  const sw = cell / 3;
  const gap = Math.max(0.6, sw * 0.08);
  const k0 = Math.floor(-px / s / BASE_PX) - 1;
  const k1 = Math.ceil((W - px) / s / BASE_PX) + 1;
  const j0 = Math.floor(-py / s / BASE_PX) - 1;
  const j1 = Math.ceil((H - py) / s / BASE_PX) + 1;
  for (let j = j0; j <= j1; j++) {
    const gy = (j + 0.5) * BASE_PX;
    const syTop = py + j * BASE_PX * s;
    for (let k = k0; k <= k1; k++) {
      const gx = (k + 0.5) * BASE_PX;
      const c =
        (sample(gx - BASE_PX * 0.22, gy - BASE_PX * 0.22) +
          sample(gx + BASE_PX * 0.22, gy - BASE_PX * 0.22) +
          sample(gx - BASE_PX * 0.22, gy + BASE_PX * 0.22) +
          sample(gx + BASE_PX * 0.22, gy + BASE_PX * 0.22)) *
        0.25;
      const v = c * sa;
      if (v < 0.004) continue;
      const sx = px + k * BASE_PX * s;
      ctx.fillStyle = `rgba(255,40,30,${v})`;
      ctx.fillRect(sx, syTop, sw - gap, cell - gap);
      ctx.fillStyle = `rgba(30,255,60,${v})`;
      ctx.fillRect(sx + sw, syTop, sw - gap, cell - gap);
      ctx.fillStyle = `rgba(40,80,255,${v})`;
      ctx.fillRect(sx + sw * 2, syTop, sw - gap, cell - gap);
    }
  }
}

const PHASES = [
  { cls: '', txt: 'AA — OFF · SOLID INK' },
  { cls: 'rgb', txt: 'AA — SUBPIXEL · RGB STRIPES' },
  { cls: '', txt: 'AA — BLENDING' },
  { cls: 'ok', txt: 'AA — SUBPIXEL · HEALED TO INK' },
];
let phaseIdx = -1;
function setHud(t, s) {
  let i = 0;
  if (s > 3.2) i = 1;
  else if (s > 1.6) i = 2;
  else if (t >= T_SETTLE && t < T_BACK) i = 3;
  if (i !== phaseIdx) {
    phaseIdx = i;
    chipEl.textContent = PHASES[i].txt;
    chipEl.className = `chip ${PHASES[i].cls}`;
  }
  scaleEl.textContent = `${Math.round(s * 100)}% · ${Math.max(1, Math.round(BASE_PX * s))} px/PIXEL`;
}

function render(t) {
  const s = scaleAt(t);
  const sa = stripeAlpha(s);
  const px = W * 0.5;
  const py = H * 0.44;
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = scan;
  ctx.fillRect(0, 0, W, H);
  // Fade the copy-block scrim in step with the stripe field so the eyebrow and headline stay
  // legible where the bare RGB columns run behind them.
  headEl.style.setProperty('--scrim', sa.toFixed(3));

  if (sa < 0.999) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(s, s);
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 1 - sa;
    ctx.fillStyle = '#eef0f4';
    ctx.fillText(WORD, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  if (sa > 0.001) drawStripes(s, sa, px, py);

  if (t >= T_SETTLE && t < T_BACK) {
    const a = easeInOut(clamp01((t - T_SETTLE) / 0.35));
    ctx.fillStyle = `rgba(127,208,255,${0.85 * a})`;
    ctx.fillRect(px - (110 * a), py + (glyphH / 2) * s + 26, 220 * a, 3);
  }
  setHud(t, s);
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

buildCoverage().then(() => {
  render(0); // one synchronous frame so the word is on screen from the first paint
  requestAnimationFrame(frame);
});

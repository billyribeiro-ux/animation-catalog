/**
 * Siemens star resolve. Scroll racks a laboratory focus plane outward from the
 * hub of a 24-wedge star target on an ivory chart: the wedges open from a grey
 * disc, sharpen ring by ring past a teal frontier ring, and the MTF wedge bars
 * beside the star recover their contrast from the same focus value. The star is
 * pre-rendered once at five blur levels, so every frame just composites annuli
 * of the right level and stays a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WEDGES = 24; // sectors of the star
const RINGS = 12; // concentric bands the focus frontier crosses
const FADE_SHARE = 0.14; // width of the focus blend, as a share of the star radius
const LEVEL_BLUR = [3, 6, 10, 18]; // px blur of the soft pre-rendered levels
const LEVEL_WASH = [0, 0.18, 0.38, 0.6, 0.78]; // grey wash baked per level, sharp to mush
const BAR_COUNT = 8; // MTF wedge bars
const BAR_FINE = 18.8; // stripe cycles of the finest bar
const TAU = Math.PI * 2;
const SCRUB = 0.6; // seconds the rack lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-star]');
const ctx = canvas.getContext('2d');
const rackEl = document.querySelector('[data-rack]');
const resEl = document.querySelector('[data-res]');
const mtfEl = document.querySelector('[data-mtf]');
const statusEl = document.querySelector('[data-status]');
const fillEl = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const IVORY = '#f1ede1';
const GRAPHITE = '#2a2b2e';
const state = { p: 0 };

let W = 2;
let H = 2;
let cx = 0;
let cy = 0;
let starR = 1;
let hubR = 6;
let barsY = 0;
let barW = 8;
let barH = 8;
let barGap = 2;
let barsX0 = 0;
let levels = [];

// Render the whole target face once at 0.8 scale, then blur copies of it.
function buildLevels() {
  const s = 0.8;
  const sharp = document.createElement('canvas');
  sharp.width = Math.max(2, Math.round(W * s));
  sharp.height = Math.max(2, Math.round(H * s));
  const g = sharp.getContext('2d');
  g.setTransform(s, 0, 0, s, 0, 0);
  g.fillStyle = IVORY;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(42,43,46,0.85)';
  g.lineWidth = Math.max(1.4, starR * 0.01);
  g.beginPath();
  g.arc(cx, cy, starR, 0, TAU);
  g.stroke();
  g.fillStyle = GRAPHITE;
  for (let i = 0; i < WEDGES; i++) {
    if (i % 2 === 0) continue;
    const a0 = (i / WEDGES) * TAU - TAU / 4;
    const a1 = ((i + 1) / WEDGES) * TAU - TAU / 4;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, starR, a0, a1);
    g.closePath();
    g.fill();
  }
  g.fillStyle = IVORY;
  g.beginPath();
  g.arc(cx, cy, hubR, 0, TAU);
  g.fill();
  g.strokeStyle = GRAPHITE;
  g.lineWidth = Math.max(1, starR * 0.008);
  g.beginPath();
  g.arc(cx, cy, hubR * 1.7, 0, TAU);
  g.stroke();
  g.fillStyle = GRAPHITE;
  g.beginPath();
  g.arc(cx, cy, hubR * 0.6, 0, TAU);
  g.fill();
  levels = [{ canvas: sharp }];
  LEVEL_BLUR.forEach((b, i) => {
    const c = document.createElement('canvas');
    c.width = sharp.width;
    c.height = sharp.height;
    const cc = c.getContext('2d');
    cc.filter = `blur(${b}px)`;
    cc.drawImage(sharp, 0, 0);
    cc.filter = 'none';
    const w = LEVEL_WASH[i + 1];
    if (w > 0) {
      cc.globalCompositeOperation = 'source-atop';
      cc.globalAlpha = w;
      cc.fillStyle = 'rgb(141,140,135)';
      cc.fillRect(0, 0, c.width, c.height);
      cc.globalAlpha = 1;
      cc.globalCompositeOperation = 'source-over';
    }
    levels.push({ canvas: c });
  });
}

function layout() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, Math.round(box.width * dpr));
  H = Math.max(2, Math.round(box.height * dpr));
  canvas.width = W;
  canvas.height = H;
  cx = W * 0.5;
  cy = H * 0.4;
  starR = Math.min(W * 0.34, H * 0.3);
  hubR = Math.max(6, starR * 0.05);
  barW = starR * 0.22;
  barH = barW;
  barGap = barW * 0.28;
  barsX0 = cx - (BAR_COUNT * barW + (BAR_COUNT - 1) * barGap) / 2;
  barsY = H * 0.8;
  buildLevels();
}

// Modulation of a wedge bar of f cycles at focus p: coarse bars survive defocus.
function mtf(f, p) {
  return clamp01(1.12 - Math.pow(1 - p, 0.9) * (0.3 + (1.15 * f) / BAR_FINE));
}

function draw(p) {
  ctx.fillStyle = IVORY;
  ctx.fillRect(0, 0, W, H);
  // The focus frontier: radius that has resolved by progress p. Over the last stretch it runs
  // on to one fade past the rim, so the outermost ring ends on the sharp level like the rest.
  const fade = starR * FADE_SHARE;
  const R = starR * (0.03 + 0.97 * p) + fade * clamp01((p - 0.8) / 0.2) ** 2;
  for (let k = 0; k < RINGS; k++) {
    const r1 = k === RINGS - 1 ? starR + 2 : (starR * (k + 1)) / RINGS;
    const r0 = k === 0 ? 0 : (starR * k) / RINGS;
    const mid = (r0 + r1) / 2;
    const sh = clamp01((R - mid) / fade + 0.5); // 0 far behind the frontier, 1 resolved
    const li = Math.max(0, Math.min(levels.length - 1, Math.round((1 - sh) * (levels.length - 1))));
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r1, 0, TAU);
    if (r0 > 0) {
      ctx.moveTo(cx + r0, cy);
      ctx.arc(cx, cy, r0, 0, TAU, true);
    }
    ctx.clip();
    ctx.drawImage(levels[li].canvas, 0, 0, W, H);
    ctx.restore();
  }
  // Teal frontier ring, faded out once the rack is done.
  const fr = p > 0.97 ? clamp01(1 - (p - 0.97) / 0.03) : 1;
  if (p > 0.02 && fr > 0) {
    ctx.strokeStyle = `rgba(88,158,148,${(0.9 * fr).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.6, starR * 0.012);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.stroke();
  }
  // Registration ticks at the cardinals.
  ctx.strokeStyle = 'rgba(42,43,46,0.5)';
  ctx.lineWidth = Math.max(1, starR * 0.008);
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU - TAU / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * starR * 1.05, cy + Math.sin(a) * starR * 1.05);
    ctx.lineTo(cx + Math.cos(a) * starR * 1.13, cy + Math.sin(a) * starR * 1.13);
    ctx.stroke();
  }
  // MTF wedge bars: square patches of stripes from coarse to fine.
  const total = BAR_COUNT * barW + (BAR_COUNT - 1) * barGap;
  ctx.strokeStyle = 'rgba(42,43,46,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(barsX0 - 12, barsY - 26, total + 24, barH + 58);
  ctx.fillStyle = 'rgba(58,59,63,0.9)';
  ctx.font = `600 ${Math.max(10, Math.round(starR * 0.055))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left';
  ctx.fillText('MTF WEDGE BARS', barsX0, barsY - 36);
  ctx.textAlign = 'center';
  for (let j = 0; j < BAR_COUNT; j++) {
    const f = 2 + (j * (BAR_FINE - 2)) / (BAR_COUNT - 1);
    const m = mtf(f, p);
    const bx = barsX0 + j * (barW + barGap);
    const n = Math.max(2, Math.round(f));
    const stripeW = barW / n;
    for (let x = 0; x < barW; x += 2) {
      const on = Math.floor(x / stripeW) % 2 === 0;
      const shade = 0.5 + (on ? 0.5 : -0.5) * m;
      const r = Math.round(241 + (42 - 241) * shade);
      const g2 = Math.round(237 + (43 - 237) * shade);
      const b2 = Math.round(225 + (46 - 225) * shade);
      ctx.fillStyle = `rgb(${r},${g2},${b2})`;
      ctx.fillRect(bx + x, barsY, 2, barH);
    }
    ctx.fillStyle = 'rgba(58,59,63,0.85)';
    ctx.font = `500 ${Math.max(9, Math.round(starR * 0.05))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(f.toFixed(1), bx + barW / 2, barsY + barH + Math.max(14, starR * 0.07));
  }
}

function update() {
  const p = state.p;
  draw(p);
  const R = starR * (0.03 + 0.97 * p);
  const resolved = clamp01((R - hubR) / (starR - hubR));
  rackEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  resEl.textContent = `${String(Math.round(resolved * 100)).padStart(3, '0')}%`;
  mtfEl.textContent = `${String(Math.round(mtf(BAR_FINE, p) * 100)).padStart(3, '0')}%`;
  statusEl.textContent = p < 0.04 ? 'DEFOCUSED' : p < 0.97 ? 'RACKING' : 'RESOLVED';
  fillEl.style.transform = `scaleX(${p.toFixed(3)})`;
}

new ResizeObserver(() => {
  layout();
  update();
}).observe(canvas);
layout();

const tl = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: update }, 0);
update();

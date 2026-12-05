/**
 * Noodle-pull strand fill. A dough lump at centre stretches, then multiplies into rows of
 * glistening noodles that weave a full-screen curtain; the view swaps behind the curtain and
 * the dough gathers back to a lump. One click runs the whole pass from one timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 22;           // noodle rows in the curtain
const PER_ROW = 5;         // strands woven per row
const STRETCH_SHARE = 0.2; // share of the cover spent stretching the dough
const COVER_IN = 0.45;     // seconds to a full curtain
const SWAP_AT = 0.46;      // seconds, the view swap behind the curtain
const REVEAL_AT = 0.56;    // seconds, the gather starts
const GATHER_OUT = 0.6;    // seconds to gather back to a lump
const WAVES = 2.6;         // waves per noodle across the screen
const GLOSS = 0.55;        // strength of the wet highlight on each strand
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const button = document.querySelector('[data-action]');
const state = { grow: 0, gather: 0 };
let W = 2;
let H = 2;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (v) => 1 - (1 - v) ** 3;

const TONES = ['#caa063', '#e7c489', '#f3dcae', '#d8ab68'];
const strands = [];
const mid = (ROWS - 1) / 2;
for (let r = 0; r < ROWS; r++) {
  for (let s = 0; s < PER_ROW; s++) {
    strands.push({
      ty: (r + 0.5) / ROWS,
      off: (s - (PER_ROW - 1) / 2) * 0.014 + (r % 2 ? 0.005 : -0.005),
      birth: (Math.abs(r - mid) / mid) * 0.5 + s * 0.022, // centre rows multiply first
      amp: 9 + ((r * 7 + s * 13) % 14),
      ph: (((r * 31 + s * 57) % 100) / 100) * Math.PI * 2,
      w: 2.6 + ((r + s) % 3),
      tone: TONES[(r + s) % TONES.length],
    });
  }
}

function drawLump(cx, cy, k, now) {
  const R = Math.min(W, H) * 0.085 * k * (1 + 0.04 * Math.sin(now * 2));
  if (R <= 0.5) return;
  ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(60, 30, 14, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.55, R * 1.05, R * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e7c489';
  ctx.beginPath();
  ctx.ellipse(cx, cy, R, R * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + R * 0.72, cy + R * 0.2, R * 0.52, R * 0.44, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 224, 0.6)';
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.28, cy - R * 0.3, R * 0.4, R * 0.26, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStretch(cx, cy, e) {
  const rx = W * 0.055 + (W * 0.4 - W * 0.055) * e;
  const ry = H * 0.075 - H * 0.01 * e;
  ctx.fillStyle = '#e7c489';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(184, 128, 62, 0.5)'; // the fold pinching the middle
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.16, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 224, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.2, cy - ry * 0.35, rx * 0.42, ry * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStrand(st, p, collapse, cx, now) {
  const rowT = st.ty + st.off;
  const y = (rowT + (0.5 - rowT) * collapse) * H;
  const half = outCubic(p) * W * 0.8;
  const x0 = cx - half;
  const x1 = cx + half;
  const SEG = 24;
  ctx.beginPath();
  for (let i = 0; i <= SEG; i++) {
    const x = x0 + (x1 - x0) * (i / SEG);
    const yv = y + Math.sin((x / W) * Math.PI * 2 * WAVES + st.ph) * st.amp * p;
    if (i) ctx.lineTo(x, yv);
    else ctx.moveTo(x, yv);
  }
  ctx.strokeStyle = 'rgba(214, 168, 105, 0.15)'; // soft band weaving the curtain shut
  ctx.lineWidth = st.w * 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 58, 28, 0.35)';
  ctx.lineWidth = st.w + 2.2;
  ctx.stroke();
  ctx.strokeStyle = st.tone;
  ctx.lineWidth = st.w;
  ctx.stroke();
  if (p > 0.35) {
    ctx.save();
    ctx.translate(0, -st.w * 0.34);
    ctx.strokeStyle = `rgba(255, 247, 226, ${(GLOSS * (p - 0.35) / 0.65).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, st.w * 0.34);
    ctx.stroke();
    ctx.restore();
  }
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const g = state.grow;
  const gg = state.gather;
  const lump = gg > 0 ? clamp01((gg - 0.72) / 0.28) : 1 - clamp01(g / 0.12);
  if (lump > 0) drawLump(cx, H / 2, lump, now);
  if (g <= 0) return;
  if (g < STRETCH_SHARE) {
    drawStretch(cx, H / 2, g / STRETCH_SHARE);
    return;
  }
  const spread = (g - STRETCH_SHARE) / (1 - STRETCH_SHARE);
  const collapse = Math.min(1, gg * 1.35);
  for (const st of strands) {
    const cover = clamp01((spread - st.birth) / 0.4);
    const back = clamp01((gg * 1.6 - st.birth) / 0.6);
    const p = cover * (1 - back);
    if (p > 0.01) drawStrand(st, p, collapse, cx, now);
  }
}

function frame(ms) {
  draw(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let busy = false;
let forward = true;
button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  state.grow = 0;
  state.gather = 0;
  const showEl = forward ? viewB : viewA;
  const hideEl = forward ? viewA : viewB;
  const tl = gsap.timeline({
    onComplete() {
      state.grow = 0;
      state.gather = 0;
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Pull the dough' : 'Gather it back';
    },
  });
  tl.to(state, { grow: 1, duration: COVER_IN, ease: 'power2.inOut' }, 0);
  tl.set(showEl, { autoAlpha: 1 }, SWAP_AT);
  tl.set(hideEl, { autoAlpha: 0 }, SWAP_AT);
  tl.to(state, { gather: 1, duration: GATHER_OUT, ease: 'power2.in' }, REVEAL_AT);
});

/**
 * Wet paint run. The word "flow" is written stroke by stroke with a thick loaded brush.
 * While a stroke is still wet, gravity pulls drips from its end: a run line creeps down
 * the paper with a droplet at its tip, and droplets detach and fall. Every drip is a pure
 * function of the loop clock, so the piece dries, fades and repaints without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WRITE = 2.3; // seconds to write the whole word
const WET_TIME = 3.2; // seconds a stroke stays wet (gloss visible) after it finishes
const DRIP_GROW = 0.9; // time constant of a run line's growth
const STROKE_W = 13; // brush width in design units (the word box is 240x90)
const PAINT = '#1d3fca';
const PAINT_DEEP = '#16308f';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const LOOP = 8.0; // write, run and dry, hold, fade, restart
const HOLD_END = 7.4;
const FADE = 0.6;
const clamp01 = (u) => Math.max(0, Math.min(1, u));
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Letterforms for "flow", polylines in a 240x90 design box, baseline at y 84.
const arc = (cx, cy, r, a0, a1, squish = 1) => {
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = a0 + ((a1 - a0) * i) / 26;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * squish]);
  }
  return pts;
};
const GLYPHS = [
  { off: 0, strokes: [[[44, 16], [33, 8], [25, 16], [23, 32], [23, 84]], [[10, 38], [41, 38]]] },
  { off: 62, strokes: [[[2, 10], [2, 84]]] },
  { off: 96, strokes: [arc(30, 56, 26, -0.55 * Math.PI, 1.45 * Math.PI, 1.06)] },
  { off: 178, strokes: [[[0, 30], [15, 84], [30, 46], [45, 84], [60, 30]]] },
];

const strokes = [];
GLYPHS.forEach((glyph, gi) => {
  glyph.strokes.forEach((raw) => {
    const pts = raw.map(([x, y]) => [x + glyph.off, y]);
    const seg = [];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(len);
    }
    strokes.push({ pts, seg, len, glyph: gi });
  });
});
const TOTAL = strokes.reduce((sum, st) => sum + st.len, 0);
let acc = 0;
strokes.forEach((st, si) => {
  st.t0 = (acc / TOTAL) * WRITE;
  acc += st.len;
  st.t1 = (acc / TOTAL) * WRITE;
  const rng = mulberry32(si * 97 + 11);
  const end = st.pts[st.pts.length - 1];
  st.end = end;
  st.drips = [
    { at: st.t1 + 0.2, maxLen: 55 + rng() * 65, wobble: rng() * 6 },
    { at: st.t1 + 1.1 + rng() * 0.5, maxLen: 35 + rng() * 55, wobble: rng() * 6 },
  ];
  st.falls = [1.2 + rng() * 0.4, 2.3 + rng() * 0.5];
});

let width = 1;
let height = 1;
let scale = 1;
let wordX = 0;
let wordY = 0;
const X = (x) => wordX + x * scale;
const Y = (y) => wordY + y * scale;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scale = Math.min(2.6, (Math.min(width * 0.56, 700)) / 240);
  wordX = width / 2 - 120 * scale;
  wordY = height * 0.62 - 45 * scale;
}

// Draw a stroke up to a fraction of its length.
function drawStroke(st, frac, widthPx, style, alpha, dy = 0) {
  if (frac <= 0 || alpha <= 0) return;
  const target = st.len * Math.min(1, frac);
  ctx.strokeStyle = style;
  ctx.lineWidth = widthPx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(X(st.pts[0][0]), Y(st.pts[0][1]) + dy);
  for (let i = 1; i < st.pts.length; i++) {
    const segStart = i >= 2 ? st.seg[i - 2] : 0;
    const segEnd = st.seg[i - 1];
    if (segEnd <= target) {
      ctx.lineTo(X(st.pts[i][0]), Y(st.pts[i][1]) + dy);
    } else {
      const u = (target - segStart) / (segEnd - segStart);
      ctx.lineTo(
        X(st.pts[i - 1][0] + (st.pts[i][0] - st.pts[i - 1][0]) * u),
        Y(st.pts[i - 1][1] + (st.pts[i][1] - st.pts[i - 1][1]) * u) + dy
      );
      break;
    }
  }
  ctx.stroke();
}

function render(now) {
  const t = now % LOOP;
  const fade = t > HOLD_END ? Math.max(0, 1 - (t - HOLD_END) / FADE) : 1;
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  const brush = STROKE_W * scale;

  // The written strokes, plus a wet gloss that dries out.
  strokes.forEach((st) => {
    const frac = clamp01((t - st.t0) / Math.max(0.001, st.t1 - st.t0));
    drawStroke(st, frac, brush, PAINT_DEEP, fade);
    drawStroke(st, frac, brush * 0.86, PAINT, fade * 0.9);
    const wet = clamp01(1 - (t - st.t1) / WET_TIME);
    if (wet > 0 && frac > 0.05) {
      drawStroke(st, Math.max(0, frac - 0.02), brush * 0.22, `rgba(205, 218, 255, ${0.6 * wet})`, fade, -brush * 0.18);
    }
  });

  // Run lines growing from the wet stroke ends, with droplets that detach and fall.
  ctx.lineCap = 'round';
  strokes.forEach((st) => {
    const x = X(st.end[0]);
    const y0 = Y(st.end[1]);
    st.drips.forEach((drip, di) => {
      const age = t - drip.at;
      if (age <= 0 || fade <= 0) return;
      const grow = drip.maxLen * (1 - Math.exp(-age / DRIP_GROW));
      const tip = y0 + grow;
      ctx.globalAlpha = 0.7 * fade;
      ctx.strokeStyle = PAINT_DEEP;
      ctx.lineWidth = Math.max(2.5, brush * 0.16);
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(age * 1.7 + drip.wobble) * 1.2, y0);
      ctx.lineTo(x + Math.sin(age * 1.1 + drip.wobble) * 1.2, tip);
      ctx.stroke();
      // Droplet hanging at the tip while the run is still feeding.
      if (age < 4.2) {
        ctx.globalAlpha = fade * clamp01(1.2 - age / 4.2);
        ctx.fillStyle = PAINT;
        ctx.beginPath();
        ctx.arc(x, tip + 2, Math.max(1.5, brush * 0.24 * (1 - age / 5)), 0, Math.PI * 2);
        ctx.fill();
      }
      // Detached drops falling free.
      st.falls.forEach((fallAt) => {
        const tau = age - fallAt - di * 0.35;
        if (tau <= 0 || tau > 1.15) return;
        const spawnY = y0 + drip.maxLen * (1 - Math.exp(-(age - tau) / DRIP_GROW));
        const y = spawnY + 40 * tau + 250 * tau * tau;
        ctx.globalAlpha = fade * (1 - tau / 1.15);
        ctx.fillStyle = PAINT;
        ctx.beginPath();
        ctx.arc(x + Math.sin(tau * 9) * 1.5, y, brush * 0.18, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  });

  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();

const frame = (ms) => {
  render(ms / 1000);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

/**
 * Brush stroke handwriting. The glyph (yong, "eternity") is stored as eight strokes of
 * Catmull-Rom control points carrying a half-width each — a pressure profile. Strokes are
 * resampled into ribbon geometry (left/right edges around the centreline) and inked one
 * after another by the clock, a brush riding the tip; between strokes the brush lifts and
 * travels. A seal sets when the ink is done, then the page fades and loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TIME_PER_UNIT = 0.021; // seconds of writing per glyph-unit of stroke length
const STROKE_PAUSE = 0.22; // seconds the brush lifts between strokes
const WIDTH_SCALE = 1.15; // brush half-width in px per glyph-unit of pressure
const HOLD = 3.4; // seconds the finished page holds before fading
const FADE_OUT = 1.3; // seconds the fade to blank paper takes
const GLYPH_FRAC = 0.6; // glyph box size as a fraction of the smaller viewport dimension
// ---------------------------------------------------------------------------------------------

// [x, y, halfWidth] control points in a 0..100 glyph box, in classical stroke order:
// dot, horizontal, vertical, hook, rising, long sweep, short flick, pressing stroke.
const GLYPH = [
  [[45, 8, 2.0], [52, 16, 4.6], [57, 26, 2.4], [58, 33, 0.4]],
  [[14, 27, 1.6], [30, 24.5, 3.0], [48, 23.5, 3.4], [60, 24, 2.2]],
  [[57, 26, 3.2], [54, 40, 3.4], [51, 55, 3.2], [50, 64, 3.0]],
  [[50, 64, 3.0], [47, 72, 2.0], [40, 78, 0.4]],
  [[14, 58, 4.4], [24, 50, 3.4], [34, 43, 1.6], [42, 38, 0.4]],
  [[69, 30, 4.4], [62, 44, 3.8], [50, 60, 3.0], [34, 78, 1.8], [18, 92, 0.4]],
  [[74, 50, 3.6], [66, 56, 2.8], [56, 62, 0.4]],
  [[48, 60, 1.2], [58, 66, 3.0], [68, 74, 5.0], [78, 82, 5.6], [88, 88, 3.0], [95, 93, 0.4]],
];

const SAMPLE_STEP = 3.4; // glyph units between ribbon samples

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let strokes = []; // per stroke: {x, y, lx, ly, rx, ry, w, n, start, dur}
let writeEnd = 0;
let loop = 1;
let vignette = null;
let paperLines = 0;

const catmull = (a, b, c, d, t) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

// Resample one control stroke into arc-length ribbon samples with smoothed widths.
function sampleStroke(points) {
  const raw = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = 10;
    for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
      const u = s / steps;
      raw.push([catmull(p0[0], p1[0], p2[0], p3[0], u), catmull(p0[1], p1[1], p2[1], p3[1], u), catmull(p0[2], p1[2], p2[2], p3[2], u)]);
    }
  }
  const out = [raw[0].slice()];
  let prev = raw[0];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    const p = raw[i];
    const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    if (d < 1e-6) continue;
    acc += d;
    while (acc >= SAMPLE_STEP) {
      acc -= SAMPLE_STEP;
      const u = 1 - acc / d;
      out.push([prev[0] + (p[0] - prev[0]) * u, prev[1] + (p[1] - prev[1]) * u, prev[2] + (p[2] - prev[2]) * u]);
    }
    prev = p;
  }
  out.push(raw[raw.length - 1].slice());
  for (let pass = 0; pass < 2; pass++) {
    const ws = out.map((p) => p[2]);
    for (let i = 1; i < out.length - 1; i++) out[i][2] = (ws[i - 1] + ws[i] * 2 + ws[i + 1]) / 4;
  }
  return out;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  const g = Math.min(width, height) * GLYPH_FRAC;
  const scale = g / 100;
  const ox = width * 0.62 - g / 2;
  const oy = height * 0.52 - g / 2;
  strokes = GLYPH.map((points) => {
    const samples = sampleStroke(points);
    const n = samples.length;
    const x = new Float32Array(n);
    const y = new Float32Array(n);
    const lx = new Float32Array(n);
    const ly = new Float32Array(n);
    const rx = new Float32Array(n);
    const ry = new Float32Array(n);
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = samples[i];
      const a = samples[Math.max(0, i - 1)];
      const b = samples[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0];
      let ty = b[1] - a[1];
      const m = Math.hypot(tx, ty) || 1;
      tx /= m;
      ty /= m;
      w[i] = p[2] * scale * WIDTH_SCALE;
      x[i] = ox + p[0] * scale;
      y[i] = oy + p[1] * scale;
      lx[i] = x[i] - ty * w[i];
      ly[i] = y[i] + tx * w[i];
      rx[i] = x[i] + ty * w[i];
      ry[i] = y[i] - tx * w[i];
    }
    return { x, y, lx, ly, rx, ry, w, n };
  });
  let t = 0;
  for (const st of strokes) {
    let len = 0;
    for (let i = 1; i < st.n; i++) len += Math.hypot(st.x[i] - st.x[i - 1], st.y[i] - st.y[i - 1]);
    st.dur = Math.max(0.3, (len / scale) * TIME_PER_UNIT);
    st.start = t;
    t += st.dur + STROKE_PAUSE;
  }
  writeEnd = t;
  loop = writeEnd + HOLD + FADE_OUT;
  vignette = ctx.createRadialGradient(width * 0.55, height * 0.5, g * 0.4, width * 0.55, height * 0.5, Math.max(width, height) * 0.75);
  vignette.addColorStop(0, 'rgba(120, 90, 40, 0)');
  vignette.addColorStop(1, 'rgba(120, 90, 40, 0.14)');
  paperLines = Math.ceil(height / (26 * unit));
}

// Ink the first `frac` of a stroke's ribbon, with round caps at both ends.
function inkStroke(st, frac) {
  const n = Math.max(2, Math.ceil(frac * st.n));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    if (i === 0) ctx.moveTo(st.lx[i], st.ly[i]);
    else ctx.lineTo(st.lx[i], st.ly[i]);
  }
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(st.rx[i], st.ry[i]);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(st.x[0], st.y[0], st.w[0], 0, Math.PI * 2);
  ctx.fill();
  const j = n - 1;
  ctx.beginPath();
  ctx.arc(st.x[j], st.y[j], st.w[j], 0, Math.PI * 2);
  ctx.fill();
}

function drawGuide() {
  ctx.strokeStyle = 'rgba(26, 18, 10, 0.09)';
  ctx.lineWidth = 1.2 * unit;
  for (const st of strokes) {
    ctx.beginPath();
    ctx.moveTo(st.x[0], st.y[0]);
    for (let i = 1; i < st.n; i++) ctx.lineTo(st.x[i], st.y[i]);
    ctx.stroke();
  }
}

function drawBrush(px, py, lift, alpha) {
  const u = unit;
  const dx = 0.62;
  const dy = -0.78;
  const tx = px;
  const ty = py - lift * 9 * u;
  const squeeze = 1 - lift * 0.3;
  const bx = tx + dx * 24 * u * squeeze;
  const by = ty + dy * 24 * u * squeeze;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#241812'; // bristles
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.quadraticCurveTo(bx - dy * 7 * u, by + dx * 7 * u, bx + dy * 4.5 * u, by - dx * 4.5 * u);
  ctx.quadraticCurveTo(bx + dy * 7 * u, by + dx * 7 * u, tx, ty);
  ctx.fill();
  ctx.fillStyle = '#9c8a76'; // ferrule
  ctx.beginPath();
  ctx.arc(bx, by, 4.2 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6a4a2a'; // handle
  ctx.lineWidth = 6 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + dx * 4 * u, by + dy * 4 * u);
  ctx.lineTo(bx + dx * 84 * u, by + dy * 84 * u);
  ctx.stroke();
  ctx.strokeStyle = '#4d3419';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(bx + dx * 40 * u, by + dy * 40 * u);
  ctx.lineTo(bx + dx * 84 * u, by + dy * 84 * u);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 1;
}

function drawSeal(alpha) {
  const u = unit;
  const s = 54 * u;
  const g = Math.min(width, height) * GLYPH_FRAC;
  const cx = width * 0.62 + g * 0.38;
  const cy = height * 0.52 + g * 0.44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.06);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#b23a22';
  ctx.beginPath();
  ctx.roundRect(-s / 2, -s / 2, s, s, 5 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 238, 224, 0.92)';
  ctx.lineWidth = 3.2 * u;
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, -s * 0.26);
  ctx.lineTo(-s * 0.22, s * 0.1);
  ctx.moveTo(s * 0.2, -s * 0.26);
  ctx.lineTo(s * 0.2, s * 0.26);
  ctx.moveTo(-s * 0.26, s * 0.24);
  ctx.lineTo(-s * 0.04, s * 0.24);
  ctx.moveTo(-s * 0.24, 0);
  ctx.lineTo(s * 0.24, 0);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function pointOnStroke(st, frac) {
  const i = Math.min(st.n - 1, Math.max(0, Math.round(frac * (st.n - 1))));
  return [st.x[i], st.y[i]];
}

function render(lt) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#f2e9d6';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i <= paperLines; i++) {
    const y = i * 26 * unit;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const fadeT = lt > writeEnd + HOLD ? (lt - writeEnd - HOLD) / FADE_OUT : 0;
  const fade = Math.max(0, 1 - fadeT);
  const g = Math.min(width, height) * GLYPH_FRAC;

  // practice box
  const bx = width * 0.62 - g / 2 - 26 * unit;
  const by = height * 0.52 - g / 2 - 26 * unit;
  const bs = g + 52 * unit;
  ctx.save();
  ctx.setLineDash([6 * unit, 8 * unit]);
  ctx.strokeStyle = 'rgba(178, 58, 34, 0.5)';
  ctx.lineWidth = 1.4 * unit;
  ctx.beginPath();
  ctx.roundRect(bx, by, bs, bs, 10 * unit);
  ctx.stroke();
  ctx.restore();

  drawGuide();

  // ink, brush and numerals
  let brush = null;
  let brushLift = 0;
  for (let i = 0; i < strokes.length; i++) {
    const st = strokes[i];
    if (lt < st.start) break;
    const local = lt - st.start;
    const p = Math.min(1, local / st.dur);
    const wet = p < 0.12 ? p / 0.12 : 1;
    ctx.fillStyle = i % 3 === 2 ? 'rgba(24, 16, 9, 0.96)' : 'rgba(26, 18, 10, 0.93)';
    ctx.globalAlpha = wet * fade;
    inkStroke(st, p);
    ctx.globalAlpha = 1;
    const nAge = lt - st.start;
    if (nAge < 2.4) {
      const na = Math.min(1, nAge / 0.2) * Math.min(1, Math.max(0, (2.4 - nAge) / 0.6));
      ctx.fillStyle = 'rgba(176, 64, 44, ' + (0.85 * na * fade).toFixed(3) + ')';
      ctx.font = '500 ' + Math.round(13 * unit) + 'px "Lora Var"';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), st.x[0] - 20 * unit, st.y[0] - 12 * unit);
    }
    if (local < st.dur) {
      brush = pointOnStroke(st, p);
      brushLift = 0;
    } else if (i + 1 < strokes.length && lt < strokes[i + 1].start) {
      const hop = Math.min(1, (lt - st.start - st.dur) / STROKE_PAUSE);
      const from = pointOnStroke(st, 1);
      const to = pointOnStroke(strokes[i + 1], 0);
      brush = [from[0] + (to[0] - from[0]) * hop, from[1] + (to[1] - from[1]) * hop];
      brushLift = Math.sin(hop * Math.PI) * 0.9;
    }
  }
  if (brush) drawBrush(brush[0], brush[1], brushLift, fade);

  // resting brush and seal once the writing is done
  if (lt >= writeEnd && fade > 0.02) {
    const a = Math.min(1, (lt - writeEnd) / 0.5) * fade;
    const restY = by + bs + 34 * unit;
    ctx.globalAlpha = a * 0.7;
    ctx.fillStyle = '#c9bda4';
    ctx.beginPath();
    ctx.roundRect(bx + bs - 150 * unit, restY - 7 * unit, 120 * unit, 14 * unit, 6 * unit);
    ctx.fill();
    ctx.globalAlpha = a;
    drawBrush(bx + bs - 160 * unit, restY, 0, a);
    drawSeal(a);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function frame(now) {
  const t = now / 1000;
  render(t % loop);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
document.fonts.load('500 14px "Lora Var"').catch(() => {});
requestAnimationFrame(frame);

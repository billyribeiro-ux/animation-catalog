/**
 * Animated de Casteljau construction. A parameter t sweeps from 0 to 1: the control polygon
 * lerps into a second ladder of lines and points, then a third, until the single remaining
 * point lands on the cubic Bezier — which is traced bright behind it as it goes. The control
 * points drift slowly, so every sweep draws a slightly different curve.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 3.6; // seconds for t to run from 0 to 1
const HOLD = 1.4; // seconds the finished curve holds before the trace fades
const FADE = 1.0; // seconds the construction fades before the next sweep
const SAMPLES = 120; // samples along the curve for the traced stroke
const DRIFT = 0.06; // fraction of the frame the control points roam
const WARMUP = 1.0; // seconds of age the scene starts with
const INK = '#1b1811';
const RED = '#cf3a1c';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const LOOP = SWEEP + HOLD + FADE;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Control anchors as frame fractions, each with its own slow drift.
const anchors = [
  { fx: 0.15, fy: 0.72, f1: 0.21, f2: 0.17, p1: 0.0, p2: 1.9 },
  { fx: 0.37, fy: 0.18, f1: 0.16, f2: 0.23, p1: 2.4, p2: 0.4 },
  { fx: 0.61, fy: 0.9, f1: 0.19, f2: 0.15, p1: 4.1, p2: 2.8 },
  { fx: 0.87, fy: 0.32, f1: 0.14, f2: 0.2, p1: 1.2, p2: 5.2 },
];
const P = anchors.map((a) => ({ x: 0, y: 0 }));

// Static chrome: fine dotted grid, hairline frame, ruler ticks — drawn once per layout.
const sheet = document.createElement('canvas');
const sheetCtx = sheet.getContext('2d');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  sheetCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sheetCtx.fillStyle = '#f4efe4';
  sheetCtx.fillRect(0, 0, width, height);
  sheetCtx.fillStyle = 'rgba(27, 24, 17, 0.055)';
  for (let i = 1; i < 8; i++) {
    const gx = Math.round((width * i) / 8);
    const gy = Math.round((height * i) / 8);
    sheetCtx.fillRect(gx, 0, 1, height);
    sheetCtx.fillRect(0, gy, width, 1);
  }
  const m = Math.round(width * 0.035);
  sheetCtx.strokeStyle = 'rgba(27, 24, 17, 0.22)';
  sheetCtx.lineWidth = 1;
  sheetCtx.strokeRect(m + 0.5, m + 0.5, width - 2 * m - 1, height - 2 * m - 1);
  sheetCtx.font = `500 10px ${MONO}`;
  sheetCtx.fillStyle = 'rgba(27, 24, 17, 0.5)';
  sheetCtx.fillText('FIG. 04 · CUBIC BEZIER · de CASTELJAU', m + 10, m + 20);
  sheetCtx.textAlign = 'right';
  sheetCtx.fillText('B(t) = (1−t)³P₀ + 3(1−t)²tP₁ + 3(1−t)t²P₂ + t³P₃', width - m - 10, height - m - 14);
  sheetCtx.textAlign = 'left';
}

const curveX = new Float32Array(SAMPLES + 1);
const curveY = new Float32Array(SAMPLES + 1);

function render(time) {
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    P[i].x = width * (a.fx + DRIFT * Math.sin(time * a.f1 + a.p1));
    P[i].y = height * (a.fy + DRIFT * Math.sin(time * a.f2 + a.p2));
  }

  // Where in the sweep-hold-fade cycle we are.
  const u = time % LOOP;
  let s;
  let alpha;
  if (u < SWEEP) {
    s = 0.5 - 0.5 * Math.cos((Math.PI * u) / SWEEP);
    alpha = Math.min(1, u / 0.3);
  } else if (u < SWEEP + HOLD) {
    s = 1;
    alpha = 1;
  } else {
    s = 1;
    alpha = 1 - (u - SWEEP - HOLD) / FADE;
  }

  // Sample the Bernstein form once for the faint base curve and the bright trace.
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const o = 1 - t;
    const b0 = o * o * o;
    const b1 = 3 * o * o * t;
    const b2 = 3 * o * t * t;
    const b3 = t * t * t;
    curveX[i] = b0 * P[0].x + b1 * P[1].x + b2 * P[2].x + b3 * P[3].x;
    curveY[i] = b0 * P[0].y + b1 * P[1].y + b2 * P[2].y + b3 * P[3].y;
  }

  ctx.drawImage(sheet, 0, 0, width, height);

  // Faint base curve, always visible.
  ctx.strokeStyle = 'rgba(27, 24, 17, 0.16)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(curveX[0], curveY[0]);
  for (let i = 1; i <= SAMPLES; i++) ctx.lineTo(curveX[i], curveY[i]);
  ctx.stroke();

  // Control polygon, dashed.
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = `rgba(27, 24, 17, ${0.34 * Math.max(alpha, 0.35)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(P[0].x, P[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(P[i].x, P[i].y);
  ctx.stroke();
  ctx.setLineDash([]);

  // De Casteljau ladder at t = s.
  const q = [];
  const r = [];
  for (let i = 0; i < 3; i++) {
    q.push({ x: P[i].x + (P[i + 1].x - P[i].x) * s, y: P[i].y + (P[i + 1].y - P[i].y) * s });
  }
  for (let i = 0; i < 2; i++) {
    r.push({ x: q[i].x + (q[i + 1].x - q[i].x) * s, y: q[i].y + (q[i + 1].y - q[i].y) * s });
  }
  const b = { x: r[0].x + (r[1].x - r[0].x) * s, y: r[0].y + (r[1].y - r[0].y) * s };

  ctx.strokeStyle = `rgba(207, 58, 28, ${(0.5 * alpha).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(q[0].x, q[0].y);
  ctx.lineTo(q[1].x, q[1].y);
  ctx.lineTo(q[2].x, q[2].y);
  ctx.stroke();

  ctx.strokeStyle = `rgba(207, 58, 28, ${(0.72 * alpha).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(r[0].x, r[0].y);
  ctx.lineTo(r[1].x, r[1].y);
  ctx.stroke();

  ctx.strokeStyle = `rgba(207, 58, 28, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(r[0].x, r[0].y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // Ladder points.
  ctx.fillStyle = `rgba(207, 58, 28, ${alpha.toFixed(3)})`;
  for (const p of q) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of r) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // The bright traced portion 0 → s.
  const upto = Math.max(1, Math.round(s * SAMPLES));
  ctx.strokeStyle = `rgba(27, 24, 17, ${(0.9 * alpha).toFixed(3)})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(curveX[0], curveY[0]);
  for (let i = 1; i <= upto; i++) ctx.lineTo(curveX[i], curveY[i]);
  ctx.stroke();

  // The running point on the curve.
  ctx.beginPath();
  ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = RED;
  ctx.globalAlpha = alpha;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = `rgba(207, 58, 28, ${(0.35 * alpha).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
  ctx.stroke();

  // Control points: rings, halo and labels.
  ctx.font = `500 11px ${MONO}`;
  for (let i = 0; i < 4; i++) {
    const p = P[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#f4efe4';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = 'rgba(27, 24, 17, 0.85)';
    ctx.fillText(`P${i}`, p.x + 10, p.y - 10);
  }

  // Construction readout beside the running point.
  ctx.fillStyle = `rgba(27, 24, 17, ${0.75 * alpha})`;
  ctx.fillText(`s = ${s.toFixed(2)}`, b.x + 16, b.y + 4);

  const px = Math.round(b.x);
  const py = Math.round(b.y);
  readout.textContent = `t = ${s.toFixed(2)} · B(${px}, ${py}) px · ${Math.round(u * 10) / 10}s / ${LOOP}s`;
}

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(WARMUP);
requestAnimationFrame(frame);

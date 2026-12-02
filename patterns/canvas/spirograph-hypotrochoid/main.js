/**
 * Spirograph hypotrochoid: a rolling interior gear continuously plots high-precision
 * hypotrochoid petals onto warm archival paper with smooth ink hue progression and
 * mechanical guide rings.
 */

// --- Tunables ---------------------------------------------------------------------------------
const R_OUTER = 17; // fixed stator gear teeth (proportional radius)
const R_INNER = 6; // rolling interior gear teeth
const PEN_RATIO = 0.86; // pen offset as a fraction of rolling gear radius
const ANGULAR_SPEED = 7.4; // radians per second of theta advancement
const WARMUP_RAD = 22.0; // initial curve plotted on load so frame 0 is richly composed
const MAX_RAD = Math.PI * 2 * 12; // full closed cycle before gentle modulation begins
const HUE_START = 12; // starting ink hue in degrees (vermilion)
const HUE_DRIFT = 6.2; // hue degrees shifted per radian
const LINE_WIDTH = 1.95; // ink nib thickness in CSS pixels
const PAPER_BG = '#f5f1e8';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ratioEl = document.querySelector('[data-ratio]');
const thetaEl = document.querySelector('[data-theta]');
const petalsEl = document.querySelector('[data-petals]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cx = 820;
let cy = 360;
let scale = 250;

// Offscreen ink buffer preserves drawn hypotrochoid lines so each frame only plots new arcs.
const inkCanvas = document.createElement('canvas');
const inkCtx = inkCanvas.getContext('2d');

let plottedTheta = 0;

function hypotrochoid(theta, penScale = 1) {
  const diff = R_OUTER - R_INNER;
  const pen = R_INNER * PEN_RATIO * penScale;
  const ratio = diff / R_INNER;
  const maxExtent = diff + R_INNER * PEN_RATIO;
  const norm = scale / maxExtent;
  const x = cx + (diff * Math.cos(theta) + pen * Math.cos(ratio * theta)) * norm;
  const y = cy + (diff * Math.sin(theta) - pen * Math.sin(ratio * theta)) * norm;
  const gx = cx + diff * Math.cos(theta) * norm;
  const gy = cy + diff * Math.sin(theta) * norm;
  return { x, y, gx, gy, rInnerPx: R_INNER * norm, rOuterPx: R_OUTER * norm };
}

function plotRange(fromTheta, toTheta) {
  const step = 0.032;
  let t = fromTheta;
  inkCtx.lineCap = 'round';
  inkCtx.lineJoin = 'round';
  inkCtx.lineWidth = LINE_WIDTH;

  while (t < toTheta) {
    const next = Math.min(toTheta, t + step);
    // Slight pen breathing after the first closed cycle weaves layered filigree.
    const cycleMod = 1 - 0.14 * Math.sin((t / MAX_RAD) * Math.PI * 2) * (t > MAX_RAD * 0.7 ? 1 : 0);
    const p0 = hypotrochoid(t, cycleMod);
    const p1 = hypotrochoid(next, cycleMod);
    const hue = (HUE_START + t * HUE_DRIFT) % 360;
    inkCtx.strokeStyle = `hsla(${hue.toFixed(1)}, 66%, 40%, 0.78)`;
    inkCtx.beginPath();
    inkCtx.moveTo(p0.x, p0.y);
    inkCtx.lineTo(p1.x, p1.y);
    inkCtx.stroke();
    t = next;
  }
}

function drawDraftingGuides(theta) {
  const pt = hypotrochoid(theta);

  // Subtle architectural drafting crosshairs & stator circle.
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 22, 19, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, pt.rOuterPx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, pt.rOuterPx + 16, 0, Math.PI * 2);
  ctx.setLineDash([2, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Compass degree ticks around stator ring.
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = pt.rOuterPx + 4;
    const r1 = pt.rOuterPx + (major ? 12 : 7);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.strokeStyle = major ? 'rgba(24, 22, 19, 0.22)' : 'rgba(24, 22, 19, 0.1)';
    ctx.stroke();
  }

  // Rolling interior gear circle and stylus arm.
  ctx.strokeStyle = 'rgba(194, 66, 39, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(pt.gx, pt.gy, pt.rInnerPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(24, 22, 19, 0.42)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(pt.gx, pt.gy);
  ctx.lineTo(pt.x, pt.y);
  ctx.stroke();

  // Gear hub and active ink stylus nib.
  ctx.fillStyle = '#181613';
  ctx.beginPath();
  ctx.arc(pt.gx, pt.gy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const hue = (HUE_START + theta * HUE_DRIFT) % 360;
  ctx.fillStyle = `hsl(${hue.toFixed(1)}, 72%, 44%)`;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAPER_BG;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  inkCanvas.width = canvas.width;
  inkCanvas.height = canvas.height;
  inkCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  inkCtx.clearRect(0, 0, width, height);

  const wide = width >= 920;
  cx = wide ? width * 0.67 : width * 0.5;
  cy = wide ? height * 0.5 : height * 0.62;
  scale = Math.min(wide ? width * 0.27 : width * 0.38, height * 0.41);

  ratioEl.textContent = `${R_OUTER} : ${R_INNER}`;
  petalsEl.textContent = `${R_OUTER} lobes`;

  // Re-plot up to current theta cleanly after any resize.
  const target = Math.max(WARMUP_RAD, plottedTheta);
  plotRange(0, target);
  plottedTheta = target;
}

function render(now) {
  const targetTheta = WARMUP_RAD + now * ANGULAR_SPEED;
  if (targetTheta > plottedTheta) {
    // Reset cleanly after two full revolutions so the rosette stays luminous and uncrowded.
    if (targetTheta > MAX_RAD * 2.2) {
      inkCtx.clearRect(0, 0, width, height);
      const wrapped = targetTheta % (MAX_RAD * 2.2);
      plotRange(0, wrapped);
      plottedTheta = wrapped;
    } else {
      plotRange(plottedTheta, targetTheta);
      plottedTheta = targetTheta;
    }
  }

  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper vignette frame line.
  ctx.strokeStyle = 'rgba(24, 22, 19, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(24.5, 24.5, width - 49, height - 49);

  drawDraftingGuides(plottedTheta);
  ctx.drawImage(inkCanvas, 0, 0, width, height);

  // Redraw active stylus nib on top of ink so it reads crisply.
  const pt = hypotrochoid(plottedTheta);
  const hue = (HUE_START + plottedTheta * HUE_DRIFT) % 360;
  ctx.fillStyle = `hsl(${hue.toFixed(1)}, 72%, 44%)`;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2);
  ctx.fill();

  thetaEl.textContent = `${plottedTheta.toFixed(2)} rad`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

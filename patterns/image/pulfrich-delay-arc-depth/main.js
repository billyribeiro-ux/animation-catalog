/**
 * The Pulfrich effect. A pendulum swings across a dark plate, and one eye watches it
 * through a neutral-density filter, which delays that eye's signal by tens of
 * milliseconds. The two eyes therefore disagree about the bob's lateral position, and
 * the brain resolves the disagreement as depth: the plan view draws the path the viewer
 * perceives — an ellipse that opens as the filter darkens and closes as it clears.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWING_PERIOD = 2.8; // seconds for one full left-right swing
const SWING_ARC = 0.3; // swing amplitude, fraction of the plate width
const ND_MAX = 3.0; // filter density at the right end of the slider
const LAG_MAX_MS = 84; // eye delay in milliseconds at full density
const PLAN_LATERAL = 0.34; // ellipse lateral semi-axis, fraction of plan panel width
const PLAN_DEPTH = 0.34; // ellipse depth semi-axis at full filter, fraction of panel height
const ROD_FRACTION = 0.55; // rod length, fraction of plate height
const BOB_R = 46; // bob radius in px at a 720 px-tall viewport
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const track = document.querySelector('[data-track]');
const knob = document.querySelector('[data-knob]');
const readout = document.querySelector('[data-readout]');

const state = { v: 1, dragging: false };
let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 0, h: 0 };
let plan = { x: 0, y: 0, w: 0, h: 0 };
let lastReadout = '';
let lastPainted = '';

// A small dot-grid tile used as the panel fill.
const tile = document.createElement('canvas');
tile.width = 26;
tile.height = 26;
const tctx = tile.getContext('2d');
tctx.fillStyle = 'rgba(150, 168, 196, 0.14)';
tctx.beginPath();
tctx.arc(13, 13, 1.4, 0, Math.PI * 2);
tctx.fill();
const dotPattern = ctx.createPattern(tile, 'repeat');

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function measure() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  plate = { x: 0.44 * W, y: 0.08 * H, w: 0.505 * W, h: 0.72 * H };
  plan = { x: 0.055 * W, y: 0.5 * H, w: 0.305 * W, h: 0.3 * H };
}

function panel(p, title, tag) {
  ctx.fillStyle = '#0e141e';
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 14);
  ctx.clip();
  ctx.fillStyle = dotPattern;
  ctx.fillRect(p.x, p.y, p.w, p.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160, 176, 200, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1, 14);
  ctx.stroke();
  ctx.font = '500 11px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(150, 162, 182, 0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(title, p.x + 16, p.y + 26);
  if (tag) {
    ctx.textAlign = 'right';
    ctx.fillText(tag, p.x + p.w - 16, p.y + 26);
  }
  ctx.letterSpacing = '0px';
}

function drawPendulum(nowMs) {
  const t = nowMs / 1000; // seconds, divided once at the clock
  const phase = (t / SWING_PERIOD) * Math.PI * 2;
  const lagRad = (((LAG_MAX_MS / 1000) * state.v) / SWING_PERIOD) * Math.PI * 2;
  const cx = plate.x + plate.w / 2;
  const pivotY = plate.y + plate.h * 0.14;
  const rodLen = plate.h * ROD_FRACTION;
  const amp = plate.w * SWING_ARC;
  const by = pivotY + rodLen;
  const bx = cx + Math.sin(phase) * amp;
  const gx = cx + Math.sin(phase - lagRad) * amp;

  // Pivot mount.
  ctx.fillStyle = 'rgba(220, 228, 240, 0.9)';
  ctx.fillRect(cx - 26, pivotY - 9, 52, 6);
  ctx.beginPath();
  ctx.arc(cx, pivotY, 6, 0, Math.PI * 2);
  ctx.fill();

  // Rod.
  ctx.strokeStyle = 'rgba(214, 222, 234, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, pivotY);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // The delayed eye's view: the same swing, read a beat late.
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(255, 170, 88, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, by, BOB_R * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(255, 170, 88, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(gx, by);
  ctx.stroke();
  ctx.setLineDash([]);

  // The bob as both eyes see it.
  const g = ctx.createRadialGradient(bx - BOB_R * 0.35, by - BOB_R * 0.4, BOB_R * 0.1, bx, by, BOB_R);
  g.addColorStop(0, '#ffe0ad');
  g.addColorStop(0.45, '#ffab52');
  g.addColorStop(1, '#a34f16');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bx, by, BOB_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(bx - BOB_R * 0.34, by - BOB_R * 0.42, 5, 0, Math.PI * 2);
  ctx.fill();

  // Legend.
  const ly = plate.y + plate.h - 22;
  ctx.font = '500 10px Inter, sans-serif';
  ctx.letterSpacing = '1.5px';
  ctx.fillStyle = 'rgba(190, 200, 216, 0.7)';
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(214, 222, 234, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(plate.x + 18, ly - 4);
  ctx.lineTo(plate.x + 42, ly - 4);
  ctx.stroke();
  ctx.fillText('BOTH EYES', plate.x + 50, ly);
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(255, 170, 88, 0.65)';
  ctx.beginPath();
  ctx.moveTo(plate.x + 140, ly - 4);
  ctx.lineTo(plate.x + 164, ly - 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillText('DELAYED EYE', plate.x + 172, ly);
  ctx.letterSpacing = '0px';
}

function drawPlan(nowMs) {
  const t = nowMs / 1000;
  const phase = (t / SWING_PERIOD) * Math.PI * 2;
  const cx = plan.x + plan.w / 2;
  const cy = plan.y + plan.h / 2;
  const a = plan.w * PLAN_LATERAL;
  const d = plan.h * PLAN_DEPTH * state.v;

  // The path that is really there: a straight lateral line.
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(205, 214, 230, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - a - 16, cy);
  ctx.lineTo(cx + a + 16, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // The path the viewer perceives: an ellipse that opens with the filter.
  ctx.strokeStyle = '#ff6a4a';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = 'rgba(255, 106, 74, 0.55)';
  ctx.shadowBlur = state.v > 0.02 ? 10 : 0;
  ctx.beginPath();
  ctx.ellipse(cx, cy, a, Math.max(0.6, d), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // True position (on the line) and perceived position (on the arc), tied together.
  const tx = cx + Math.sin(phase) * a;
  const ty = cy - d * Math.cos(phase);
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(255, 106, 74, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tx, cy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(240, 234, 217, 0.9)';
  ctx.beginPath();
  ctx.arc(tx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6a4a';
  ctx.beginPath();
  ctx.arc(tx, ty, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(tx, ty, 3, 0, Math.PI * 2);
  ctx.fill();

  // Axis labels; NEAR and FAR ride the arc's reach so the closing reads.
  const reach = Math.max(d, 18);
  ctx.font = '600 10px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(255, 138, 108, 0.9)';
  ctx.textAlign = 'right';
  ctx.fillText('FAR', plan.x + plan.w - 16, cy - reach - 12);
  ctx.fillText('NEAR', plan.x + plan.w - 16, cy + reach + 16);
  ctx.fillStyle = 'rgba(150, 162, 182, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('LEFT', cx - a - 34, cy + 3);
  ctx.fillText('RIGHT', cx + a + 34, cy + 3);
  ctx.fillText('VIEWER BELOW', cx, plan.y + plan.h - 10);
  ctx.letterSpacing = '0px';
}

function paint() {
  const s = `ND ${(ND_MAX * state.v).toFixed(2)} · LAG ${Math.round(LAG_MAX_MS * state.v)} MS · ARC ${Math.round(state.v * 100)}%`;
  if (s !== lastReadout) {
    readout.textContent = s;
    lastReadout = s;
  }
  const left = `${(state.v * 100).toFixed(2)}%`;
  if (left !== lastPainted) {
    knob.style.left = left;
    const c = Math.round(lerp(239, 10, state.v));
    const lens = `rgb(${c}, ${Math.round(lerp(233, 10, state.v))}, ${Math.round(lerp(219, 12, state.v))})`;
    knob.style.setProperty('--lens', lens);
    lastPainted = left;
  }
}

function draw(nowMs) {
  ctx.fillStyle = '#0a0d12';
  ctx.fillRect(0, 0, W, H);
  panel(plate, 'FRONTAL PLATE — THE PENDULUM', `PERIOD ${SWING_PERIOD.toFixed(1)} S`);
  drawPendulum(nowMs);
  panel(plan, 'PERCEIVED PATH — PLAN VIEW');
  drawPlan(nowMs);
}

function setFromX(clientX) {
  const r = track.getBoundingClientRect();
  const inner = Math.max(40, r.width - 34);
  state.v = clamp01((clientX - r.left - 17) / inner);
  paint();
}

track.addEventListener('pointerdown', (e) => {
  state.dragging = true;
  try {
    track.setPointerCapture(e.pointerId);
  } catch {}
  setFromX(e.clientX);
  e.preventDefault();
});
track.addEventListener('pointermove', (e) => {
  if (state.dragging) setFromX(e.clientX);
});
const endDrag = () => {
  state.dragging = false;
};
track.addEventListener('pointerup', endDrag);
track.addEventListener('pointercancel', endDrag);

window.addEventListener('resize', () => {
  measure();
  paint();
});

measure();
paint();
draw(performance.now());
(function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
})(performance.now());

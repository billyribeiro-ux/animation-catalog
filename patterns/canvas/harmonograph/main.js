/**
 * Harmonograph. Two damped swings on each axis drive a pen. The trace is a polyline stored in
 * unit coordinates and extended only by the points drawn since the last frame, so the figure
 * builds up as one unbroken stroke whatever the frame rate. A figure draws for DRAW_SECONDS,
 * holds, fades, and the next preset takes over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESETS = [
  // [fx1, fx2, fy1, fy2, phase x1, phase x2, phase y1, phase y2, share of the first swing]
  [3, 1, 2, 1, 1.5708, 0, 0, 1.5708, 0.62],
  [5, 2, 4, 2, 0.7854, 1.5708, 1.5708, 0, 0.7],
  [4, 1, 3, 1, 0, 1.5708, 1.5708, 0, 0.6],
  [2, 5, 3, 4, 1.5708, 0.7854, 0, 1.5708, 0.72],
];
const DAMPING = 0.042; // per second: how quickly the swings lose amplitude
const POINTS_PER_SECOND = 180; // samples along the curve
const DRAW_SECONDS = 24; // how long one figure takes to draw
const HOLD = 2.4; // seconds a finished figure stays before it fades
const FADE = 0.9; // seconds the fade takes before the next preset
const WARMUP = 16; // seconds of the first figure already drawn when the page opens
const WET = 26; // most recent points redrawn in the accent colour, like ink still wet
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = {
  ink: '#1f2c8f', wet: '#d9481c', label: '#7b7566', rule: 'rgba(23, 21, 15, 0.3)', guide: 'rgba(23, 21, 15, 0.18)',
};
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ratioOut = document.querySelector('[data-ratio]');
const figureOut = document.querySelector('[data-figure]');
const timeOut = document.querySelector('[data-time]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The trace in unit coordinates: one x and one y per sample, independent of the canvas size.
const MAX = Math.ceil(DRAW_SECONDS * POINTS_PER_SECOND) + 1;
const traceX = new Float32Array(MAX);
const traceY = new Float32Array(MAX);
let drawn = 1;
let current = -1;
let penX = 0;
let penY = 0;

function sample(t) {
  const [fx1, fx2, fy1, fy2, px1, px2, py1, py2, share] = PRESETS[current];
  const decay = Math.exp(-DAMPING * t);
  penX = decay * (share * Math.sin(fx1 * t + px1) + (1 - share) * Math.sin(fx2 * t + px2));
  penY = decay * (share * Math.sin(fy1 * t + py1) + (1 - share) * Math.sin(fy2 * t + py2));
}

let width = 1;
let height = 1;
let unit = 1;
let centreX = 0;
let centreY = 0;
let amplitude = 1;
let shownTenth = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, height / 720));
  const stacked = width < 900;
  amplitude = Math.min(height * (stacked ? 0.23 : 0.33), width * 0.26);
  centreX = width * (stacked ? 0.5 : 0.68);
  centreY = height * (stacked ? 0.63 : 0.48);
}

function render(now) {
  const time = now + WARMUP;
  const period = DRAW_SECONDS + HOLD + FADE;
  const figure = Math.floor(time / period) % PRESETS.length;
  if (figure !== current) {
    current = figure;
    drawn = 1;
    sample(0);
    traceX[0] = penX;
    traceY[0] = penY;
    ratioOut.textContent = `${PRESETS[figure][0]} : ${PRESETS[figure][2]}`;
    figureOut.textContent = `${figure + 1} / ${PRESETS.length}`;
  }
  const clock = time - Math.floor(time / period) * period;
  const target = Math.min(MAX, Math.max(1, Math.ceil(clock * POINTS_PER_SECOND)));
  while (drawn < target) {
    sample(drawn / POINTS_PER_SECOND);
    traceX[drawn] = penX;
    traceY[drawn] = penY;
    drawn++;
  }
  const alpha = clock < DRAW_SECONDS + HOLD ? 1 : Math.max(0, 1 - (clock - DRAW_SECONDS - HOLD) / FADE);
  const px = centreX + traceX[drawn - 1] * amplitude;
  const py = centreY + traceY[drawn - 1] * amplitude;
  const ruleX = centreX - amplitude - 46 * unit;
  const ruleY = centreY + amplitude + 42 * unit;

  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // Two rulers follow the pen: one for each axis.
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.guide;
  ctx.setLineDash([4 * unit, 5 * unit]);
  ctx.beginPath();
  ctx.moveTo(ruleX + 9 * unit, py);
  ctx.lineTo(px, py);
  ctx.moveTo(px, ruleY - 9 * unit);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.rule;
  ctx.beginPath();
  ctx.moveTo(ruleX, centreY - amplitude);
  ctx.lineTo(ruleX, centreY + amplitude);
  ctx.moveTo(centreX - amplitude, ruleY);
  ctx.lineTo(centreX + amplitude, ruleY);
  for (let tick = 0; tick <= 8; tick++) {
    const offset = -amplitude + (amplitude * 2 * tick) / 8;
    ctx.moveTo(ruleX - 5 * unit, centreY + offset);
    ctx.lineTo(ruleX, centreY + offset);
    ctx.moveTo(centreX + offset, ruleY);
    ctx.lineTo(centreX + offset, ruleY + 5 * unit);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.label;
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('x(t)', ruleX, centreY - amplitude - 16 * unit);
  ctx.fillText('y(t)', centreX + amplitude + 24 * unit, ruleY);

  // The figure: one unbroken stroke, with the newest ink in the accent colour.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let index = 0; index < drawn; index++) {
    if (index === 0) ctx.moveTo(centreX + traceX[0] * amplitude, centreY + traceY[0] * amplitude);
    else ctx.lineTo(centreX + traceX[index] * amplitude, centreY + traceY[index] * amplitude);
  }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.wet;
  ctx.lineWidth = 2 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let index = Math.max(0, drawn - WET); index < drawn; index++) {
    if (index === drawn - WET) ctx.moveTo(centreX + traceX[index] * amplitude, centreY + traceY[index] * amplitude);
    else ctx.lineTo(centreX + traceX[index] * amplitude, centreY + traceY[index] * amplitude);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.wet;
  ctx.beginPath();
  ctx.arc(px, py, 4.5 * unit, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(px, py, 11 * unit, 0, TAU);
  ctx.stroke();

  // Pointers on both rulers.
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(ruleX, py - 5 * unit);
  ctx.lineTo(ruleX, py + 5 * unit);
  ctx.lineTo(ruleX + 9 * unit, py);
  ctx.moveTo(px - 5 * unit, ruleY);
  ctx.lineTo(px + 5 * unit, ruleY);
  ctx.lineTo(px, ruleY - 9 * unit);
  ctx.fill();

  const tenth = Math.floor(clock * 10);
  if (tenth !== shownTenth) {
    shownTenth = tenth;
    timeOut.textContent = `${(tenth / 10).toFixed(1)} s`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

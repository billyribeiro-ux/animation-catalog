/**
 * Pendulum wave. Each pendulum is cut to complete exactly BASE + i swings in one CYCLE, so the
 * phase of every bob is a pure function of the clock and the array can be sampled at any
 * moment without stepping. The pivots are staggered so all bobs rest on one line, and a
 * scrolling record under the array shows the last WINDOW seconds of every phase.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 14; // pendulums in the array
const CYCLE = 24; // seconds until every pendulum is back in step
const BASE = 36; // swings the longest pendulum completes in one cycle
const SWING = 0.6; // horizontal reach of a bob, as a share of the spacing between pivots
const WINDOW = 12; // seconds of history kept in the record
const WARMUP = 5.4; // seconds into the cycle when the page opens
const CELL = 4; // px per sample in the record
const LONGEST = 0.4; // length of the longest pendulum, as a share of the hero height
const FROM = '#1d7a8c'; // colour of the longest pendulum's bob
const TO = '#e8552b'; // colour of the shortest pendulum's bob
const INK = '#1c1e26';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const band = document.querySelector('.band');
const canvas = document.querySelector('[data-canvas]');
const cycleOut = document.querySelector('[data-cycle]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// One colour per pendulum, stepped from teal to vermilion along the array.
const channel = (hex, shift) => (parseInt(hex.slice(1), 16) >> shift) & 255;
const COLORS = [];
for (let index = 0; index < COUNT; index++) {
  const share = index / (COUNT - 1);
  const part = (shift) => Math.round(channel(FROM, shift) + (channel(TO, shift) - channel(FROM, shift)) * share);
  COLORS.push(`rgb(${part(16)}, ${part(8)}, ${part(0)})`);
}

// Lengths follow the square of the period, as a pendulum's must.
const period = new Float32Array(COUNT);
const length = new Float32Array(COUNT);
const pivotY = new Float32Array(COUNT);
for (let index = 0; index < COUNT; index++) period[index] = CYCLE / (BASE + index);

let width = 1;
let height = 1;
let unit = 1;
let left = 0;
let span = 1;
let gap = 1;
let bobY = 0;
let swing = 1;
let stripY = 0;
let stripHeight = 1;
let shownTenth = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, height / 720));
  const side = width >= 860;
  left = width * 0.1;
  span = width * 0.82;
  gap = span / (COUNT - 1);
  const longest = height * LONGEST;
  const railY = side ? height * 0.33 : Math.max(height * 0.33, band.getBoundingClientRect().bottom + height * 0.06);
  bobY = railY + longest;
  swing = SWING * gap;
  stripY = bobY + height * 0.055;
  stripHeight = height * 0.145;
  for (let index = 0; index < COUNT; index++) {
    length[index] = longest * (BASE / (BASE + index)) ** 2;
    pivotY[index] = bobY - length[index];
  }
}

function render(now) {
  const time = now + WARMUP;
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // The rail through the pivots and the line every bob rests on.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 * unit;
  ctx.beginPath();
  for (let index = 0; index < COUNT; index++) {
    if (index === 0) ctx.moveTo(left, pivotY[0]);
    else ctx.lineTo(left + index * gap, pivotY[index]);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(28, 30, 38, 0.14)';
  ctx.beginPath();
  ctx.moveTo(left - gap * 0.6, bobY);
  ctx.lineTo(left + span + gap * 0.6, bobY);
  ctx.stroke();

  // Strings and bobs. Every bob has the same horizontal reach, whatever its length.
  for (let index = 0; index < COUNT; index++) {
    const rest = left + index * gap;
    const reach = swing * Math.sin((TAU * time) / period[index]);
    const x = rest + reach;
    const y = pivotY[index] + Math.sqrt(length[index] * length[index] - reach * reach);
    ctx.strokeStyle = 'rgba(28, 30, 38, 0.12)';
    ctx.beginPath();
    ctx.moveTo(rest - swing, bobY);
    ctx.lineTo(rest + swing, bobY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(28, 30, 38, 0.6)';
    ctx.beginPath();
    ctx.moveTo(rest, pivotY[index]);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(rest, pivotY[index], 4 * unit, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COLORS[index];
    ctx.beginPath();
    ctx.arc(x, y, 10 * unit, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(x - 3 * unit, y - 3.5 * unit, 3 * unit, 0, TAU);
    ctx.fill();
  }

  // The record: one row per pendulum, scrolling left, brightness standing in for displacement.
  const columns = Math.floor(span / CELL);
  const rowHeight = stripHeight / COUNT;
  const secondsPerColumn = WINDOW / columns;
  for (let index = 0; index < COUNT; index++) {
    ctx.fillStyle = COLORS[index];
    for (let column = 0; column < columns; column++) {
      const past = time - (columns - column) * secondsPerColumn;
      const wave = 0.5 + 0.5 * Math.sin((TAU * past) / period[index]);
      ctx.globalAlpha = 0.07 + 0.93 * wave * wave;
      ctx.fillRect(left + column * CELL, stripY + index * rowHeight + 1, CELL - 1, rowHeight - 2);
    }
  }
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = INK;
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(`${WINDOW} s ago`, left, stripY + stripHeight + 12 * unit);
  ctx.textAlign = 'right';
  ctx.fillText('now', left + span, stripY + stripHeight + 12 * unit);
  ctx.globalAlpha = 1;

  const elapsed = time % CYCLE;
  const tenth = Math.floor(elapsed * 10);
  if (tenth !== shownTenth) {
    shownTenth = tenth;
    cycleOut.textContent = `00:${String(Math.floor(elapsed)).padStart(2, '0')}.${tenth % 10} / 00:${CYCLE}`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

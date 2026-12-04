/**
 * Cup anemometer with a mechanical rotation counter.
 *
 * Wind speed is a sum of slow sines so it gusts and lulls; the rotor spins at a
 * speed that chases the wind through exponential smoothing, and its angle is
 * integrated in wall-clock seconds. A drum odometer tallies revolutions (the last
 * drum rolls continuously), a big readout reports metres per second and the
 * Beaufort name, and a ring-buffer strip chart scrolls the recent wind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WIND = 6.4; // m/s of the background breeze
const GUST_SCALE = 2.2; // m/s of gust variance around the base wind
const CUP_DRAG = 0.55; // rotor rad/s per m/s of wind
const SPIN_SMOOTH = 1.8; // how quickly the rotor matches the wind
const CHART_SECONDS = 24; // seconds of history in the strip chart
const SAMPLE_EVERY = 0.12; // seconds between strip-chart samples
const COUNTER_DRUMS = 6; // drums in the mechanical counter
// ----------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
const INK = '#16324a';
const BEAUFORT = [0.5, 1.5, 3.3, 5.5, 7.9, 10.7, 13.8, 17.1];
const BEAUFORT_NAMES = ['calm', 'light air', 'light breeze', 'gentle breeze', 'moderate breeze', 'fresh breeze', 'strong breeze', 'near gale', 'gale'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const CHART_N = Math.ceil(CHART_SECONDS / SAMPLE_EVERY);
const samples = new Float32Array(CHART_N);
let sampleHead = 0;
let sampleCount = 0;
let lastSample = 0;

let width = 1;
let height = 1;
let unit = 1;
let mastX = 0;
let headY = 0;
let groundY = 0;
let armR = 0;
let cupR = 0;
let readX = 0;
let chartX = 0;
let chartW = 0;
let chartY = 0;
let chartH = 0;

let rotorAngle = 0;
let rotorOmega = 0;
let revolutions = 0;
let last = performance.now();

function windAt(t) {
  return (
    BASE_WIND +
    GUST_SCALE * (0.55 * Math.sin(t * 0.31) + 0.33 * Math.sin(t * 0.83 + 2.1) + 0.12 * Math.sin(t * 2.17 + 0.7))
  );
}

function beaufort(w) {
  let i = 0;
  while (i < BEAUFORT.length && w > BEAUFORT[i]) i++;
  return BEAUFORT_NAMES[i];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  mastX = width >= 920 ? width * 0.62 : width * 0.66;
  headY = height * 0.32;
  groundY = height * 0.78;
  armR = 96 * unit;
  cupR = 26 * unit;
  readX = width - Math.round(width * 0.055);
  chartX = width * 0.34;
  chartW = readX - chartX;
  chartY = height * 0.82;
  chartH = height * 0.12;
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(22, 50, 74, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 40; x < width; x += 96) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 40; y < height; y += 96) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
}

function drawInstrument(t) {
  // guy wires and mast
  ctx.strokeStyle = 'rgba(22, 50, 74, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mastX, headY + 60 * unit);
  ctx.lineTo(mastX - 130 * unit, groundY);
  ctx.moveTo(mastX, headY + 60 * unit);
  ctx.lineTo(mastX + 130 * unit, groundY);
  ctx.stroke();
  ctx.strokeStyle = '#26445c';
  ctx.lineWidth = 6 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mastX, groundY);
  ctx.lineTo(mastX, headY);
  ctx.stroke();
  ctx.lineWidth = 3 * unit;
  ctx.beginPath();
  ctx.moveTo(mastX - 22 * unit, headY + 46 * unit);
  ctx.lineTo(mastX + 22 * unit, headY + 46 * unit);
  ctx.moveTo(mastX - 16 * unit, headY + 66 * unit);
  ctx.lineTo(mastX + 16 * unit, headY + 66 * unit);
  ctx.stroke();

  // ground line and base plate
  ctx.strokeStyle = 'rgba(22, 50, 74, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mastX - 190 * unit, groundY);
  ctx.lineTo(mastX + 190 * unit, groundY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(22, 50, 74, 0.12)';
  for (let i = 0; i < 14; i++) {
    const gx = mastX - 180 * unit + i * 27 * unit;
    ctx.fillRect(gx, groundY + 3 * unit, 1.5, 7 * unit);
  }
  ctx.fillStyle = '#26445c';
  ctx.beginPath();
  ctx.ellipse(mastX, groundY, 26 * unit, 6 * unit, 0, 0, TWO_PI);
  ctx.fill();

  // rotor: three arms with cups, drawn in a tilted view
  const squash = 0.55;
  ctx.fillStyle = '#26445c';
  ctx.beginPath();
  ctx.arc(mastX, headY, 10 * unit, 0, TWO_PI);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = rotorAngle + (i * TWO_PI) / 3;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const tipX = mastX + cosA * armR;
    const tipY = headY + sinA * armR * squash;
    ctx.strokeStyle = '#26445c';
    ctx.lineWidth = 4.5 * unit;
    ctx.beginPath();
    ctx.moveTo(mastX, headY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    const facing = 0.42 + 0.58 * Math.abs(cosA);
    const rx = cupR * facing;
    const ry = cupR * 0.88;
    const dirX = cosA;
    const dirY = sinA * squash;
    const dirLen = Math.max(1e-6, Math.hypot(dirX, dirY));
    const z = -sinA;
    const inX = tipX - (dirX / dirLen) * z * cupR * 0.42;
    const inY = tipY - (dirY / dirLen) * z * cupR * 0.42;
    ctx.fillStyle = '#ff6a2a';
    ctx.beginPath();
    ctx.ellipse(tipX, tipY, rx, ry, 0, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#c24914';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(140, 40, 8, 0.55)';
    ctx.beginPath();
    ctx.ellipse(inX, inY, rx * 0.58, ry * 0.66, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(tipX - rx * 0.3, tipY - ry * 0.42, rx * 0.2, ry * 0.12, -0.5, 0, TWO_PI);
    ctx.fill();
  }
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.arc(mastX, headY, 4.5 * unit, 0, TWO_PI);
  ctx.fill();
  void t;
}

function drawCounter() {
  const tenths = Math.floor(revolutions * 10);
  const digits = String(tenths).padStart(COUNTER_DRUMS, '0').slice(-COUNTER_DRUMS);
  const frac = revolutions * 10 - Math.floor(revolutions * 10);
  const drumW = 25 * unit;
  const drumH = 36 * unit;
  const gap = 3 * unit;
  const totalW = COUNTER_DRUMS * (drumW + gap) - gap;
  const x0 = readX - totalW;
  const y0 = height * 0.26;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 ${Math.round(11 * unit)}px 'Inter Var'`;
  ctx.fillText('TOTAL REVOLUTIONS', readX, y0 - 10 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(20 * unit)}px 'Inter Var'`;
  for (let i = 0; i < COUNTER_DRUMS; i++) {
    const dx = x0 + i * (drumW + gap);
    ctx.fillStyle = '#132c40';
    ctx.beginPath();
    ctx.roundRect(dx, y0, drumW, drumH, 4 * unit);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(dx, y0, drumW, drumH, 4 * unit);
    ctx.clip();
    const isLast = i === COUNTER_DRUMS - 1;
    const off = isLast ? frac * drumH : 0;
    const digit = Number(digits[i]);
    ctx.fillStyle = '#eaf2f8';
    ctx.fillText(String(digit), dx + drumW / 2, y0 + drumH / 2 - off);
    if (isLast) {
      ctx.globalAlpha = 0.7;
      ctx.fillText(String((digit + 1) % 10), dx + drumW / 2, y0 + drumH / 2 - off + drumH);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(22, 50, 74, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(dx, y0, drumW, drumH, 4 * unit);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(19, 44, 64, 0.35)';
  ctx.fillRect(x0, y0, totalW, 2);
  ctx.fillRect(x0, y0 + drumH - 2, totalW, 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = INK;
  ctx.font = `500 ${Math.round(10.5 * unit)}px 'Inter Var'`;
  ctx.fillText('last drum · tenths', readX, y0 + drumH + 16 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawChart(t, wind) {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.55;
  ctx.font = `600 ${Math.round(11 * unit)}px 'Inter Var'`;
  ctx.fillText('WIND · LAST 24 S', chartX, chartY - 10 * unit);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(22, 50, 74, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(chartX, chartY + chartH);
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.stroke();

  const yForWind = (w) => chartY + chartH - Math.max(0, Math.min(1, w / 14)) * chartH;
  ctx.beginPath();
  for (let k = 0; k < sampleCount; k++) {
    const idx = (sampleHead - sampleCount + k + CHART_N * 2) % CHART_N;
    const x = chartX + (k / (CHART_N - 1)) * chartW;
    const y = yForWind(samples[idx]);
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.lineTo(chartX + ((sampleCount - 1) / (CHART_N - 1)) * chartW, chartY + chartH);
  ctx.lineTo(chartX, chartY + chartH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 90, 31, 0.12)';
  ctx.fill();

  let peak = 0;
  for (let k = 0; k < sampleCount; k++) peak = Math.max(peak, samples[k]);
  const px = chartX + ((sampleCount - 1) / (CHART_N - 1)) * chartW;
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.arc(px, yForWind(wind), 3.5 * unit, 0, TWO_PI);
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = INK;
  ctx.font = `500 ${Math.round(10.5 * unit)}px 'Inter Var'`;
  ctx.fillText(`peak ${peak.toFixed(1)} m/s`, chartX, chartY + chartH + 18 * unit);
  ctx.globalAlpha = 1;
  void t;
}

function drawStreaks(t) {
  ctx.strokeStyle = 'rgba(22, 50, 74, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const y = height * (0.2 + i * 0.11);
    const speed = 90 + i * 55;
    const x = ((t * speed + i * 333) % (width + 260)) - 130;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 90 + i * 30, y);
  }
  ctx.stroke();
}

function render(now, dt) {
  const t = now / 1000;
  const wind = windAt(t);
  const targetOmega = wind * CUP_DRAG;
  rotorOmega += (targetOmega - rotorOmega) * (1 - Math.exp(-dt * SPIN_SMOOTH));
  rotorAngle += rotorOmega * dt;
  revolutions += (rotorOmega * dt) / TWO_PI;

  if (t - lastSample >= SAMPLE_EVERY) {
    samples[sampleHead] = wind;
    sampleHead = (sampleHead + 1) % CHART_N;
    sampleCount = Math.min(CHART_N, sampleCount + 1);
    lastSample = t;
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eef2f5';
  ctx.fillRect(0, 0, width, height);
  drawGrid();
  drawStreaks(t);
  drawInstrument(t);
  drawCounter();

  // Wind readout
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(46 * unit)}px 'Inter Var'`;
  ctx.fillText(`${wind.toFixed(1)} m/s`, readX, height * 0.17);
  ctx.globalAlpha = 0.65;
  ctx.font = `500 ${Math.round(13 * unit)}px 'Inter Var'`;
  ctx.fillText(`Beaufort ${beaufort(wind)}`, readX, height * 0.17 + 28 * unit);
  ctx.globalAlpha = 0.4;
  ctx.font = `500 ${Math.round(11 * unit)}px 'Inter Var'`;
  ctx.fillText(`rotor ${(rotorOmega / TWO_PI).toFixed(2)} rev/s`, readX, height * 0.17 + 48 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  drawChart(t, wind);
}

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 46px "Inter Var"'),
    document.fonts.load('500 13px "Inter Var"'),
    document.fonts.load('600 11px "Inter Var"'),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);

/**
 * Analog clock with a sweeping second hand: Swiss-railway inspired mechanical dial drawn on
 * 2D canvas with continuous sub-second angular interpolation, a trailing sweep wake, and an
 * oscillating balance wheel sub-dial.
 */

// --- Tunables ---------------------------------------------------------------------------------
const USE_SYSTEM_TIME = false; // true reads live local clock; false starts at watchmaker's 10:09:38
const START_HOURS = 10;
const START_MINUTES = 9;
const START_SECONDS = 38;
const TIME_SCALE = 1.0; // 1.0 is true real time (6 degrees per second)
const TRAIL_DEGREES = 34; // angular width of the luminous crimson sweep wake behind the second hand
const ACCENT = '#d1341f'; // signature Swiss-railway vermilion hand color
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const timeEl = document.querySelector('[data-time]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let dialX = 0;
let dialY = 0;
let dialR = 200;
let dialBg = null;

function buildStaticDial() {
  const size = Math.max(2, Math.ceil((dialR * 2 + 64) * DPR));
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = size / (2 * DPR);
  const cy = cx;
  const r = dialR;

  // Soft architectural drop shadow under the steel case.
  g.save();
  g.fillStyle = 'rgba(22, 19, 15, 0.1)';
  g.beginPath();
  g.arc(cx + 8 * unit, cy + 16 * unit, r * 1.05, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Brushed metallic outer bezel.
  const bezelGrad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bezelGrad.addColorStop(0, '#dcd8cf');
  bezelGrad.addColorStop(0.45, '#b6b0a4');
  bezelGrad.addColorStop(1, '#6f6a61');
  g.fillStyle = bezelGrad;
  g.beginPath();
  g.arc(cx, cy, r * 1.055, 0, Math.PI * 2);
  g.fill();

  // Inner recessed ring and warm matte enamel dial face.
  const faceGrad = g.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.05, cx, cy, r);
  faceGrad.addColorStop(0, '#fcfaf5');
  faceGrad.addColorStop(0.82, '#f2eee5');
  faceGrad.addColorStop(1, '#e3ddd1');
  g.fillStyle = faceGrad;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = 'rgba(23, 22, 20, 0.22)';
  g.lineWidth = 1.2 * unit;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();

  // Fine chapter track ring.
  g.strokeStyle = 'rgba(23, 22, 20, 0.14)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  g.stroke();

  // 60 minute indices and 12 bold Swiss baton hour markers.
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
    const isHour = i % 5 === 0;
    const isQuarter = i % 15 === 0;
    const outer = r * 0.92;
    const inner = isQuarter ? r * 0.74 : isHour ? r * 0.78 : r * 0.86;
    g.strokeStyle = isHour ? '#191816' : 'rgba(25, 24, 22, 0.42)';
    g.lineWidth = isQuarter ? 5.2 * unit : isHour ? 3.8 * unit : 1.25 * unit;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    g.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    g.stroke();
  }

  // Dial typography.
  g.fillStyle = '#1d1c19';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${Math.round(11 * unit)}px var(--sans), sans-serif`;
  g.fillText('CHRONOGRAPH', cx, cy - r * 0.38);
  g.fillStyle = '#7b7468';
  g.font = `500 ${Math.round(9.5 * unit)}px var(--sans), sans-serif`;
  g.fillText('SWISS AUTOMATIC', cx, cy - r * 0.29);

  // Recessed 6 o'clock balance-wheel aperture.
  const subY = cy + r * 0.42;
  const subR = r * 0.175;
  g.fillStyle = '#e4dfd4';
  g.beginPath();
  g.arc(cx, subY, subR, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(23, 22, 20, 0.22)';
  g.lineWidth = 1;
  g.stroke();

  dialBg = c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const box = copy.getBoundingClientRect();
  const leftBound = Math.max(width * 0.45, box.right + 48 * unit);
  const availW = Math.max(240, width - leftBound - 48 * unit);
  dialR = Math.round(Math.min(availW * 0.44, height * 0.37));
  dialX = Math.round(leftBound + availW * 0.5);
  dialY = Math.round(height * 0.5);
  buildStaticDial();
}

function getClockSeconds(elapsedSec) {
  if (USE_SYSTEM_TIME) {
    const d = new Date();
    return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000;
  }
  return START_HOURS * 3600 + START_MINUTES * 60 + START_SECONDS + elapsedSec * TIME_SCALE;
}

function drawHand(angle, length, tail, baseW, tipW, color) {
  ctx.save();
  ctx.translate(dialX, dialY);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-baseW * 0.5, tail);
  ctx.lineTo(-tipW * 0.5, -length);
  ctx.lineTo(tipW * 0.5, -length);
  ctx.lineTo(baseW * 0.5, tail);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function render(elapsedSec) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f1eee7';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural crosshair grid behind the dial.
  ctx.strokeStyle = 'rgba(23, 22, 20, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(dialX, 0);
  ctx.lineTo(dialX, height);
  ctx.moveTo(dialX - dialR * 1.45, dialY);
  ctx.lineTo(dialX + dialR * 1.45, dialY);
  ctx.stroke();

  if (dialBg) {
    const drawSize = dialBg.width / DPR;
    ctx.drawImage(dialBg, dialX - drawSize * 0.5, dialY - drawSize * 0.5, drawSize, drawSize);
  }

  const totalSec = getClockSeconds(elapsedSec);
  const sec = ((totalSec % 60) + 60) % 60;
  const min = ((totalSec / 60) % 60 + 60) % 60;
  const hr = ((totalSec / 3600) % 12 + 12) % 12;

  const secAngle = (sec / 60) * Math.PI * 2;
  const minAngle = (min / 60) * Math.PI * 2;
  const hrAngle = (hr / 12) * Math.PI * 2;

  // Exposed mechanical balance wheel oscillating smoothly at 6 o'clock.
  const subY = dialY + dialR * 0.42;
  const subR = dialR * 0.14;
  const osc = Math.sin(elapsedSec * Math.PI * 4.5) * 1.15;
  ctx.save();
  ctx.translate(dialX, subY);
  ctx.rotate(osc);
  ctx.strokeStyle = '#b98b44';
  ctx.lineWidth = 2.4 * unit;
  ctx.beginPath();
  ctx.arc(0, 0, subR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.6 * unit;
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * subR, Math.sin(a) * subR);
    ctx.stroke();
  }
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(0, 0, 3 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Luminous trailing sweep sector following the gliding second hand.
  const sweepSteps = 18;
  const trailRad = (TRAIL_DEGREES * Math.PI) / 180;
  const headAngle = secAngle - Math.PI * 0.5;
  for (let i = 0; i < sweepSteps; i++) {
    const t0 = i / sweepSteps;
    const t1 = (i + 1) / sweepSteps;
    const a0 = headAngle - trailRad * (1 - t0);
    const a1 = headAngle - trailRad * (1 - t1);
    ctx.fillStyle = ACCENT;
    ctx.globalAlpha = t1 * t1 * 0.16;
    ctx.beginPath();
    ctx.moveTo(dialX, dialY);
    ctx.arc(dialX, dialY, dialR * 0.88, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Subtle hand shadows for depth.
  ctx.save();
  ctx.translate(3 * unit, 5 * unit);
  drawHand(hrAngle, dialR * 0.54, dialR * 0.14, 11 * unit, 8.5 * unit, 'rgba(20, 18, 15, 0.14)');
  drawHand(minAngle, dialR * 0.8, dialR * 0.18, 8.5 * unit, 6 * unit, 'rgba(20, 18, 15, 0.14)');
  ctx.restore();

  // Hour and minute batons.
  drawHand(hrAngle, dialR * 0.54, dialR * 0.14, 11 * unit, 8.5 * unit, '#171614');
  drawHand(minAngle, dialR * 0.8, dialR * 0.18, 8.5 * unit, 6 * unit, '#171614');

  // Iconic Swiss-railway sweeping vermilion lollipop second hand.
  ctx.save();
  ctx.translate(dialX, dialY);
  ctx.rotate(secAngle);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(-1.7 * unit, -dialR * 0.72, 3.4 * unit, dialR * 0.98);
  ctx.beginPath();
  ctx.arc(0, -dialR * 0.72, 11.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  // Counterweight paddle tail.
  ctx.fillRect(-3.6 * unit, dialR * 0.18, 7.2 * unit, dialR * 0.11);
  // Center pinion cap.
  ctx.beginPath();
  ctx.arc(0, 0, 7.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f5ee';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Live fractional timecode readout.
  const hh = String(Math.floor((totalSec / 3600) % 24)).padStart(2, '0');
  const mm = String(Math.floor((totalSec / 60) % 60)).padStart(2, '0');
  const ss = String(Math.floor(sec)).padStart(2, '0');
  const tenth = Math.floor((sec % 1) * 10);
  timeEl.textContent = `${hh}:${mm}:${ss}.${tenth}`;
}

const t0 = performance.now();
function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(loop);

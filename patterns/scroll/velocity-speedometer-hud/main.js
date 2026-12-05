/**
 * Velocity speedometer HUD. A fixed corner instrument samples live scroll velocity every
 * frame, smooths it with a fast attack and a slow release, and drives an SVG needle toward a
 * redline arc, tabular digits, a rolling sparkline of the last few seconds, an odometer and a
 * peak readout. At rest the needle settles back to zero.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VMAX = 3200; // px/s of scroll that reads as full deflection (180 on the dial)
const NEEDLE_TAU = 0.9; // seconds of release smoothing; lower = the needle falls faster
const ATTACK_TAU = 0.06; // seconds of attack smoothing; how fast the needle jumps up
const REDLINE = 135; // dial value where the red band starts
const SPARK_SECONDS = 5; // seconds of history in the sparkline
const SPARK_SAMPLES = 72; // samples across the sparkline
// ---------------------------------------------------------------------------------------------

const needle = document.querySelector('[data-needle]');
const ticks = document.querySelector('[data-ticks]');
const speedEl = document.querySelector('[data-speed]');
const lamp = document.querySelector('[data-lamp]');
const spark = document.querySelector('[data-spark]');
const odoEl = document.querySelector('[data-odo]');
const peakEl = document.querySelector('[data-peak]');
const sctx = spark.getContext('2d');

// gauge geometry: centre (100, 108), radius 76, needle sweeps -120°..+120°
const CX = 100;
const CY = 108;
const R = 76;
const angleFor = (value) => -120 + (Math.min(180, Math.max(0, value)) / 180) * 240;

// draw the minor ticks once
for (let i = 0; i <= 12; i++) {
  const a = (angleFor(i * 15) * Math.PI) / 180;
  const r1 = i % 4 === 0 ? 60 : 66;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', (CX + Math.sin(a) * r1).toFixed(1));
  line.setAttribute('y1', (CY - Math.cos(a) * r1).toFixed(1));
  line.setAttribute('x2', (CX + Math.sin(a) * 58).toFixed(1));
  line.setAttribute('y2', (CY - Math.cos(a) * 58).toFixed(1));
  ticks.appendChild(line);
}

let sparkW = 1;
let sparkH = 1;
function sizeSpark() {
  sparkW = spark.clientWidth || 200;
  sparkH = spark.clientHeight || 42;
  spark.width = sparkW;
  spark.height = sparkH;
}

const history = new Array(SPARK_SAMPLES).fill(0);
let smooth = 0;
let lastY = window.scrollY;
let lastNow = 0;
let odoPx = 0;
let peak = 0;
let sampleAcc = 0;

function drawSpark() {
  sctx.clearRect(0, 0, sparkW, sparkH);
  const base = sparkH - 3;
  sctx.strokeStyle = 'rgba(255,255,255,0.14)';
  sctx.lineWidth = 1;
  sctx.beginPath();
  sctx.moveTo(0, base);
  sctx.lineTo(sparkW, base);
  sctx.stroke();
  const redY = base - (REDLINE / 180) * (sparkH - 8);
  sctx.strokeStyle = 'rgba(255,83,64,0.5)';
  sctx.setLineDash([3, 4]);
  sctx.beginPath();
  sctx.moveTo(0, redY);
  sctx.lineTo(sparkW, redY);
  sctx.stroke();
  sctx.setLineDash([]);
  const xAt = (i) => (i / (SPARK_SAMPLES - 1)) * (sparkW - 2) + 1;
  const yAt = (v) => base - v * (180 / 180) * (sparkH - 8);
  sctx.lineWidth = 1.5;
  for (let i = 1; i < SPARK_SAMPLES; i++) {
    const v = history[i];
    sctx.strokeStyle = v > REDLINE / 180 ? '#ff5340' : 'rgba(255,180,84,0.85)';
    sctx.beginPath();
    sctx.moveTo(xAt(i - 1), yAt(history[i - 1]));
    sctx.lineTo(xAt(i), yAt(v));
    sctx.stroke();
  }
}

function frame(now) {
  const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016;
  lastNow = now;
  const y = window.scrollY;
  const dy = Math.abs(y - lastY);
  lastY = y;
  odoPx += dy;
  const velocity = dt > 0 ? dy / dt : 0;
  const k = 1 - Math.exp(-dt / (velocity > smooth ? ATTACK_TAU : NEEDLE_TAU));
  smooth += (velocity - smooth) * k;
  const dial = Math.min(VMAX, smooth) * (180 / VMAX);
  peak = Math.max(peak, dial);

  needle.setAttribute('transform', `rotate(${angleFor(dial).toFixed(2)} ${CX} ${CY})`);
  speedEl.textContent = String(Math.round(dial)).padStart(3, '0');
  lamp.textContent = dial > REDLINE ? 'hot' : dial > 18 ? 'live' : 'idle';
  lamp.classList.toggle('hot', dial > REDLINE);
  odoEl.textContent = `odo ${(odoPx / 3779).toFixed(1).padStart(6, '0')} m`;
  peakEl.textContent = `peak ${String(Math.round(peak)).padStart(3, '0')}`;

  sampleAcc += dt;
  if (sampleAcc >= SPARK_SECONDS / SPARK_SAMPLES) {
    sampleAcc = 0;
    history.push(Math.min(VMAX, smooth) / VMAX);
    history.shift();
    drawSpark();
  }

  requestAnimationFrame(frame);
}

sizeSpark();
drawSpark();
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  sizeSpark();
  drawSpark();
});

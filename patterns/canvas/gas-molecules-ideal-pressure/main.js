/**
 * Gas Molecules & Ideal Pressure: kinetic gas particles bounce elastically inside a
 * compressing piston chamber, flashing on wall impacts and transferring momentum to a coupled
 * analog Bourdon pressure gauge and live P-t oscilloscope trace.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOLECULE_COUNT = 135; // ideal gas particles inside the cylinder
const BASE_SPEED = 240; // px/s root-mean-square thermal velocity at reference scale
const PISTON_PERIOD = 5.4; // seconds for a full compression-expansion stroke
const COMPRESSION_MIN = 0.36; // minimum fractional chamber length at top dead center
const MOLECULE_RADIUS = 4.6; // px particle radius at 720px reference height
const WARMUP_SECONDS = 0.6; // seconds pre-run so pressure history and sparkline start populated
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pEl = document.querySelector('[data-p]');
const vEl = document.querySelector('[data-v]');
const hitsEl = document.querySelector('[data-hits]');
const rmsEl = document.querySelector('[data-rms]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let width = 1280;
let height = 720;
let scale = 1;
let simTime = 0;
let lastMs = 0;
let initialized = false;

// Chamber normalized geometry (recomputed on resize)
const chamber = { x: 460, y: 120, maxW: 390, h: 310, pistonX: 460, pistonVx: 0 };
const gauge = { cx: 1030, cy: 275, r: 138 };

let seed = 701;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const molecules = [];
const flashes = [];
const history = [];
let impulseWindow = [];
let smoothPressure = 115;
let hitsPerSec = 0;

function pistonFracAt(t) {
  // Smooth stroke starting wide (0.94) at load, compressing down to COMPRESSION_MIN and expanding back.
  const wave = 0.5 + 0.5 * Math.cos((t / PISTON_PERIOD) * Math.PI * 2);
  return COMPRESSION_MIN + (0.96 - COMPRESSION_MIN) * wave;
}

function initSimulation() {
  seed = 701;
  simTime = 0;
  molecules.length = 0;
  flashes.length = 0;
  history.length = 0;
  impulseWindow.length = 0;

  const frac = pistonFracAt(0);
  const leftX = chamber.x + (1 - frac) * chamber.maxW;
  chamber.pistonX = leftX;
  const r = MOLECULE_RADIUS * scale;

  for (let i = 0; i < MOLECULE_COUNT; i++) {
    const ang = rand() * Math.PI * 2;
    const spd = BASE_SPEED * scale * (0.58 + rand() * 0.88);
    molecules.push({
      x: leftX + r * 2 + rand() * (chamber.x + chamber.maxW - leftX - r * 4),
      y: chamber.y + r * 2 + rand() * (chamber.h - r * 4),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
    });
  }

  const warmSteps = Math.round(WARMUP_SECONDS * 60);
  for (let i = 0; i < warmSteps; i++) step(1 / 60);
}

function recordImpact(x, y, impulse) {
  impulseWindow.push({ t: simTime, imp: impulse });
  flashes.push({ x, y, life: 0.32, maxLife: 0.32 });
  if (flashes.length > 90) flashes.shift();
}

function step(dt) {
  const prevX = chamber.pistonX;
  simTime += dt;
  const frac = pistonFracAt(simTime);
  chamber.pistonX = chamber.x + (1 - frac) * chamber.maxW;
  chamber.pistonVx = (chamber.pistonX - prevX) / Math.max(0.0001, dt);

  const r = MOLECULE_RADIUS * scale;
  const minX = chamber.pistonX + r;
  const maxX = chamber.x + chamber.maxW - r;
  const minY = chamber.y + r;
  const maxY = chamber.y + chamber.h - r;

  for (let i = 0; i < molecules.length; i++) {
    const m = molecules[i];
    m.x += m.vx * dt;
    m.y += m.vy * dt;

    // Moving left piston wall imparts work (adiabatic-like heating during compression)
    if (m.x < minX) {
      m.x = minX;
      const relVx = m.vx - chamber.pistonVx;
      if (relVx < 0) {
        m.vx = chamber.pistonVx - relVx * 0.99;
        // Clamp speed smoothly so long runs remain thermodynamically balanced
        const spd = Math.hypot(m.vx, m.vy);
        const cap = BASE_SPEED * scale * 2.15;
        if (spd > cap) {
          m.vx *= cap / spd;
          m.vy *= cap / spd;
        }
        recordImpact(chamber.pistonX, m.y, Math.abs(relVx));
      }
    } else if (m.x > maxX) {
      m.x = maxX;
      if (m.vx > 0) {
        recordImpact(chamber.x + chamber.maxW, m.y, Math.abs(m.vx));
        m.vx = -m.vx;
      }
    }

    if (m.y < minY) {
      m.y = minY;
      if (m.vy < 0) {
        recordImpact(m.x, chamber.y, Math.abs(m.vy));
        m.vy = -m.vy;
      }
    } else if (m.y > maxY) {
      m.y = maxY;
      if (m.vy > 0) {
        recordImpact(m.x, chamber.y + chamber.h, Math.abs(m.vy));
        m.vy = -m.vy;
      }
    }
  }

  // Gentle thermal relaxation toward isothermal equilibrium scaled subtly by compression
  const targetRms = BASE_SPEED * scale * (0.94 + (1 - frac) * 0.45);
  let sumSq = 0;
  for (let i = 0; i < molecules.length; i++) sumSq += molecules[i].vx * molecules[i].vx + molecules[i].vy * molecules[i].vy;
  const curRms = Math.sqrt(sumSq / molecules.length);
  const relax = 1 + ((targetRms / Math.max(1, curRms)) - 1) * Math.min(1, dt * 1.4);
  for (let i = 0; i < molecules.length; i++) {
    molecules[i].vx *= relax;
    molecules[i].vy *= relax;
  }

  // Sliding 0.45s collision-momentum window for pressure gauge calculation
  const cutoff = simTime - 0.45;
  while (impulseWindow.length && impulseWindow[0].t < cutoff) impulseWindow.shift();
  let impSum = 0;
  for (let i = 0; i < impulseWindow.length; i++) impSum += impulseWindow[i].imp;
  hitsPerSec = Math.round(impulseWindow.length / 0.45);

  const perimeter = 2 * ((chamber.x + chamber.maxW - chamber.pistonX) + chamber.h);
  const rawKpa = 46 + (impSum / Math.max(120, perimeter * scale)) * 3.1;
  smoothPressure += (rawKpa - smoothPressure) * Math.min(1, dt * 7.5);

  if (history.length === 0 || simTime - history[history.length - 1].t > 0.045) {
    history.push({ t: simTime, p: smoothPressure, v: frac });
    if (history.length > 130) history.shift();
  }

  for (let i = flashes.length - 1; i >= 0; i--) {
    flashes[i].life -= dt;
    if (flashes[i].life <= 0) flashes.splice(i, 1);
  }
}

function speedColor(spd) {
  const norm = Math.max(0, Math.min(1, (spd / (BASE_SPEED * scale) - 0.45) / 1.25));
  if (norm < 0.5) {
    const f = norm * 2;
    return `rgb(${Math.round(32 + f * 188)}, ${Math.round(112 + f * 48)}, ${Math.round(196 - f * 124)})`;
  }
  const f = (norm - 0.5) * 2;
  return `rgb(${Math.round(220 + f * 16)}, ${Math.round(160 - f * 96)}, ${Math.round(72 - f * 40)})`;
}

function drawGauge() {
  const { cx, cy, r } = gauge;

  // Copper manifold pipe linking cylinder right wall to pressure gauge bottom
  const pipeY = chamber.y + chamber.h * 0.5;
  ctx.strokeStyle = '#9b643b';
  ctx.lineWidth = 14 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(chamber.x + chamber.maxW + 6 * scale, pipeY);
  ctx.lineTo(cx - r + 6 * scale, cy);
  ctx.stroke();
  ctx.strokeStyle = '#d49a6a';
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(chamber.x + chamber.maxW + 6 * scale, pipeY - 3 * scale);
  ctx.lineTo(cx - r + 6 * scale, cy - 3 * scale);
  ctx.stroke();

  // Outer brass bezel & shadow
  ctx.fillStyle = 'rgba(22, 27, 36, 0.12)';
  ctx.beginPath();
  ctx.arc(cx + 4 * scale, cy + 8 * scale, r + 10 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#26303f';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 9 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fbf8f1';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9bfad';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  // Colored pressure zone arcs (135° to 405°)
  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  const arcR = r * 0.82;
  ctx.lineWidth = 9 * scale;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#2d72b5';
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, startA, startA + sweep * 0.42);
  ctx.stroke();
  ctx.strokeStyle = '#e09a2b';
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, startA + sweep * 0.42, startA + sweep * 0.74);
  ctx.stroke();
  ctx.strokeStyle = '#cf3f1e';
  ctx.beginPath();
  ctx.arc(cx, cy, arcR, startA + sweep * 0.74, startA + sweep);
  ctx.stroke();

  // Major & minor dial ticks (0 .. 400 kPa)
  ctx.font = `600 ${Math.round(11 * scale)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= 400; v += 20) {
    const a = startA + (v / 400) * sweep;
    const major = v % 100 === 0;
    const r0 = r * (major ? 0.67 : 0.74);
    const r1 = r * 0.87;
    ctx.strokeStyle = major ? '#18202c' : '#858d99';
    ctx.lineWidth = major ? 2 * scale : 1 * scale;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#18202c';
      ctx.fillText(String(v), cx + Math.cos(a) * (r * 0.54), cy + Math.sin(a) * (r * 0.54));
    }
  }

  ctx.fillStyle = '#667080';
  ctx.font = `600 ${Math.round(10 * scale)}px ${MONO}`;
  ctx.fillText('PRESSURE · kPa', cx, cy + r * 0.38);
  ctx.fillStyle = '#161b24';
  ctx.font = `700 ${Math.round(18 * scale)}px ${MONO}`;
  ctx.fillText(`${Math.round(smoothPressure)}`, cx, cy + r * 0.56);

  // Bourdon needle
  const pNorm = Math.max(0, Math.min(1, smoothPressure / 400));
  const needleA = startA + pNorm * sweep;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needleA);
  ctx.fillStyle = '#cf3f1e';
  ctx.beginPath();
  ctx.moveTo(-18 * scale, -3.5 * scale);
  ctx.lineTo(r * 0.78, 0);
  ctx.lineTo(-18 * scale, 3.5 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#1d2430';
  ctx.beginPath();
  ctx.arc(cx, cy, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d49a52';
  ctx.beginPath();
  ctx.arc(cx, cy, 4 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawSparkline() {
  const sx = chamber.x;
  const sy = chamber.y + chamber.h + 44 * scale;
  const sw = gauge.cx + gauge.r - sx;
  const sh = 112 * scale;

  ctx.fillStyle = 'rgba(255, 253, 248, 0.9)';
  ctx.strokeStyle = 'rgba(22, 27, 36, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 10 * scale);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#677080';
  ctx.font = `600 ${Math.round(10 * scale)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('REAL-TIME PRESSURE TRACE (kPa)  ·  BOYLE INVERSE VOLUME CURVE', sx + 14 * scale, sy + 10 * scale);

  if (history.length < 2) return;
  const gx = sx + 14 * scale;
  const gy = sy + 28 * scale;
  const gw = sw - 28 * scale;
  const gh = sh - 40 * scale;

  // Faint horizontal reference lines
  ctx.strokeStyle = 'rgba(22, 27, 36, 0.08)';
  ctx.beginPath();
  for (let k = 0; k <= 2; k++) {
    const ly = gy + (k / 2) * gh;
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gw, ly);
  }
  ctx.stroke();

  // Volume inverse guide curve (cobalt dashed)
  ctx.save();
  ctx.strokeStyle = 'rgba(29, 95, 163, 0.45)';
  ctx.lineWidth = 1.6 * scale;
  ctx.setLineDash([4 * scale, 4 * scale]);
  ctx.beginPath();
  for (let i = 0; i < history.length; i++) {
    const px0 = gx + (i / (history.length - 1)) * gw;
    const py0 = gy + gh - history[i].v * gh * 0.9;
    if (i === 0) ctx.moveTo(px0, py0);
    else ctx.lineTo(px0, py0);
  }
  ctx.stroke();
  ctx.restore();

  // Measured pressure curve (vermilion solid)
  ctx.strokeStyle = '#cf3f1e';
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  for (let i = 0; i < history.length; i++) {
    const px0 = gx + (i / (history.length - 1)) * gw;
    const norm = Math.max(0, Math.min(1, history[i].p / 380));
    const py0 = gy + gh - norm * gh;
    if (i === 0) ctx.moveTo(px0, py0);
    else ctx.lineTo(px0, py0);
  }
  ctx.stroke();
}

function render() {
  // Warm blueprint engineering paper background
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(22, 27, 36, 0.045)';
  ctx.lineWidth = 1;
  const step = Math.round(32 * scale);
  ctx.beginPath();
  for (let gx = 0; gx < width; gx += step) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = 0; gy < height; gy += step) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  const { x, y, maxW, h, pistonX } = chamber;
  const wallT = 12 * scale;

  // Empty swept cylinder bore behind the piston
  ctx.fillStyle = '#e4ddd0';
  ctx.fillRect(x, y, maxW, h);

  // Active pressurized gas volume background tinted subtly by pressure
  const heatAlpha = Math.max(0.04, Math.min(0.24, (smoothPressure - 80) / 900));
  ctx.fillStyle = '#18212e';
  ctx.fillRect(pistonX, y, x + maxW - pistonX, h);
  ctx.fillStyle = `rgba(217, 72, 38, ${heatAlpha})`;
  ctx.fillRect(pistonX, y, x + maxW - pistonX, h);

  // Wall collision flash arcs inside the active cylinder walls
  for (let i = 0; i < flashes.length; i++) {
    const fl = flashes[i];
    const t = fl.life / fl.maxLife;
    ctx.strokeStyle = `rgba(255, 168, 86, ${t * 0.9})`;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, (1 - t) * 16 * scale + 3 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gas molecules with velocity-mapped thermal color
  const r = MOLECULE_RADIUS * scale;
  let sumSq = 0;
  for (let i = 0; i < molecules.length; i++) {
    const m = molecules[i];
    const spd = Math.hypot(m.vx, m.vy);
    sumSq += spd * spd;
    ctx.fillStyle = speedColor(spd);
    ctx.beginPath();
    ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(m.x - r * 0.3, m.y - r * 0.3, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steel cylinder top, bottom & right walls
  ctx.fillStyle = '#2a3342';
  ctx.fillRect(x - wallT, y - wallT, maxW + wallT * 2, wallT);
  ctx.fillRect(x - wallT, y + h, maxW + wallT * 2, wallT);
  ctx.fillRect(x + maxW, y - wallT, wallT, h + wallT * 2);

  // Piston connecting rod extending leftward
  const rodH = 26 * scale;
  ctx.fillStyle = '#8b95a5';
  ctx.fillRect(x - 42 * scale, y + h * 0.5 - rodH * 0.5, pistonX - (x - 42 * scale) - 18 * scale, rodH);
  ctx.fillStyle = '#c4cdd9';
  ctx.fillRect(x - 42 * scale, y + h * 0.5 - rodH * 0.28, pistonX - (x - 42 * scale) - 18 * scale, rodH * 0.24);

  // Heavy machined brass piston head with dual sealing rings
  const headW = 28 * scale;
  ctx.fillStyle = '#c68b3e';
  ctx.fillRect(pistonX - headW, y + 2, headW, h - 4);
  ctx.fillStyle = '#e5b56b';
  ctx.fillRect(pistonX - headW + 4 * scale, y + 2, 6 * scale, h - 4);
  ctx.fillStyle = '#1f2733';
  ctx.fillRect(pistonX - headW + 13 * scale, y + 2, 4 * scale, h - 4);
  ctx.fillRect(pistonX - 7 * scale, y + 2, 4 * scale, h - 4);

  drawGauge();
  drawSparkline();

  const volFrac = (x + maxW - pistonX) / maxW;
  const rmsSpeed = Math.round(Math.sqrt(sumSq / molecules.length) * (1.7 / scale));
  pEl.textContent = `${Math.round(smoothPressure)} kPa`;
  vEl.textContent = `${volFrac.toFixed(2)} L`;
  hitsEl.textContent = String(hitsPerSec).padStart(3, '0');
  rmsEl.textContent = `${rmsSpeed} m/s`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  chamber.x = Math.round(width * 0.39);
  chamber.y = Math.round(height * 0.16);
  chamber.maxW = Math.round(width * 0.3);
  chamber.h = Math.round(height * 0.44);

  gauge.r = Math.round(Math.min(width * 0.11, height * 0.2));
  gauge.cx = Math.round(width * 0.845);
  gauge.cy = Math.round(chamber.y + chamber.h * 0.5);

  if (!initialized) {
    initialized = true;
    initSimulation();
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  let rem = elapsed;
  while (rem > 0.0005) {
    const dt = Math.min(1 / 60, rem);
    step(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

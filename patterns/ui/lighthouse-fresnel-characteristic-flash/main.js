/**
 * A dusk lighthouse with a rotating Fresnel assembly, drawn on one canvas as a pure function
 * of the clock. Two lens panels sit opposite each other and rotate continuously; the light
 * characteristic (Fl 2: flash, flash, then eclipse) gates the gain. Each flash blooms at the
 * lantern and throws a long wedge through fog bands that catch it; between flashes the lamp
 * sits dark on its ember, and after the second flash both beams sweep out to sea.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 4.0; // seconds in one characteristic cycle
const OMEGA = 1.65; // rad/s of the lens assembly
const TH0 = 1.9; // assembly angle at load
const FLASH1 = [0.95, 1.7]; // first flash window
const FLASH2 = [1.95, 2.7]; // second flash window
const FADE0 = 3.5; // when the sweep fades toward the eclipse
const MAX_BEAM = 1500; // beam length in px at 720p
const BEAM_HALF = 0.09; // rad, half the wedge angle
const STARS = 70;
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bearingEl = document.querySelector('[data-bearing]');

let w = 1;
let h = 1;
let u = 1;

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = h / 720;
}
layout();
window.addEventListener('resize', layout);

function gain(tc) {
  const bell = (t0, t1) => Math.sin(((tc - t0) / (t1 - t0)) * Math.PI);
  if (tc < FLASH1[0]) return 0.1;
  if (tc < FLASH1[1]) return bell(FLASH1[0], FLASH1[1]);
  if (tc < FLASH2[0]) return 0.1;
  if (tc < FLASH2[1]) return bell(FLASH2[0], FLASH2[1]);
  if (tc < FADE0) return 0.8;
  return 0.8 * (1 - (tc - FADE0) / (LOOP - FADE0)) + 0.05;
}

function geometry() {
  const horizon = h * 0.62;
  const tx = w * 0.78;
  const baseY = h * 0.74;
  const lanternY = h * 0.16;
  const lh = h * 0.075;
  return { horizon, tx, baseY, lanternY, lh, L: { x: tx, y: lanternY + lh * 0.55 } };
}

function drawSkySea(t) {
  const { horizon } = geometry();
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#131a30');
  sky.addColorStop(0.45, '#2c2c4e');
  sky.addColorStop(0.8, '#6e4340');
  sky.addColorStop(1, '#d08a52');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);
  for (let i = 0; i < STARS; i++) {
    const x = ((i * 97) % 1000) / 1000 * w;
    const y = ((i * 53) % 100) / 100 * horizon * 0.5;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 2.1);
    ctx.fillStyle = `rgba(226, 232, 250, ${0.12 + 0.3 * tw})`;
    ctx.fillRect(x, y, 1.6 * u, 1.6 * u);
  }
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, '#1e2e3a');
  sea.addColorStop(1, '#0b1218');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = 'rgba(214, 226, 240, 0.5)';
  ctx.fillRect(0, horizon, w, 1.5);
  for (let i = 0; i < 46; i++) {
    const x = ((i * 151) % 1000) / 1000 * w;
    const y = horizon + 8 + ((i * 89) % 100) / 100 * (h - horizon - 20);
    const a = 0.06 + 0.09 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.9));
    ctx.fillStyle = `rgba(210, 224, 240, ${a})`;
    ctx.fillRect(x, y, (8 + (i % 5) * 6) * u, 1.6 * u);
  }
}

function drawHeadland() {
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.58, h * 0.74);
  ctx.lineTo(w * 0.68, h * 0.7);
  ctx.lineTo(w * 0.84, h * 0.71);
  ctx.lineTo(w, h * 0.8);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = '#151019';
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 150, 96, 0.22)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.58, h * 0.74);
  ctx.lineTo(w * 0.68, h * 0.7);
  ctx.lineTo(w * 0.84, h * 0.71);
  ctx.lineTo(w, h * 0.8);
  ctx.stroke();
}

function drawTower() {
  const { tx, baseY, lanternY, lh } = geometry();
  const tw0 = w * 0.052;
  const tw1 = w * 0.033;
  const topY = lanternY + lh;
  const grad = ctx.createLinearGradient(tx - tw0, 0, tx + tw0, 0);
  grad.addColorStop(0, '#ecdcbd');
  grad.addColorStop(0.55, '#d3c2a0');
  grad.addColorStop(1, '#6f6350');
  ctx.beginPath();
  ctx.moveTo(tx - tw0, baseY);
  ctx.lineTo(tx - tw1, topY);
  ctx.lineTo(tx + tw1, topY);
  ctx.lineTo(tx + tw0, baseY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  for (const f of [0.32, 0.62]) {
    const y = topY + (baseY - topY) * f;
    const half = tw1 + (tw0 - tw1) * f;
    ctx.fillStyle = '#a34a32';
    ctx.fillRect(tx - half, y, half * 2, (baseY - topY) * 0.1);
  }
  // door
  ctx.fillStyle = '#241a14';
  ctx.beginPath();
  ctx.roundRect(tx - 12 * u, baseY - 52 * u, 24 * u, 52 * u, 10 * u);
  ctx.fill();
  // gallery platform and railing
  const gw = tw1 * 2.6;
  const gy = topY;
  ctx.fillStyle = '#2c2026';
  ctx.beginPath();
  ctx.roundRect(tx - gw / 2, gy - 6 * u, gw, 10 * u, 3 * u);
  ctx.fill();
  ctx.strokeStyle = '#3a2b30';
  ctx.lineWidth = 2.5 * u;
  for (let i = 0; i <= 5; i++) {
    const x = tx - gw / 2 + (gw * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x, gy - 6 * u);
    ctx.lineTo(x, gy - 30 * u);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(tx - gw / 2, gy - 30 * u);
  ctx.lineTo(tx + gw / 2, gy - 30 * u);
  ctx.stroke();
  // two small gallery lamps keep the dark frames alive
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(tx + s * gw * 0.38, gy - 12 * u, 3.2 * u, 0, TAU);
    ctx.fillStyle = 'rgba(255, 196, 110, 0.9)';
    ctx.fill();
  }
}

function drawLantern(tc, t) {
  const { tx, lanternY, lh, L } = geometry();
  const lw = w * 0.06;
  const g = gain(tc);
  // roof
  ctx.beginPath();
  ctx.moveTo(tx - lw * 0.72, lanternY);
  ctx.lineTo(tx, lanternY - lh * 0.75);
  ctx.lineTo(tx + lw * 0.72, lanternY);
  ctx.closePath();
  ctx.fillStyle = '#4a2620';
  ctx.fill();
  // glass box
  ctx.fillStyle = 'rgba(16, 16, 24, 0.85)';
  ctx.fillRect(tx - lw / 2, lanternY, lw, lh);
  ctx.strokeStyle = '#59422a';
  ctx.lineWidth = 2.5 * u;
  ctx.strokeRect(tx - lw / 2, lanternY, lw, lh);
  // rotating assembly: brass cross + two lens panels
  const rot = TH0 + t * OMEGA;
  ctx.save();
  ctx.translate(L.x, L.y);
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 3 * u;
  for (const off of [Math.PI / 4, -Math.PI / 4]) {
    const a = rot + off;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(a) * lh * 0.55, -Math.sin(a) * lh * 0.55);
    ctx.lineTo(Math.cos(a) * lh * 0.55, Math.sin(a) * lh * 0.55);
    ctx.stroke();
  }
  for (const k of [0, 1]) {
    const a = rot + k * Math.PI;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.roundRect(lh * 0.05, -lh * 0.26, lh * 0.62, lh * 0.52, lh * 0.2);
    ctx.fillStyle = `rgba(255, 236, 190, ${0.25 + 0.7 * g})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 106, 53, 0.9)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, lh * 0.16, 0, TAU);
  ctx.fillStyle = `rgba(255, 214, 140, ${0.35 + 0.65 * g})`;
  ctx.fill();
  ctx.restore();
}

function drawFog() {
  const { horizon } = geometry();
  for (let i = 0; i < 3; i++) {
    const y = horizon - 46 * u + i * 30 * u;
    const band = ctx.createLinearGradient(0, y - 16 * u, 0, y + 16 * u);
    band.addColorStop(0, 'rgba(200, 191, 174, 0)');
    band.addColorStop(0.5, `rgba(200, 191, 174, ${0.07 - i * 0.012})`);
    band.addColorStop(1, 'rgba(200, 191, 174, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, y - 16 * u, w, 32 * u);
  }
}

function drawBeams(tc, t) {
  const { L } = geometry();
  const g = gain(tc);
  if (g < 0.03) return;
  const rot = TH0 + t * OMEGA;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const k of [0, 1]) {
    const a = rot + k * Math.PI;
    const vis = Math.pow(Math.abs(Math.cos(a)), 0.6);
    const alpha = g * vis;
    if (alpha < 0.02) continue;
    const len = MAX_BEAM * u * (0.45 + 0.55 * vis);
    ctx.save();
    ctx.translate(L.x, L.y);
    ctx.rotate(a);
    for (const [half, al] of [[BEAM_HALF, 0.5 * alpha], [BEAM_HALF * 0.4, 0.55 * alpha]]) {
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, `rgba(255, 214, 150, ${al})`);
      grad.addColorStop(0.6, `rgba(255, 214, 150, ${al * 0.35})`);
      grad.addColorStop(1, 'rgba(255, 214, 150, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, -Math.tan(half) * len);
      ctx.lineTo(len, Math.tan(half) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // bloom and star flare at the lantern
  const br = (70 + 170 * g) * u;
  const bloom = ctx.createRadialGradient(L.x, L.y, 4, L.x, L.y, br);
  bloom.addColorStop(0, `rgba(255, 224, 160, ${0.85 * g})`);
  bloom.addColorStop(0.4, `rgba(255, 190, 110, ${0.3 * g})`);
  bloom.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(L.x, L.y, br, 0, TAU);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 240, 205, ${0.6 * g})`;
  const fl = br * 1.5;
  ctx.beginPath();
  ctx.moveTo(L.x - fl, L.y);
  ctx.lineTo(L.x, L.y - fl * 0.05);
  ctx.lineTo(L.x + fl, L.y);
  ctx.lineTo(L.x, L.y + fl * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L.x, L.y - fl * 0.7);
  ctx.lineTo(L.x + fl * 0.04, L.y);
  ctx.lineTo(L.x, L.y + fl * 0.7);
  ctx.lineTo(L.x - fl * 0.04, L.y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawReflection(tc, t) {
  const { horizon, tx } = geometry();
  const g = gain(tc);
  const rot = TH0 + t * OMEGA;
  let left = 0;
  for (const k of [0, 1]) {
    const a = rot + k * Math.PI;
    const d = Math.cos(a);
    if (d < -0.55) left = Math.max(left, -d);
  }
  if (left < 0.5 || g < 0.05) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const x = tx - w * 0.05 - i * w * 0.03;
    const y = horizon + 10 + ((i * 37) % Math.max(1, Math.floor(h - horizon - 40)));
    ctx.fillStyle = `rgba(255, 200, 130, ${g * 0.12 * (0.5 + 0.5 * Math.sin(t * 2 + i * 2.3))})`;
    ctx.fillRect(x, y, (10 + (i % 4) * 7) * u, 2 * u);
  }
  ctx.restore();
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  const t = (now - t0) / 1000;
  const tc = t % LOOP;
  const deg = Math.round(((((TH0 + t * OMEGA) * 180) / Math.PI) % 360 + 360) % 360);

  drawSkySea(t);
  drawReflection(tc, t);
  drawHeadland();
  drawTower();
  drawFog();
  drawBeams(tc, t);
  drawLantern(tc, t);
  bearingEl.textContent = `${String(deg).padStart(3, '0')}\u00b0`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

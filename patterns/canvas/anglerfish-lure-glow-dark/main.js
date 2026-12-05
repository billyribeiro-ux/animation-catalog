/**
 * Anglerfish lure in the dark.
 *
 * Everything is a pure function of the clock. The lure brightness is an idle pulse plus a
 * flare envelope (one flare every PERIOD seconds, each lasting about a second and a half so
 * one of any set of frames lands inside it). The flare value drives the fish's fill, teeth,
 * eye glint and the reach of the light into the plankton field. Glows are pre-rendered once
 * to a small sprite and blitted, never re-created per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.0; // seconds between flares
const FLARE_AT = 0.6; // first flare lands this early so early frames catch one
const FLARE_DUR = 1.4; // seconds each flare lasts
const PULSE_PERIOD = 1.7; // seconds of the idle pulse between flares
const PLANKTON = 110; // motes in the drift
const SNOW = 40; // slow marine-snow flecks
const LURE_REACH = 0.52; // share of min(W,H) the flare lights up
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const lumEl = document.querySelector('[data-lum]');
const motesEl = document.querySelector('[data-motes]');

let W = 1;
let H = 1;
let S = 1; // fish scale
let fishX = 0;
let fishY = 0;
let bg = null;

// Glow sprite, built once.
const GLOW_SIZE = 220;
const glowSprite = document.createElement('canvas');
glowSprite.width = GLOW_SIZE;
glowSprite.height = GLOW_SIZE;
{
  const g = glowSprite.getContext('2d');
  const grad = g.createRadialGradient(GLOW_SIZE / 2, GLOW_SIZE / 2, 0, GLOW_SIZE / 2, GLOW_SIZE / 2, GLOW_SIZE / 2);
  grad.addColorStop(0, 'rgba(214, 246, 255, 0.85)');
  grad.addColorStop(0.18, 'rgba(148, 226, 240, 0.36)');
  grad.addColorStop(0.45, 'rgba(88, 178, 204, 0.12)');
  grad.addColorStop(1, 'rgba(58, 138, 168, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
}

// Plankton and marine snow.
const px = new Float32Array(PLANKTON);
const py = new Float32Array(PLANKTON);
const ps = new Float32Array(PLANKTON);
const sx = new Float32Array(SNOW);
const sy = new Float32Array(SNOW);
const ss = new Float32Array(SNOW);
for (let i = 0; i < PLANKTON; i++) {
  px[i] = Math.random();
  py[i] = Math.random();
  ps[i] = Math.random();
}
for (let i = 0; i < SNOW; i++) {
  sx[i] = Math.random();
  sy[i] = Math.random();
  ss[i] = Math.random();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W, H) * 0.62;
  fishX = W * 0.4;
  fishY = H * 0.55;

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = b.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#060b12');
  grad.addColorStop(0.55, '#04070c');
  grad.addColorStop(1, '#010204');
  b.fillStyle = grad;
  b.fillRect(0, 0, W, H);
  const pool = b.createRadialGradient(W * 0.36, H * 0.72, 20, W * 0.36, H * 0.72, W * 0.55);
  pool.addColorStop(0, 'rgba(16, 34, 44, 0.5)');
  pool.addColorStop(1, 'rgba(16, 34, 44, 0)');
  b.fillStyle = pool;
  b.fillRect(0, 0, W, H);
}

// Flare envelope: 0..1, smooth rise and fall, one flare per PERIOD.
function flareAt(t) {
  const ph = (t - FLARE_AT) % PERIOD;
  if (ph < 0 || ph > FLARE_DUR) return 0;
  const k = Math.sin((Math.PI * ph) / FLARE_DUR);
  return k * k * (3 - 2 * k);
}

const hexCache = {};
function mix(a, b, k) {
  const key = a + b + ((k * 100) | 0);
  if (hexCache[key]) return hexCache[key];
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  const out = `rgb(${r}, ${g}, ${bl})`;
  hexCache[key] = out;
  return out;
}

function drawFish(t, g) {
  const bob = Math.sin(t * 0.7) * S * 0.02;
  const sway = Math.sin(t * 0.5) * 0.02;
  ctx.save();
  ctx.translate(fishX, fishY + bob);
  ctx.rotate(sway);
  ctx.scale(S, S);

  const body = mix('#1d2737', '#3c516b', 0.45 + 0.55 * g);
  const rim = mix('#33435c', '#6b8ca9', 0.3 + 0.7 * g);

  // Body: huge head, tapering trunk, ragged tail, open jaw.
  ctx.fillStyle = body;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.006;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0.5, -0.05);
  ctx.quadraticCurveTo(0.3, -0.25, 0.05, -0.27);
  ctx.quadraticCurveTo(-0.3, -0.27, -0.52, -0.1);
  ctx.lineTo(-0.66, -0.17);
  ctx.lineTo(-0.59, 0.0);
  ctx.lineTo(-0.66, 0.15);
  ctx.lineTo(-0.51, 0.08);
  ctx.quadraticCurveTo(-0.28, 0.18, 0.0, 0.15);
  ctx.quadraticCurveTo(0.2, 0.13, 0.28, 0.11);
  ctx.lineTo(0.44, 0.23);
  ctx.quadraticCurveTo(0.47, 0.15, 0.31, 0.05);
  ctx.lineTo(0.5, -0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mouth interior, darker than the body even on a flare.
  ctx.fillStyle = mix('#05070b', '#101822', g * 0.6);
  ctx.beginPath();
  ctx.moveTo(0.5, -0.05);
  ctx.lineTo(0.31, 0.05);
  ctx.lineTo(0.44, 0.23);
  ctx.closePath();
  ctx.fill();

  // Teeth: needle rows along both jaws.
  const teeth = 0.22 + 0.75 * g;
  ctx.fillStyle = `rgba(222, 236, 240, ${teeth.toFixed(3)})`;
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const bx = 0.475 + (0.335 - 0.475) * k;
    const by = -0.035 + 0.075 * k;
    ctx.beginPath();
    ctx.moveTo(bx - 0.008, by);
    ctx.lineTo(bx + 0.008, by);
    ctx.lineTo(bx - 0.004, by + 0.05);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    const bx = 0.345 + 0.1 * k;
    const by = 0.105 + 0.11 * k;
    ctx.beginPath();
    ctx.moveTo(bx - 0.007, by);
    ctx.lineTo(bx + 0.007, by);
    ctx.lineTo(bx + 0.005, by - 0.042);
    ctx.closePath();
    ctx.fill();
  }

  // Dorsal spines.
  ctx.strokeStyle = `rgba(140, 170, 190, ${(0.3 + 0.4 * g).toFixed(3)})`;
  ctx.lineWidth = 0.008;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const bx = -0.02 - i * 0.075;
    const by = -0.262 + i * 0.012;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 0.02, by - 0.05 - (i % 2) * 0.02);
  }
  ctx.stroke();

  // Pectoral fin.
  ctx.fillStyle = `rgba(120, 156, 178, ${(0.22 + 0.4 * g).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(0.02, 0.1);
  ctx.lineTo(-0.08, 0.2);
  ctx.lineTo(0.06, 0.16);
  ctx.closePath();
  ctx.fill();

  // Eye: almost invisible until the flare gives it a glint.
  const eyeR = 0.021;
  ctx.fillStyle = mix('#141d2b', '#243a4d', g);
  ctx.beginPath();
  ctx.arc(0.27, -0.12, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(160, 200, 220, ${(0.35 + 0.45 * g).toFixed(3)})`;
  ctx.lineWidth = 0.005;
  ctx.stroke();
  ctx.fillStyle = `rgba(200, 238, 248, ${g.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(0.264, -0.128, eyeR * 0.32, 0, Math.PI * 2);
  ctx.fill();

  // Lure stalk, swaying.
  const tipX = 0.4 + Math.sin(t * 1.3) * 0.02;
  const tipY = -0.42 + Math.cos(t * 1.1) * 0.015;
  ctx.strokeStyle = `rgba(170, 220, 235, ${(0.3 + 0.4 * g).toFixed(3)})`;
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.moveTo(0.1, -0.24);
  ctx.quadraticCurveTo(0.24, -0.47, tipX, tipY);
  ctx.stroke();

  // Bulb core; the halo is blitted in the frame pass with screen compositing.
  ctx.fillStyle = `rgba(234, 255, 255, ${(0.5 + 0.45 * g).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 0.026, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return { tipX: fishX + tipX * S, tipY: fishY + bob + tipY * S };
}

let lastLum = -1;
let lastMotes = -1;
let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - last);
  last = now;
  const g = flareAt(now);
  const p = 0.5 + 0.5 * Math.sin((now * Math.PI * 2) / PULSE_PERIOD);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // Marine snow, behind the fish.
  ctx.fillStyle = 'rgba(88, 106, 122, 0.35)';
  for (let i = 0; i < SNOW; i++) {
    sy[i] += (4 + ss[i] * 5) * dt * 0.016;
    if (sy[i] > 1.02) sy[i] = -0.02;
    ctx.globalAlpha = 0.25 + 0.3 * g * (1 - Math.abs(sx[i] - 0.4));
    ctx.fillRect(sx[i] * W, sy[i] * H, 3, 3);
  }
  ctx.globalAlpha = 1;

  const lure = drawFish(now, g);

  // Plankton, lit by the flare within reach of the lure.
  const reach = Math.min(W, H) * LURE_REACH;
  let lit = 0;
  ctx.fillStyle = '#a5dae3';
  for (let i = 0; i < PLANKTON; i++) {
    py[i] -= (3 + ps[i] * 5) * dt * 0.016;
    px[i] += Math.sin(now * 0.25 + ps[i] * 43) * 0.00035;
    if (py[i] < -0.02) py[i] = 1.02;
    if (px[i] > 1.02) px[i] = -0.02;
    if (px[i] < -0.02) px[i] = 1.02;
    const x = px[i] * W;
    const y = py[i] * H;
    const tw = 0.5 + 0.5 * Math.sin(now * (0.6 + ps[i] * 1.4) + ps[i] * 90);
    const d = Math.hypot(x - lure.tipX, y - lure.tipY);
    const boost = g * Math.max(0, 1 - d / reach);
    const a = 0.09 + 0.13 * tw + 0.6 * boost;
    if (boost > 0.15) lit++;
    ctx.globalAlpha = Math.min(0.9, a);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const litCount = Math.round(lit);
  if (litCount !== lastMotes) {
    lastMotes = litCount;
    motesEl.textContent = String(litCount).padStart(3, '0');
  }
  const lum = Math.round((0.25 + 0.4 * p + 1.6 * g) * 10);
  if (lum !== lastLum) {
    lastLum = lum;
    lumEl.textContent = String(lum).padStart(2, '0');
  }

  // Lure halo: pre-rendered sprite, blitted with screen compositing at pulse/flare sizes.
  ctx.globalCompositeOperation = 'lighter';
  const haloSize = (S * (0.16 + 0.08 * p) + g * S * 0.55) * (0.92 + 0.08 * Math.sin(now * 5));
  ctx.globalAlpha = Math.min(1, 0.22 + 0.26 * p + 0.75 * g);
  ctx.drawImage(glowSprite, lure.tipX - haloSize / 2, lure.tipY - haloSize / 2, haloSize, haloSize);
  const poolSize = Math.max(W, H) * (0.4 + 0.35 * g);
  ctx.globalAlpha = 0.09 + 0.12 * g;
  ctx.drawImage(glowSprite, lure.tipX - poolSize / 2, lure.tipY - poolSize / 2, poolSize, poolSize);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);

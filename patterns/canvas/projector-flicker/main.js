/**
 * Old 16mm projector flicker.
 *
 * Simulates an aging carbon-arc / tungsten projector throwing a rounded 16mm gate aperture onto
 * a dark screening wall: unstable lamp brightness surges, warm-to-cool color temperature shifts,
 * a rolling out-of-sync dark shutter bar, mechanical pulldown claw bounce, halation bloom and
 * slow floating dust motes catching the projector beam. All radial gradients are pre-baked on
 * resize so no gradients are allocated in the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHUTTER_FPS = 18; // mechanical pulldown cadence
const FLICKER_DEPTH = 0.44; // total amplitude of lamp brightness variation (0..0.6)
const SHUTTER_BAR_SPEED = 0.42; // screen heights per second for the rolling shutter bar
const CLAW_JITTER = 3.2; // max px of vertical frame-pull instability
const MOTE_COUNT = 54; // floating dust specks drifting through the beam
const IMAGE_SRC = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const lampEl = document.querySelector('[data-lamp]');
const kelvinEl = document.querySelector('[data-kelvin]');
const shutterEl = document.querySelector('[data-shutter]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const gate = { x: 0, y: 0, w: 1, h: 1, r: 16 };

// Pre-baked offscreen canvases (zero per-frame gradient or canvas allocation).
const frameCanvas = document.createElement('canvas');
const frameCtx = frameCanvas.getContext('2d');
const haloCanvas = document.createElement('canvas');
const haloCtx = haloCanvas.getContext('2d');
const lensVignette = document.createElement('canvas');
const lensCtx = lensVignette.getContext('2d');
const barCanvas = document.createElement('canvas');
const barCtx = barCanvas.getContext('2d');

const sourceImg = new Image();
let imageReady = false;

function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Dust motes drifting across the warm projection cone.
const motes = Array.from({ length: MOTE_COUNT }, (_, i) => ({
  x: hash(i * 17 + 1),
  y: hash(i * 17 + 2),
  vx: 0.008 + hash(i * 17 + 3) * 0.016,
  vy: -0.006 + hash(i * 17 + 4) * 0.012,
  size: 1.1 + hash(i * 17 + 5) * 2.8,
  phase: hash(i * 17 + 6) * Math.PI * 2,
}));

function bakeProjectedFrame() {
  const fw = Math.max(1, Math.round(gate.w));
  const fh = Math.max(1, Math.round(gate.h));
  frameCanvas.width = fw;
  frameCanvas.height = fh;

  frameCtx.fillStyle = '#241e17';
  frameCtx.fillRect(0, 0, fw, fh);

  if (imageReady) {
    const scale = Math.max(fw / sourceImg.naturalWidth, fh / sourceImg.naturalHeight) * 1.04;
    const dw = sourceImg.naturalWidth * scale;
    const dh = sourceImg.naturalHeight * scale;
    frameCtx.drawImage(sourceImg, (fw - dw) * 0.5, (fh - dh) * 0.5, dw, dh);
  } else {
    const g = frameCtx.createLinearGradient(0, 0, fw, fh);
    g.addColorStop(0, '#c69356');
    g.addColorStop(0.5, '#62452b');
    g.addColorStop(1, '#1f1610');
    frameCtx.fillStyle = g;
    frameCtx.fillRect(0, 0, fw, fh);
  }

  // Slight warm tungsten contrast grade.
  frameCtx.save();
  frameCtx.globalCompositeOperation = 'multiply';
  frameCtx.fillStyle = '#f2dec0';
  frameCtx.fillRect(0, 0, fw, fh);
  frameCtx.restore();
}

function bakeOptics() {
  // 1. Pre-baked wall halation + projector beam glow.
  haloCanvas.width = Math.max(1, Math.round(width));
  haloCanvas.height = Math.max(1, Math.round(height));
  haloCtx.clearRect(0, 0, haloCanvas.width, haloCanvas.height);

  const cx = gate.x + gate.w * 0.5;
  const cy = gate.y + gate.h * 0.5;
  const rad = Math.max(gate.w, gate.h) * 0.88;
  const halo = haloCtx.createRadialGradient(cx, cy, gate.h * 0.2, cx, cy, rad);
  halo.addColorStop(0, 'rgba(255, 206, 138, 0.52)');
  halo.addColorStop(0.5, 'rgba(226, 152, 74, 0.22)');
  halo.addColorStop(1, 'rgba(20, 14, 9, 0)');
  haloCtx.fillStyle = halo;
  haloCtx.fillRect(0, 0, haloCanvas.width, haloCanvas.height);

  // Subtle diagonal projector light cone entering from top-left.
  const cone = haloCtx.createLinearGradient(0, 0, cx + gate.w * 0.3, cy + gate.h * 0.3);
  cone.addColorStop(0, 'rgba(255, 219, 162, 0.14)');
  cone.addColorStop(0.55, 'rgba(255, 204, 134, 0.06)');
  cone.addColorStop(1, 'rgba(255, 185, 110, 0)');
  haloCtx.fillStyle = cone;
  haloCtx.beginPath();
  haloCtx.moveTo(0, 0);
  haloCtx.lineTo(gate.x + gate.w, gate.y);
  haloCtx.lineTo(gate.x + gate.w, gate.y + gate.h);
  haloCtx.lineTo(gate.x, gate.y + gate.h);
  haloCtx.closePath();
  haloCtx.fill();

  // 2. Pre-baked optical lens vignette inside the 16mm gate.
  const fw = Math.max(1, Math.round(gate.w));
  const fh = Math.max(1, Math.round(gate.h));
  lensVignette.width = fw;
  lensVignette.height = fh;
  lensCtx.clearRect(0, 0, fw, fh);

  const r = Math.hypot(fw * 0.5, fh * 0.5);
  const v = lensCtx.createRadialGradient(fw * 0.5, fh * 0.48, r * 0.22, fw * 0.5, fh * 0.5, r * 0.98);
  v.addColorStop(0, 'rgba(255, 236, 198, 0.16)');
  v.addColorStop(0.55, 'rgba(18, 12, 8, 0.06)');
  v.addColorStop(1, 'rgba(6, 4, 3, 0.78)');
  lensCtx.fillStyle = v;
  lensCtx.fillRect(0, 0, fw, fh);

  // 3. Pre-baked soft horizontal shutter bar band.
  barCanvas.width = 4;
  barCanvas.height = Math.max(1, Math.round(fh * 0.48));
  const bg = barCtx.createLinearGradient(0, 0, 0, barCanvas.height);
  bg.addColorStop(0, 'rgba(5, 4, 3, 0)');
  bg.addColorStop(0.32, 'rgba(5, 4, 3, 0.58)');
  bg.addColorStop(0.5, 'rgba(5, 4, 3, 0.76)');
  bg.addColorStop(0.68, 'rgba(5, 4, 3, 0.58)');
  bg.addColorStop(1, 'rgba(5, 4, 3, 0)');
  barCtx.fillStyle = bg;
  barCtx.fillRect(0, 0, 4, barCanvas.height);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // 4:3 Academy 16mm projected screen positioned cleanly on the right of the hero.
  const wide = width >= 900;
  const maxW = wide ? width * 0.56 : width * 0.88;
  const maxH = height * 0.74;
  let gw = maxW;
  let gh = gw * 0.72;
  if (gh > maxH) {
    gh = maxH;
    gw = gh / 0.72;
  }
  gate.w = Math.round(gw);
  gate.h = Math.round(gh);
  gate.x = wide ? Math.round(width - gate.w - width * 0.055) : Math.round((width - gate.w) * 0.5);
  gate.y = Math.round((height - gate.h) * 0.5);
  gate.r = Math.round(Math.min(gate.w, gate.h) * 0.042);

  bakeProjectedFrame();
  bakeOptics();
}

function render(nowSec) {
  const step = Math.floor(nowSec * SHUTTER_FPS);

  // Compound flicker: slow carbon-arc lamp surge (~1.7s) + fast rotary shutter flutter.
  const arcWave = 0.5 + 0.5 * Math.sin(nowSec * 3.6 + 0.4);
  const shutterPulse = 0.5 + 0.5 * Math.sin(nowSec * 19.5) * Math.cos(nowSec * 7.3);
  const stepNoise = hash(step * 43 + 11);
  const lamp = Math.max(
    0.42,
    Math.min(1.18, 1.04 - FLICKER_DEPTH * (0.58 * (1 - arcWave) + 0.24 * (1 - shutterPulse) + 0.18 * stepNoise))
  );

  // Mechanical claw bounce (vertical pulldown wobble).
  const jitterY = (hash(step * 43 + 29) - 0.5) * 2 * CLAW_JITTER;
  const jitterX = (hash(step * 43 + 31) - 0.5) * CLAW_JITTER * 0.45;

  // 1. Dark screening-room wall.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#080706';
  ctx.fillRect(0, 0, width, height);

  // 2. Pulsing wall halation & projector light cone (scales directly with lamp output).
  ctx.save();
  ctx.globalAlpha = Math.max(0.22, Math.min(1, lamp * 0.92));
  ctx.drawImage(haloCanvas, 0, 0, width, height);
  ctx.restore();

  // 3. Soft warm outer gate glow border.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(gate.x - 4, gate.y - 4, gate.w + 8, gate.h + 8, gate.r + 3);
  ctx.strokeStyle = `rgba(255, 208, 146, ${0.14 + lamp * 0.22})`;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // 4. Rounded 16mm gate aperture containing the projected film frame.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(gate.x, gate.y, gate.w, gate.h, gate.r);
  ctx.clip();

  ctx.fillStyle = '#050403';
  ctx.fillRect(gate.x, gate.y, gate.w, gate.h);

  // Projected frame modulated by lamp brightness.
  ctx.globalAlpha = Math.min(1, lamp);
  ctx.drawImage(frameCanvas, gate.x + jitterX - 3, gate.y + jitterY - 3, gate.w + 6, gate.h + 6);

  // Warm tungsten bloom on lamp surge / cool shadow drop on dip.
  if (lamp > 0.85) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = (lamp - 0.85) * 1.15;
    ctx.fillStyle = '#ffbe70';
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.globalAlpha = (0.85 - lamp) * 0.85;
    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
  }

  // Rolling out-of-sync horizontal shutter bar sweeping across the gate.
  const barTravel = gate.h + barCanvas.height;
  const barY = gate.y - barCanvas.height + ((nowSec * SHUTTER_BAR_SPEED * gate.h) % barTravel);
  ctx.globalAlpha = 0.42 + (1 - arcWave) * 0.48;
  ctx.drawImage(barCanvas, gate.x, barY, gate.w, barCanvas.height);

  // Occasional subtle splice flash bar near bottom/top edge.
  if (step % 17 === 0) {
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#fff1d4';
    ctx.fillRect(gate.x, gate.y + gate.h * (0.1 + hash(step + 7) * 0.8), gate.w, 2.5);
  }

  // Pre-baked circular optical lens vignette inside the gate.
  ctx.globalAlpha = 1;
  ctx.drawImage(lensVignette, gate.x, gate.y, gate.w, gate.h);
  ctx.restore();

  // 5. Subtle mechanical gate edge framing.
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(gate.x + 0.5, gate.y + 0.5, gate.w - 1, gate.h - 1, gate.r);
  ctx.stroke();

  // 6. Floating dust motes drifting across the glowing beam.
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const mx = ((m.x + nowSec * m.vx) % 1) * width;
    const my = (((m.y + nowSec * m.vy) % 1) + 1) % 1 * height;
    // Brighter inside the cone/gate, dim in the shadow wall.
    const nearGate = mx > gate.x - 180 && my > gate.y - 120 && my < gate.y + gate.h + 120;
    const twinkle = 0.45 + 0.55 * Math.sin(nowSec * 4.2 + m.phase);
    const alpha = (nearGate ? 0.46 : 0.1) * twinkle * lamp;
    ctx.fillStyle = `rgba(255, 228, 184, ${alpha})`;
    ctx.beginPath();
    ctx.arc(mx, my, m.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Live optical telemetry.
  const pct = Math.round(lamp * 100);
  const kelvin = Math.round(2560 + lamp * 520);
  const angle = Math.round(162 + arcWave * 22);
  if (lampEl) lampEl.textContent = `${pct}%`;
  if (kelvinEl) kelvinEl.textContent = `${kelvin}K`;
  if (shutterEl) shutterEl.textContent = `${angle} DEG`;
}

new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  bakeProjectedFrame();
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);

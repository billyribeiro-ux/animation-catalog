/**
 * Neon tube snake. A closed harmonic spline deforms slowly while a head point laps it at
 * constant speed; the ribbon is the arc of the spline just behind the head, stroked in three
 * additive passes (wide halo, mid glow, hot core) with per-segment taper. A squashed mirror
 * of the path below the floor line reads as a wet street, and the tube flickers on a slow
 * period like aging gas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SECONDS = 7.5; // seconds for one full lap of the spline
const SAMPLES = 132;      // segments in the ribbon
const TAIL_ARC = 2.5;     // radians of spline the ribbon spans
const TUBE = 7;           // px core tube width
const HALO = 30;          // px outer halo width
const FLICKER_EVERY = 5.2; // seconds between flicker bursts
const FLICKER_LEN = 1.0;  // length of one burst
const FLOOR = 0.84;       // floor line as a fraction of height
const REFLECT = 0.5;      // how much the reflection is squashed
const GLOW = '#31ff9d';
const CORE = '#eafff6';
const GHOST = '#3fd2ff';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const px = new Float32Array(SAMPLES + 1);
const py = new Float32Array(SAMPLES + 1);
const rx = new Float32Array(SAMPLES + 1);
const ry = new Float32Array(SAMPLES + 1);
const pt = { x: 0, y: 0 };
let W = 1;
let H = 1;
let unit = 1;
let floorY = 0;
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');

// The head glow is one baked sprite, blitted additively — no gradients inside the loop.
const headSprite = document.createElement('canvas');
headSprite.width = 160;
headSprite.height = 160;
{
  const g = headSprite.getContext('2d');
  const rg = g.createRadialGradient(80, 80, 0, 80, 80, 80);
  rg.addColorStop(0, 'rgba(240, 255, 248, 0.95)');
  rg.addColorStop(0.22, 'rgba(140, 255, 200, 0.5)');
  rg.addColorStop(0.55, 'rgba(49, 255, 157, 0.16)');
  rg.addColorStop(1, 'rgba(49, 255, 157, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 160, 160);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.4, Math.min(W / 1280, H / 720)));
  floorY = H * FLOOR;
  bg.width = canvas.width;
  bg.height = canvas.height;
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = bctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1210');
  sky.addColorStop(0.6, '#070b0d');
  sky.addColorStop(1, '#04070a');
  bctx.fillStyle = sky;
  bctx.fillRect(0, 0, W, H);
  const sheen = bctx.createLinearGradient(0, floorY, 0, H);
  sheen.addColorStop(0, 'rgba(120, 255, 200, 0.05)');
  sheen.addColorStop(0.4, 'rgba(120, 255, 200, 0.015)');
  sheen.addColorStop(1, 'rgba(4, 7, 10, 0)');
  bctx.fillStyle = sheen;
  bctx.fillRect(0, floorY, W, H - floorY);
  bctx.fillStyle = 'rgba(140, 255, 210, 0.1)';
  bctx.fillRect(0, floorY, W, 1);
}

function spline(u, t, out) {
  const cx = W * 0.5;
  const cy = H * 0.4;
  const ax = W * (0.3 + 0.02 * Math.sin(t * 0.19));
  const ay = H * 0.235;
  const a = u + 0.24 * Math.sin(t * 0.33);
  out.x = cx + ax * Math.sin(a) + W * 0.05 * Math.sin(2 * u - t * 0.27);
  out.y = cy + ay * Math.sin(2 * u) * (0.85 + 0.15 * Math.sin(t * 0.23)) + H * 0.05 * Math.cos(3 * u + t * 0.29);
}

function flicker(t) {
  const cyc = t % FLICKER_EVERY;
  if (cyc > FLICKER_EVERY - FLICKER_LEN) {
    const k = (cyc - (FLICKER_EVERY - FLICKER_LEN)) / FLICKER_LEN;
    return 1 - 0.5 * Math.abs(Math.sin(t * 41)) * Math.sin(k * Math.PI);
  }
  return 1;
}

function strokePath(xa, ya, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(xa[0], ya[0]);
  for (let i = 1; i <= SAMPLES; i++) ctx.lineTo(xa[i], ya[i]);
  ctx.stroke();
}

function taperPass(color, width, alpha, flick) {
  ctx.strokeStyle = color;
  for (let i = 0; i < SAMPLES; i++) {
    const k = 1 - i / SAMPLES;
    ctx.globalAlpha = alpha * (0.2 + 0.8 * k * k) * flick;
    ctx.lineWidth = Math.max(1, width * (0.2 + 0.8 * k));
    ctx.beginPath();
    ctx.moveTo(px[i], py[i]);
    ctx.lineTo(px[i + 1], py[i + 1]);
    ctx.stroke();
  }
}

function paint(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bg, 0, 0, W, H);

  const u0 = (t / LOOP_SECONDS) * TAU;
  for (let i = 0; i <= SAMPLES; i++) {
    spline(u0 - (i * TAIL_ARC) / SAMPLES, t, pt);
    px[i] = pt.x;
    py[i] = pt.y;
    rx[i] = pt.x;
    ry[i] = floorY + (floorY - pt.y) * REFLECT;
  }

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const flick = flicker(t);
  strokePath(rx, ry, GHOST, 16 * unit, 0.08 * flick);
  strokePath(rx, ry, GHOST, 6 * unit, 0.14 * flick);
  taperPass(GLOW, HALO * unit, 0.1, flick);
  taperPass(GLOW, TUBE * 2.6 * unit, 0.28, flick);
  taperPass(CORE, TUBE * unit, 1, flick);

  const size = 130 * unit;
  ctx.globalAlpha = 0.85 * flick;
  ctx.drawImage(headSprite, px[0] - size / 2, py[0] - size / 2, size, size);
  ctx.globalAlpha = flick;
  ctx.fillStyle = CORE;
  ctx.beginPath();
  ctx.arc(px[0], py[0], 3.2 * unit, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  last = t;
  paint(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
paint(0);
requestAnimationFrame(frame);

/**
 * Caustic cardioid. A rim-mounted source fans rays across a mirrored cup; every ray reflects
 * once off the wall and its chord is stroked additively, one stroke per ray so overlapping
 * segments accumulate brightness. The envelope of all those chords is a true cardioid, and
 * the whole figure turns slowly with the source.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const RAYS = 170;
const SPIN = 0.42;         // rad/s — how fast the source rides the rim
const CUP_R = 0.36;        // cup radius, share of the smaller viewport side
const CENTER = [0.62, 0.5];
const RAY_ALPHA = 0.05;    // alpha per reflected chord
const CHORD_W = 1.2;
const HOT_ALPHA = 0.022;   // soft second pass that blooms the envelope
const HOT_W = 2.6;
const CUP = '#0c0a07';
const RAY = 'rgb(255, 205, 150)';
const HOT = 'rgb(255, 236, 200)';
const GOLD = 'rgba(255, 205, 150, 0.55)';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function makeGlow(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const SPRITE = makeGlow(128, 'rgba(255, 240, 214, 0.9)', 'rgba(255, 240, 214, 0)');

let W = 1;
let H = 1;
let CX = 0;
let CY = 0;
let R0 = 1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  CX = W * CENTER[0];
  CY = H * CENTER[1];
  R0 = CUP_R * Math.min(W, H);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const sig = t * SPIN;

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = CUP;
  ctx.fillRect(0, 0, W, H);

  const sx = CX + Math.cos(sig) * R0;
  const sy = CY + Math.sin(sig) * R0;

  ctx.globalCompositeOperation = 'lighter';

  // Incoming fan from the rim source — one batched path, kept dim.
  ctx.strokeStyle = RAY;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.028;
  ctx.beginPath();
  for (let j = 0; j < RAYS; j++) {
    const ua = sig + Math.PI - Math.PI / 2 + (Math.PI * (j + 0.5)) / RAYS;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ua) * R0 * 2, sy + Math.sin(ua) * R0 * 2);
  }
  ctx.stroke();

  // One reflected chord per stroke so overlapping chords brighten the envelope.
  ctx.lineWidth = CHORD_W;
  ctx.globalAlpha = RAY_ALPHA;
  for (let j = 0; j < RAYS; j++) {
    const ux = Math.cos(sig + Math.PI - Math.PI / 2 + (Math.PI * (j + 0.5)) / RAYS);
    const uy = Math.sin(sig + Math.PI - Math.PI / 2 + (Math.PI * (j + 0.5)) / RAYS);
    const proj = (sx - CX) * ux + (sy - CY) * uy;
    const tHit = -2 * proj;
    if (tHit <= 0) continue;
    const px = sx + ux * tHit;
    const py = sy + uy * tHit;
    const nx = (px - CX) / R0;
    const ny = (py - CY) / R0;
    const dn = ux * nx + uy * ny;
    const rx = ux - 2 * dn * nx;
    const ry = uy - 2 * dn * ny;
    const t2 = -2 * ((px - CX) * rx + (py - CY) * ry);
    if (t2 <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + rx * t2, py + ry * t2);
    ctx.stroke();
  }

  // Wide soft pass over the same chords to bloom the envelope.
  ctx.lineWidth = HOT_W;
  ctx.globalAlpha = HOT_ALPHA;
  ctx.strokeStyle = HOT;
  for (let j = 0; j < RAYS; j += 2) {
    const ux = Math.cos(sig + Math.PI - Math.PI / 2 + (Math.PI * (j + 0.5)) / RAYS);
    const uy = Math.sin(sig + Math.PI - Math.PI / 2 + (Math.PI * (j + 0.5)) / RAYS);
    const proj = (sx - CX) * ux + (sy - CY) * uy;
    const tHit = -2 * proj;
    if (tHit <= 0) continue;
    const px = sx + ux * tHit;
    const py = sy + uy * tHit;
    const nx = (px - CX) / R0;
    const ny = (py - CY) / R0;
    const dn = ux * nx + uy * ny;
    const rx = ux - 2 * dn * nx;
    const ry = uy - 2 * dn * ny;
    const t2 = -2 * ((px - CX) * rx + (py - CY) * ry);
    if (t2 <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + rx * t2, py + ry * t2);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';

  // The cup: wall, inner shading ring and tick marks.
  ctx.beginPath();
  ctx.arc(CX, CY, R0, 0, TAU);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, R0 - 5, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 205, 150, 0.08)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 205, 150, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < 48; k++) {
    const a = (k * TAU) / 48;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.moveTo(CX + c * (R0 - 12), CY + s * (R0 - 12));
    ctx.lineTo(CX + c * (R0 - (k % 4 === 0 ? 20 : 16)), CY + s * (R0 - (k % 4 === 0 ? 20 : 16)));
  }
  ctx.stroke();

  // The lamp riding the rim.
  const glow = R0 * 0.32;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(SPRITE, sx - glow / 2, sy - glow / 2, glow, glow);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgb(255, 244, 224)';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, TAU);
  ctx.fill();

  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);

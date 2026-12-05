/**
 * Fallstreak hole-punch cloud. The cirrus deck is a baked offscreen texture; each frame it
 * is copied to a work canvas and a wobbly perspective ellipse is erased out of it with
 * destination-out, revealing the darker sky beneath. Ice crystals are stateless particles
 * hanging on rim angles, falling, swaying and twinkling; wisps of fallstreak drift down
 * inside the hole. The hole grows, then heals, on one loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 20;          // seconds for grow + heal
const WARMUP = 5.5;       // seconds into the cycle when the page opens
const HOLE_MAX = 0.36;    // hole semi-major axis, share of the viewport min side
const SQUASH = 0.36;      // perspective squash of the ellipse
const CRYSTAL_COUNT = 460;
const FALL = 26;          // px/s base ice fall speed
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 86053;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const step01 = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

function makeBlob(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},0.9)`);
  grad.addColorStop(0.55, `rgba(${rgb},0.35)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
function makeStreak() {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 150;
  const g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 150);
  v.addColorStop(0, 'rgba(238,246,255,0)');
  v.addColorStop(0.45, 'rgba(238,246,255,0.55)');
  v.addColorStop(1, 'rgba(238,246,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 28, 150);
  const h = g.createLinearGradient(0, 0, 28, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.5, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = h;
  g.fillRect(0, 0, 28, 150);
  return c;
}
const CLUMP = makeBlob('255,255,255');
const CLUMP_DARK = makeBlob('120,140,160');
const WISP = makeStreak();

const CRYSTALS = [];
for (let i = 0; i < CRYSTAL_COUNT; i++) {
  const onRim = i < CRYSTAL_COUNT * 0.6;
  CRYSTALS.push({
    phi: rnd() * TAU,
    rad: onRim ? 1 + (rnd() - 0.5) * 0.08 : 0.15 + 0.8 * rnd(),
    sp: 0.7 + 0.6 * rnd(),
    off: rnd() * 400,
    tw: 3 + 5 * rnd(),
    ph: rnd() * TAU,
    side: rnd() > 0.5 ? 1 : -1,
  });
}

let width = 1;
let height = 1;
let RXMAX = 10;
let deckTex = null;
let deckWork = null;
let dctx = null;
let underGrad = null;
let warmGrad = null;
const HC = { x: 0, y: 0 };

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  RXMAX = Math.min(width, height) * HOLE_MAX;
  HC.x = width * 0.52;
  HC.y = height * 0.4;

  deckTex = document.createElement('canvas');
  deckTex.width = Math.round(width * DPR);
  deckTex.height = Math.round(height * DPR);
  const g = deckTex.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const base = g.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#e6eaf0');
  base.addColorStop(1, '#c6d0d9');
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i++) {
    g.globalAlpha = 0.1 + 0.16 * rnd();
    const bw = 60 + rnd() * 190;
    g.drawImage(CLUMP, rnd() * width - bw / 2, rnd() * height - bw / 2, bw, bw * (0.45 + rnd() * 0.5));
  }
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.05 + 0.07 * rnd();
    const bw = 90 + rnd() * 230;
    g.drawImage(CLUMP_DARK, rnd() * width - bw / 2, rnd() * height - bw / 2, bw, bw * (0.4 + rnd() * 0.45));
  }
  g.globalAlpha = 1;
  const vig = g.createLinearGradient(width, 0, width * 0.4, height * 0.5);
  vig.addColorStop(0, 'rgba(96,112,134,0.22)');
  vig.addColorStop(1, 'rgba(96,112,134,0)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  deckWork = document.createElement('canvas');
  deckWork.width = deckTex.width;
  deckWork.height = deckTex.height;
  dctx = deckWork.getContext('2d');
  dctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  underGrad = ctx.createLinearGradient(0, 0, 0, height);
  underGrad.addColorStop(0, '#54677d');
  underGrad.addColorStop(1, '#8ea3b5');
  warmGrad = ctx.createLinearGradient(width, 0, width * 0.45, height * 0.6);
  warmGrad.addColorStop(0, 'rgba(255,220,180,0.14)');
  warmGrad.addColorStop(1, 'rgba(255,220,180,0)');
}

function traceHole(c, rx, ry, rot, scale) {
  c.beginPath();
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * TAU;
    const rad = 1 + 0.07 * Math.sin(3 * a + rot) + 0.05 * Math.sin(7 * a - rot * 1.6);
    const x = HC.x + Math.cos(a) * rx * rad * scale;
    const y = HC.y + Math.sin(a) * ry * rad * scale;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

function draw(nowMs) {
  const wall = nowMs / 1000;
  const s = ((wall + WARMUP) % LOOP) / LOOP;
  const grow = s < 0.62 ? step01(s / 0.62) : 1 - step01((s - 0.62) / 0.38);
  const rx = RXMAX * (0.05 + 0.95 * grow);
  const ry = rx * SQUASH;
  const rot = wall * 0.15;
  const open = step01(grow * 3);

  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, width, height);
  dctx.drawImage(deckTex, 0, 0, width, height);
  dctx.globalCompositeOperation = 'destination-out';
  dctx.fillStyle = '#000';
  traceHole(dctx, rx, ry, rot, 1);
  dctx.fill();
  dctx.globalCompositeOperation = 'source-over';

  ctx.globalAlpha = 1;
  ctx.fillStyle = underGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(deckWork, 0, 0, width, height);
  ctx.fillStyle = warmGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  traceHole(ctx, rx, ry, rot, 1);
  ctx.clip();
  ctx.globalAlpha = 0.12 * open;
  ctx.fillStyle = '#dfe7ee';
  ctx.fillRect(HC.x - rx, HC.y - ry * 0.5 + Math.sin(wall * 0.2) * 6, rx * 2, ry * 0.4);
  ctx.globalAlpha = 0.08 * open;
  ctx.fillRect(HC.x - rx * 0.8, HC.y + ry * 0.3 + Math.cos(wall * 0.16) * 8, rx * 1.6, ry * 0.35);
  ctx.globalAlpha = 0.16 * open;
  for (let i = 0; i < 7; i++) {
    const wx = HC.x + (i - 3) * rx * 0.17;
    const fall = (wall * 16 + i * 80) % (ry * 2.2 + 60);
    ctx.drawImage(WISP, wx - 14, HC.y - ry * 0.5 + fall - 70, 28, 150);
  }
  ctx.restore();

  ctx.fillStyle = '#eef6ff';
  const maxFall = ry * 1.6 + 90;
  for (let i = 0; i < CRYSTALS.length; i++) {
    const c = CRYSTALS[i];
    const a0 = c.phi + rot * 0.3;
    const bx = HC.x + Math.cos(a0) * rx * c.rad;
    const by = HC.y + Math.sin(a0) * ry * c.rad;
    const fall = (wall * FALL * c.sp + c.off) % maxFall;
    const p = fall / maxFall;
    const x = bx + Math.sin(wall * 0.9 + c.ph) * 5 * p + p * p * 12 * c.side;
    const y = by + fall;
    const tw = Math.sin(wall * c.tw + c.ph);
    ctx.globalAlpha = open * (1 - p) * (0.3 + 0.7 * tw * tw) * 0.85;
    ctx.fillRect(x, y, 1.8, 1.8);
  }

  ctx.globalAlpha = 0.55 * open;
  ctx.strokeStyle = '#f7fafd';
  ctx.lineWidth = 6;
  traceHole(ctx, rx, ry, rot, 1.015);
  ctx.stroke();
  ctx.globalAlpha = 0.3 * open;
  ctx.strokeStyle = '#3b4a5e';
  ctx.lineWidth = 5;
  traceHole(ctx, rx, ry, rot, 0.955);
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.3 * open;
  ctx.strokeStyle = 'rgba(255,224,190,0.8)';
  ctx.lineWidth = 2.5;
  traceHole(ctx, rx, ry, rot, 1.03);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;

  phaseEl.textContent = grow > 0.98 ? 'widening' : grow > 0.5 ? 'expanding' : grow > 0.08 ? 'closing' : 'seeded';
  readoutEl.textContent = `Ø ${((rx / RXMAX) * 1.6 + 0.08).toFixed(2)} km · fall ${(FALL / 4).toFixed(0)} m/s`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

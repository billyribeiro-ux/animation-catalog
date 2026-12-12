/**
 * Flocking poster. The headline starts as flat printed ink; an electrostatic charge bar
 * sweeps across it and thousands of sampled fibers stand up out of the letterforms,
 * carpeting them in a velvet nap that rakes the light. The plush layer is prerendered and
 * revealed by the sweep, so the per-frame cost stays small; after the pass a slow sheen
 * crossfades two lightings of the nap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PLUSH'; // headline the flock carpets
const WORD_FRAC = 0.30; // headline size as a share of viewport height
const SWEEP_START = 0.5; // s in when the charge bar enters the word
const SWEEP_END = 1.85; // s in when the pass leaves the word
const FIBER_COUNT = 16000; // fibers sampled into the letterforms
const SHEEN_SPEED = 0.85; // rad/s of the post-pass light rake
const SEED = 5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", sans-serif';

let W = 1, H = 1, U = 1;
let wordSize = 60, wordW = 0, wordX0 = 0, wordBaseline = 0, capTop = 0;
let fibers = [], glints = [], shMinA = 0, shMaxA = 1, shMinB = 0, shMaxB = 1;
let maskData = null, dilateData = null;
let flat = null, plushA = null, plushB = null;
let bgGrad = null, blobV = null, blobC = null, bandSprite = null;
let rng = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBlob(color, size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, size, size);
  return c;
}

function alphaAt(data, x, y) {
  const xi = clamp(Math.round(x), 0, W - 1);
  const yi = clamp(Math.round(y), 0, H - 1);
  return data[(yi * W + xi) * 4 + 3];
}

function layout() {
  rng = mulberry(SEED);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.72, 1.25);

  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#130b24');
  bgGrad.addColorStop(1, '#0a0616');
  blobV = makeBlob('rgba(124,58,237,1)', 680);
  blobC = makeBlob('rgba(34,211,238,1)', 600);

  // Headline metrics.
  let size = WORD_FRAC * H;
  ctx.font = `900 ${size}px "Mona Sans Var"`;
  const maxW = W * 0.62;
  const m = ctx.measureText(WORD).width;
  if (m > maxW) size *= maxW / m;
  wordSize = Math.round(size);
  ctx.font = `900 ${wordSize}px "Mona Sans Var"`;
  wordW = ctx.measureText(WORD).width;
  wordX0 = (W - wordW) / 2;
  wordBaseline = Math.round(H * 0.40 + wordSize * 0.35);
  capTop = wordBaseline - wordSize * 0.74;

  // Letter mask plus a dilated copy, so edge fibers overhang the letterform.
  const mask = document.createElement('canvas');
  mask.width = W; mask.height = H;
  const mg = mask.getContext('2d');
  mg.font = `900 ${wordSize}px "Mona Sans Var"`;
  mg.textAlign = 'left';
  mg.textBaseline = 'alphabetic';
  mg.fillStyle = '#fff';
  mg.fillText(WORD, wordX0, wordBaseline);
  maskData = mg.getImageData(0, 0, W, H).data;
  const dilate = document.createElement('canvas');
  dilate.width = W; dilate.height = H;
  const dg = dilate.getContext('2d');
  dg.font = `900 ${wordSize}px "Mona Sans Var"`;
  dg.textAlign = 'left';
  dg.textBaseline = 'alphabetic';
  dg.lineWidth = 12;
  dg.lineJoin = 'round';
  dg.strokeStyle = '#fff';
  dg.strokeText(WORD, wordX0, wordBaseline);
  dg.fillStyle = '#fff';
  dg.fillText(WORD, wordX0, wordBaseline);
  dilateData = dg.getImageData(0, 0, W, H).data;

  // Sample fibers: upright with jitter; a third of the edge ones overhang the nap line.
  fibers = [];
  let tries = 0;
  const pad = 7;
  while (fibers.length < FIBER_COUNT && tries < FIBER_COUNT * 4) {
    tries++;
    const x = wordX0 - pad + rng() * (wordW + pad * 2);
    const y = capTop - pad + rng() * (wordSize * 1.05 + pad * 2);
    const inside = alphaAt(maskData, x, y) > 100;
    if (!inside && !(alphaAt(dilateData, x, y) > 100 && rng() < 0.35)) continue;
    fibers.push({
      x, y,
      len: 5 + rng() * 6,
      ang: -Math.PI / 2 + (rng() - 0.5) * 0.8,
      edge: !inside,
    });
  }
  shMinA = Infinity; shMaxA = -Infinity; shMinB = Infinity; shMaxB = -Infinity;
  for (const f of fibers) {
    const a = f.x * 0.55 + f.y * 0.85;
    const b = (W - f.x) * 0.55 + f.y * 0.85;
    if (a < shMinA) shMinA = a; if (a > shMaxA) shMaxA = a;
    if (b < shMinB) shMinB = b; if (b > shMaxB) shMaxB = b;
  }

  glints = [];
  for (let i = 18; i < fibers.length; i += Math.max(24, Math.floor(fibers.length / 42))) {
    glints.push({ x: fibers[i].x, y: fibers[i].y, tw: rng() * 6.283 });
  }

  // Flat print: crisp ink plus the poster's small print line.
  flat = document.createElement('canvas');
  flat.width = W; flat.height = H;
  const fg = flat.getContext('2d');
  fg.font = `900 ${wordSize}px "Mona Sans Var"`;
  fg.textAlign = 'left';
  fg.textBaseline = 'alphabetic';
  fg.fillStyle = '#ff2f9e';
  fg.fillText(WORD, wordX0, wordBaseline);
  fg.font = `500 ${13 * U}px ${SANS}`;
  fg.fillStyle = 'rgba(148,138,178,0.9)';
  fg.textAlign = 'center';
  fg.fillText('ELECTROSTATIC FLOCK · NAP 0.8 MM · RUN 07', wordX0 + wordW / 2, wordBaseline + 34 * U);

  plushA = buildPlush(0);
  plushB = buildPlush(1);

  // Charge-band glow, baked once with soft horizontal and vertical falloffs so no edge
  // of the pass reads as a rectangle.
  const sw = Math.round(260 * U);
  const sh = Math.max(2, Math.round(wordBaseline + 26 - (capTop - 30)));
  bandSprite = document.createElement('canvas');
  bandSprite.width = sw;
  bandSprite.height = sh;
  const bg = bandSprite.getContext('2d');
  const hg = bg.createLinearGradient(0, 0, sw, 0);
  hg.addColorStop(0, 'rgba(89,242,255,0)');
  hg.addColorStop(0.42, 'rgba(89,242,255,0.30)');
  hg.addColorStop(0.72, 'rgba(255,110,220,0.34)');
  hg.addColorStop(1, 'rgba(255,110,220,0)');
  bg.fillStyle = hg;
  bg.fillRect(0, 0, sw, sh);
  const vg = bg.createLinearGradient(0, 0, 0, sh);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.3, 'rgba(0,0,0,1)');
  vg.addColorStop(0.7, 'rgba(0,0,0,1)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  bg.globalCompositeOperation = 'destination-in';
  bg.fillStyle = vg;
  bg.fillRect(0, 0, sw, sh);
}

// The flocked word: dark velvet base plus one stroke per fiber, lit from a chosen side.
function buildPlush(mode) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.font = `900 ${wordSize}px "Mona Sans Var"`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  // Velvet base, dilated by offset fills — stroking a variable font would trace the
  // stems' internal construction contours as stray rectangles.
  g.fillStyle = '#170b20';
  for (const [ox, oy] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]]) {
    g.fillText(WORD, wordX0 + ox, wordBaseline + oy);
  }
  g.lineCap = 'round';
  for (const f of fibers) {
    const s = mode === 0 ? f.x * 0.55 + f.y * 0.85 : (W - f.x) * 0.55 + f.y * 0.85;
    const n = clamp(((mode === 0 ? s - shMinA : s - shMinB) / (mode === 0 ? shMaxA - shMinA : shMaxB - shMinB)), 0, 1);
    g.strokeStyle = `hsl(${318 - n * 30}, 74%, ${30 + n * 34}%)`;
    g.lineWidth = f.edge ? 1.1 : 1.4;
    const dx = Math.cos(f.ang), dy = Math.sin(f.ang);
    g.beginPath();
    g.moveTo(f.x - dx * f.len * 0.3, f.y - dy * f.len * 0.3);
    g.lineTo(f.x + dx * f.len * 0.7, f.y + dy * f.len * 0.7);
    g.stroke();
  }
  return c;
}

function drawBand(barX, nowMs) {
  const flick = 0.8 + 0.2 * Math.sin(nowMs * 0.02);
  ctx.globalAlpha = flick;
  ctx.drawImage(bandSprite, barX - bandSprite.width * 0.72, capTop - 30);
  ctx.globalAlpha = 1;
  // fibers standing up inside the charge band
  ctx.save();
  ctx.beginPath();
  ctx.rect(barX - 70, capTop - 8, 70, wordSize * 1.1);
  ctx.clip();
  ctx.lineCap = 'round';
  for (const f of fibers) {
    if (f.x <= barX - 70 || f.x > barX) continue;
    const local = (f.x - (barX - 70)) / 70;
    const rise = local * local * (3 - 2 * local);
    const len = f.len * (0.25 + 0.75 * rise);
    const dx = Math.cos(f.ang), dy = Math.sin(f.ang);
    ctx.strokeStyle = `hsla(${308 - rise * 22}, 92%, ${56 + rise * 14}%, ${0.35 + 0.65 * rise})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(f.x - dx * len * 0.3, f.y - dy * len * 0.3);
    ctx.lineTo(f.x + dx * len, f.y + dy * len);
    ctx.stroke();
  }
  ctx.restore();
  // sparks jumping at the charge front
  for (let i = 0; i < 9; i++) {
    const ph = (nowMs * 0.0011 + i * 0.419) % 1;
    const sx = barX + Math.sin(nowMs * 0.02 + i * 2.4) * 10 - ph * 26;
    const sy = capTop + ph * wordSize * 0.9;
    ctx.fillStyle = `rgba(170,250,255,${(1 - ph) * 0.75})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlints(nowMs) {
  for (const gl of glints) {
    const a = Math.max(0, Math.sin(nowMs * 0.0022 + gl.tw) - 0.72) / 0.28;
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(255,240,250,${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(gl.x, gl.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawChip(t, p) {
  const w = 224 * U, h = 58 * U, x = W - w - 34 * U, y = 34 * U;
  ctx.fillStyle = 'rgba(10,6,18,0.66)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8 * U); else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,232,255,0.30)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 ${10 * U}px ${SANS}`;
  ctx.fillStyle = 'rgba(159,150,200,0.9)';
  ctx.fillText('FLOCK PASS', x + 14 * U, y + 21 * U);
  let line;
  if (p >= 1) line = '100% · NAP 0.8 MM';
  else if (p > 0) line = `${String(Math.round(p * 100)).padStart(3, '0')}% · ${(11.6 + 3.6 * p).toFixed(1)} kV`;
  else line = 'STANDBY · 0.0 kV';
  ctx.font = `600 ${13 * U}px ${SANS}`;
  ctx.fillStyle = p >= 1 ? '#cabfe6' : '#dffbff';
  ctx.fillText(line, x + 14 * U, y + 44 * U);
}

function render(t, nowMs) {
  const p = clamp((t - SWEEP_START) / (SWEEP_END - SWEEP_START), 0, 1);
  const barX = wordX0 - 90 + p * (wordW + 180);

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.55 + 0.08 * Math.sin(nowMs * 0.0012);
  ctx.drawImage(blobV, W * 0.26 - 340, H * 0.30 - 340, 680, 680);
  ctx.globalAlpha = 0.40 + 0.08 * Math.sin(nowMs * 0.0016 + 2);
  ctx.drawImage(blobC, W * 0.80 - 300, H * 0.62 - 300, 600, 600);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(24 * U, 24 * U, W - 48 * U, H - 48 * U);

  ctx.drawImage(flat, 0, 0);

  if (p > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, Math.max(0, barX), H);
    ctx.clip();
    ctx.drawImage(plushA, 0, 0);
    if (p >= 1) {
      const sheen = 0.5 + 0.5 * Math.sin((t - SWEEP_END) * SHEEN_SPEED);
      ctx.globalAlpha = sheen * 0.9;
      ctx.drawImage(plushB, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (p < 1) drawBand(barX, nowMs);
    else drawGlints(nowMs);
  }

  ctx.font = `500 ${11 * U}px ${SANS}`;
  ctx.fillStyle = 'rgba(148,138,178,0.85)';
  ctx.textAlign = 'right';
  ctx.fillText('FLOCK HOUSE · SMALL BATCH · 2026', W - 34 * U, H - 34 * U);
  ctx.textAlign = 'left';

  drawChip(t, p);
}

async function start() {
  await Promise.all([
    document.fonts.load('900 200px "Mona Sans Var"'),
    document.fonts.load('500 14px "Inter Var"'),
  ]).catch(() => {});
  await document.fonts.ready;
  layout();
  let t0 = null;
  const frame = (nowMs) => {
    if (t0 === null) t0 = nowMs;
    render((nowMs - t0) / 1000, nowMs); // ms clock divided once, here
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
start();
window.addEventListener('resize', layout);

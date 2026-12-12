/**
 * Chalkdust eraser negative carve. The board starts chalked solid white; a felt eraser
 * sweeps along the headline and knocks the letterforms out of the dust with
 * destination-out strokes, so the word stands as untouched black board while chalk haze
 * drifts off it. All carve geometry lives in the chalk layer's own coordinates; the
 * eraser and haze are placed back on the board by adding the board origin. Every frame
 * is a pure function of the clock since the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'NEGATIVE SPACE'; // headline carved out of the dust
const CARVE_START = 0.55; // s in when the eraser touches the board
const CARVE_END = 1.95; // s in when the word is fully carved
const DUST_RATE = 84; // haze puffs born per second of carving
const HAZE_SETTLE = 0.25; // s after CARVE_END for the haze to thin out fully
const SEED = 7;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SANS = '"Inter Var", sans-serif';

let W = 1, H = 1, U = 1;
let bx, by, bw, bh, ix, iy, iw, ih;
let chalk = null, chalkCtx = null, carvedTo = -1;
let hazeLayer = null, hazeCtx = null;
let wordSize = 60, wordW = 0, wordLocalX = 0, wordBaselineLocal = 0, wordCenterLocal = 0;
let wordTopLocal = 0, wordBotLocal = 0;
let tray, park;
let haze = [], spawnAcc = 0, lastT = null;
let wallGrad = null, lightGrad = null, dustSprite = null;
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

function makeSoft(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g2 = c.getContext('2d');
  const rg = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, `rgba(${r},${g},${b},1)`);
  rg.addColorStop(0.55, `rgba(${r},${g},${b},0.45)`);
  rg.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = rg;
  g2.fillRect(0, 0, 128, 128);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

function layout() {
  rng = mulberry(SEED);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.72, 1.25);
  dustSprite = makeSoft(199, 193, 180); // pale grey-white, darker than the chalked board

  bx = W * 0.05; by = H * 0.06;
  bw = W - bx * 2; bh = H - by * 2;
  const ft = 16 * U;
  ix = bx + ft; iy = by + ft;
  iw = bw - ft * 2; ih = bh - ft * 2;

  wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#948d80');
  wallGrad.addColorStop(1, '#837c6e');
  lightGrad = ctx.createRadialGradient(W * 0.18, 0, 0, W * 0.18, 0, H * 1.1);
  lightGrad.addColorStop(0, 'rgba(255,250,240,0.20)');
  lightGrad.addColorStop(1, 'rgba(0,0,0,0)');

  buildChalk();

  // Fit the headline against the chalk layer, measured with the very context that carves.
  let size = 0.155 * H;
  chalkCtx.font = `900 ${size}px "Mona Sans Var"`;
  const maxW = iw * 0.86;
  let m = chalkCtx.measureText(WORD).width;
  if (m > maxW) {
    size *= maxW / m;
    chalkCtx.font = `900 ${size}px "Mona Sans Var"`;
    m = chalkCtx.measureText(WORD).width;
  }
  wordSize = Math.round(size);
  chalkCtx.font = `900 ${wordSize}px "Mona Sans Var"`;
  wordW = chalkCtx.measureText(WORD).width;
  // Carve geometry in chalk-layer coordinates (the layer is drawn at ix, iy).
  wordBaselineLocal = Math.round(ih * 0.34 + wordSize * 0.35);
  wordCenterLocal = wordBaselineLocal - Math.round(wordSize * 0.35);
  wordLocalX = Math.round((iw - wordW) / 2);
  wordTopLocal = wordBaselineLocal - Math.round(wordSize * 0.78);
  wordBotLocal = wordBaselineLocal + Math.round(wordSize * 0.10);

  carvedTo = -1;
  haze = [];
  spawnAcc = 0;
  lastT = null;
  tray = { x: ix + iw - 240 * U, y: iy + ih - 40 * U, w: 214 * U, h: 18 * U };
  park = { x: tray.x + tray.w - 96 * U, y: tray.y - 16 * U };
}

// The chalked board: a near-solid white coat with broad streaks and speckle.
function buildChalk() {
  chalk = document.createElement('canvas');
  chalk.width = Math.max(1, Math.round(iw));
  chalk.height = Math.max(1, Math.round(ih));
  chalkCtx = chalk.getContext('2d');
  hazeLayer = document.createElement('canvas');
  hazeLayer.width = chalk.width;
  hazeLayer.height = chalk.height;
  hazeCtx = hazeLayer.getContext('2d');
  const g = chalkCtx;
  g.fillStyle = '#ece9de';
  g.fillRect(0, 0, iw, ih);
  for (let i = 0; i < 44; i++) {
    const x = rng() * iw, y = rng() * ih;
    const len = (0.25 + rng() * 0.5) * iw;
    const ang = -0.5 + rng() * 1.0;
    g.strokeStyle = rng() < 0.5
      ? `rgba(255,255,255,${0.05 + rng() * 0.09})`
      : `rgba(205,199,184,${0.06 + rng() * 0.10})`;
    g.lineWidth = 18 + rng() * 54;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.4);
    g.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = rng() < 0.6
      ? `rgba(255,255,255,${0.04 + rng() * 0.08})`
      : `rgba(196,189,172,${0.05 + rng() * 0.08})`;
    g.fillRect(rng() * iw, rng() * ih, 1 + rng() * 2, 1 + rng() * 2);
  }
}

// Knock the headline out of the dust up to the carve front (chalk-layer coordinates).
function eraseTo(front) {
  const from = Math.max(0, wordLocalX - 50);
  if (carvedTo < 0) carvedTo = from;
  if (front <= carvedTo) return;
  const g = chalkCtx;
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.rect(carvedTo - 1, wordTopLocal - 20, front - carvedTo + 2, wordBotLocal - wordTopLocal + 40);
  g.clip();
  g.font = `900 ${wordSize}px "Mona Sans Var"`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#000';
  g.fillText(WORD, wordLocalX, wordBaselineLocal);
  g.restore();
  carvedTo = front;
}

// Haze lives in chalk-layer coordinates; positions are relative to the carve front.
function stepHaze(p, frontLocal, dt) {
  if (p > 0 && p < 1) {
    spawnAcc += dt * DUST_RATE;
    while (spawnAcc > 1 && haze.length < 240) {
      spawnAcc -= 1;
      haze.push({
        x: frontLocal + (rng() - 0.5) * 70,
        y: wordCenterLocal - wordSize * 0.18 + (rng() - 0.5) * wordSize * 0.85,
        r: 18 + rng() * 30,
        vx: -12 + rng() * 32, // kicked up and to the side of the travelling eraser
        vy: -(30 + rng() * 46),
        life: 0,
        max: 0.8 + rng() * 0.6,
        a: 0.24 + rng() * 0.20,
      });
    }
  }
  for (let i = haze.length - 1; i >= 0; i--) {
    const h = haze[i];
    h.life += dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.vy += 6 * dt;
    h.r += 9 * dt; // wisps spread and thin as they drift
    if (h.life > h.max) haze.splice(i, 1);
  }
}

function drawFrame() {
  const ft = 16 * U;
  ctx.fillStyle = '#7c5c3e';
  ctx.fillRect(bx, by, bw, ft);
  ctx.fillRect(bx, by + bh - ft, bw, ft);
  ctx.fillRect(bx, by, ft, bh);
  ctx.fillRect(bx + bw - ft, by, ft, bh);
  ctx.strokeStyle = 'rgba(43,28,16,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + ft - 0.5, by + ft - 0.5, bw - ft * 2 + 1, bh - ft * 2 + 1);
  ctx.strokeStyle = 'rgba(58,38,22,0.35)';
  for (let i = 0; i < 10; i++) {
    const gy = by + ft * 0.3 + (i / 10) * ft * 0.5;
    ctx.beginPath();
    ctx.moveTo(bx + 4, gy);
    ctx.lineTo(bx + bw - 4, gy + Math.sin(i * 3.1) * 2);
    ctx.stroke();
  }
}

function drawEraser(p, frontLocal, t) {
  const w2 = 46 * U, h2 = 27 * U;
  const rideY = iy + wordCenterLocal + wordSize * 0.06;
  let ex, ey, rot;
  if (p < 1) {
    ex = ix + frontLocal;
    ey = rideY;
    rot = -0.05;
  } else {
    const back = clamp((t - CARVE_END) / 0.25, 0, 1);
    const e = back * back * (3 - 2 * back);
    const fromX = ix + wordLocalX + wordW + 40;
    ex = fromX + (park.x - fromX) * e;
    ey = rideY + (park.y - rideY) * e - 30 * U * Math.sin(Math.PI * e);
    rot = -0.05 * (1 - e) + 0.08 * e;
  }
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(rot);
  ctx.fillStyle = '#a07a50';
  roundRect(ctx, -w2, -h2, w2 * 2, h2 * 0.9, 4 * U);
  ctx.fill();
  ctx.fillStyle = '#2e2f35';
  roundRect(ctx, -w2, -h2 * 0.1, w2 * 2, h2 * 1.1, 5 * U);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(-w2 + 4, -h2 * 0.05, w2 * 2 - 8, 3);
  ctx.restore();
}

function drawTray() {
  ctx.fillStyle = 'rgba(10,12,9,0.85)';
  roundRect(ctx, tray.x, tray.y, tray.w, tray.h, 4 * U);
  ctx.fill();
  ctx.fillStyle = '#e7e4d9';
  roundRect(ctx, tray.x + 16 * U, tray.y + tray.h * 0.28, 44 * U, 7 * U, 3 * U);
  ctx.fill();
}

function drawMotes(nowMs) {
  const top = iy + 26 * U, bot = iy + wordTopLocal - 22 * U;
  if (bot - top < 30) return;
  for (let i = 0; i < 26; i++) {
    const ph = (nowMs * 0.00016 + i * 0.317) % 1;
    const mx = ix + ((i * 97) % iw);
    const my = top + ((ph + i * 0.11) % 1) * (bot - top);
    ctx.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(nowMs * 0.002 + i)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawChip(p) {
  const w = 218 * U, h = 56 * U, x = ix + iw - w - 14 * U, y = iy + 16 * U;
  ctx.fillStyle = 'rgba(12,16,12,0.66)';
  roundRect(ctx, x, y, w, h, 8 * U);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236,233,222,0.30)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 ${10 * U}px ${SANS}`;
  ctx.fillStyle = 'rgba(203,201,189,0.8)';
  ctx.fillText('FELT & DUST', x + 14 * U, y + 20 * U);
  const label = p >= 1 ? 'CARVE 100% · SET'
    : p > 0 ? `CARVE ${String(Math.round(p * 100)).padStart(3, '0')}%`
    : 'CHALKED · READY';
  ctx.font = `600 ${13 * U}px ${SANS}`;
  ctx.fillStyle = '#f2efe6';
  ctx.fillText(label, x + 14 * U, y + 42 * U);
}

function render(t, nowMs) {
  const p = clamp((t - CARVE_START) / (CARVE_END - CARVE_START), 0, 1);
  const startFront = Math.max(56, wordLocalX - 30);
  const endFront = wordLocalX + wordW + 40;
  const front = startFront + p * (endFront - startFront); // chalk-layer coordinates
  const dt = lastT === null ? 0.016 : Math.min(0.05, t - lastT);
  lastT = t;

  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#151a15';
  ctx.fillRect(ix, iy, iw, ih);
  drawFrame();

  eraseTo(front);
  ctx.drawImage(chalk, ix, iy);

  stepHaze(p, front, dt);
  // Once the carve is done the haze settles fast: gone well before the last stop.
  const settle = p >= 1 ? clamp(1 - (t - CARVE_END) / HAZE_SETTLE, 0, 1) : 1;
  if (settle <= 0) haze.length = 0;
  hazeCtx.clearRect(0, 0, iw, ih);
  for (const h of haze) {
    hazeCtx.globalAlpha = h.a * (1 - h.life / h.max) * settle;
    hazeCtx.drawImage(dustSprite, h.x - h.r, h.y - h.r, h.r * 2, h.r * 2);
  }
  hazeCtx.globalAlpha = 1;
  // The wisps ride above the chalk only: punch the carved glyphs out of the haze
  // layer so no dust ever sits inside the letterforms.
  if (haze.length > 0 && carvedTo > 0) {
    hazeCtx.save();
    hazeCtx.beginPath();
    hazeCtx.rect(0, 0, front, ih);
    hazeCtx.clip();
    hazeCtx.globalCompositeOperation = 'destination-out';
    hazeCtx.font = `900 ${wordSize}px "Mona Sans Var"`;
    hazeCtx.textAlign = 'left';
    hazeCtx.textBaseline = 'alphabetic';
    hazeCtx.fillText(WORD, wordLocalX, wordBaselineLocal);
    hazeCtx.restore();
  }
  ctx.drawImage(hazeLayer, ix, iy);

  drawEraser(p, front, t);
  drawTray();
  drawMotes(nowMs);
  drawChip(p);
}

async function start() {
  await Promise.all([
    document.fonts.load('900 120px "Mona Sans Var"'),
    document.fonts.load('600 14px "Inter Var"'),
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

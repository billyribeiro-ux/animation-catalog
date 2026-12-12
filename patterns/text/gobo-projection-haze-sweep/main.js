/**
 * Gobo projection haze sweep. A theatre profile spot ignites and pushes a steel gobo's cut
 * word through the haze onto the back wall: a volumetric beam with crisp edges, dust motes
 * riding the shaft, then the gobo slot iris-swaps to a second word before the house dims
 * and the loop restarts. Everything is a pure function of the clock, drawn additively on
 * one canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_T = 6.6; // seconds per loop
const IGNITE = 1.55; // seconds until the shutter is fully open
const SWAP_A = 1.9; // iris starts closing on word one
const SWAP_MID = 2.15; // iris fully closed
const SWAP_B = 2.75; // open again on word two
const DIM = 5.45; // the house dim begins
const WORDS = ['MOONLIGHT', 'REQUIEM'];
const MOTES = 120;
const FONT_SCALE = 0.165; // word size as a share of the frame height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const wordEl = document.querySelector('[data-word]');
const irisEl = document.querySelector('[data-iris]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let mouth = [0, 0];
let center = [0, 0];
let fontSize = 60;
let floorY = 0;
const widths = [400, 340];

// Ember sprite reused for dust motes.
const sprite = document.createElement('canvas');
sprite.width = 32;
sprite.height = 32;
{
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 226, 180, 1)');
  grad.addColorStop(0.5, 'rgba(255, 170, 90, 0.45)');
  grad.addColorStop(1, 'rgba(255, 150, 70, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  mouth = [width * 0.1, height * 0.055];
  center = [width * 0.56, height * 0.43];
  floorY = height * 0.85;
  fontSize = Math.round(height * FONT_SCALE);
  ctx.font = `900 ${fontSize}px "Mona Sans Var"`;
  for (let i = 0; i < WORDS.length; i++) widths[i] = ctx.measureText(WORDS[i]).width;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const frac = (v) => v - Math.floor(v);
const easeOutBack = (v) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(v - 1, 3) + c1 * Math.pow(v - 1, 2);
};

function lampLevel(t) {
  let lam = smooth(0, IGNITE, t);
  lam *= 1 + 0.025 * Math.sin(t * 2.1);
  lam *= 0.955 + 0.045 * (0.5 + 0.5 * Math.sin(t * 11.3) * Math.sin(t * 5.1));
  let swapK = 1;
  if (t >= SWAP_A && t < SWAP_MID) swapK = 1 - ((t - SWAP_A) / (SWAP_MID - SWAP_A)) * 0.78;
  else if (t >= SWAP_MID) swapK = Math.min(1, 0.22 + ((t - SWAP_MID) / (SWAP_B - SWAP_MID)) * 0.78);
  lam *= swapK;
  lam *= 1 - smooth(DIM, LOOP_T, t);
  // The iris also opens with the shutter at ignition; the readout follows whichever is narrower.
  const iris = Math.min(swapK, smooth(0, IGNITE + 0.15, t));
  return { lam, swapK: iris };
}

function drawWord(word, alpha, scale, blurMax) {
  if (alpha <= 0.004 || scale <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(center[0], center[1]);
  ctx.transform(1, 0.045, 0, 1, 0, 0); // the slight projection slant on the wall
  ctx.rotate(-0.018);
  ctx.scale(scale, scale);
  ctx.font = `900 ${fontSize}px "Mona Sans Var"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const passes = [
    [blurMax * 0.75, 'rgba(255, 110, 25, 0.5)'],
    [blurMax * 0.33, 'rgba(255, 150, 55, 0.55)'],
    [blurMax * 0.12, 'rgba(255, 205, 150, 0.65)'],
    [0, 'rgba(255, 246, 232, 0.97)'],
  ];
  for (const [blur, color] of passes) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillStyle = color;
    ctx.fillText(word, 0, 0);
  }
  ctx.restore();
}

function renderFrame(now) {
  const t = now % LOOP_T;
  const { lam, swapK } = lampLevel(t);

  // The spot sweeps slowly across the wall, so the pool is never quite still.
  center[0] = width * 0.56 + width * 0.018 * Math.sin(t * 0.9);

  // Wall: warm plaster, faint panel seams, a vignette into the wings.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#171209';
  ctx.fillRect(0, 0, width, height);
  for (let i = 1; i <= 6; i++) {
    const x = width * (0.12 + i * 0.13);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(x, 0, 2, floorY);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(x + 2, 0, 1, floorY);
  }
  const vig = ctx.createRadialGradient(width * 0.45, height * 0.42, height * 0.3, width * 0.45, height * 0.42, height * 1.15);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 2, 1, 0.6)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'lighter';

  // The light pool on the wall around the word.
  const pool = ctx.createRadialGradient(center[0], center[1], 0, center[0], center[1], width * 0.42);
  pool.addColorStop(0, `rgba(255, 165, 75, ${(0.15 * lam).toFixed(3)})`);
  pool.addColorStop(1, 'rgba(255, 165, 75, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, width, height);

  // Volumetric beam: three nested cones plus bright edge lines.
  const dx = center[0] - mouth[0];
  const dy = center[1] - mouth[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const mouthHalf = 26;
  const wordW = Math.max(widths[0], widths[1]);
  const halfW = wordW * 0.62;
  const halfH = fontSize * 0.5;
  const beam = ctx.createLinearGradient(mouth[0], mouth[1], center[0], center[1]);
  beam.addColorStop(0, 'rgba(255, 205, 145, 0.9)');
  beam.addColorStop(1, 'rgba(255, 150, 60, 0.12)');
  for (const [k, a] of [[0.5, 0.3], [0.75, 0.17], [1, 0.1]]) {
    const w1 = [mouth[0] + px * mouthHalf, mouth[1] + py * mouthHalf];
    const w2 = [mouth[0] - px * mouthHalf, mouth[1] - py * mouthHalf];
    const c1 = [center[0] - ux * halfH * k + px * halfW * k, center[1] - uy * halfH * k + py * halfW * k];
    const c2 = [center[0] - ux * halfH * k - px * halfW * k, center[1] - uy * halfH * k - py * halfW * k];
    ctx.globalAlpha = a * lam;
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w1[0], w1[1]);
    ctx.lineTo(c1[0], c1[1]);
    ctx.lineTo(c2[0], c2[1]);
    ctx.lineTo(w2[0], w2[1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 0.55 * lam;
  ctx.strokeStyle = 'rgba(255, 228, 185, 1)';
  ctx.lineWidth = 1.6;
  for (const s of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(mouth[0] + px * mouthHalf * s, mouth[1] + py * mouthHalf * s);
    ctx.lineTo(center[0] - ux * halfH + px * halfW * s, center[1] - uy * halfH + py * halfW * s);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Haze drifting inside the shaft.
  for (let i = 0; i < 3; i++) {
    const u = 0.35 + 0.22 * Math.sin(t * 0.37 + i * 2.1);
    const hx = mouth[0] + dx * u;
    const hy = mouth[1] + dy * u;
    const blob = ctx.createRadialGradient(hx, hy, 0, hx, hy, fontSize * 1.6);
    blob.addColorStop(0, `rgba(255, 190, 130, ${(0.06 * lam).toFixed(3)})`);
    blob.addColorStop(1, 'rgba(255, 190, 130, 0)');
    ctx.fillStyle = blob;
    ctx.fillRect(hx - fontSize * 1.6, hy - fontSize * 1.6, fontSize * 3.2, fontSize * 3.2);
  }

  // The gobo words: one collapses into the iris, the next opens out of it.
  const dim = 1 - smooth(DIM, LOOP_T, t);
  const a1 = smooth(0.3, IGNITE + 0.25, t) * dim;
  const c1 = t < SWAP_MID ? 1 - clamp01((t - SWAP_A) / (SWAP_MID - SWAP_A)) : 0;
  const o2 = clamp01((t - SWAP_MID) / (SWAP_B - SWAP_MID)) * dim;
  const flick = 0.97 + 0.03 * Math.sin(t * 17) * Math.sin(t * 5.3);
  drawWord(WORDS[0], a1 * c1 * flick, 1 - 0.95 * (1 - c1), 90);
  drawWord(WORDS[1], o2 * flick, 0.05 + 0.95 * easeOutBack(o2), 90);

  // Dust motes riding the shaft, brighter toward the wall.
  for (let i = 0; i < MOTES; i++) {
    const seed = i * 0.618;
    const u = frac(seed * 7.3 + t * (0.028 + 0.02 * frac(seed * 3.7)));
    const v = Math.sin(t * 0.6 + seed * 40) * (0.55 + 0.45 * Math.sin(seed * 97));
    const halfAt = mouthHalf + (halfW - mouthHalf) * u;
    const mx = mouth[0] + dx * u + px * v * halfAt;
    const my = mouth[1] + dy * u + py * v * halfAt;
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + seed * 31);
    const a = Math.pow(1 - Math.abs(v), 1.6) * lam * tw * (0.25 + 0.75 * u);
    const size = (5 + 8 * frac(seed * 13)) * (0.5 + u);
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(sprite, mx - size / 2, my - size / 2, size, size);
  }
  ctx.globalAlpha = 1;

  // Stage floor, its sheen, and the word's reflection squashed into it.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgba(8, 5, 3, 0.82)';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.globalCompositeOperation = 'lighter';
  const sheen = ctx.createRadialGradient(center[0], floorY, 0, center[0], floorY, width * 0.3);
  sheen.addColorStop(0, `rgba(255, 150, 60, ${(0.07 * lam).toFixed(3)})`);
  sheen.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(center[0] - width * 0.3, floorY - height * 0.04, width * 0.6, height * 0.1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floorY, width, 74); // the reflection dies well above the bottom edge
  ctx.clip();
  const refWord = t < SWAP_MID ? WORDS[0] : WORDS[1];
  ctx.translate(center[0], floorY + 36);
  ctx.transform(1, -0.045, 0, 1, 0, 0);
  ctx.scale(0.38, -0.38);
  ctx.font = `900 ${fontSize}px "Mona Sans Var"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fade = ctx.createLinearGradient(0, 30, 0, -46);
  fade.addColorStop(0, `rgba(255, 200, 140, ${(0.1 * lam).toFixed(3)})`);
  fade.addColorStop(1, 'rgba(255, 200, 140, 0)');
  ctx.fillStyle = fade;
  ctx.fillText(refWord, 0, 0);
  ctx.restore();

  // The profile spot housing in the top-left corner, lens glowing at the mouth.
  ctx.globalCompositeOperation = 'source-over';
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(mouth[0], mouth[1]);
  ctx.rotate(ang);
  ctx.fillStyle = '#0a0805';
  ctx.beginPath();
  ctx.roundRect(-78, -26, 66, 52, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 150, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  const lens = ctx.createRadialGradient(mouth[0], mouth[1], 0, mouth[0], mouth[1], 70);
  lens.addColorStop(0, `rgba(255, 205, 150, ${(0.8 * lam).toFixed(3)})`);
  lens.addColorStop(0.3, `rgba(255, 170, 90, ${(0.4 * lam).toFixed(3)})`);
  lens.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = lens;
  ctx.fillRect(mouth[0] - 70, mouth[1] - 70, 140, 140);

  wordEl.textContent = t < SWAP_MID ? WORDS[0] : WORDS[1];
  irisEl.textContent = String(Math.round(swapK * 100)).padStart(3, '0');
}

const START = performance.now();
layout();
renderFrame(0);
Promise.all([document.fonts.load(`900 ${fontSize}px "Mona Sans Var"`), document.fonts.ready])
  .catch(() => {})
  .then(() => layout());
window.addEventListener('resize', layout);

function frame(nowMs) {
  renderFrame((nowMs - START) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

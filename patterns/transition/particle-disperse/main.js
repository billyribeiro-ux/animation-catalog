/**
 * Particle disperse transition.
 *
 * When triggered, the outgoing view is sampled onto a compact offscreen grid (capturing its
 * background, hero artwork and typography ink blocks) so every cell launches as a matched
 * particle along a diagonal sweep front. A synchronised CSS gradient mask peels away the live
 * DOM right on that front while the freed particles billow away to uncover the incoming view.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the full dispersion sweep
const GRID_COLS = 84; // horizontal sample resolution
const GRID_ROWS = 48; // vertical sample resolution
const WIND_X = 215; // px rightward drift velocity
const WIND_Y = -98; // px upward buoyancy velocity
const TURBULENCE = 105; // px organic curl displacement
const WAVE_SPAN = 0.68; // share of DURATION the sweep front takes to cross the viewport
const PARTICLE_LIFE = 0.25; // share of DURATION each released particle stays visible
const MASK_ANGLE = 108; // degrees for the diagonal peel angle
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const bar = document.querySelector('[data-bar]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = GRID_COLS;
sampleCanvas.height = GRID_ROWS;
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let animating = false;
let startTime = 0;
let outIndex = 0;
let inIndex = 1;
let particles = [];

const LABELS = ['Disperse to Chapter II', 'Disperse to Chapter I'];

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img.complete || !img.naturalWidth) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function sampleViewParticles(view) {
  const sx = GRID_COLS / width;
  const sy = GRID_ROWS / height;

  sampleCtx.fillStyle = view.dataset.bg;
  sampleCtx.fillRect(0, 0, GRID_COLS, GRID_ROWS);

  const img = view.querySelector('.frame img');
  const frameRect = view.querySelector('.frame').getBoundingClientRect();
  drawCover(sampleCtx, img, frameRect.left * sx, frameRect.top * sy, frameRect.width * sx, frameRect.height * sy);

  // Paint headline, kicker and body silhouettes into the sample buffer so type dissolves into ink flecks.
  const drawBlock = (selector, color, bands) => {
    const el = view.querySelector(selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    sampleCtx.fillStyle = color;
    const bandH = (r.height * sy) / bands;
    for (let i = 0; i < bands; i++) {
      const shrink = i === bands - 1 ? 0.72 : 1;
      sampleCtx.fillRect(r.left * sx, r.top * sy + i * bandH, r.width * sx * shrink, Math.max(1, bandH * 0.62));
    }
  };

  drawBlock('.kicker', view.dataset.accent, 1);
  drawBlock('h1', view.dataset.ink, 2);
  drawBlock('.lede', view.dataset.ink, 3);

  const data = sampleCtx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
  const cellW = width / GRID_COLS;
  const cellH = height / GRID_ROWS;
  const list = [];

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const idx = (row * GRID_COLS + col) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const seed = row * 131 + col * 17 + outIndex * 997;
      const h1 = hash(seed);
      const h2 = hash(seed + 19.3);
      const h3 = hash(seed + 71.7);

      const nx = (col + 0.5) / GRID_COLS;
      const ny = (row + 0.5) / GRID_ROWS;
      const wave = Math.max(0, Math.min(1, nx * 0.76 + ny * 0.24 + (h1 - 0.5) * 0.08));

      // Keep every artwork/text cell and thin out pure flat margin slightly for crisp speed.
      const inFrame = col * cellW >= frameRect.left - cellW && col * cellW <= frameRect.right + cellW &&
        row * cellH >= frameRect.top - cellH && row * cellH <= frameRect.bottom + cellH;
      if (!inFrame && h3 > 0.74) continue;

      list.push({
        x0: (col + 0.5) * cellW,
        y0: (row + 0.5) * cellH,
        launch: 0.04 + wave * WAVE_SPAN,
        life: PARTICLE_LIFE * (0.76 + h2 * 0.34),
        vx: WIND_X * (0.55 + h1 * 0.95) + (h2 - 0.35) * 140,
        vy: WIND_Y * (0.45 + h2 * 1.1) + (h3 - 0.5) * 160,
        phase: h3 * Math.PI * 2,
        spin: (h1 - 0.5) * 9,
        size: Math.max(cellW, cellH) * (0.64 + h2 * 0.72),
        color: `rgb(${r},${g},${b})`,
      });
    }
  }
  return list;
}

function setMask(el, progress) {
  const waveP = Math.max(0, (progress - 0.04) / WAVE_SPAN);
  const front = waveP * 116 - 8;
  const softStart = (front - 7).toFixed(2);
  const softEnd = (front + 4).toFixed(2);
  const grad = `linear-gradient(${MASK_ANGLE}deg, transparent ${softStart}%, #000 ${softEnd}%)`;
  el.style.maskImage = grad;
  el.style.webkitMaskImage = grad;
}

function clearMask(el) {
  el.style.maskImage = '';
  el.style.webkitMaskImage = '';
}

function finishTransition() {
  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  clearMask(outgoing);
  outgoing.classList.remove('is-outgoing', 'is-active');
  incoming.classList.remove('is-incoming');
  incoming.classList.add('is-active');
  incoming.style.transform = '';
  ctx.clearRect(0, 0, width, height);
  current = inIndex;
  animating = false;
}

function renderFrame(now) {
  if (!animating) return;
  const elapsed = (now - startTime) / 1000;
  const progress = Math.min(1, Math.max(0, elapsed / DURATION));

  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  setMask(outgoing, progress);

  const settle = 1 - Math.pow(1 - progress, 3);
  incoming.style.transform = `scale(${(1.03 - 0.03 * settle).toFixed(4)})`;

  ctx.clearRect(0, 0, width, height);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const age = (progress - p.launch) / p.life;
    if (age <= 0 || age >= 1) continue;

    const ease = 1 - Math.pow(1 - age, 2.2);
    const curl = Math.sin(age * 6.5 + p.phase) * TURBULENCE * age;
    const x = p.x0 + p.vx * ease + curl * 0.45;
    const y = p.y0 + p.vy * ease + Math.cos(age * 5.2 + p.phase) * TURBULENCE * age * 0.6;
    const alpha = age < 0.14 ? age / 0.14 : Math.pow(1 - (age - 0.14) / 0.86, 1.35);
    const scale = (1 - age * 0.62) * (1 + Math.sin(age * Math.PI) * 0.25);
    const s = p.size * scale;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.spin * age);
    ctx.fillRect(-s * 0.5, -s * 0.5, s, s * 0.86);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  if (progress >= 1) {
    finishTransition();
  } else {
    requestAnimationFrame(renderFrame);
  }
}

function triggerTransition() {
  if (animating) return;
  outIndex = current;
  inIndex = (current + 1) % views.length;

  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  particles = sampleViewParticles(outgoing);

  outgoing.classList.remove('is-active');
  outgoing.classList.add('is-outgoing');
  incoming.classList.add('is-incoming');

  bar.classList.toggle('is-light', inIndex === 1);
  triggerLabel.textContent = LABELS[inIndex];

  animating = true;
  startTime = performance.now();
  renderFrame(startTime);
  requestAnimationFrame(renderFrame);
}

resize();
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);

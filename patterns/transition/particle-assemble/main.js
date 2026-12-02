/**
 * Particle assemble transition.
 *
 * The outgoing view recedes softly while thousands of particles sampled directly from the
 * incoming view's artwork and typography converge inward along swirling orbital trajectories,
 * trailing velocity streaks until they lock into formation and hand off to the live DOM.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the full particle assembly
const GRID_COLS = 82; // horizontal sample resolution of the incoming view
const GRID_ROWS = 46; // vertical sample resolution of the incoming view
const SCATTER_RADIUS = 520; // px maximum radial offset from target position
const SWIRL_TURNS = 1.45; // radians of orbital swirl as particles converge
const TRAIL_SCALE = 0.36; // length multiplier for inward motion streaks
const HANDOFF_START = 0.78; // progress where live DOM begins crossfading in
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const backdrop = document.querySelector('[data-backdrop]');
const nav = document.querySelector('[data-nav]');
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

const LABELS = ['Assemble Plate II', 'Assemble Plate I'];

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function hash(n) {
  const s = Math.sin(n * 91.3458 + 47.21) * 47453.5453;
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

function sampleIncomingParticles(view) {
  const sx = GRID_COLS / width;
  const sy = GRID_ROWS / height;
  const bg = view.dataset.bg;

  sampleCtx.fillStyle = bg;
  sampleCtx.fillRect(0, 0, GRID_COLS, GRID_ROWS);

  const img = view.querySelector('.plate img');
  const plateRect = view.querySelector('.plate').getBoundingClientRect();
  drawCover(sampleCtx, img, plateRect.left * sx, plateRect.top * sy, plateRect.width * sx, plateRect.height * sy);

  const paintRegion = (selector, color, lines) => {
    const el = view.querySelector(selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    sampleCtx.fillStyle = color;
    const lh = (r.height * sy) / lines;
    for (let i = 0; i < lines; i++) {
      const wScale = i === lines - 1 ? 0.68 : 1;
      sampleCtx.fillRect(r.left * sx, r.top * sy + i * lh, r.width * sx * wScale, Math.max(1.2, lh * 0.58));
    }
  };

  paintRegion('.eyebrow', view.dataset.accent, 1);
  paintRegion('h1', view.dataset.ink, 2);
  paintRegion('.lede', view.dataset.ink, 3);
  paintRegion('.specs', view.dataset.accent, 2);

  const bgPixel = sampleCtx.getImageData(0, 0, 1, 1).data;
  const data = sampleCtx.getImageData(0, 0, GRID_COLS, GRID_ROWS).data;
  const cellW = width / GRID_COLS;
  const cellH = height / GRID_ROWS;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxDist = Math.hypot(cx, cy);
  const list = [];

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const idx = (row * GRID_COLS + col) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Focus particle density on the artwork, typography and accent structures (skip pure empty margin).
      const diff = Math.abs(r - bgPixel[0]) + Math.abs(g - bgPixel[1]) + Math.abs(b - bgPixel[2]);
      const seed = row * 173 + col * 29 + inIndex * 613;
      const h1 = hash(seed);
      const h2 = hash(seed + 13.7);
      const h3 = hash(seed + 53.1);
      if (diff < 18 && h3 > 0.14) continue;

      const tx = (col + 0.5) * cellW;
      const ty = (row + 0.5) * cellH;
      const dx = tx - cx;
      const dy = ty - cy;
      const radial = Math.hypot(dx, dy) / maxDist;
      const baseAngle = Math.atan2(dy, dx) + (h1 - 0.5) * 1.1;
      const spread = SCATTER_RADIUS * (0.42 + h2 * 0.85);

      list.push({
        tx,
        ty,
        ox: Math.cos(baseAngle) * spread,
        oy: Math.sin(baseAngle) * spread,
        swirl: (h3 > 0.5 ? 1 : -1) * SWIRL_TURNS * (0.7 + h1 * 0.75),
        delay: radial * 0.14 + h2 * 0.14,
        span: 0.6 + h1 * 0.12,
        size: Math.max(cellW, cellH) * (0.48 + h2 * 0.44),
        round: h3 > 0.35,
        color: `rgb(${r},${g},${b})`,
      });
    }
  }
  return list;
}

function finishTransition() {
  const outgoing = views[outIndex];
  const incoming = views[inIndex];
  outgoing.classList.remove('is-active');
  outgoing.style.opacity = '';
  outgoing.style.transform = '';
  incoming.classList.add('is-active');
  incoming.style.opacity = '';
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

  // Outgoing view recedes softly in the opening third so particles own the stage.
  const outFade = Math.max(0, 1 - progress / 0.34);
  outgoing.style.opacity = outFade.toFixed(3);
  outgoing.style.transform = `scale(${(0.95 + 0.05 * outFade).toFixed(4)})`;

  // Incoming DOM crossfades in cleanly once particles lock near their targets.
  const domReveal = progress < HANDOFF_START ? 0 : Math.min(1, (progress - HANDOFF_START) / (1 - HANDOFF_START));
  const smoothDom = domReveal * domReveal * (3 - 2 * domReveal);
  incoming.style.opacity = smoothDom.toFixed(3);
  incoming.style.transform = `scale(${(1.015 - 0.015 * smoothDom).toFixed(4)})`;

  ctx.clearRect(0, 0, width, height);
  const canvasAlpha = 1 - Math.max(0, (progress - 0.84) / 0.16);

  if (canvasAlpha > 0.005) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const local = Math.min(1, Math.max(0, (progress - p.delay) / p.span));
      if (local <= 0) continue;

      const inv = 1 - local;
      const easedInv = Math.pow(inv, 1.75); // graceful inward spiral that stays lively at midpoint
      const angle = p.swirl * Math.pow(inv, 1.45);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const rx = (p.ox * cosA - p.oy * sinA) * easedInv;
      const ry = (p.ox * sinA + p.oy * cosA) * easedInv;
      const x = p.tx + rx;
      const y = p.ty + ry;

      const entryAlpha = Math.min(1, local / 0.16);
      const alpha = entryAlpha * canvasAlpha;
      const size = p.size * (0.42 + 0.62 * Math.min(1, local * 1.15));

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      // Draw converging velocity streak pointing back toward each particle's scattered origin.
      if (inv > 0.06) {
        const tailX = x + rx * TRAIL_SCALE;
        const tailY = y + ry * TRAIL_SCALE;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, size * 0.36);
        ctx.globalAlpha = alpha * 0.56 * Math.min(1, inv * 1.6);
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = alpha;
      }

      if (p.round) {
        ctx.beginPath();
        ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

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

  particles = sampleIncomingParticles(views[inIndex]);
  backdrop.classList.toggle('is-dark', inIndex === 1);
  nav.classList.toggle('is-dark', inIndex === 1);
  triggerLabel.textContent = LABELS[inIndex];

  animating = true;
  startTime = performance.now();
  renderFrame(startTime);
  requestAnimationFrame(renderFrame);
}

resize();
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);

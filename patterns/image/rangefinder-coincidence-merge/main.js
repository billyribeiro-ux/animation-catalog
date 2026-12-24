/**
 * Rangefinder Coincidence Merge.
 *
 * Hovering across the viewfinder drives the mechanical focus lever and distance drum. Inside
 * the central amber coincidence patch, two horizontally offset optical paths of the hero
 * photograph slide together until they lock into one sharp coincident image at the true
 * subject distance (4.20 m).
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPLIT_PX = 46; // horizontal ghost separation at full defocus
const START_DISTANCE = 1.2; // meters shown on the drum before focusing
const TRUE_DISTANCE = 4.2; // meters at exact coincidence
const LOCK_THRESHOLD = 0.96; // focus value above which the rangefinder snaps to lock
const LERP_SPEED = 0.24; // smoothing per frame (1 = instant)
const PATCH_WIDTH_RATIO = 0.36; // coincidence patch width relative to viewfinder
const PATCH_HEIGHT_RATIO = 0.34; // coincidence patch height relative to viewfinder
// ---------------------------------------------------------------------------------------------

const finder = document.querySelector('[data-finder]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const drumCanvas = document.querySelector('[data-drum]');
const drumCtx = drumCanvas.getContext('2d');

const distanceEl = document.querySelector('[data-distance]');
const statusEl = document.querySelector('[data-status]');
const offsetEl = document.querySelector('[data-offset]');
const leverEl = document.querySelector('[data-lever]');
const pillEl = document.querySelector('[data-pill]');
const pillTextEl = document.querySelector('[data-pill-text]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DRUM_STOPS = [0.7, 0.9, 1.2, 1.5, 2.0, 2.8, 4.2, 7.0, 15.0];

let focusTarget = 0;
let focusCurrent = 0;
let width = 800;
let height = 560;
let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

// Load local hero photo and combine with crisp architectural foreground geometry so the
// coincidence split reads unmistakably at every scale.
const heroImg = new Image();
let heroReady = false;
heroImg.src = '/assets/depth-color.jpg';
heroImg.onload = () => {
  heroReady = true;
  buildSceneBuffer();
  draw();
};

const sceneBuffer = document.createElement('canvas');
const sceneCtx = sceneBuffer.getContext('2d');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const rect = finder.getBoundingClientRect();
  width = Math.max(320, Math.round(rect.width));
  height = Math.max(220, Math.round(rect.height));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const drumRect = drumCanvas.getBoundingClientRect();
  drumCanvas.width = Math.round(Math.max(200, drumRect.width) * dpr);
  drumCanvas.height = Math.round(Math.max(60, drumRect.height) * dpr);

  buildSceneBuffer();
  draw();
}

function buildSceneBuffer() {
  sceneBuffer.width = Math.round(width * dpr);
  sceneBuffer.height = Math.round(height * dpr);
  const s = sceneCtx;
  s.save();
  s.scale(dpr, dpr);

  // Base photograph (cover-fit)
  if (heroReady && heroImg.naturalWidth > 0) {
    const imgAspect = heroImg.naturalWidth / heroImg.naturalHeight;
    const boxAspect = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;
    if (imgAspect > boxAspect) {
      drawW = height * imgAspect;
      offsetX = (width - drawW) * 0.5;
    } else {
      drawH = width / imgAspect;
      offsetY = (height - drawH) * 0.5;
    }
    s.drawImage(heroImg, offsetX, offsetY, drawW, drawH);
  } else {
    const sky = s.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#2a3545');
    sky.addColorStop(0.6, '#5c6674');
    sky.addColorStop(1, '#1d2229');
    s.fillStyle = sky;
    s.fillRect(0, 0, width, height);
  }

  // Subtle tonal grade for classic rangefinder film contrast
  const grade = s.createLinearGradient(0, 0, 0, height);
  grade.addColorStop(0, 'rgba(10, 14, 22, 0.22)');
  grade.addColorStop(0.55, 'rgba(18, 16, 14, 0.08)');
  grade.addColorStop(1, 'rgba(8, 10, 14, 0.42)');
  s.fillStyle = grade;
  s.fillRect(0, 0, width, height);

  // Crisp architectural hero subject centered in the coincidence patch:
  // a modernist concrete lighthouse tower & steel spire with high-contrast vertical edges.
  const cx = width * 0.5;
  const baseY = height * 0.84;
  const towerH = height * 0.58;
  const topY = baseY - towerH;

  // Horizon plinth
  s.fillStyle = '#181c22';
  s.fillRect(0, baseY - 12, width, height - baseY + 12);

  // Distant pier line
  s.fillStyle = '#252b34';
  s.fillRect(cx - width * 0.34, baseY - 26, width * 0.68, 16);

  // Main tower shaft (lit warm side + shadowed dark side for razor-sharp edge contrast)
  const shaftW = Math.min(86, width * 0.105);
  s.beginPath();
  s.moveTo(cx - shaftW * 0.62, baseY - 12);
  s.lineTo(cx - shaftW * 0.42, topY + 54);
  s.lineTo(cx + shaftW * 0.42, topY + 54);
  s.lineTo(cx + shaftW * 0.62, baseY - 12);
  s.closePath();
  const shaftGrad = s.createLinearGradient(cx - shaftW * 0.6, 0, cx + shaftW * 0.6, 0);
  shaftGrad.addColorStop(0, '#f3ebd8');
  shaftGrad.addColorStop(0.46, '#dfd4bd');
  shaftGrad.addColorStop(0.54, '#363d48');
  shaftGrad.addColorStop(1, '#191d24');
  s.fillStyle = shaftGrad;
  s.fill();

  // Horizontal black architectural bands (high-contrast vertical + horizontal registration marks)
  const bands = [0.28, 0.56];
  bands.forEach((f) => {
    const by = topY + 54 + (baseY - 12 - (topY + 54)) * f;
    const bw = shaftW * (0.42 + 0.2 * f) * 2;
    s.fillStyle = '#15181e';
    s.fillRect(cx - bw * 0.5, by, bw, 22);
    s.fillStyle = '#f3ebd8';
    s.fillRect(cx - bw * 0.5, by, bw * 0.48, 3);
  });

  // Tall narrow slit windows
  s.fillStyle = '#111419';
  s.fillRect(cx - 5, topY + 95, 10, 32);
  s.fillRect(cx - 5, topY + 175, 10, 32);

  // Gallery deck
  const deckW = shaftW * 1.18;
  s.fillStyle = '#161a20';
  s.fillRect(cx - deckW * 0.5, topY + 46, deckW, 10);
  s.fillStyle = '#efe6d2';
  s.fillRect(cx - deckW * 0.5, topY + 46, deckW * 0.5, 3);

  // Lantern room glass + mullions (sits dead center in the amber patch)
  const lanternW = shaftW * 0.72;
  const lanternH = 40;
  s.fillStyle = '#fff5dc';
  s.fillRect(cx - lanternW * 0.5, topY + 6, lanternW, lanternH);
  s.fillStyle = 'rgba(242, 169, 59, 0.35)';
  s.fillRect(cx - lanternW * 0.5, topY + 6, lanternW, lanternH);

  // Crisp vertical mullions inside lantern
  s.fillStyle = '#15181e';
  [-0.5, -0.18, 0.18, 0.5].forEach((m) => {
    s.fillRect(cx + m * lanternW - 2, topY + 6, 4, lanternH);
  });

  // Dome cap and lightning finial
  s.beginPath();
  s.arc(cx, topY + 6, lanternW * 0.54, Math.PI, 0);
  s.closePath();
  s.fillStyle = '#1b2028';
  s.fill();

  s.fillStyle = '#f3ebd8';
  s.fillRect(cx - 1.5, topY - 40, 3, 40);

  // Left and right foreground bollard posts for extra peripheral context
  s.fillStyle = '#161a20';
  s.fillRect(cx - shaftW * 1.95, baseY - 52, 12, 42);
  s.fillRect(cx + shaftW * 1.85, baseY - 46, 12, 36);

  s.restore();
}

function drawDrum(distance) {
  const w = drumCanvas.width / dpr;
  const h = drumCanvas.height / dpr;
  const c = drumCtx;
  c.save();
  c.scale(dpr, dpr);
  c.clearRect(0, 0, w, h);

  // Map distance logarithmically so stops feel like a real helicoid scale
  const toPos = (m) => Math.log(m / 0.7) / Math.log(15 / 0.7);
  const centerNorm = toPos(distance);
  const pixelsPerUnit = w * 1.45;
  const centerX = w * 0.5;

  // Fine vernier ticks
  c.strokeStyle = 'rgba(26, 24, 20, 0.28)';
  c.lineWidth = 1;
  for (let i = 0; i <= 48; i++) {
    const n = i / 48;
    const x = centerX + (n - centerNorm) * pixelsPerUnit;
    if (x < -10 || x > w + 10) continue;
    const tall = i % 4 === 0;
    c.beginPath();
    c.moveTo(x, h - 18);
    c.lineTo(x, h - (tall ? 30 : 24));
    c.stroke();
  }

  // Major distance stops
  c.font = '600 12px "Inter Var", system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  DRUM_STOPS.forEach((m) => {
    const x = centerX + (toPos(m) - centerNorm) * pixelsPerUnit;
    if (x < -24 || x > w + 24) return;
    const isTarget = Math.abs(m - TRUE_DISTANCE) < 0.05;

    c.strokeStyle = isTarget ? '#d94826' : '#1a1814';
    c.lineWidth = isTarget ? 2 : 1.5;
    c.beginPath();
    c.moveTo(x, 12);
    c.lineTo(x, 26);
    c.stroke();

    c.fillStyle = isTarget ? '#b83214' : '#1a1814';
    const label = m >= 15 ? '∞' : m.toFixed(1);
    c.fillText(label, x, 40);
  });

  // Bottom depth-of-field scale band
  c.fillStyle = 'rgba(26, 24, 20, 0.08)';
  c.fillRect(0, h - 18, w, 18);
  c.fillStyle = 'rgba(26, 24, 20, 0.65)';
  c.font = '600 9px "Inter Var", system-ui, sans-serif';
  c.fillText('8   4   2   ·   2   4   8', centerX, h - 9);

  c.restore();
}

function draw() {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // 1. Main viewfinder image (bright, clear optical finder)
  ctx.drawImage(sceneBuffer, 0, 0, width, height);

  // Slight optical vignette inside viewfinder
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.25,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.56
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(6, 7, 10, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 2. 50mm Brightline framelines
  const flPadX = width * 0.11;
  const flPadY = height * 0.11;
  const flW = width - flPadX * 2;
  const flH = height - flPadY * 2;
  const corner = 26;

  ctx.strokeStyle = 'rgba(246, 242, 233, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(flPadX, flPadY + corner);
  ctx.lineTo(flPadX, flPadY);
  ctx.lineTo(flPadX + corner, flPadY);
  // Top-right
  ctx.moveTo(flPadX + flW - corner, flPadY);
  ctx.lineTo(flPadX + flW, flPadY);
  ctx.lineTo(flPadX + flW, flPadY + corner);
  // Bottom-right
  ctx.moveTo(flPadX + flW, flPadY + flH - corner);
  ctx.lineTo(flPadX + flW, flPadY + flH);
  ctx.lineTo(flPadX + flW - corner, flPadY + flH);
  // Bottom-left
  ctx.moveTo(flPadX + corner, flPadY + flH);
  ctx.lineTo(flPadX, flPadY + flH);
  ctx.lineTo(flPadX, flPadY + flH - corner);
  ctx.stroke();

  // Mid-edge frameline ticks
  ctx.strokeStyle = 'rgba(246, 242, 233, 0.35)';
  ctx.beginPath();
  ctx.moveTo(width * 0.5 - 12, flPadY);
  ctx.lineTo(width * 0.5 + 12, flPadY);
  ctx.moveTo(width * 0.5 - 12, flPadY + flH);
  ctx.lineTo(width * 0.5 + 12, flPadY + flH);
  ctx.stroke();

  // 3. Central Amber Coincidence Patch
  const patchW = Math.round(width * PATCH_WIDTH_RATIO);
  const patchH = Math.round(height * PATCH_HEIGHT_RATIO);
  const patchX = Math.round((width - patchW) * 0.5);
  const patchY = Math.round((height - patchH) * 0.5 - height * 0.04);

  const locked = focusCurrent >= LOCK_THRESHOLD;
  const effectiveFocus = locked ? 1 : focusCurrent;
  const splitPx = (1 - effectiveFocus) * MAX_SPLIT_PX;

  ctx.save();
  ctx.beginPath();
  ctx.rect(patchX, patchY, patchW, patchH);
  ctx.clip();

  // Dark optical base inside patch so the two half-silvered beams read cleanly
  ctx.fillStyle = '#0d0c09';
  ctx.fillRect(patchX, patchY, patchW, patchH);

  // Beam A (fixed direct path, shifted -splitPx/2)
  ctx.save();
  ctx.globalAlpha = 0.62;
  ctx.drawImage(sceneBuffer, -splitPx * 0.5, 0, width, height);
  ctx.restore();

  // Beam B (coupled mirror ghost, shifted +splitPx/2)
  ctx.save();
  ctx.globalAlpha = locked ? 0.55 : 0.62;
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(sceneBuffer, splitPx * 0.5, (1 - effectiveFocus) * 2.5, width, height);
  ctx.restore();

  // Signature amber rangefinder patch tint
  ctx.fillStyle = locked ? 'rgba(242, 169, 59, 0.16)' : 'rgba(242, 169, 59, 0.24)';
  ctx.fillRect(patchX, patchY, patchW, patchH);

  // Subtle horizontal optical split hairline when unmerged
  if (!locked) {
    ctx.strokeStyle = 'rgba(242, 169, 59, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(patchX + patchW * 0.5 - splitPx * 0.5, patchY + 10);
    ctx.lineTo(patchX + patchW * 0.5 - splitPx * 0.5, patchY + patchH - 10);
    ctx.moveTo(patchX + patchW * 0.5 + splitPx * 0.5, patchY + 10);
    ctx.lineTo(patchX + patchW * 0.5 + splitPx * 0.5, patchY + patchH - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();

  // Patch border & lock reticle
  ctx.strokeStyle = locked ? '#f2a93b' : 'rgba(242, 169, 59, 0.72)';
  ctx.lineWidth = locked ? 2.5 : 1.5;
  ctx.strokeRect(patchX, patchY, patchW, patchH);

  // Corner ticks on patch when locked
  if (locked) {
    const t = 10;
    ctx.strokeStyle = '#fff1cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(patchX - 4, patchY + t);
    ctx.lineTo(patchX - 4, patchY - 4);
    ctx.lineTo(patchX + t, patchY - 4);
    ctx.moveTo(patchX + patchW - t, patchY - 4);
    ctx.lineTo(patchX + patchW + 4, patchY - 4);
    ctx.lineTo(patchX + patchW + 4, patchY + t);
    ctx.moveTo(patchX - 4, patchY + patchH - t);
    ctx.lineTo(patchX - 4, patchY + patchH + 4);
    ctx.lineTo(patchX + t, patchY + patchH + 4);
    ctx.moveTo(patchX + patchW - t, patchY + patchH + 4);
    ctx.lineTo(patchX + patchW + 4, patchY + patchH + 4);
    ctx.lineTo(patchX + patchW + 4, patchY + patchH - t);
    ctx.stroke();
  }

  // Subtle LED finder telemetry along bottom inside frameline
  ctx.font = '600 11px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = locked ? '#f2a93b' : 'rgba(242, 169, 59, 0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(locked ? '● COINCIDENT' : '◀ ▶ ALIGN PATCH', flPadX + 12, flPadY + flH - 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(246, 242, 233, 0.75)';
  ctx.fillText('1/250   f/2.0   ISO 400', flPadX + flW - 12, flPadY + flH - 14);

  ctx.restore();

  // Update drum & DOM readouts
  const currentDistance = START_DISTANCE + (TRUE_DISTANCE - START_DISTANCE) * effectiveFocus;
  drawDrum(currentDistance);

  distanceEl.textContent = `${currentDistance.toFixed(2)} m`;
  offsetEl.textContent = `${Math.round(splitPx)} px`;

  const delta = Math.abs(TRUE_DISTANCE - currentDistance);
  if (locked) {
    statusEl.textContent = 'COINCIDENT · LOCKED';
    statusEl.classList.add('is-locked');
    pillEl.classList.add('is-locked');
    pillTextEl.textContent = 'COINCIDENT · 4.20 m';
  } else if (effectiveFocus > 0.25) {
    statusEl.textContent = `MERGING · Δ ${delta.toFixed(2)} m`;
    statusEl.classList.remove('is-locked');
    pillEl.classList.remove('is-locked');
    pillTextEl.textContent = `MERGING · ${Math.round(splitPx)} px SPLIT`;
  } else {
    statusEl.textContent = `SPLIT · Δ ${delta.toFixed(2)} m`;
    statusEl.classList.remove('is-locked');
    pillEl.classList.remove('is-locked');
    pillTextEl.textContent = 'UNCOUPLED · 2 GHOSTS';
  }

  // Slide focus lever tab along its 90px track
  leverEl.style.transform = `translateX(${(effectiveFocus * 88).toFixed(1)}px)`;
}

function handlePointer(event) {
  const rect = finder.getBoundingClientRect();
  const u = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  const v = clamp((event.clientY - rect.top) / rect.height, 0, 1);

  // Maps center (0.5, 0.5) -> 0.50 (mid-merge) and lower-left (0.3, 0.7) -> 1.00 (locked)
  const diag = (v - 0.5) * 0.7 + (0.5 - u) * 0.7;
  focusTarget = clamp(0.5 + (diag / 0.28) * 0.5, 0, 1);

  if (reduced) {
    focusCurrent = focusTarget;
    draw();
  }
}

finder.addEventListener('pointerenter', handlePointer);
finder.addEventListener('pointermove', handlePointer);
finder.addEventListener('pointerleave', () => {
  focusTarget = 0;
  if (reduced) {
    focusCurrent = 0;
    draw();
  }
});

function tick() {
  if (!reduced) {
    const diff = focusTarget - focusCurrent;
    if (Math.abs(diff) > 0.0005) {
      focusCurrent += diff * LERP_SPEED;
      draw();
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  resize();
  requestAnimationFrame(tick);
});

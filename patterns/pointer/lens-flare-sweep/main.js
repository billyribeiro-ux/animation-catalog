/**
 * Anamorphic Lens Flare Sweep.
 *
 * A primary light source follows the pointer with smooth damping while ghost bokeh rings,
 * polygonal iris reflections and chromatic discs project along the optical axis running
 * through the center of the viewport. Glow sprites are baked once to offscreen canvases
 * so rendering stays crisp and fast under software compositing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_RATE = 7.5; // exponential damping speed for light tracking
const REST_POS = [0.74, 0.34]; // normalized starting light position before pointer enters
const STREAK_SPAN = 1.18; // horizontal anamorphic streak width relative to viewport width
const GHOST_ELEMENTS = [
  { t: -0.25, radius: 52, color: 'cyan', alpha: 0.36, kind: 'ring' },
  { t: -0.58, radius: 30, color: 'warm', alpha: 0.42, kind: 'hex' },
  { t: -0.88, radius: 74, color: 'indigo', alpha: 0.28, kind: 'halo' },
  { t: -1.18, radius: 42, color: 'magenta', alpha: 0.34, kind: 'ring' },
  { t: -1.48, radius: 96, color: 'cyan', alpha: 0.22, kind: 'ring' },
  { t: 0.36, radius: 34, color: 'warm', alpha: 0.32, kind: 'hex' },
  { t: 0.68, radius: 64, color: 'cyan', alpha: 0.24, kind: 'halo' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const axisEl = document.querySelector('[data-axis]');
const sourceEl = document.querySelector('[data-source]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function makeGlowSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const sprites = {
  core: makeGlowSprite(256, [
    [0, 'rgba(255, 252, 245, 1)'],
    [0.14, 'rgba(255, 232, 198, 0.92)'],
    [0.36, 'rgba(130, 196, 255, 0.42)'],
    [0.68, 'rgba(54, 118, 255, 0.12)'],
    [1, 'rgba(20, 60, 180, 0)'],
  ]),
  cyan: makeGlowSprite(192, [
    [0, 'rgba(140, 224, 255, 0.65)'],
    [0.55, 'rgba(66, 152, 255, 0.24)'],
    [1, 'rgba(30, 90, 220, 0)'],
  ]),
  warm: makeGlowSprite(192, [
    [0, 'rgba(255, 206, 145, 0.72)'],
    [0.55, 'rgba(245, 134, 72, 0.24)'],
    [1, 'rgba(180, 60, 20, 0)'],
  ]),
  indigo: makeGlowSprite(192, [
    [0, 'rgba(148, 138, 255, 0.6)'],
    [0.6, 'rgba(84, 96, 240, 0.22)'],
    [1, 'rgba(40, 46, 180, 0)'],
  ]),
  magenta: makeGlowSprite(192, [
    [0, 'rgba(246, 148, 220, 0.64)'],
    [0.58, 'rgba(164, 76, 210, 0.22)'],
    [1, 'rgba(90, 30, 140, 0)'],
  ]),
};

const target = { x: 0, y: 0, active: false };
const light = { x: 0, y: 0 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!target.active) {
    target.x = width * REST_POS[0];
    target.y = height * REST_POS[1];
    light.x = target.x;
    light.y = target.y;
  }
}

resize();
new ResizeObserver(resize).observe(stage);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.active = true;
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  target.active = true;
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
});

function drawHexBokeh(x, y, radius, strokeColor, fillColor, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

function drawGhostRing(x, y, radius, colorName, alpha) {
  const r = radius;
  // Subtle chromatic split between cyan outer rim and warm inner rim
  ctx.save();
  ctx.globalAlpha = alpha * 0.65;
  ctx.drawImage(sprites[colorName], x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);

  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = colorName === 'magenta' ? 'rgba(244, 150, 224, 0.72)' : 'rgba(132, 214, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(x - 1.5, y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 204, 148, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + 1.5, y, r * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  const factor = 1 - Math.exp(-FOLLOW_RATE * dt);
  const desiredX = target.active ? target.x : width * REST_POS[0] + Math.sin(t * 0.7) * 14;
  const desiredY = target.active ? target.y : height * REST_POS[1] + Math.cos(t * 0.55) * 8;
  light.x += (desiredX - light.x) * factor;
  light.y += (desiredY - light.y) * factor;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const vx = light.x - cx;
  const vy = light.y - cy;
  const distNorm = Math.min(1, Math.hypot(vx, vy) / Math.hypot(cx, cy));
  const axisAngle = Math.atan2(vy, vx);
  const pulse = 0.94 + Math.sin(t * 2.2) * 0.06;

  ctx.clearRect(0, 0, width, height);

  // Subtle ambient wash behind the optical source
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const washR = Math.max(width, height) * 0.46;
  ctx.globalAlpha = 0.32 * pulse;
  ctx.drawImage(sprites.cyan, light.x - washR, light.y - washR, washR * 2, washR * 2);

  // Ghost bokeh elements projected along the optical axis
  for (const ghost of GHOST_ELEMENTS) {
    const gx = cx + vx * ghost.t;
    const gy = cy + vy * ghost.t;
    const scale = 0.82 + distNorm * 0.45;
    const rad = ghost.radius * scale;
    const alpha = ghost.alpha * (0.65 + distNorm * 0.55);

    if (ghost.kind === 'ring') {
      drawGhostRing(gx, gy, rad, ghost.color, alpha);
    } else if (ghost.kind === 'hex') {
      drawHexBokeh(
        gx,
        gy,
        rad,
        ghost.color === 'warm' ? `rgba(255, 204, 148, ${alpha * 0.85})` : `rgba(140, 218, 255, ${alpha * 0.85})`,
        ghost.color === 'warm' ? `rgba(255, 168, 96, ${alpha * 0.22})` : `rgba(98, 184, 255, ${alpha * 0.22})`,
        axisAngle * 0.4 + 0.25
      );
    } else {
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprites[ghost.color], gx - rad * 1.4, gy - rad * 1.4, rad * 2.8, rad * 2.8);
    }
  }

  // Primary horizontal anamorphic streaks (broad cobalt band + crisp cyan-white filament)
  const streakW = width * STREAK_SPAN * (0.85 + (1 - distNorm) * 0.25);
  const broadGrad = ctx.createLinearGradient(light.x - streakW * 0.5, light.y, light.x + streakW * 0.5, light.y);
  broadGrad.addColorStop(0, 'rgba(30, 110, 255, 0)');
  broadGrad.addColorStop(0.28, 'rgba(66, 158, 255, 0.24)');
  broadGrad.addColorStop(0.5, 'rgba(176, 224, 255, 0.72)');
  broadGrad.addColorStop(0.72, 'rgba(66, 158, 255, 0.24)');
  broadGrad.addColorStop(1, 'rgba(30, 110, 255, 0)');

  ctx.globalAlpha = 0.9 * pulse;
  ctx.fillStyle = broadGrad;
  ctx.fillRect(light.x - streakW * 0.5, light.y - 12, streakW, 24);

  const fineW = streakW * 0.88;
  const fineGrad = ctx.createLinearGradient(light.x - fineW * 0.5, light.y, light.x + fineW * 0.5, light.y);
  fineGrad.addColorStop(0, 'rgba(180, 232, 255, 0)');
  fineGrad.addColorStop(0.38, 'rgba(195, 236, 255, 0.58)');
  fineGrad.addColorStop(0.5, 'rgba(255, 252, 244, 0.98)');
  fineGrad.addColorStop(0.62, 'rgba(195, 236, 255, 0.58)');
  fineGrad.addColorStop(1, 'rgba(180, 232, 255, 0)');
  ctx.fillStyle = fineGrad;
  ctx.fillRect(light.x - fineW * 0.5, light.y - 2, fineW, 4);

  // Subtle secondary violet streak slightly offset vertically
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = broadGrad;
  ctx.fillRect(light.x - streakW * 0.34, light.y + 8, streakW * 0.68, 3);

  // Diagonal diffraction starburst rays around the core
  ctx.save();
  ctx.translate(light.x, light.y);
  ctx.globalAlpha = 0.42 * pulse;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3 + 0.2);
    const rayLen = 84 + (i % 2) * 34;
    const rayGrad = ctx.createLinearGradient(-rayLen, 0, rayLen, 0);
    rayGrad.addColorStop(0, 'rgba(160, 210, 255, 0)');
    rayGrad.addColorStop(0.5, 'rgba(255, 244, 224, 0.72)');
    rayGrad.addColorStop(1, 'rgba(160, 210, 255, 0)');
    ctx.fillStyle = rayGrad;
    ctx.fillRect(-rayLen, -0.8, rayLen * 2, 1.6);
    ctx.restore();
  }
  ctx.restore();

  // Luminous core bloom
  const coreR = 165 * pulse;
  ctx.globalAlpha = 1;
  ctx.drawImage(sprites.core, light.x - coreR, light.y - coreR, coreR * 2, coreR * 2);

  // Delicate aperture ring hugging the light source when near center
  ctx.globalAlpha = 0.3 + (1 - distNorm) * 0.25;
  ctx.strokeStyle = 'rgba(164, 214, 255, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(light.x, light.y, 46 + (1 - distNorm) * 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  const deg = (axisAngle * 180) / Math.PI;
  axisEl.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
  sourceEl.textContent = `${Math.round((light.x / width) * 100)}% · ${Math.round((light.y / height) * 100)}%`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

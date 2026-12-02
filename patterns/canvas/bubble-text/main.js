/**
 * Bubble Text.
 *
 * Renders display lettering onto a compact offscreen canvas, samples filled pixels to anchor
 * buoyant bubble particles, and blits pre-rendered iridescent bubble sprites along a sweeping
 * harmonic updraft with smooth pointer repulsion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'BLOOM'; // headline word sampled into bubbles
const SAMPLE_STEP = 11; // pixel spacing when sampling the offscreen lettering
const MIN_RADIUS = 6; // smallest bubble radius in px
const MAX_RADIUS = 17; // largest bubble radius in px
const AMBIENT_COUNT = 54; // free-rising background bubbles
const WAVE_SPEED = 2.4; // speed of the buoyant sweep across the word
const FLOAT_AMP = 18; // vertical buoyancy amplitude in px
const REPEL_RADIUS = 130; // pointer repulsion radius in px
const PALETTE = [
  ['#0ea5e9', '#38bdf8', '#e0f2fe'],
  ['#0d9488', '#2dd4bf', '#ccfbf1'],
  ['#f97316', '#fb923c', '#ffedd5'],
  ['#2563eb', '#60a5fa', '#dbeafe'],
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let anchors = [];
let ambient = [];
const pointer = { x: -9999, y: -9999, active: false };

// Seeded PRNG so bubble layouts remain balanced across resizes.
let rngState = 1337;
function rand() {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
}

// Pre-render glossy iridescent bubble sprites once to avoid per-frame gradient allocations.
const SPRITE_SIZE = 72;
const sprites = PALETTE.map(([deep, mid, light]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const sctx = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const r = half - 3;

  // Soft tinted body with hollow luminous center.
  const body = sctx.createRadialGradient(half - r * 0.25, half - r * 0.25, r * 0.1, half, half, r);
  body.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  body.addColorStop(0.45, `${light}b8`);
  body.addColorStop(0.82, `${mid}99`);
  body.addColorStop(1, `${deep}d8`);
  sctx.fillStyle = body;
  sctx.beginPath();
  sctx.arc(half, half, r, 0, Math.PI * 2);
  sctx.fill();

  // Crisp iridescent rim.
  sctx.strokeStyle = `${deep}aa`;
  sctx.lineWidth = 1.6;
  sctx.stroke();

  // Primary specular catchlight.
  sctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  sctx.beginPath();
  sctx.ellipse(half - r * 0.34, half - r * 0.34, r * 0.28, r * 0.16, -Math.PI / 4, 0, Math.PI * 2);
  sctx.fill();

  // Secondary lower rim bounce light.
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  sctx.lineWidth = 1.5;
  sctx.beginPath();
  sctx.arc(half, half, r * 0.78, Math.PI * 0.15, Math.PI * 0.52);
  sctx.stroke();

  return off;
});

function buildBubbles() {
  rngState = 4099;
  const off = document.createElement('canvas');
  const sampleW = Math.min(480, Math.max(240, Math.round(width * 0.36)));
  const sampleH = Math.round(sampleW * (height / width));
  off.width = sampleW;
  off.height = sampleH;
  const octx = off.getContext('2d', { willReadFrequently: true });

  const fontSize = Math.round(sampleW * 0.25);
  octx.clearRect(0, 0, sampleW, sampleH);
  octx.fillStyle = '#000';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `800 ${fontSize}px "Mona Sans", "Inter", system-ui, sans-serif`;
  octx.fillText(WORD, sampleW * 0.5, sampleH * 0.44);

  const img = octx.getImageData(0, 0, sampleW, sampleH).data;
  const scaleX = width / sampleW;
  const scaleY = height / sampleH;
  const step = Math.max(4, Math.round(SAMPLE_STEP / scaleX));

  anchors = [];
  for (let y = 0; y < sampleH; y += step) {
    for (let x = 0; x < sampleW; x += step) {
      const alpha = img[(y * sampleW + x) * 4 + 3];
      if (alpha > 110) {
        const jitterX = (rand() - 0.5) * step * scaleX * 0.55;
        const jitterY = (rand() - 0.5) * step * scaleY * 0.55;
        const bx = x * scaleX + jitterX;
        const by = y * scaleY + jitterY;
        const baseR = MIN_RADIUS + rand() * (MAX_RADIUS - MIN_RADIUS);
        const normX = bx / width;
        anchors.push({
          bx,
          by,
          x: bx,
          y: by,
          ox: 0,
          oy: 0,
          r: baseR * Math.min(1.15, Math.max(0.68, width / 1280)),
          phase: rand() * Math.PI * 2,
          freq: 1.4 + rand() * 1.4,
          driftX: 5 + rand() * 9,
          sprite: Math.floor((normX * 2.4 + rand() * 1.4) % sprites.length),
          normX,
        });
      }
    }
  }
  // Draw smaller bubbles behind larger ones for tactile depth.
  anchors.sort((a, b) => a.r - b.r);

  ambient = [];
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    ambient.push({
      x: rand() * width,
      y0: rand() * (height + 160),
      speed: 45 + rand() * 85,
      wobble: 16 + rand() * 34,
      phase: rand() * Math.PI * 2,
      r: 4 + rand() * 11,
      sprite: i % sprites.length,
      alpha: 0.28 + rand() * 0.36,
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBubbles();
}

function render(now) {
  ctx.clearRect(0, 0, width, height);

  // Subtle horizontal contour lines suggesting water currents.
  ctx.save();
  ctx.strokeStyle = 'rgba(14, 116, 144, 0.065)';
  ctx.lineWidth = 1;
  for (let row = 0; row < 5; row++) {
    const baseY = height * (0.18 + row * 0.16);
    ctx.beginPath();
    for (let x = 0; x <= width; x += 64) {
      const y = baseY + Math.sin(x * 0.005 + now * 1.3 + row * 1.1) * 14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Rising ambient bubbles across the full viewport.
  const spanY = height + 160;
  for (let i = 0; i < ambient.length; i++) {
    const b = ambient[i];
    const y = spanY - (((b.y0 + now * b.speed) % spanY) + spanY) % spanY - 40;
    const x = b.x + Math.sin(now * 1.6 + b.phase) * b.wobble;
    const d = b.r * 2;
    ctx.globalAlpha = b.alpha;
    ctx.drawImage(sprites[b.sprite], x - b.r, y - b.r, d, d);
  }
  ctx.globalAlpha = 1;

  // Sweeping buoyant crest moving continuously through the letterforms.
  const wavePos = ((now * 0.42) % 1.5) - 0.25;

  for (let i = 0; i < anchors.length; i++) {
    const p = anchors[i];
    const distWave = p.normX - wavePos;
    const crest = Math.exp(-((distWave / 0.18) ** 2));
    const lift = -crest * FLOAT_AMP * 1.75;
    const bobX = Math.cos(now * p.freq + p.phase) * p.driftX;
    const bobY = Math.sin(now * WAVE_SPEED + p.normX * 7 + p.phase) * (FLOAT_AMP * 0.55) + lift;

    let targetOx = 0;
    let targetOy = 0;
    if (pointer.active) {
      const dx = p.bx + bobX - pointer.x;
      const dy = p.by + bobY - pointer.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < REPEL_RADIUS * REPEL_RADIUS && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        const force = (1 - dist / REPEL_RADIUS) * 68;
        targetOx = (dx / dist) * force;
        targetOy = (dy / dist) * force;
      }
    }
    p.ox += (targetOx - p.ox) * 0.14;
    p.oy += (targetOy - p.oy) * 0.14;

    const px = p.bx + bobX + p.ox;
    const py = p.by + bobY + p.oy;
    const pulse = 1 + crest * 0.32 + Math.sin(now * 2.8 + p.phase) * 0.1;
    const rad = p.r * pulse;

    // Soft cast shadow on the light paper canvas for depth.
    ctx.fillStyle = 'rgba(20, 32, 43, 0.07)';
    ctx.beginPath();
    ctx.arc(px + 3, py + 7, rad * 0.88, 0, Math.PI * 2);
    ctx.fill();

    ctx.drawImage(sprites[p.sprite], px - rad, py - rad, rad * 2, rad * 2);
  }
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

document.fonts.ready.then(() => {
  buildBubbles();
});

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

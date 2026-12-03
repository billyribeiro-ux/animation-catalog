/**
 * Fluid smoke rings. Pre-rendered radial mist sprites are arranged along expanding toroidal
 * contours modulated by multi-harmonic curl waves, creating translucent vortex rings that shed
 * periodically from an aperture and dissolve smoothly into the background.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 5; // simultaneous smoke rings staggered in phase
const RING_LIFETIME = 4.2; // seconds from emission to complete dissipation
const PUFFS_PER_RING = 84; // soft mist sprites along each vortex torus
const MAX_RADIUS_RATIO = 0.56; // peak ring radius relative to min(width, height)
const TURBULENCE = 0.16; // radial harmonic distortion amplitude at full age
const WARMUP = 2.6; // seconds elapsed on load so rings already fill the chamber
const CENTER_X = 0.6; // horizontal aperture position (fraction of width)
const CENTER_Y = 0.5; // vertical aperture position (fraction of height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cycleEl = document.querySelector('[data-cycle]');
const radiusEl = document.querySelector('[data-radius]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let maxRadius = 320;
let bgGrad = null;

// Pre-render two soft smoke puff sprites once so the frame loop allocates zero gradients.
function makePuffSprite(innerColor, midColor, outerColor) {
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const half = size / 2;
  const g = octx.createRadialGradient(half, half, 2, half, half, half);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.42, midColor);
  g.addColorStop(1, outerColor);
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const coolPuff = makePuffSprite(
  'rgba(202, 224, 248, 0.42)',
  'rgba(122, 162, 208, 0.16)',
  'rgba(60, 92, 136, 0)',
);
const warmPuff = makePuffSprite(
  'rgba(235, 214, 194, 0.34)',
  'rgba(176, 134, 108, 0.11)',
  'rgba(96, 68, 56, 0)',
);

// Deterministic per-puff phase offsets to avoid allocations during render.
const puffAngles = new Float32Array(PUFFS_PER_RING);
const puffSeeds = new Float32Array(PUFFS_PER_RING);
const puffSizes = new Float32Array(PUFFS_PER_RING);
for (let i = 0; i < PUFFS_PER_RING; i++) {
  puffAngles[i] = (i / PUFFS_PER_RING) * Math.PI * 2;
  const s = Math.sin(i * 12.9898) * 43758.5453;
  puffSeeds[i] = (s - Math.floor(s)) * Math.PI * 2;
  const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
  puffSizes[i] = 0.72 + (s2 - Math.floor(s2)) * 0.62;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  maxRadius = Math.min(width, height) * MAX_RADIUS_RATIO;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(width, height) * 0.68);
  bgGrad.addColorStop(0, '#131b28');
  bgGrad.addColorStop(0.38, '#0b1018');
  bgGrad.addColorStop(1, '#07090d');
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle emitting nozzle halo that pulses with each ring release.
  const emitPhase = (t / (RING_LIFETIME / RING_COUNT)) % 1;
  const pulse = Math.exp(-((emitPhase * 4.5) ** 2));
  ctx.save();
  ctx.strokeStyle = `rgba(170, 208, 245, ${0.14 + pulse * 0.28})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 18 + pulse * 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Draw rings from oldest to youngest using additive screen blending for translucent volume.
  ctx.globalCompositeOperation = 'screen';
  let leadRadius = 0;

  for (let r = 0; r < RING_COUNT; r++) {
    const rawAge = ((t / RING_LIFETIME) + r / RING_COUNT) % 1;
    const ringIndex = Math.floor((t / RING_LIFETIME) + r / RING_COUNT);
    const seedPhase = ringIndex * 1.6180339;

    // Decelerating radial expansion mimicking viscous vortex drag.
    const radius = 16 + maxRadius * Math.pow(rawAge, 0.74);
    if (r === 0) leadRadius = radius;

    // Fade in smoothly right after emission, hold body, then dissipate softly.
    const fadeIn = Math.min(1, rawAge * 6.5);
    const fadeOut = Math.pow(1 - rawAge, 1.35);
    const ringAlpha = fadeIn * fadeOut;
    if (ringAlpha < 0.008) continue;

    // Torus cross-section thickness swells as smoke diffuses.
    const basePuff = (24 + rawAge * 94) * (maxRadius / 380);
    const twist = t * 0.42 + seedPhase;
    const radialJitter = radius * TURBULENCE * Math.pow(rawAge, 0.9);

    for (let i = 0; i < PUFFS_PER_RING; i++) {
      const theta = puffAngles[i] + rawAge * 0.25 * (ringIndex % 2 === 0 ? 1 : -1);
      const seed = puffSeeds[i];

      // Multi-harmonic wave around the circumference gives fluid billowing lobes.
      const wave1 = Math.sin(theta * 3 + twist + seedPhase);
      const wave2 = Math.cos(theta * 5 - twist * 1.3 + seedPhase * 1.7) * 0.55;
      const wave3 = Math.sin(theta * 8 + rawAge * 4.2 + seed) * 0.25;
      const dist = radius + (wave1 + wave2 + wave3) * radialJitter;

      // Vortex roll: puffs oscillate slightly in and out of the main torus spine.
      const roll = Math.sin(t * 2.1 + seed * 2 + theta * 2) * (6 + rawAge * 20);
      const x = cx + Math.cos(theta) * (dist + roll);
      const y = cy + Math.sin(theta) * (dist + roll);

      const sz = basePuff * puffSizes[i];
      const sprite = (i + ringIndex) % 4 === 0 ? warmPuff : coolPuff;
      const puffAlpha = ringAlpha * (0.48 + 0.32 * Math.sin(theta * 2 + seedPhase));

      ctx.globalAlpha = Math.max(0, Math.min(1, puffAlpha));
      ctx.drawImage(sprite, x - sz * 0.5, y - sz * 0.5, sz, sz);
    }

    // Crisp inner vortex filament fades faster than the outer mist cloud.
    const filamentAlpha = fadeIn * Math.pow(1 - rawAge, 2.2) * 0.24;
    if (filamentAlpha > 0.01) {
      ctx.globalAlpha = filamentAlpha;
      ctx.strokeStyle = '#cfe4ff';
      ctx.lineWidth = 1.2 + rawAge * 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const theta = (i / 64) * Math.PI * 2 + rawAge * 0.25 * (ringIndex % 2 === 0 ? 1 : -1);
        const w =
          Math.sin(theta * 3 + twist + seedPhase) +
          Math.cos(theta * 5 - twist * 1.3 + seedPhase * 1.7) * 0.55;
        const dist = radius + w * radialJitter * 0.85;
        const px = cx + Math.cos(theta) * dist;
        const py = cy + Math.sin(theta) * dist;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  cycleEl.textContent = `${(t % RING_LIFETIME).toFixed(2).padStart(5, '0')}s`;
  radiusEl.textContent = `${String(Math.round(leadRadius)).padStart(3, '0')} px`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

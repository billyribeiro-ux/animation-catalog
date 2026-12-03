/**
 * Geometric sacred flower mandala.
 *
 * Concentric rings of overlapping circles counter-rotate and breathe radially with additive
 * warm-gold strokes and soft intersection nodes, forming an evolving Flower-of-Life rosette.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TIERS = [
  { count: 6, orbitRatio: 0.24, radiusRatio: 0.24, speed: 0.42, color: '#f7d59c', width: 1.5 },
  { count: 12, orbitRatio: 0.48, radiusRatio: 0.24, speed: -0.28, color: '#e69b56', width: 1.25 },
  { count: 18, orbitRatio: 0.72, radiusRatio: 0.24, speed: 0.19, color: '#c86f86', width: 1.0 },
];
const BREATH_SPEED = 1.35; // radians per second of radial breathing
const BREATH_AMP = 0.14; // fractional breathing amplitude
const CENTER_X_RATIO = 0.65; // horizontal focal position
const RADIUS_SCALE = 0.39; // outer mandala radius as fraction of min(width, height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let baseRadius = 100;
let auraSprite = null;

function buildAuraSprite() {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(248, 206, 134, 0.32)');
  grad.addColorStop(0.38, 'rgba(218, 132, 86, 0.14)');
  grad.addColorStop(0.72, 'rgba(142, 74, 128, 0.05)');
  grad.addColorStop(1, 'rgba(12, 10, 18, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

auraSprite = buildAuraSprite();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * CENTER_X_RATIO : width * 0.5;
  cy = height * 0.5;
  baseRadius = Math.min(width * 0.42, height * RADIUS_SCALE);
}

function render(now) {
  const t = now + 1.2;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(0, 0, width, height);

  // Soft warm ambient halo behind the mandala.
  const haloSize = baseRadius * (2.6 + 0.16 * Math.sin(t * BREATH_SPEED));
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(auraSprite, cx - haloSize / 2, cy - haloSize / 2, haloSize, haloSize);

  const globalBreath = 1 + BREATH_AMP * Math.sin(t * BREATH_SPEED);

  // Outer compass rings and degree ticks.
  ctx.strokeStyle = 'rgba(244, 210, 155, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius * 1.02 * globalBreath, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 138, 118, 0.16)';
  ctx.beginPath();
  ctx.arc(cx, cy, baseRadius * 1.12 * (1 - (globalBreath - 1) * 0.4), 0, Math.PI * 2);
  ctx.stroke();

  // Concentric overlapping flower tiers.
  for (let tierIdx = 0; tierIdx < TIERS.length; tierIdx++) {
    const tier = TIERS[tierIdx];
    const phaseBreath = 1 + BREATH_AMP * Math.sin(t * BREATH_SPEED - tierIdx * 0.9);
    const orbit = baseRadius * tier.orbitRatio * phaseBreath;
    const circleR = baseRadius * tier.radiusRatio * (0.94 + 0.12 * Math.cos(t * BREATH_SPEED + tierIdx));
    const spin = t * tier.speed;

    ctx.strokeStyle = tier.color;
    ctx.lineWidth = tier.width;
    ctx.globalAlpha = 0.62 - tierIdx * 0.1;

    ctx.beginPath();
    for (let i = 0; i < tier.count; i++) {
      const a = spin + (i / tier.count) * Math.PI * 2;
      const x = cx + Math.cos(a) * orbit;
      const y = cy + Math.sin(a) * orbit;
      ctx.moveTo(x + circleR, y);
      ctx.arc(x, y, circleR, 0, Math.PI * 2);
    }
    ctx.stroke();

    // Subtle inscribed polygon linking orbit centers.
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let i = 0; i <= tier.count; i++) {
      const a = spin + ((i % tier.count) / tier.count) * Math.PI * 2;
      const x = cx + Math.cos(a) * orbit;
      const y = cy + Math.sin(a) * orbit;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Glowing intersection beads at orbit centers.
    ctx.fillStyle = tierIdx === 0 ? '#fff2d6' : tier.color;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < tier.count; i++) {
      const a = spin + (i / tier.count) * Math.PI * 2;
      const x = cx + Math.cos(a) * orbit;
      const y = cy + Math.sin(a) * orbit;
      ctx.beginPath();
      ctx.arc(x, y, tierIdx === 0 ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Central seed circle and luminous core.
  const seedR = baseRadius * 0.24 * globalBreath;
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#ffebc2';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, seedR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * Tornado funnel dust and debris.
 *
 * A tapering funnel built from stacked rotating rings sways along a sinuous spine as it
 * sweeps across a prairie horizon, lifting a billowing dust foot and 3D-projected helical
 * debris particles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SPEED = 0.28; // speed the funnel sweeps across the plain
const FUNNEL_RINGS = 44; // vertical rings forming the funnel column
const DEBRIS_COUNT = 180; // orbiting debris specks lifted around the vortex
const DUST_PUFFS = 24; // billowing dust clouds at the ground contact
const HORIZON_RATIO = 0.78; // ground horizon height ratio
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render a soft dust puff sprite once.
const dustSprite = document.createElement('canvas');
dustSprite.width = 128;
dustSprite.height = 128;
const dctx = dustSprite.getContext('2d');
const dg = dctx.createRadialGradient(64, 64, 8, 64, 64, 62);
dg.addColorStop(0, 'rgba(176, 146, 108, 0.65)');
dg.addColorStop(0.55, 'rgba(128, 104, 78, 0.32)');
dg.addColorStop(1, 'rgba(128, 104, 78, 0)');
dctx.fillStyle = dg;
dctx.fillRect(0, 0, 128, 128);

const debris = Array.from({ length: DEBRIS_COUNT }, (_, i) => ({
  h: ((i * 53) % 1000) / 1000,
  angle: ((i * 137.5) * Math.PI) / 180,
  speed: 2.8 + (i % 7) * 0.45,
  radiusMul: 1.15 + ((i * 29) % 10) * 0.14,
  size: 2 + (i % 4) * 1.2,
}));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function spineX(t, baseX, now) {
  // t = 0 at wall cloud top, t = 1 at ground contact.
  const sway = Math.sin(now * 2.1 + t * 4.2) * (18 + t * 24) + Math.sin(now * 3.7 - t * 2.5) * 10;
  return baseX + sway * Math.sin(t * Math.PI * 0.85);
}

function funnelRadius(t) {
  // Wide wall cloud at top, narrow rope-like waist near the ground.
  return 16 + Math.pow(1 - t, 1.85) * 135;
}

function render(now) {
  const hy = height * HORIZON_RATIO;

  // Bruised green-slate supercell sky.
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#182120');
  sky.addColorStop(0.5, '#2b3835');
  sky.addColorStop(1, '#5d6354');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, hy);

  // Dry prairie plain.
  const plain = ctx.createLinearGradient(0, hy, 0, height);
  plain.addColorStop(0, '#4a3d2b');
  plain.addColorStop(1, '#1e1912');
  ctx.fillStyle = plain;
  ctx.fillRect(0, hy, width, height - hy);

  // Funnel base sweeps across the right two-thirds of the viewport.
  const baseX = width * (0.58 + Math.sin(now * SWEEP_SPEED) * 0.18);
  const topY = height * 0.16;
  const botY = hy + height * 0.03;

  // Wall cloud shelf at top.
  ctx.fillStyle = 'rgba(22, 29, 28, 0.88)';
  ctx.beginPath();
  ctx.ellipse(baseX, topY - 12, width * 0.34, height * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stacked rotating funnel rings from top to bottom.
  for (let i = 0; i < FUNNEL_RINGS; i++) {
    const t = i / (FUNNEL_RINGS - 1);
    const y = topY + t * (botY - topY);
    const x = spineX(t, baseX, now);
    const rx = funnelRadius(t) * (0.94 + 0.06 * Math.sin(now * 6 + i * 0.7));
    const ry = Math.max(6, rx * 0.24);
    const light = Math.round(46 + t * 34 + Math.sin(now * 5 + i * 0.9) * 10);
    ctx.fillStyle = `rgba(${light}, ${light + 4}, ${light + 2}, ${(0.42 + (1 - t) * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Billowing dust cloud at the ground contact.
  const footX = spineX(1, baseX, now);
  for (let i = 0; i < DUST_PUFFS; i++) {
    const a = (i / DUST_PUFFS) * Math.PI * 2 + now * 1.4;
    const spread = 30 + (i % 5) * 26;
    const px = footX + Math.cos(a) * spread;
    const py = botY - 8 - (i % 4) * 14 + Math.sin(a * 2) * 8;
    const r = 34 + (i % 3) * 18;
    ctx.drawImage(dustSprite, px - r, py - r, r * 2, r * 2);
  }

  // Orbiting debris lifted in a rising helix.
  ctx.fillStyle = '#241d15';
  for (const d of debris) {
    const t = 1 - ((d.h + now * 0.18) % 1);
    const y = topY + t * (botY - topY);
    const cx = spineX(t, baseX, now);
    const r = funnelRadius(t) * d.radiusMul;
    const theta = d.angle + now * d.speed;
    const depth = Math.sin(theta);
    const x = cx + Math.cos(theta) * r;
    const s = d.size * (0.75 + 0.4 * (depth + 1) * 0.5);
    ctx.globalAlpha = 0.35 + 0.55 * ((depth + 1) * 0.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(theta * 2);
    ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * Cloud scallop cumulus drift.
 *
 * Layered cumulus banks with scalloped silhouettes drift across a daylight sky in three
 * parallax depths while their individual lobes breathe and morph smoothly over time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLOUD_COUNT = 8; // number of cumulus banks across the sky
const DRIFT_SPEED = 42; // base horizontal drift speed in px/s
const MORPH_SPEED = 0.85; // rate at which scalloped lobes breathe and reshape
const MORPH_AMP = 0.14; // fractional radius variation of each lobe
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const clouds = Array.from({ length: CLOUD_COUNT }, (_, i) => {
  const depth = 0.5 + (i % 3) * 0.32;
  const lobeCount = 7 + (i % 3) * 2;
  const lobes = Array.from({ length: lobeCount }, (_, j) => {
    const u = j / (lobeCount - 1) - 0.5;
    const arch = Math.cos(u * Math.PI);
    return {
      ox: u * 2.1,
      oy: -arch * 0.42 + (((i * 7 + j * 13) % 5) - 2) * 0.04,
      r: 0.28 + arch * 0.32 + ((j * 17) % 4) * 0.04,
      phase: i * 1.9 + j * 1.1,
    };
  });
  return {
    x: (i / CLOUD_COUNT) * 1.25 - 0.1,
    y: 0.26 + ((i * 37) % 100) / 100 * 0.56,
    scale: (95 + (i % 4) * 32) * depth,
    depth,
    lobes,
  };
}).sort((a, b) => a.depth - b.depth);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCloud(cloud, now) {
  const span = width + cloud.scale * 4.5;
  const cx = ((cloud.x * width + now * DRIFT_SPEED * cloud.depth) % span + span) % span - cloud.scale * 2.2;
  const cy = cloud.y * height;
  const s = cloud.scale;

  // Cool shaded underside.
  ctx.fillStyle = cloud.depth > 0.9 ? 'rgba(184, 206, 232, 0.92)' : 'rgba(200, 220, 242, 0.78)';
  ctx.beginPath();
  for (const l of cloud.lobes) {
    const morph = 1 + Math.sin(now * MORPH_SPEED + l.phase) * MORPH_AMP;
    const lx = cx + l.ox * s;
    const ly = cy + l.oy * s + s * 0.12;
    const lr = l.r * s * morph;
    ctx.moveTo(lx + lr, ly);
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
  }
  ctx.fill();

  // Bright sunlit scalloped body.
  ctx.fillStyle = cloud.depth > 0.9 ? '#ffffff' : 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  for (const l of cloud.lobes) {
    const morph = 1 + Math.sin(now * MORPH_SPEED + l.phase) * MORPH_AMP;
    const lx = cx + l.ox * s;
    const ly = cy + l.oy * s;
    const lr = l.r * s * morph * 0.96;
    ctx.moveTo(lx + lr, ly);
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
  }
  ctx.fill();
}

function render(now) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#4c8ed2');
  sky.addColorStop(0.55, '#7cb7e8');
  sky.addColorStop(1, '#cbe3f7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  for (const cloud of clouds) {
    drawCloud(cloud, now);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

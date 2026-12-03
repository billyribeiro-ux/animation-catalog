/**
 * Thundercloud rain cycle storm.
 *
 * A pure-clock storm loop: the cumulonimbus gathers and darkens, releases slanted rain,
 * discharges a sustained forked lightning flash that illuminates the cloud belly, and then
 * clears back into a cool break of sky. Cloud puffs are pre-rendered to an offscreen sprite.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 5.4; // seconds for one full gather -> rain -> lightning -> clear loop
const WARMUP = 1.4; // seconds into the cycle at page load
const RAIN_COUNT = 260; // falling rain streaks during the downpour phase
const RAIN_WIND = -140; // horizontal wind slant in px/s
const RAIN_SPEED = 780; // vertical fall speed in px/s
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render a soft radial puff sprite once (no per-frame gradient allocation).
const puffCanvas = document.createElement('canvas');
puffCanvas.width = 160;
puffCanvas.height = 160;
const pctx = puffCanvas.getContext('2d');
const pg = pctx.createRadialGradient(80, 80, 12, 80, 80, 78);
pg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
pg.addColorStop(0.55, 'rgba(255, 255, 255, 0.55)');
pg.addColorStop(1, 'rgba(255, 255, 255, 0)');
pctx.fillStyle = pg;
pctx.fillRect(0, 0, 160, 160);

const cloudPuffs = [
  { ox: -0.2, oy: 0.04, r: 0.14 },
  { ox: -0.1, oy: -0.05, r: 0.17 },
  { ox: 0.02, oy: -0.09, r: 0.2 },
  { ox: 0.14, oy: -0.03, r: 0.16 },
  { ox: 0.22, oy: 0.05, r: 0.13 },
  { ox: -0.06, oy: 0.06, r: 0.15 },
  { ox: 0.09, oy: 0.06, r: 0.15 },
];

const drops = Array.from({ length: RAIN_COUNT }, (_, i) => ({
  x: ((i * 73) % 1000) / 1000,
  y: ((i * 197) % 1000) / 1000,
  len: 14 + (i % 5) * 4,
  speed: 0.8 + (i % 4) * 0.14,
}));

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawBolt(cx, startY, endY, intensity) {
  ctx.save();
  ctx.strokeStyle = `rgba(215, 236, 255, ${(0.95 * intensity).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(140, 200, 255, 0.9)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(cx, startY);
  const steps = 7;
  let x = cx;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    x += (i % 2 === 0 ? -1 : 1) * (18 + (i % 3) * 10);
    const y = lerp(startY, endY, t);
    ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Secondary fork.
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx + 18, lerp(startY, endY, 0.32));
  ctx.lineTo(cx + 58, lerp(startY, endY, 0.56));
  ctx.lineTo(cx + 42, lerp(startY, endY, 0.72));
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  const u = ((now + WARMUP) % CYCLE_DURATION) / CYCLE_DURATION;

  // Phase curves across 0..1:
  // 0.00-0.30 gather/darken, 0.25-0.75 rain, 0.42-0.64 lightning (~1.18s), 0.75-1.00 clear.
  const storm =
    u < 0.28 ? u / 0.28 : u < 0.76 ? 1 : clamp01(1 - (u - 0.76) / 0.24);
  const rain =
    u < 0.22 ? 0 : u < 0.34 ? (u - 0.22) / 0.12 : u < 0.74 ? 1 : clamp01(1 - (u - 0.74) / 0.14);
  const flashEnv =
    u > 0.42 && u < 0.64 ? Math.sin(((u - 0.42) / 0.22) * Math.PI) : 0;
  const flash = flashEnv * (0.65 + 0.35 * Math.abs(Math.sin(now * 19)));

  if (u < 0.25) phaseEl.textContent = 'PHASE 01 · GATHERING';
  else if (u < 0.42) phaseEl.textContent = 'PHASE 02 · DOWNPOUR';
  else if (u < 0.66) phaseEl.textContent = 'PHASE 03 · DISCHARGE';
  else phaseEl.textContent = 'PHASE 04 · CLEARING';

  // Sky shifts from cool twilight blue to deep storm slate, brightened by lightning.
  const rTop = Math.round(lerp(42, 13, storm) + flash * 65);
  const gTop = Math.round(lerp(72, 19, storm) + flash * 80);
  const bTop = Math.round(lerp(116, 30, storm) + flash * 105);
  const rBot = Math.round(lerp(96, 26, storm) + flash * 50);
  const gBot = Math.round(lerp(136, 35, storm) + flash * 62);
  const bBot = Math.round(lerp(174, 52, storm) + flash * 82);

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, `rgb(${rTop},${gTop},${bTop})`);
  sky.addColorStop(1, `rgb(${rBot},${gBot},${bBot})`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const cloudX = width * 0.64 + Math.sin(now * 0.35) * 18;
  const cloudY = height * 0.33;
  const scale = 0.72 + storm * 0.38;

  // Slanted rain streaks under the cloud base.
  if (rain > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(182, 212, 245, ${(0.48 * rain).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const spanW = width * 0.52;
    const leftX = cloudX - spanW * 0.5;
    for (const d of drops) {
      const fy = (d.y + now * (RAIN_SPEED / height) * d.speed) % 1;
      const y = cloudY + height * 0.05 + fy * (height * 0.65);
      const x = leftX + ((d.x * spanW + now * RAIN_WIND * d.speed) % spanW + spanW) % spanW;
      ctx.moveTo(x, y);
      ctx.lineTo(x - d.len * 0.22, y + d.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Lightning bolt from cloud belly.
  if (flash > 0.12) {
    drawBolt(cloudX - width * 0.02, cloudY + height * 0.06, height * 0.88, flash);
  }

  // Cloud mass built from pre-rendered soft puffs.
  ctx.save();
  ctx.globalAlpha = 0.38 + storm * 0.56;
  const shade = Math.round(lerp(218, 42, storm) + flash * 90);
  ctx.filter = `brightness(${(shade / 255).toFixed(2)})`;
  for (const p of cloudPuffs) {
    const px = cloudX + p.ox * width * scale;
    const py = cloudY + p.oy * height * scale;
    const pr = p.r * Math.min(width, height) * scale;
    ctx.drawImage(puffCanvas, px - pr, py - pr, pr * 2, pr * 2);
  }
  ctx.restore();

  // Subtle horizon ground line.
  ctx.fillStyle = `rgba(10, 15, 24, ${(0.55 + storm * 0.35).toFixed(2)})`;
  ctx.fillRect(0, height * 0.88, width, height * 0.12);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

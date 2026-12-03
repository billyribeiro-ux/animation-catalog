/**
 * Geese V-formation migration.
 *
 * A flock of migrating geese glides across a warm dusk sky in a V formation. On a steady
 * cadence, the lead goose peels off the apex and arcs back to the trailing tip while each
 * remaining bird advances one slot forward.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BIRD_COUNT = 11; // total geese in the V formation (odd keeps arms balanced)
const FLOCK_SPEED = 56; // horizontal travel speed of the formation in px/s
const ROTATE_INTERVAL = 2.6; // seconds between apex leader handoffs
const WING_FREQ = 6.2; // wingbeat frequency in radians per second
const V_SPACING_X = 34; // horizontal offset per slot behind the apex
const V_SPACING_Y = 22; // vertical spread per slot away from the apex
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function slotOffset(slot) {
  if (slot === 0) return { x: 0, y: 0 };
  const rank = Math.ceil(slot / 2);
  const side = slot % 2 === 1 ? -1 : 1;
  return {
    x: -rank * V_SPACING_X,
    y: side * rank * V_SPACING_Y,
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawGoose(x, y, flap, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#14101d';
  ctx.strokeStyle = '#14101d';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';

  // Slender body and outstretched neck pointing right.
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 3.2, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7, -0.5);
  ctx.lineTo(18, -2.5);
  ctx.stroke();

  // Animated swept wings.
  const wingY = Math.sin(flap) * 14;
  const tipY = wingY * 1.25 - 3;
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.quadraticCurveTo(-5, wingY * 0.65 - 4, -14, tipY);
  ctx.quadraticCurveTo(-6, wingY * 0.35 + 1, -3, 1.5);
  ctx.fill();

  // Far wing hint.
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(4, -1.5);
  ctx.quadraticCurveTo(0, -wingY * 0.55 - 5, -7, -wingY * 0.85 - 6);
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  // Dusk sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#181833');
  sky.addColorStop(0.36, '#3e294d');
  sky.addColorStop(0.68, '#a64d52');
  sky.addColorStop(0.88, '#e8965d');
  sky.addColorStop(1, '#f4c583');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Soft setting sun glow near the lower-right horizon.
  const sunX = width * 0.78;
  const sunY = height * 0.84;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, height * 0.36);
  glow.addColorStop(0, 'rgba(255, 236, 186, 0.75)');
  glow.addColorStop(0.4, 'rgba(244, 166, 98, 0.25)');
  glow.addColorStop(1, 'rgba(244, 166, 98, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Distant horizon ridge.
  ctx.fillStyle = '#14101d';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.89);
  for (let x = 0; x <= width + 28; x += 28) {
    const cx = Math.min(x, width);
    const ridge = Math.sin(cx * 0.008) * 10 + Math.sin(cx * 0.023) * 4;
    ctx.lineTo(cx, height * 0.89 + ridge);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Flock apex drifts across the sky.
  const span = width + 520;
  const apexX = ((width * 0.56 + now * FLOCK_SPEED) % span + span) % span - 140;
  const apexY = height * 0.38 + Math.sin(now * 0.6) * 16;

  // Leader handoff progress.
  const cycle = Math.floor(now / ROTATE_INTERVAL);
  const frac = (now % ROTATE_INTERVAL) / ROTATE_INTERVAL;
  const handoff = smooth(Math.min(1, frac / 0.55));

  for (let i = 0; i < BIRD_COUNT; i++) {
    const fromSlot = (i + cycle) % BIRD_COUNT;
    const toSlot = (fromSlot - 1 + BIRD_COUNT) % BIRD_COUNT;
    const a = slotOffset(fromSlot);
    const b = slotOffset(toSlot);

    // The retiring leader arcs smoothly outside the V as it drops to the back.
    const arc = fromSlot === 0 ? Math.sin(handoff * Math.PI) * 54 : 0;
    const ox = a.x + (b.x - a.x) * handoff;
    const oy = a.y + (b.y - a.y) * handoff + arc;
    const bob = Math.sin(now * 2.4 + i * 0.9) * 4;
    const scale = 0.88 + (1 - Math.min(fromSlot, toSlot) / BIRD_COUNT) * 0.28;

    drawGoose(apexX + ox, apexY + oy + bob, now * WING_FREQ + i * 0.75, scale);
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

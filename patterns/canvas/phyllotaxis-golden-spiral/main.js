/**
 * Phyllotaxis golden spiral: seeds bloom outward from center along the golden angle (137.508°),
 * rotating slowly while pulsing in radius and warm amber-to-rose hue.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED_COUNT = 520; // total seeds in the spiral
const GOLDEN_ANGLE = 137.507764 * (Math.PI / 180); // radians
const SPACING = 12.2; // radial spacing factor
const ROTATE_SPEED = 0.22; // radians per second
const PULSE_SPEED = 2.4; // radial wave speed
const BLOOM_CYCLE = 6.0; // seconds for a full bloom-in wave
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  ctx.fillStyle = '#100d0a';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.62;
  const cy = height * 0.5;
  const scale = Math.min(width, height) / 720;
  const baseSpacing = SPACING * scale;

  // Continuous outward bloom progress so the spiral visibly grows and breathes across captures.
  const visible = Math.floor(SEED_COUNT * (0.48 + 0.52 * (0.5 + 0.5 * Math.sin(now * (Math.PI * 2 / BLOOM_CYCLE) - 0.8))));

  for (let i = 0; i < visible; i++) {
    const frac = i / SEED_COUNT;
    const angle = i * GOLDEN_ANGLE + now * ROTATE_SPEED;
    const wave = 0.5 + 0.5 * Math.sin(frac * 14 - now * PULSE_SPEED);
    const r = baseSpacing * Math.sqrt(i) * (0.96 + wave * 0.06);

    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    const seedRadius = (2.1 + Math.sqrt(frac) * 4.4) * scale * (0.78 + wave * 0.36);
    const hue = 22 + frac * 28 + wave * 10; // deep coral -> warm gold
    const light = 46 + wave * 24 + (1 - frac) * 10;
    const alpha = Math.min(1, (visible - i) / 28);

    ctx.fillStyle = `hsla(${hue.toFixed(1)}, 82%, ${light.toFixed(1)}%, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, seedRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

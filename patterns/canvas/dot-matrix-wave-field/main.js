/**
 * Dot Matrix Wave Field.
 * A 24x14 grid of dots scales in radius and brightness as a diagonal interference wave
 * sweeps across the viewport. Pre-rendered glow sprites keep software rendering fast.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 24;
const ROWS = 14;
const WAVE_SPEED = 2.6; // radians per second for primary diagonal sweep
const MIN_RADIUS = 2.1; // dot radius at wave troughs
const MAX_RADIUS = 14.5; // dot radius at constructive peaks
const INTERFERENCE_MIX = 0.42; // blend weight of secondary cross-wave
const GLOW_THRESHOLD = 0.52; // normalized amplitude above which halos appear
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const peakEl = document.querySelector('[data-peak]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let padX = 56;
let padY = 56;
let stepX = 40;
let stepY = 40;

// Pre-render two soft glow sprites so the frame loop never allocates gradients.
function makeGlowSprite(inner, mid) {
  const sprite = document.createElement('canvas');
  sprite.width = 64;
  sprite.height = 64;
  const gctx = sprite.getContext('2d');
  const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.4, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 64, 64);
  return sprite;
}

const cyanGlow = makeGlowSprite('rgba(140, 240, 255, 0.72)', 'rgba(62, 168, 255, 0.24)');
const warmGlow = makeGlowSprite('rgba(255, 206, 138, 0.65)', 'rgba(255, 134, 82, 0.2)');

let pointerX = -9999;
let pointerY = -9999;
let pointerActive = 0;

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointerX = event.clientX - rect.left;
  pointerY = event.clientY - rect.top;
  pointerActive = 1;
});
hero.addEventListener('pointerleave', () => {
  pointerActive = 0;
});

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  padX = Math.max(36, width * 0.055);
  padY = Math.max(48, height * 0.1);
  stepX = (width - padX * 2) / (COLS - 1);
  stepY = (height - padY * 2) / (ROWS - 1);
}

function render(now) {
  const t = now + 1.4;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#080b14';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid guides behind the dot matrix.
  ctx.strokeStyle = 'rgba(130, 155, 210, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let col = 0; col < COLS; col += 2) {
    const x = padX + col * stepX;
    ctx.moveTo(x, padY);
    ctx.lineTo(x, height - padY);
  }
  for (let row = 0; row < ROWS; row += 2) {
    const y = padY + row * stepY;
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
  }
  ctx.stroke();

  const scale = Math.min(1.15, Math.min(stepX, stepY) / 42);
  let maxEnergy = 0;

  for (let row = 0; row < ROWS; row++) {
    const y = padY + row * stepY;
    const ny = row / (ROWS - 1);
    for (let col = 0; col < COLS; col++) {
      const x = padX + col * stepX;
      const nx = col / (COLS - 1);

      // Diagonal primary sweep + angled harmonic interference wave.
      const diag1 = Math.sin((col * 0.44 + row * 0.56) - t * WAVE_SPEED);
      const diag2 = Math.sin((col * 0.31 - row * 0.48) - t * WAVE_SPEED * 0.72 + 1.1);
      const sweepBand = 0.5 + 0.5 * Math.sin((nx * 1.15 + ny * 0.95) * Math.PI * 2 - t * WAVE_SPEED * 0.55);

      let energy = ((diag1 * (1 - INTERFERENCE_MIX) + diag2 * INTERFERENCE_MIX) * 0.5 + 0.5);
      energy = energy * 0.68 + sweepBand * 0.32;

      if (pointerActive > 0) {
        const dist = Math.hypot(x - pointerX, y - pointerY);
        const boost = Math.max(0, 1 - dist / 220);
        energy = Math.min(1, energy + boost * 0.38);
      }

      const shaped = energy * energy * (3 - 2 * energy);
      if (shaped > maxEnergy) maxEnergy = shaped;

      const radius = (MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * shaped) * scale;
      const warmMix = Math.max(0, Math.min(1, (diag2 * 0.5 + 0.5) * shaped));

      if (shaped > GLOW_THRESHOLD) {
        const halo = radius * (2.5 + shaped * 1.1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (shaped - GLOW_THRESHOLD) * 0.92;
        ctx.drawImage(warmMix > 0.58 ? warmGlow : cyanGlow, x - halo, y - halo, halo * 2, halo * 2);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      // Color shifts from cool slate-indigo in troughs to luminous cyan/amber-white at peaks.
      const r = Math.round(38 + shaped * (165 + warmMix * 52));
      const g = Math.round(52 + shaped * (178 + (1 - warmMix) * 20));
      const b = Math.round(92 + shaped * (163 - warmMix * 38));
      const alpha = 0.24 + shaped * 0.76;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();

      // Crisp bright core on crest dots.
      if (shaped > 0.74) {
        ctx.fillStyle = `rgba(246, 252, 255, ${((shaped - 0.74) * 3.1).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const deg = Math.round(((t * WAVE_SPEED * 180) / Math.PI) % 360);
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
  peakEl.textContent = maxEnergy.toFixed(2);
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

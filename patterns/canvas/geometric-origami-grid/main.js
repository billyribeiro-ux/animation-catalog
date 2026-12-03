/**
 * Geometric Origami Grid.
 * A tiled lattice of shaded right triangles rotates synchronously in mirrored 2x2 pinwheel
 * symmetry. Directional shading tied to each facet's orientation creates shifting 3D folded
 * paper relief illusions across the canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 92; // grid tile size in px
const CYCLE_SECONDS = 4.4; // seconds per 90-degree synchronous origami quarter-turn cycle
const WAVE_DELAY = 0.085; // subtle diagonal wave lag per cell index
const LIGHT_ANGLE = -Math.PI * 0.72; // directional key light azimuth in radians
const COLORS = {
  bg: '#ede7dc',
  crease: 'rgba(23, 27, 36, 0.16)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Smooth dwell-and-turn easing so pinwheels pause crisply at folded alignments then rotate
function turnPhase(u) {
  const step = Math.floor(u);
  const f = u - step;
  const active = Math.min(1, Math.max(0, (f - 0.14) / 0.72));
  const eased = active < 0.5 ? 4 * active * active * active : 1 - Math.pow(-2 * active + 2, 3) / 2;
  return (step + eased) * (Math.PI * 0.5);
}

function shadeRGB(base, lightFactor) {
  // lightFactor in [-1, 1]: shifts facet smoothly from warm highlight to deep folded shadow
  const mul = 0.68 + (lightFactor * 0.5 + 0.5) * 0.44;
  const r = Math.min(255, Math.max(0, Math.round(base[0] * mul)));
  const g = Math.min(255, Math.max(0, Math.round(base[1] * mul)));
  const b = Math.min(255, Math.max(0, Math.round(base[2] * mul)));
  return `rgb(${r}, ${g}, ${b})`;
}

// Paper stock palettes: warm ivory, muted terracotta, deep slate-indigo, and parchment sage
const PALETTE_A = [242, 236, 224];
const PALETTE_B = [208, 92, 56];
const PALETTE_C = [48, 63, 92];
const PALETTE_D = [218, 206, 186];

function render(nowMs) {
  const t = (nowMs - startTime) / 1000 + 0.55;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const cols = Math.ceil(width / CELL_SIZE) + 2;
  const rows = Math.ceil(height / CELL_SIZE) + 2;
  const offsetX = (width - cols * CELL_SIZE) * 0.5;
  const offsetY = (height - rows * CELL_SIZE) * 0.5;
  const half = CELL_SIZE * 0.5;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = offsetX + (col + 0.5) * CELL_SIZE;
      const cy = offsetY + (row + 0.5) * CELL_SIZE;

      // 2x2 pinwheel quadrant symmetry
      const qx = col & 1;
      const qy = row & 1;
      const quadAngle = (qx === 0 && qy === 0 ? 0 : qx === 1 && qy === 0 ? 1 : qx === 1 && qy === 1 ? 2 : 3) * (Math.PI * 0.5);
      const parity = (row + col) & 1;
      const dir = parity === 0 ? 1 : -1;

      const wave = (col * 0.6 + row * 0.4) * WAVE_DELAY;
      const rot = quadAngle + dir * turnPhase(t / (CYCLE_SECONDS * 0.25) - wave);

      // Subtle 3D fold foreshortening ripple during rotation
      const foldScale = 0.88 + 0.12 * Math.abs(Math.cos(rot * 2));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.scale(foldScale, 1);

      // Two complementary shaded right triangles forming a folded origami square facet
      const n1 = Math.cos(rot + Math.PI * 0.25 - LIGHT_ANGLE);
      const n2 = Math.cos(rot - Math.PI * 0.75 - LIGHT_ANGLE);

      const accentCluster = ((Math.floor(col / 2) + Math.floor(row / 2)) % 3) === 0;
      const primaryColor = accentCluster ? PALETTE_B : parity === 0 ? PALETTE_C : PALETTE_D;
      const secondaryColor = PALETTE_A;

      // Upper-left right triangle
      ctx.beginPath();
      ctx.moveTo(-half, -half);
      ctx.lineTo(half, -half);
      ctx.lineTo(-half, half);
      ctx.closePath();
      ctx.fillStyle = shadeRGB(primaryColor, n1);
      ctx.fill();

      // Lower-right right triangle
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(half, -half);
      ctx.lineTo(-half, half);
      ctx.closePath();
      ctx.fillStyle = shadeRGB(secondaryColor, n2);
      ctx.fill();

      // Crisp diagonal valley fold crease & outer tile seam
      ctx.strokeStyle = COLORS.crease;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(half, -half);
      ctx.lineTo(-half, half);
      ctx.stroke();

      ctx.restore();
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

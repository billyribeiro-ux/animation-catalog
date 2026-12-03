/**
 * Grid Cell Ripple.
 *
 * A 12×7 matrix of dark architectural tiles computes radial distance to the smoothed pointer
 * and sums travelling concentric wave pulses with a live harmonic ripple field, modulating
 * each tile's scale, luminance and crisp border highlight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12;
const ROWS = 7;
const POINTER_FOLLOW = 10; // smoothing rate for the active epicenter
const WAVE_SPACING = 115; // px wavelength of the concentric distance ripple
const WAVE_SPEED = 4.2; // radians/sec outward phase propagation
const FALLOFF_RADIUS = 380; // px radial envelope around the pointer
const PULSE_SPEED = 460; // px/sec expansion speed of motion-triggered ripple rings
const PULSE_WIDTH = 68; // px radial thickness of each expanding ripple ring
const SCALE_AMPLITUDE = 0.1; // peak tile scale delta on wave crests
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cellReadout = document.querySelector('[data-cell]');
const waveReadout = document.querySelector('[data-wave]');

const tiles = [];
const frag = document.createDocumentFragment();

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const el = document.createElement('div');
    el.className = 'cell';

    const glow = document.createElement('div');
    glow.className = 'cell-glow';
    const ring = document.createElement('div');
    ring.className = 'cell-ring';
    const id = document.createElement('span');
    id.className = 'cell-id';
    id.textContent = `${String(c + 1).padStart(2, '0')}.${String(r + 1).padStart(2, '0')}`;

    el.append(glow, ring, id);
    frag.appendChild(el);

    tiles.push({ el, glow, ring, id, col: c + 1, row: r + 1, cx: 0, cy: 0 });
  }
}
grid.appendChild(frag);

let gridRect = grid.getBoundingClientRect();

function measure() {
  gridRect = grid.getBoundingClientRect();
  for (const tile of tiles) {
    tile.el.style.transform = 'none';
    const rect = tile.el.getBoundingClientRect();
    tile.cx = rect.left - gridRect.left + rect.width * 0.5;
    tile.cy = rect.top - gridRect.top + rect.height * 0.5;
  }
}

measure();
new ResizeObserver(measure).observe(grid);

const target = { x: 0, y: 0, active: false };
const pointer = { x: 0, y: 0, intensity: 0 };
const pulses = [];
let lastSpawnX = -999;
let lastSpawnY = -999;

function onPointer(event) {
  const x = event.clientX - gridRect.left;
  const y = event.clientY - gridRect.top;
  if (!target.active) {
    pointer.x = x;
    pointer.y = y;
  }
  target.active = true;
  target.x = x;
  target.y = y;

  if (Math.hypot(x - lastSpawnX, y - lastSpawnY) > 48) {
    pulses.push({ x, y, radius: 0, life: 1 });
    if (pulses.length > 6) pulses.shift();
    lastSpawnX = x;
    lastSpawnY = y;
  }
}

grid.addEventListener('pointerenter', onPointer);
grid.addEventListener('pointermove', onPointer);
grid.addEventListener('pointerleave', () => {
  target.active = false;
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  const smooth = 1 - Math.exp(-POINTER_FOLLOW * dt);
  if (target.active) {
    pointer.x += (target.x - pointer.x) * smooth;
    pointer.y += (target.y - pointer.y) * smooth;
    pointer.intensity += (1 - pointer.intensity) * smooth;
  } else {
    pointer.intensity += (0 - pointer.intensity) * (1 - Math.exp(-3.5 * dt));
  }

  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    p.radius += PULSE_SPEED * dt;
    p.life = Math.max(0, 1 - p.radius / (FALLOFF_RADIUS * 1.35));
    if (p.life <= 0) pulses.splice(i, 1);
  }

  let closestTile = null;
  let closestDist = Infinity;

  for (const tile of tiles) {
    let glowVal = 0;
    let scaleDelta = 0;

    if (pointer.intensity > 0.01) {
      const dist = Math.hypot(tile.cx - pointer.x, tile.cy - pointer.y);
      if (dist < closestDist) {
        closestDist = dist;
        closestTile = tile;
      }
      const env = Math.exp(-((dist / FALLOFF_RADIUS) ** 2) * 1.75) * pointer.intensity;
      const harmonic = 0.5 + 0.5 * Math.cos((dist / WAVE_SPACING) * Math.PI * 2 - t * WAVE_SPEED);
      const coreBoost = Math.exp(-((dist / 120) ** 2)) * 0.65 * pointer.intensity;
      glowVal += env * (0.28 + 0.72 * harmonic) + coreBoost;
      scaleDelta += (env * (harmonic * 2 - 0.65) + coreBoost * 0.5) * SCALE_AMPLITUDE;
    }

    for (const p of pulses) {
      const d = Math.abs(Math.hypot(tile.cx - p.x, tile.cy - p.y) - p.radius);
      if (d < PULSE_WIDTH * 1.6) {
        const ringWeight = Math.exp(-((d / PULSE_WIDTH) ** 2) * 2.2) * p.life;
        glowVal += ringWeight * 0.72;
        scaleDelta += ringWeight * SCALE_AMPLITUDE * 0.85;
      }
    }

    const clampedGlow = Math.max(0, Math.min(1, glowVal));
    const scale = 1 + Math.max(-0.06, Math.min(0.11, scaleDelta));

    tile.el.style.transform = `scale(${scale.toFixed(3)})`;
    tile.glow.style.opacity = (clampedGlow * 0.88).toFixed(3);
    tile.ring.style.opacity = Math.max(0, clampedGlow * 1.1 - 0.18).toFixed(3);
    tile.id.style.color =
      clampedGlow > 0.35
        ? `rgba(255, 236, 224, ${(0.45 + clampedGlow * 0.5).toFixed(2)})`
        : 'rgba(255, 255, 255, 0.22)';
  }

  if (target.active && closestTile) {
    cellReadout.textContent = `C${String(closestTile.col).padStart(2, '0')} · R${String(closestTile.row).padStart(2, '0')}`;
    waveReadout.textContent = `${pulses.length + 1} Active Rings`;
  } else {
    cellReadout.textContent = '-- · --';
    waveReadout.textContent = 'Standby';
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

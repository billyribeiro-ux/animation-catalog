/**
 * Proximity tiles mesh light.
 *
 * Builds a 6x4 architectural tile grid. A smoothed light field follows the pointer across
 * the mesh, tilting nearby tiles in 3D toward the light source and brightening their
 * surfaces with directional specular illumination proportional to proximity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const LIGHT_RADIUS = 310; // px falloff radius of the passing light field
const MAX_TILT = 24; // deg maximum 3D tile tilt toward the pointer
const MAX_LIFT_Z = 22; // px subtle elevation toward the viewer at peak light
const SMOOTH = 12; // exponential smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const mesh = document.querySelector('[data-mesh]');
const aura = document.querySelector('[data-aura]');
const readout = document.querySelector('[data-readout]');

const rowLetters = ['A', 'B', 'C', 'D', 'E', 'F'];
const tiles = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const code = `${rowLetters[r]}${c + 1}`;
    const el = document.createElement('div');
    el.className = 'mesh-tile';
    el.innerHTML =
      `<span class="tile-code">${code}</span>` +
      `<div class="tile-lumen"><span class="tile-bar"></span><span class="tile-deg">00°</span></div>`;
    mesh.appendChild(el);
    tiles.push({
      el,
      code,
      codeEl: el.querySelector('.tile-code'),
      barEl: el.querySelector('.tile-bar'),
      degEl: el.querySelector('.tile-deg'),
      cx: 0,
      cy: 0,
      rx: 0,
      ry: 0,
      light: 0,
    });
  }
}

let stageRect = stage.getBoundingClientRect();

const pointer = {
  x: 0,
  y: 0,
  sx: 0,
  sy: 0,
  active: false,
  intensity: 0,
};

function measure() {
  stageRect = stage.getBoundingClientRect();
  for (const t of tiles) {
    t.el.style.transform = 'none';
  }
  for (const t of tiles) {
    const rect = t.el.getBoundingClientRect();
    t.cx = rect.left + rect.width * 0.5;
    t.cy = rect.top + rect.height * 0.5;
  }
}

stage.addEventListener('pointermove', (event) => {
  if (!pointer.active) {
    pointer.sx = event.clientX;
    pointer.sy = event.clientY;
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

window.addEventListener('resize', measure);
measure();

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  pointer.sx += (pointer.x - pointer.sx) * alpha;
  pointer.sy += (pointer.y - pointer.sy) * alpha;
  pointer.intensity += ((pointer.active ? 1 : 0) - pointer.intensity) * alpha;

  const localX = pointer.sx - stageRect.left;
  const localY = pointer.sy - stageRect.top;
  aura.style.opacity = (pointer.intensity * 0.95).toFixed(3);
  aura.style.transform = `translate3d(${localX.toFixed(1)}px, ${localY.toFixed(1)}px, 0)`;

  let brightest = null;
  let peakLight = 0;

  for (const t of tiles) {
    const dx = pointer.sx - t.cx;
    const dy = pointer.sy - t.cy;
    const dist = Math.hypot(dx, dy);
    const falloff = Math.exp(-((dist / LIGHT_RADIUS) ** 2)) * pointer.intensity;

    const targetRy = (dx / LIGHT_RADIUS) * MAX_TILT * falloff * 1.45;
    const targetRx = -(dy / LIGHT_RADIUS) * MAX_TILT * falloff * 1.45;

    t.rx += (targetRx - t.rx) * alpha;
    t.ry += (targetRy - t.ry) * alpha;
    t.light += (falloff - t.light) * alpha;

    const l = t.light;
    if (l > peakLight) {
      peakLight = l;
      brightest = t;
    }

    const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    const tz = l * MAX_LIFT_Z;

    t.el.style.transform =
      `translate3d(0, 0, ${tz.toFixed(2)}px) rotateX(${t.rx.toFixed(2)}deg) rotateY(${t.ry.toFixed(2)}deg)`;

    // Specular metallic gradient angled directly toward the passing light field
    const hiAlpha = (0.06 + 0.56 * l).toFixed(3);
    const midAlpha = (0.04 + 0.24 * l).toFixed(3);
    t.el.style.backgroundImage =
      `linear-gradient(${angle.toFixed(0)}deg, rgba(255, 224, 166, ${hiAlpha}) 0%, rgba(255, 164, 72, ${midAlpha}) 38%, rgba(19, 23, 34, 0.92) 86%)`;
    t.el.style.borderColor = `rgba(255, 198, 118, ${(0.08 + 0.72 * l).toFixed(3)})`;
    t.el.style.boxShadow = l > 0.04
      ? `0 ${Math.round(8 + 14 * l)}px ${Math.round(24 + 24 * l)}px rgba(0, 0, 0, 0.5), 0 0 ${Math.round(26 * l)}px rgba(255, 189, 102, ${(0.28 * l).toFixed(3)})`
      : 'none';

    const tiltMag = Math.round(Math.hypot(t.rx, t.ry));
    t.codeEl.style.color = `rgb(${mix(91, 255, l)}, ${mix(98, 228, l)}, ${mix(117, 178, l)})`;
    t.degEl.style.color = `rgb(${mix(84, 255, l)}, ${mix(91, 200, l)}, ${mix(110, 120, l)})`;
    t.degEl.textContent = `${String(tiltMag).padStart(2, '0')}°`;
    t.barEl.style.backgroundColor = `rgba(255, 198, 118, ${(0.16 + 0.84 * l).toFixed(3)})`;
    t.barEl.style.width = `${Math.round(22 + 34 * l)}px`;
  }

  readout.textContent = pointer.intensity > 0.08 && brightest
    ? `${brightest.code} · ${Math.round(peakLight * 100)}% LUX`
    : 'AMBIENT';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

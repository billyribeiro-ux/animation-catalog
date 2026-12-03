/**
 * Tilted prism rainbow layer split.
 *
 * Seven spectral layers sit behind a bright white display headline inside a 3D perspective
 * stack. Hovering engages the optical prism, fanning the seven wavelengths diagonally in
 * X, Y, and Z depth while tilting the title dynamically toward the pointer position.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_SPREAD = 6; // px resting chromatic fringe before hover
const ACTIVE_SPREAD = 46; // px peak rainbow layer separation while hovered
const DEPTH_STEP = 16; // px Z-depth separation per spectral layer
const TILT_MAX_X = 24; // deg max vertical perspective pitch
const TILT_MAX_Y = 26; // deg max horizontal perspective yaw
const RESPONSE = 11; // exponential tracking speed per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rig = document.querySelector('[data-rig]');
const core = document.querySelector('[data-core]');
const beam = document.querySelector('[data-beam]');
const layers = [...document.querySelectorAll('[data-layer]')];
const spreadEl = document.querySelector('[data-spread]');
const tiltEl = document.querySelector('[data-tilt]');

const target = { active: 0, nx: 0.45, ny: -0.35 };
const current = { active: 0, nx: 0.45, ny: -0.35, rx: 7, ry: -8, spread: IDLE_SPREAD };

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const u = (event.clientX - rect.left) / Math.max(1, rect.width);
  const v = (event.clientY - rect.top) / Math.max(1, rect.height);
  // Offset optical pivot slightly left-up (0.40, 0.42) so center hover fans briskly up-right
  // while lower-left hover reverses cleanly into the opposite quadrant.
  target.nx = Math.max(-1, Math.min(1, (u - 0.4) * 2.3));
  target.ny = Math.max(-1, Math.min(1, (v - 0.42) * 2.3));
  target.active = 1;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  target.active = 0;
  target.nx = 0.35;
  target.ny = -0.3;
});

const fmt = (n) => `${n >= 0 ? '+' : '-'}${String(Math.round(Math.abs(n))).padStart(2, '0')}°`;

function applyPose() {
  const count = layers.length;
  const mid = (count - 1) * 0.5;
  const spread = current.spread;

  // Fan diagonally in both X and Y so each spectral band separates cleanly behind the core title.
  const dirX = current.nx * 0.85 + (current.nx >= 0 ? 0.42 : -0.42);
  const dirY = current.ny * 0.75 + (current.nx >= 0 ? -0.58 : 0.52);
  const len = Math.max(0.5, Math.hypot(dirX, dirY));
  const ux = dirX / len;
  const uy = dirY / len;

  rig.style.transform = `rotateX(${current.rx.toFixed(2)}deg) rotateY(${current.ry.toFixed(2)}deg)`;
  core.style.transform = `translate3d(0, 0, ${(22 + current.active * 24).toFixed(1)}px)`;

  for (let i = 0; i < count; i++) {
    const slot = (i - mid) / mid; // -1 .. +1
    const dx = ux * slot * spread;
    const dy = uy * slot * spread * 0.88;
    const dz = -(Math.abs(i - mid) * DEPTH_STEP + (count - i) * 5) * (0.4 + current.active * 0.7);
    const rot = slot * current.nx * 2.4 * current.active;
    // Taper opacity so outer rainbow fringes stay vivid without blowing out the core.
    const edgeWeight = 0.65 + 0.35 * Math.abs(slot);
    const alpha = (0.24 + current.active * 0.46) * edgeWeight;
    layers[i].style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, ${dz.toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
    layers[i].style.opacity = alpha.toFixed(3);
  }

  const beamAngle = -18 + current.nx * 24;
  beam.style.transform = `translate(-50%, -50%) rotate(${beamAngle.toFixed(1)}deg) scaleY(${(0.75 + current.active * 0.65).toFixed(2)})`;
  beam.style.opacity = (0.35 + current.active * 0.65).toFixed(3);

  spreadEl.textContent = `${String(Math.round(spread)).padStart(2, '0')} px`;
  tiltEl.textContent = `${fmt(current.rx)} / ${fmt(current.ry)}`;
}

// Paint initial resting prism pose synchronously.
applyPose();

let last = performance.now();
gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  const alpha = 1 - Math.exp(-RESPONSE * dt);

  current.active += (target.active - current.active) * alpha;
  current.nx += (target.nx - current.nx) * alpha;
  current.ny += (target.ny - current.ny) * alpha;

  const goalRx = current.active > 0.01 ? -current.ny * TILT_MAX_X * current.active + 6 * (1 - current.active) : 7;
  const goalRy = current.active > 0.01 ? current.nx * TILT_MAX_Y * current.active - 8 * (1 - current.active) : -8;
  const goalSpread = IDLE_SPREAD + (ACTIVE_SPREAD - IDLE_SPREAD) * current.active;

  current.rx += (goalRx - current.rx) * alpha;
  current.ry += (goalRy - current.ry) * alpha;
  current.spread += (goalSpread - current.spread) * alpha;

  applyPose();
});

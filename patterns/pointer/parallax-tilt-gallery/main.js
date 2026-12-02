/**
 * Parallax Tilt Gallery.
 *
 * Four museum-matted gallery frames sit at distinct depth layers (-0.75 to +1.65).
 * Moving the pointer smoothly shifts each plane proportionally to its depth while tilting
 * the frames in 3D perspective.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SHIFT = 68; // base px shift at depth 1.0 when pointer reaches viewport edge
const MAX_TILT = 15; // maximum perspective rotation in degrees
const SMOOTHING = 8.5; // exponential damping rate (higher = tighter response)
const REST_POINTER = { x: 0.9, y: 0.14 }; // poised resting angle before hover
const TITLE_DEPTH = 0.26; // subtle parallax depth on the central headline
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const planes = [...document.querySelectorAll('[data-plane]')].map((el) => ({
  el,
  depth: parseFloat(el.dataset.depth),
}));
const titleEl = document.querySelector('[data-title]');
const tiltEl = document.querySelector('[data-tilt]');

const target = { x: REST_POINTER.x * 2 - 1, y: REST_POINTER.y * 2 - 1 };
const current = { x: target.x, y: target.y };

function onPointer(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  const ny = ((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
  target.x = Math.max(-1, Math.min(1, nx));
  target.y = Math.max(-1, Math.min(1, ny));
}

stage.addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => onPointer(e.clientX, e.clientY));
stage.addEventListener('pointerleave', () => {
  target.x = REST_POINTER.x * 2 - 1;
  target.y = REST_POINTER.y * 2 - 1;
});

function applyTransforms() {
  const rotY = current.x * MAX_TILT;
  const rotX = -current.y * MAX_TILT * 0.78;

  for (let i = 0; i < planes.length; i++) {
    const { el, depth } = planes[i];
    const tx = current.x * MAX_SHIFT * depth;
    const ty = current.y * MAX_SHIFT * 0.78 * depth;
    const scale = 1 + Math.abs(depth) * 0.015;
    gsap.set(el, {
      x: tx,
      y: ty,
      rotationY: rotY * (0.45 + Math.abs(depth) * 0.35),
      rotationX: rotX * (0.45 + Math.abs(depth) * 0.35),
      scale,
      force3D: true,
    });
  }

  gsap.set(titleEl, {
    xPercent: -50,
    yPercent: -50,
    x: current.x * MAX_SHIFT * TITLE_DEPTH,
    y: current.y * MAX_SHIFT * 0.75 * TITLE_DEPTH,
    force3D: true,
  });

  const signY = rotY >= 0 ? '+' : '';
  const signX = rotX >= 0 ? '+' : '';
  tiltEl.textContent = `${signY}${rotY.toFixed(1)}° / ${signX}${rotX.toFixed(1)}°`;
}

applyTransforms();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTHING * dt);
  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;
  applyTransforms();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

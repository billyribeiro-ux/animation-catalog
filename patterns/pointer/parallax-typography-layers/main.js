/**
 * Parallax Typography Layers: three stacked typographic planes shift at distinct
 * parallax depths (negative backdrop, moderate midground, pronounced foreground)
 * with subtle 3D perspective tilt in response to normalized pointer coordinates.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH_BACK = -56; // px max shift for the ghost background plane (moves opposite)
const DEPTH_MID = 62; // px max shift for the primary headline plane
const DEPTH_FRONT = 156; // px max shift for the foreground accent plane
const TILT_DEG = 5.5; // degrees of subtle 3D tilt on the mid/front planes
const FOLLOW_RATE = 8.5; // exponential smoothing speed (higher = snappier)
const REST_POS = { x: 0.62, y: -0.46 }; // initial offset before pointer enters
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const coords = document.querySelector('[data-coords]');
const crosshair = document.querySelector('[data-crosshair]');
const backEl = document.querySelector('[data-layer="back"]');
const midEl = document.querySelector('[data-layer="mid"]');
const frontEl = document.querySelector('[data-layer="front"]');

const target = { x: REST_POS.x, y: REST_POS.y };
const current = { x: REST_POS.x, y: REST_POS.y };
const pointerPx = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
let pointerActive = false;

const formatSigned = (value) => `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(2)}`;

function applyPose(nx, ny) {
  gsap.set(backEl, {
    x: nx * DEPTH_BACK,
    y: ny * DEPTH_BACK * 0.72,
    rotationY: nx * -TILT_DEG * 0.45,
    rotationX: ny * TILT_DEG * 0.45,
  });
  gsap.set(midEl, {
    x: nx * DEPTH_MID,
    y: ny * DEPTH_MID * 0.72,
    rotationY: nx * TILT_DEG * 0.65,
    rotationX: -ny * TILT_DEG * 0.65,
  });
  gsap.set(frontEl, {
    x: nx * DEPTH_FRONT,
    y: ny * DEPTH_FRONT * 0.72,
    rotationY: nx * TILT_DEG,
    rotationX: -ny * TILT_DEG,
  });
  coords.textContent = `X ${formatSigned(nx)} · Y ${formatSigned(ny)}`;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  const ny = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
  target.x = Math.max(-1, Math.min(1, nx));
  target.y = Math.max(-1, Math.min(1, ny));
  pointerPx.x = event.clientX - rect.left;
  pointerPx.y = event.clientY - rect.top;
  if (!pointerActive) {
    pointerActive = true;
    gsap.to(crosshair, { opacity: 0.75, duration: 0.25, ease: 'power2.out' });
  }
  gsap.set(crosshair, { x: pointerPx.x, y: pointerPx.y });
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  target.x = REST_POS.x;
  target.y = REST_POS.y;
  gsap.to(crosshair, { opacity: 0, duration: 0.35, ease: 'power2.out' });
});

applyPose(current.x, current.y);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.exp(-FOLLOW_RATE * dt);
  current.x += (target.x - current.x) * blend;
  current.y += (target.y - current.y) * blend;
  applyPose(current.x, current.y);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

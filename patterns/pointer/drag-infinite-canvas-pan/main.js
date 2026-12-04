/**
 * Infinite canvas pan. The camera is a single pan/zoom state: the dotted backdrop moves by
 * shifting the background position of a repeating dot pattern, and the world layer of notes
 * and cards carries the same transform. A drag feeds a target the camera eases toward, the
 * release velocity keeps gliding under friction, and the wheel zooms toward the pointer so
 * the point under the cursor stays put while the scale changes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 30; // px between dots at zoom 1
const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.2;
const FOLLOW = 0.3; // how quickly the camera chases the drag target
const FRICTION = 0.92; // velocity kept each frame while coasting
const ZOOM_SPEED = 0.0016; // wheel delta to zoom factor
const ZOOM_STEP = 1.25; // factor per button click
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dots = document.querySelector('[data-dots]');
const world = document.querySelector('[data-world]');
const coords = document.querySelector('[data-coords]');
const zoomEl = document.querySelector('[data-zoom]');

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mod = (value, m) => ((value % m) + m) % m;

const cur = { x: 0, y: 0, z: 1 };
const tgt = { x: 0, y: 0, z: 1 };
const vel = { x: 0, y: 0 };
let dragging = false;
let lastX = 0;
let lastY = 0;

function center() {
  tgt.x = window.innerWidth * 0.42;
  tgt.y = window.innerHeight * 0.52;
}

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  vel.x = 0;
  vel.y = 0;
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-panning');
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  tgt.x += dx;
  tgt.y += dy;
  vel.x = vel.x * 0.72 + dx * 0.28;
  vel.y = vel.y * 0.72 + dy * 0.28;
});

const release = () => {
  dragging = false;
  stage.classList.remove('is-panning');
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

function zoomAt(px, py, factor) {
  const z2 = clamp(tgt.z * factor, MIN_ZOOM, MAX_ZOOM);
  // Keep the world point under (px, py) fixed while the scale changes.
  tgt.x = px - ((px - tgt.x) / tgt.z) * z2;
  tgt.y = py - ((py - tgt.y) / tgt.z) * z2;
  tgt.z = z2;
}

stage.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    zoomAt(event.clientX, event.clientY, Math.exp(-event.deltaY * ZOOM_SPEED));
  },
  { passive: false }
);

document.querySelector('[data-zin]').addEventListener('click', () => {
  zoomAt(window.innerWidth / 2, window.innerHeight / 2, ZOOM_STEP);
});
document.querySelector('[data-zout]').addEventListener('click', () => {
  zoomAt(window.innerWidth / 2, window.innerHeight / 2, 1 / ZOOM_STEP);
});

function apply() {
  const s = SPACING * cur.z;
  world.style.transform = `translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0) scale(${cur.z.toFixed(4)})`;
  dots.style.backgroundSize = `${s.toFixed(2)}px ${s.toFixed(2)}px`;
  dots.style.backgroundPosition = `${mod(cur.x, s).toFixed(2)}px ${mod(cur.y, s).toFixed(2)}px`;
  const wx = Math.round(-cur.x / cur.z);
  const wy = Math.round(-cur.y / cur.z);
  coords.textContent = `x ${wx} · y ${wy}`;
  zoomEl.textContent = `${Math.round(cur.z * 100)}%`;
}

center();
cur.x = tgt.x;
cur.y = tgt.y;

function frame() {
  if (!dragging) {
    tgt.x += vel.x;
    tgt.y += vel.y;
    vel.x *= FRICTION;
    vel.y *= FRICTION;
    if (Math.abs(vel.x) < 0.05) vel.x = 0;
    if (Math.abs(vel.y) < 0.05) vel.y = 0;
  }
  cur.x += (tgt.x - cur.x) * FOLLOW;
  cur.y += (tgt.y - cur.y) * FOLLOW;
  cur.z += (tgt.z - cur.z) * FOLLOW;
  apply();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', center);

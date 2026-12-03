/**
 * SVG text mask with pointer-driven image fill.
 *
 * Giant display typography defines an SVG <mask> revealing a 2× oversized artwork plate
 * underneath. Moving the pointer smoothly drives the image's translation, subtle rotation,
 * and scale through GSAP while keeping a miniature viewfinder synchronized to the active crop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAN_RANGE_X = 520; // max horizontal translation in SVG units across the stage
const PAN_RANGE_Y = 380; // max vertical translation in SVG units across the stage
const MAX_ROTATE_DEG = 8.5; // max tilt angle in degrees as pointer moves horizontally
const BASE_SCALE = 1.08; // base image plate scale inside the SVG mask
const EDGE_SCALE_BOOST = 0.14; // subtle zoom increase toward the viewport corners
const FOLLOW_RATE = 11; // exponential smoothing rate for pointer tracking (1/s)
const REST_ANCHOR = [0.88, 0.18]; // normalized resting position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const panGroup = document.querySelector('[data-pan]');
const cropBox = document.querySelector('[data-crop]');
const offsetOut = document.querySelector('[data-offset]');
const vfOut = document.querySelector('[data-vf]');

const pointer = {
  tx: REST_ANCHOR[0],
  ty: REST_ANCHOR[1],
  x: REST_ANCHOR[0],
  y: REST_ANCHOR[1],
};

function applyState(nx, ny) {
  // Centered coordinates in [-1, +1]
  const cx = (nx - 0.5) * 2;
  const cy = (ny - 0.5) * 2;

  const tx = -cx * PAN_RANGE_X;
  const ty = -cy * PAN_RANGE_Y;
  const rot = cx * MAX_ROTATE_DEG;
  const edgeDist = Math.min(1, Math.hypot(cx, cy) * 0.72);
  const scale = BASE_SCALE + edgeDist * EDGE_SCALE_BOOST;

  gsap.set(panGroup, {
    x: tx,
    y: ty,
    rotation: rot,
    scale,
    svgOrigin: '640 250',
  });

  // Synchronize the miniature viewfinder window (120x75 thumb, 48x30 window)
  const cropX = Math.max(0, Math.min(72, nx * 72));
  const cropY = Math.max(0, Math.min(45, ny * 45));
  gsap.set(cropBox, { x: cropX, y: cropY });

  const sx = `${tx >= 0 ? '+' : ''}${Math.round(tx)}`;
  const sy = `${ty >= 0 ? '+' : ''}${Math.round(ty)}`;
  offsetOut.textContent = `${sx}, ${sy}`;
  vfOut.textContent = `X ${Math.round(nx * 100)}% · Y ${Math.round(ny * 100)}% · ROT ${rot >= 0 ? '+' : ''}${rot.toFixed(1)}°`;
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.tx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.tx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
});

applyState(pointer.x, pointer.y);

gsap.ticker.add((_time, deltaMs) => {
  const dt = Math.min(0.1, Math.max(0.001, deltaMs / 1000));
  const alpha = 1 - Math.exp(-FOLLOW_RATE * dt);
  pointer.x += (pointer.tx - pointer.x) * alpha;
  pointer.y += (pointer.ty - pointer.y) * alpha;
  applyState(pointer.x, pointer.y);
});

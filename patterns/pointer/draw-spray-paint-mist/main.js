/**
 * Airbrush mist.
 *
 * Density instead of lines: a render loop keeps dropping tiny translucent dots around the
 * pointer at a base rate, plus a decaying burst whose strength is re-charged every time the
 * pointer moves — so mist accumulates wherever the pointer slows or rests, and fast passes
 * leave only a light streak. Each dot lands in a dense gaussian core with a scattering
 * halo, which is what builds the soft cloud.
 */

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const CAN_RADIUS = 56; // outer reach of the can
const CORE_SPREAD = 26; // gaussian spread of the dense core
const SPRAY_BASE = 10; // dots per 1/60s while the can is on the wall
const SPRAY_ACTIVE = 42; // extra dots per 1/60s right after a move
const SPRAY_DECAY = 1.1; // seconds for the burst to fall back to the base rate
const DOT_MAX = 90; // most dots drawn in one frame
const PAINTS = [
  [255, 104, 42],
  [255, 104, 42],
  [255, 158, 84],
  [250, 238, 228],
]; // weighted paint palette
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const pointer = { x: 0, y: 0, has: false, t: -10 };
let carry = 0;
let lastFrame = -1;

function sizeCanvas() {
  const rect = hero.getBoundingClientRect();
  const snapshot = document.createElement('canvas');
  snapshot.width = canvas.width;
  snapshot.height = canvas.height;
  if (snapshot.width > 0) snapshot.getContext('2d').drawImage(canvas, 0, 0);
  canvas.width = Math.max(1, Math.round(rect.width * DPR));
  canvas.height = Math.max(1, Math.round(rect.height * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (snapshot.width > 0) {
    ctx.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, rect.width, rect.height);
  }
}

const gauss = () => {
  let u = 0;
  while (!u) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
};

function dot(x, y) {
  let ox;
  let oy;
  if (Math.random() < 0.72) {
    ox = gauss() * CORE_SPREAD * 0.5;
    oy = gauss() * CORE_SPREAD * 0.5;
  } else {
    const angle = Math.random() * Math.PI * 2;
    const radius = CAN_RADIUS * Math.sqrt(Math.random());
    ox = Math.cos(angle) * radius;
    oy = Math.sin(angle) * radius;
  }
  const dist = Math.hypot(ox, oy);
  if (dist > CAN_RADIUS) {
    ox *= CAN_RADIUS / dist;
    oy *= CAN_RADIUS / dist;
  }
  const [r, g, b] = PAINTS[(Math.random() * PAINTS.length) | 0];
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.08 + Math.random() * 0.15).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(x + ox, y + oy, 0.7 + Math.random() * 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function frame(now) {
  const t = now / 1000;
  const dt = lastFrame < 0 ? 0.016 : Math.min(0.1, t - lastFrame);
  lastFrame = t;
  if (pointer.has) {
    const idle = t - pointer.t;
    const rate = SPRAY_BASE + SPRAY_ACTIVE * Math.exp(-idle / SPRAY_DECAY);
    carry += rate * dt * 60;
    let n = Math.min(DOT_MAX, Math.floor(carry));
    carry -= Math.floor(carry);
    while (n--) dot(pointer.x, pointer.y);
  }
  requestAnimationFrame(frame);
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  // A light streak along fast passes, then the burst recharges at the new spot.
  if (pointer.has) {
    const steps = Math.min(8, Math.floor(Math.hypot(x - pointer.x, y - pointer.y) / 14));
    for (let i = 1; i <= steps; i++) {
      dot(pointer.x + ((x - pointer.x) * i) / (steps + 1), pointer.y + ((y - pointer.y) * i) / (steps + 1));
    }
  }
  pointer.x = x;
  pointer.y = y;
  pointer.has = true;
  pointer.t = performance.now() / 1000;
});
hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.has = true;
  pointer.t = performance.now() / 1000;
});
hero.addEventListener('pointerleave', () => {
  pointer.has = false;
});
window.addEventListener('resize', sizeCanvas);

sizeCanvas();
requestAnimationFrame(frame);

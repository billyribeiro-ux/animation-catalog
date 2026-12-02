/**
 * Image slices follow: a single artwork is split into vertical strips, each lerping toward
 * the pointer offset at its own rate so the image shears into staggered planes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 6; // number of vertical strips
const MIN_LERP = 0.045; // slowest strip follow rate
const MAX_LERP = 0.18; // fastest strip follow rate
const MAX_SHIFT_X = 64; // max horizontal displacement in px
const MAX_SHIFT_Y = 58; // max vertical displacement in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const frame = document.querySelector('[data-frame]');

const slices = [];
for (let i = 0; i < SLICE_COUNT; i++) {
  const slice = document.createElement('div');
  slice.className = 'slice';
  const img = document.createElement('div');
  img.className = 'slice-img';
  img.style.width = `${SLICE_COUNT * 100}%`;
  img.style.left = `${-i * 100}%`;
  slice.appendChild(img);
  frame.appendChild(slice);

  const t = SLICE_COUNT > 1 ? i / (SLICE_COUNT - 1) : 0;
  slices.push({
    el: slice,
    lerp: MIN_LERP + (MAX_LERP - MIN_LERP) * (1 - t),
    x: 0,
    y: 0,
    phase: i * 0.55,
  });
}

const target = { x: 0, y: 0 };
let hovered = false;
let hoverTime = 0;
let lastTime = performance.now();

stage.addEventListener('pointerenter', () => {
  hovered = true;
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  target.x = 0;
  target.y = 0;
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  target.x = nx * MAX_SHIFT_X;
  target.y = ny * MAX_SHIFT_Y;
});

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (hovered) hoverTime += dt;

  // Add a smooth orbital drift while hovered so the staggered lag reads even at rest
  const driftX = hovered ? Math.sin(hoverTime * 2.1) * 44 : 0;
  const driftY = hovered ? Math.cos(hoverTime * 1.6) * 34 : 0;

  slices.forEach((slice, index) => {
    const stepOffset = hovered ? (index - (SLICE_COUNT - 1) / 2) * 14 : 0;
    const goalX = target.x + driftX;
    const goalY = target.y + driftY + stepOffset * Math.sin(hoverTime * 1.8 + slice.phase);

    slice.x += (goalX - slice.x) * slice.lerp;
    slice.y += (goalY - slice.y) * slice.lerp;

    gsap.set(slice.el, {
      x: slice.x,
      y: slice.y,
      rotation: (goalX - slice.x) * 0.08,
    });
  });

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

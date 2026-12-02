/**
 * Magnify grid loupe: a crisp rectangular optical magnifier glides automatically from
 * thumbnail to thumbnail across an 8-plate contact sheet, magnifying and sharp-framing
 * the exact region directly beneath it. Moving the pointer over the sheet switches to
 * manual inspection seamlessly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.15; // magnification factor inside the rectangular loupe
const LOUPE_W = 310; // loupe frame width in pixels
const LOUPE_H = 216; // loupe frame height in pixels
const STOP_DURATION = 0.85; // seconds per thumbnail segment along the continuous glide route
const GLIDE_SHARE = 0.92; // fraction of each segment spent gliding smoothly to the next thumbnail
const ROUTE = [0, 1, 2, 3, 7, 6, 5, 4]; // boustrophedon inspection order across the 4x2 sheet
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const grid = document.querySelector('[data-grid]');
const thumbs = [...document.querySelectorAll('[data-thumb]')];
const loupe = document.querySelector('[data-loupe]');
const loupeInner = document.querySelector('[data-loupe-inner]');
const frameNumEl = document.querySelector('[data-frame-num]');
const plateNameEl = document.querySelector('[data-plate-name]');
const loupeTagEl = document.querySelector('[data-loupe-tag]');

// Clone the contact sheet inside the loupe so optical magnification matches geometry 1:1.
const clonedGrid = grid.cloneNode(true);
clonedGrid.removeAttribute('data-grid');
loupeInner.appendChild(clonedGrid);

loupe.style.width = `${LOUPE_W}px`;
loupe.style.height = `${LOUPE_H}px`;

let stageRect = { left: 0, top: 0, width: 1, height: 1 };
let gridRect = { left: 0, top: 0, width: 1, height: 1 };
let centers = [];

let pointerActive = false;
let pointerX = 0;
let pointerY = 0;
let curX = 0;
let curY = 0;

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function measure() {
  stageRect = stage.getBoundingClientRect();
  gridRect = grid.getBoundingClientRect();
  const offsetX = gridRect.left - stageRect.left;
  const offsetY = gridRect.top - stageRect.top;

  loupeInner.style.width = `${gridRect.width}px`;
  loupeInner.style.height = `${gridRect.height}px`;

  centers = thumbs.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      x: r.left - stageRect.left + r.width * 0.5,
      y: r.top - stageRect.top + r.height * 0.46,
      offsetX,
      offsetY,
    };
  });
}

stage.addEventListener('pointermove', (event) => {
  pointerActive = true;
  pointerX = event.clientX - stageRect.left;
  pointerY = event.clientY - stageRect.top;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
});

function positionLoupe(cx, cy) {
  const halfW = LOUPE_W * 0.5;
  const halfH = LOUPE_H * 0.5;

  // Keep the loupe cleanly within the light-table bounds.
  const clampedX = Math.max(halfW + 10, Math.min(stageRect.width - halfW - 10, cx));
  const clampedY = Math.max(halfH + 10, Math.min(stageRect.height - halfH - 10, cy));

  const lx = clampedX - halfW;
  const ly = clampedY - halfH;
  loupe.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;

  // Map the exact sheet coordinate under the loupe center to the center of the scaled clone.
  const gridLeft = gridRect.left - stageRect.left;
  const gridTop = gridRect.top - stageRect.top;
  const localX = clampedX - gridLeft;
  const localY = clampedY - gridTop;

  const tx = halfW - localX * ZOOM;
  const ty = halfH - localY * ZOOM;
  loupeInner.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${ZOOM})`;

  // Identify nearest thumbnail for crisp live telemetry.
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const d = Math.hypot(centers[i].x - clampedX, centers[i].y - clampedY);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  const num = String(bestIdx + 1).padStart(2, '0');
  const name = thumbs[bestIdx].dataset.name || '';
  frameNumEl.textContent = `${num} / ${String(thumbs.length).padStart(2, '0')}`;
  plateNameEl.textContent = name;
  loupeTagEl.textContent = `${num}A · ${name}`;
}

const startMs = performance.now();
let lastMs = startMs;

function render(nowMs) {
  if (centers.length === 0) return;

  const dt = Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  let targetX = centers[0].x;
  let targetY = centers[0].y;

  if (pointerActive) {
    const ease = 1 - Math.exp(-dt * 12);
    curX += (pointerX - curX) * ease;
    curY += (pointerY - curY) * ease;
    targetX = curX;
    targetY = curY;
  } else {
    // Wall-clock automated inspection path across all 8 contact sheet plates.
    const elapsed = (nowMs - startMs) / 1000;
    const stepPos = (elapsed / STOP_DURATION) % ROUTE.length;
    const idx = Math.floor(stepPos);
    const nextIdx = (idx + 1) % ROUTE.length;
    const local = stepPos - idx;

    const glideStart = 1 - GLIDE_SHARE;
    const u = local > glideStart ? easeInOutCubic((local - glideStart) / GLIDE_SHARE) : 0;

    const a = centers[ROUTE[idx]];
    const b = centers[ROUTE[nextIdx]];
    targetX = a.x + (b.x - a.x) * u;
    targetY = a.y + (b.y - a.y) * u;
    curX = targetX;
    curY = targetY;
  }

  positionLoupe(targetX, targetY);
}

function loop(nowMs) {
  render(nowMs);
  requestAnimationFrame(loop);
}

new ResizeObserver(() => {
  measure();
  render(performance.now());
}).observe(stage);

measure();
render(performance.now());
requestAnimationFrame(loop);

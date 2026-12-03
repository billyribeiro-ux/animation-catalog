/**
 * Magnetic Corner Frame: four minimal L-shaped viewfinder brackets rest around the outer
 * gallery boundary and contract smoothly around whichever quadrant the pointer occupies,
 * adding a subtle magnetic tug toward the cursor inside the active zone.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRACKET_SIZE = 36; // width/height of each L-shaped corner bracket in px
const CONTRACT_INSET = 14; // inward contraction padding inside the active quadrant
const MAGNETIC_PULL = 14; // subtle px pull toward the pointer inside the active quadrant
const FOLLOW_EASE = 0.16; // interpolation speed per 60fps frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const grid = document.querySelector('[data-grid]');
const quads = [...document.querySelectorAll('[data-quad]')];
const zoneEl = document.querySelector('[data-zone]');
const crossEl = document.querySelector('[data-cross]');
const brackets = {
  tl: document.querySelector('[data-b="tl"]'),
  tr: document.querySelector('[data-b="tr"]'),
  bl: document.querySelector('[data-b="bl"]'),
  br: document.querySelector('[data-b="br"]'),
};

const ZONE_LABELS = ['Q-I · ATMOSPHERE', 'Q-II · GEOMETRY', 'Q-III · SIGNAL', 'Q-IV · MOSAIC'];

let activeIndex = -1;
const targetRect = { left: 0, top: 0, right: 0, bottom: 0 };
const currentRect = { left: 0, top: 0, right: 0, bottom: 0 };
let initialized = false;

function getBoxInGrid(el) {
  const g = grid.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    left: r.left - g.left,
    top: r.top - g.top,
    right: r.right - g.left,
    bottom: r.bottom - g.top,
  };
}

function setFullFrame(snap = false) {
  activeIndex = -1;
  quads.forEach((q) => q.classList.remove('is-active'));
  zoneEl.textContent = 'ZONE: FULL FRAME';
  const pad = -6;
  targetRect.left = pad;
  targetRect.top = pad;
  targetRect.right = grid.clientWidth - pad;
  targetRect.bottom = grid.clientHeight - pad;
  if (snap) {
    Object.assign(currentRect, targetRect);
    initialized = true;
  }
}

function onPointer(event) {
  const g = grid.getBoundingClientRect();
  const rx = (event.clientX - g.left) / Math.max(1, g.width);
  const ry = (event.clientY - g.top) / Math.max(1, g.height);

  // Split cleanly into 4 quadrants (center-stage lands on Q-II, lower-left on Q-III)
  const col = rx >= 0.49 ? 1 : 0;
  const row = ry > 0.51 ? 1 : 0;
  const index = row * 2 + col;

  if (index !== activeIndex) {
    activeIndex = index;
    quads.forEach((q, i) => q.classList.toggle('is-active', i === index));
    zoneEl.textContent = `LOCK: ${ZONE_LABELS[index]}`;
  }

  const box = getBoxInGrid(quads[index]);
  const qcx = (box.left + box.right) * 0.5;
  const qcy = (box.top + box.bottom) * 0.5;
  const qx = Math.max(-1, Math.min(1, (event.clientX - g.left - qcx) / ((box.right - box.left) * 0.5)));
  const qy = Math.max(-1, Math.min(1, (event.clientY - g.top - qcy) / ((box.bottom - box.top) * 0.5)));

  targetRect.left = box.left + CONTRACT_INSET + qx * MAGNETIC_PULL;
  targetRect.top = box.top + CONTRACT_INSET + qy * MAGNETIC_PULL;
  targetRect.right = box.right - CONTRACT_INSET + qx * MAGNETIC_PULL;
  targetRect.bottom = box.bottom - CONTRACT_INSET + qy * MAGNETIC_PULL;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => setFullFrame(false));
window.addEventListener('resize', () => setFullFrame(true));

setFullFrame(true);

let lastTime = performance.now();
function frame(now) {
  if (!initialized) setFullFrame(true);
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.pow(1 - FOLLOW_EASE, dt * 60);

  currentRect.left += (targetRect.left - currentRect.left) * blend;
  currentRect.top += (targetRect.top - currentRect.top) * blend;
  currentRect.right += (targetRect.right - currentRect.right) * blend;
  currentRect.bottom += (targetRect.bottom - currentRect.bottom) * blend;

  const { left, top, right, bottom } = currentRect;
  brackets.tl.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
  brackets.tr.style.transform = `translate3d(${(right - BRACKET_SIZE).toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
  brackets.bl.style.transform = `translate3d(${left.toFixed(1)}px, ${(bottom - BRACKET_SIZE).toFixed(1)}px, 0)`;
  brackets.br.style.transform = `translate3d(${(right - BRACKET_SIZE).toFixed(1)}px, ${(bottom - BRACKET_SIZE).toFixed(1)}px, 0)`;

  const cx = (left + right) * 0.5;
  const cy = (top + bottom) * 0.5;
  crossEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

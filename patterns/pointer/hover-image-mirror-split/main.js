/**
 * Hover image mirror split.
 *
 * A seamless photograph divides along its vertical axis into two hinged wings on hover.
 * The right wing reveals a horizontal mirror reflection of the left half while both panes
 * separate, tilt in 3D perspective, and pan symmetrically as the pointer moves across the frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPLIT_GAP = 46; // px total separation between the two mirrored wings
const HINGE_ANGLE = 15; // degrees each wing folds inward around the mirror axis
const PAN_RANGE_X = 34; // px symmetric horizontal kaleidoscope pan driven by pointer X
const PAN_RANGE_Y = 18; // px vertical parallax pan driven by pointer Y
const TILT_INFLUENCE = 7; // extra degrees of perspective tilt from pointer position
const SPLIT_SPEED = 4.2; // exponential smoothing rate for the open/close transition
const FOLLOW_SPEED = 6.5; // exponential smoothing rate for pointer tracking
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-target]');
const leftWing = document.querySelector('[data-wing-left]');
const rightWing = document.querySelector('[data-wing-right]');
const mirrorLayer = document.querySelector('[data-mirror-layer]');
const axis = document.querySelector('[data-axis]');
const panLeft = document.querySelector('[data-pan-left]');
const panRightReal = document.querySelector('[data-pan-right-real]');
const panRightMirror = document.querySelector('[data-pan-right-mirror]');
const sheenLeft = document.querySelector('[data-sheen-left]');
const sheenRight = document.querySelector('[data-sheen-right]');
const tags = [...document.querySelectorAll('[data-tag]')];
const readSplit = document.querySelector('[data-read-split]');
const readAngle = document.querySelector('[data-read-angle]');
const readPan = document.querySelector('[data-read-pan]');
const imgs = [...document.querySelectorAll('[data-img]')];
const plateButtons = [...document.querySelectorAll('[data-plate]')];

const state = {
  hovered: false,
  split: 0,
  tx: 0,
  ty: 0,
  px: 0,
  py: 0,
};

function updatePointer(event) {
  const rect = frame.getBoundingClientRect();
  state.tx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
  state.ty = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
}

frame.addEventListener('pointerenter', (event) => {
  state.hovered = true;
  updatePointer(event);
});

frame.addEventListener('pointermove', (event) => {
  if (!state.hovered) state.hovered = true;
  updatePointer(event);
});

frame.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.tx = 0;
  state.ty = 0;
});

plateButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const src = button.dataset.plate;
    imgs.forEach((img) => {
      img.src = src;
    });
    plateButtons.forEach((item) => item.classList.toggle('is-active', item === button));
  });
});

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const targetSplit = state.hovered ? 1 : 0;
  const splitAlpha = 1 - Math.exp(-SPLIT_SPEED * dt);
  const followAlpha = 1 - Math.exp(-FOLLOW_SPEED * dt);

  state.split += (targetSplit - state.split) * splitAlpha;
  state.px += (state.tx - state.px) * followAlpha;
  state.py += (state.ty - state.py) * followAlpha;

  const s = state.split;
  const halfGap = (SPLIT_GAP * 0.5) * s;
  const baseHinge = HINGE_ANGLE * s;
  const tiltY = state.px * TILT_INFLUENCE * s;
  const tiltX = -state.py * (TILT_INFLUENCE * 0.7) * s;
  const scale = 1 - 0.045 * s;

  // Symmetric mirror pan: shifting both left and mirrored-right by the same local X moves
  // their imagery symmetrically away from or toward the mirror seam.
  const panX = (state.px * PAN_RANGE_X + s * 14) * s;
  const panY = state.py * PAN_RANGE_Y * s;

  gsap.set(leftWing, {
    x: -halfGap,
    rotateY: baseHinge + tiltY,
    rotateX: tiltX,
    scale,
  });
  gsap.set(rightWing, {
    x: halfGap,
    rotateY: -baseHinge + tiltY,
    rotateX: tiltX,
    scale,
  });

  const panScale = 1 + 0.18 * s;

  gsap.set(mirrorLayer, { opacity: Math.min(1, s * 1.15) });
  gsap.set(axis, { opacity: s, scaleY: 0.4 + 0.6 * s });
  gsap.set(panLeft, { x: panX, y: panY, scale: panScale });
  gsap.set(panRightReal, { x: panX * 0.4, y: panY, scale: panScale });
  gsap.set(panRightMirror, { x: panX, y: panY, scale: panScale });

  const sheenShift = state.px * 26;
  gsap.set(sheenLeft, { opacity: s * 0.85, xPercent: sheenShift });
  gsap.set(sheenRight, { opacity: s * 0.85, xPercent: -sheenShift });
  gsap.set(tags, { opacity: s, y: (1 - s) * 8 });

  readSplit.textContent = `${String(Math.round(s * 100)).padStart(2, '0')}%`;
  readAngle.textContent = `${(baseHinge + Math.abs(tiltY * 0.5)).toFixed(1)}°`;
  const signedPan = Math.round(panX);
  readPan.textContent = `${signedPan >= 0 ? '+' : ''}${String(signedPan).padStart(2, '0')}px`;
});

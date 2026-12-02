/**
 * Hover row shift siblings.
 *
 * Hovering any row in an editorial index parts the surrounding rows vertically and shears
 * upper and lower siblings aside in opposite horizontal directions with distance falloff,
 * while a compact artwork preview glides alongside the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_Y = 26; // px vertical parting of immediate upper/lower siblings
const SHIFT_X = 42; // px opposing horizontal displacement of upper (-) and lower (+) siblings
const ACTIVE_NUDGE = 18; // px forward indent applied to the hovered row
const FALLOFF = 0.34; // how quickly sibling displacement decays with index distance
const DIM_OPACITY = 0.44; // minimum opacity for pushed sibling rows
const SHIFT_DURATION = 0.85; // seconds for rows to slide aside
const PREVIEW_FOLLOW = 9; // exponential smoothing rate for the floating preview plate
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = [...document.querySelectorAll('[data-row]')];
const preview = document.querySelector('[data-preview]');
const previewImg = document.querySelector('[data-preview-img]');

const state = {
  active: -1,
  tx: window.innerWidth * 0.65,
  ty: window.innerHeight * 0.5,
  px: window.innerWidth * 0.65,
  py: window.innerHeight * 0.5,
  normX: 0,
};

function applyRowShifts(activeIndex, pointerBias = 0) {
  rows.forEach((row, index) => {
    const isActive = index === activeIndex;
    row.classList.toggle('is-active', isActive);

    if (activeIndex < 0) {
      gsap.to(row, {
        x: 0,
        y: 0,
        opacity: 1,
        duration: SHIFT_DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      return;
    }

    if (isActive) {
      gsap.to(row, {
        x: ACTIVE_NUDGE + pointerBias * 10,
        y: 0,
        opacity: 1,
        duration: SHIFT_DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });
      return;
    }

    const dir = index < activeIndex ? -1 : 1;
    const dist = Math.abs(index - activeIndex);
    const weight = 1 / (1 + FALLOFF * (dist - 1));
    const shear = (SHIFT_X + pointerBias * 16 * dir) * weight;

    gsap.to(row, {
      x: dir * shear,
      y: dir * SHIFT_Y * weight,
      opacity: DIM_OPACITY + (1 - weight) * 0.24,
      duration: SHIFT_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
}

function updatePointer(event, row) {
  const rect = row.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  state.normX = u * 2 - 1;
  // Keep the floating preview in the right half so the active row title stays unobstructed.
  const minPreviewX = rect.left + rect.width * 0.5;
  const maxPreviewX = rect.right - 268;
  state.tx = minPreviewX + u * Math.max(40, maxPreviewX - minPreviewX);
  state.ty = event.clientY - 78;
}

rows.forEach((row, index) => {
  row.addEventListener('pointerenter', (event) => {
    const wasIdle = state.active < 0;
    state.active = index;
    updatePointer(event, row);
    if (wasIdle) {
      state.px = state.tx;
      state.py = state.ty;
    }
    previewImg.src = row.dataset.img;
    applyRowShifts(index, state.normX);
    gsap.to(preview, {
      opacity: 1,
      scale: 1,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });

  row.addEventListener('pointermove', (event) => {
    if (state.active !== index) state.active = index;
    updatePointer(event, row);
    applyRowShifts(index, state.normX);
  });
});

list.addEventListener('pointerleave', () => {
  state.active = -1;
  state.normX = 0;
  applyRowShifts(-1, 0);
  gsap.to(preview, {
    opacity: 0,
    scale: 0.92,
    duration: 0.4,
    ease: 'power2.out',
    overwrite: 'auto',
  });
});

gsap.set(preview, { scale: 0.92, opacity: 0 });

let lastTime = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const alpha = 1 - Math.exp(-PREVIEW_FOLLOW * dt);
  state.px += (state.tx - state.px) * alpha;
  state.py += (state.ty - state.py) * alpha;

  const clampedX = Math.min(window.innerWidth - 268, Math.max(20, state.px));
  const clampedY = Math.min(window.innerHeight - 176, Math.max(20, state.py));
  const tilt = (state.tx - state.px) * 0.06;

  gsap.set(preview, {
    x: clampedX,
    y: clampedY,
    rotation: Math.max(-7, Math.min(7, tilt)),
  });
});

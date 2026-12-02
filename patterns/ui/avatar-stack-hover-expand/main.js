/**
 * Avatar stack hover expand: overlapping circular avatars fan smoothly into an airy arc when
 * the tray is hovered, while the avatar closest to the pointer rises with an anchored name pill.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_STEP = 50; // horizontal center-to-center distance when stacked (px)
const EXPANDED_STEP = 112; // horizontal center-to-center distance when fanned out (px)
const FAN_ARC_Y = 14; // vertical curve drop at the outer edges of the expanded fan (px)
const FAN_ROTATION = 6; // subtle outward tilt at the ends of the fan (deg)
const ACTIVE_LIFT = -20; // upward lift on the pointer-focused avatar (px)
const DURATION = 0.72; // seconds for the fan and focus transition
// ---------------------------------------------------------------------------------------------

const tray = document.querySelector('[data-avatar-stack]');
const avatars = [...document.querySelectorAll('[data-avatar]')];
const overflow = document.querySelector('[data-overflow]');
const swatchEl = document.querySelector('[data-swatch]');
const nameEl = document.querySelector('[data-inspector-name]');
const roleEl = document.querySelector('[data-inspector-role]');
const stateEl = document.querySelector('[data-inspector-state]');

const count = avatars.length;
const mid = (count - 1) / 2;
let isHovered = false;
let activeIndex = -1;

function slotX(index, step) {
  return (index - mid) * step;
}

function layoutCollapsed(immediate = false) {
  const dur = immediate ? 0 : DURATION;
  avatars.forEach((item, index) => {
    const tag = item.querySelector('.avatar-tag');
    item.classList.remove('is-active');
    item.style.zIndex = String(index + 1);
    gsap.to(item, {
      x: slotX(index, COLLAPSED_STEP) - 18,
      y: 0,
      rotation: 0,
      scale: 1,
      duration: dur,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(tag, {
      opacity: 0,
      y: 8,
      duration: immediate ? 0 : 0.25,
      ease: 'power2.in',
      overwrite: 'auto',
    });
  });

  gsap.to(overflow, {
    x: slotX(count - 1, COLLAPSED_STEP) + 34,
    y: 0,
    scale: 1,
    opacity: 1,
    duration: dur,
    ease: 'power3.out',
    overwrite: 'auto',
  });

  swatchEl.style.backgroundColor = '#7c8aff';
  nameEl.textContent = 'Stacked view · 6 teammates';
  roleEl.textContent = 'Move pointer over the tray to expand';
  stateEl.textContent = 'COLLAPSED';
}

function layoutExpanded(focusIndex) {
  const maxStep = Math.min(EXPANDED_STEP, Math.max(84, (tray.clientWidth - 150) / count));
  avatars.forEach((item, index) => {
    const norm = (index - mid) / Math.max(1, mid); // -1 .. 1
    const isFocus = index === focusIndex;
    const tag = item.querySelector('.avatar-tag');
    item.classList.toggle('is-active', isFocus);
    item.style.zIndex = isFocus ? '20' : String(index + 1);

    const spreadOffset =
      focusIndex >= 0 && !isFocus ? Math.sign(index - focusIndex) * 10 : 0;

    gsap.to(item, {
      x: slotX(index, maxStep) + spreadOffset,
      y: isFocus ? ACTIVE_LIFT : norm * norm * FAN_ARC_Y,
      rotation: isFocus ? 0 : norm * FAN_ROTATION,
      scale: isFocus ? 1.16 : 0.98,
      duration: DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    gsap.to(tag, {
      opacity: isFocus ? 1 : 0,
      y: isFocus ? 0 : 8,
      duration: isFocus ? 0.45 : 0.22,
      ease: isFocus ? 'back.out(1.7)' : 'power2.in',
      overwrite: 'auto',
    });
  });

  gsap.to(overflow, {
    x: slotX(count - 1, maxStep) + 78,
    y: FAN_ARC_Y,
    scale: 0.78,
    opacity: 0.22,
    duration: DURATION,
    ease: 'power3.out',
    overwrite: 'auto',
  });

  if (focusIndex >= 0) {
    const active = avatars[focusIndex];
    swatchEl.style.backgroundColor = active.dataset.color;
    nameEl.textContent = active.dataset.name;
    roleEl.textContent = active.dataset.role;
    stateEl.textContent = `EXPANDED · 0${focusIndex + 1}/0${count}`;
  }
}

function indexFromPointer(clientX) {
  const rect = tray.getBoundingClientRect();
  const rel = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
  return Math.floor(rel * count);
}

tray.addEventListener('pointerenter', (event) => {
  isHovered = true;
  activeIndex = indexFromPointer(event.clientX);
  layoutExpanded(activeIndex);
});

tray.addEventListener('pointermove', (event) => {
  if (!isHovered) {
    isHovered = true;
  }
  const next = indexFromPointer(event.clientX);
  if (next !== activeIndex) {
    activeIndex = next;
    layoutExpanded(activeIndex);
  }
});

tray.addEventListener('pointerleave', () => {
  isHovered = false;
  activeIndex = -1;
  layoutCollapsed(false);
});

window.addEventListener('resize', () => {
  if (isHovered) {
    layoutExpanded(activeIndex);
  } else {
    layoutCollapsed(true);
  }
});

layoutCollapsed(true);

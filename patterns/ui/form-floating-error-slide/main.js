/**
 * Floating error slide: validating fields shakes each invalid input, reveals an inline
 * alert badge, smoothly opens a clipped height drawer beneath the field, and slides the
 * floating error message into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.62; // seconds for an error drawer and message to slide open
const FIELD_STAGGER = 0.44; // seconds between staggered invalid field errors
const SHAKE_PX = 7; // horizontal shake amplitude on an invalid input
const SLIDE_OFFSET_Y = -14; // initial vertical offset inside the clipped error drawer
const EASE_SLIDE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const form = document.querySelector('[data-form]');
const statusPill = document.querySelector('[data-status]');
const fieldGroups = [...document.querySelectorAll('[data-field]')];

const VALIDATORS = {
  email: (val) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val.trim()),
  slug: (val) => /^[a-z0-9-]+$/.test(val.trim()) && val.trim().length >= 3,
  password: (val) => val.length >= 10 && /[0-9!@#$%^&*]/.test(val),
};

function showError(group, delay = 0) {
  const shell = group.querySelector('[data-shell]');
  const badge = group.querySelector('[data-badge]');
  const drawer = group.querySelector('[data-drawer]');
  const errorBox = group.querySelector('[data-error]');

  group.classList.add('is-invalid');
  const fullHeight = errorBox.offsetHeight + 8;

  const tl = gsap.timeline({ delay });

  // Tactile horizontal shake on the input container.
  tl.fromTo(
    shell,
    { x: 0 },
    {
      keyframes: [
        { x: -SHAKE_PX, duration: 0.06 },
        { x: SHAKE_PX, duration: 0.06 },
        { x: -SHAKE_PX * 0.6, duration: 0.06 },
        { x: SHAKE_PX * 0.4, duration: 0.06 },
        { x: 0, duration: 0.07 },
      ],
      ease: 'power1.inOut',
    },
    0
  );

  // Pop in the crimson alert badge inside the input.
  tl.to(badge, { opacity: 1, scale: 1, duration: 0.36, ease: 'back.out(2.2)', overwrite: true }, 0.05);

  // Expand the drawer height smoothly and slide the error pill down from underneath.
  tl.to(drawer, { height: fullHeight, duration: SLIDE_DURATION, ease: EASE_SLIDE, overwrite: true }, 0.08);
  tl.fromTo(
    errorBox,
    { y: SLIDE_OFFSET_Y, opacity: 0 },
    { y: 0, opacity: 1, duration: SLIDE_DURATION, ease: EASE_SLIDE, overwrite: true },
    0.1
  );
}

function clearError(group) {
  if (!group.classList.contains('is-invalid')) return;
  const badge = group.querySelector('[data-badge]');
  const drawer = group.querySelector('[data-drawer]');
  const errorBox = group.querySelector('[data-error]');

  group.classList.remove('is-invalid');
  gsap.to(badge, { opacity: 0, scale: 0.4, duration: 0.22, ease: 'power2.in', overwrite: true });
  gsap.to(errorBox, { y: SLIDE_OFFSET_Y, opacity: 0, duration: 0.28, ease: 'power2.in', overwrite: true });
  gsap.to(drawer, { height: 0, duration: 0.34, ease: 'power2.inOut', overwrite: true });
}

function updateStatus() {
  const count = fieldGroups.filter((g) => g.classList.contains('is-invalid')).length;
  statusPill.classList.toggle('has-errors', count > 0);
  statusPill.textContent = count > 0 ? `${count} fields need attention` : 'All checks passed';
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  let invalidOrder = 0;

  fieldGroups.forEach((group) => {
    const key = group.dataset.field;
    const input = group.querySelector('input');
    const valid = VALIDATORS[key](input.value);
    if (!valid) {
      showError(group, invalidOrder * FIELD_STAGGER);
      invalidOrder++;
    } else {
      clearError(group);
    }
  });

  updateStatus();
});

fieldGroups.forEach((group) => {
  const input = group.querySelector('input');
  input.addEventListener('input', () => {
    clearError(group);
    updateStatus();
  });
});

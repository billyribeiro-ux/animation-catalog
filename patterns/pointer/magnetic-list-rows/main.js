/**
 * Magnetic list rows.
 * Hovering any row in the index shifts its content block smoothly rightward with gentle
 * vertical magnetic pull, reveals a crisp arrow badge, illuminates a left indicator bar,
 * and subtly dims sibling rows so attention locks onto the active entry.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_X = 28; // horizontal shift in px when a row is active
const MAGNET_Y = 5; // subtle vertical pull toward the pointer within the row
const DURATION = 0.36; // seconds for row activation transitions
const DIM_OPACITY = 0.44; // opacity of inactive rows while one is hovered
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = [...document.querySelectorAll('[data-row]')];
let activeRow = null;

function activateRow(target, clientY) {
  if (activeRow !== target) {
    activeRow = target;
    rows.forEach((row) => {
      const inner = row.querySelector('[data-inner]');
      const badge = row.querySelector('[data-badge]');
      const bar = row.querySelector('[data-bar]');
      const isCurrent = row === target;

      row.classList.toggle('is-active', isCurrent);

      gsap.to(row, {
        opacity: isCurrent ? 1 : DIM_OPACITY,
        duration: DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(inner, {
        x: isCurrent ? SHIFT_X : 0,
        y: isCurrent ? undefined : 0,
        duration: DURATION,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(badge, {
        opacity: isCurrent ? 1 : 0,
        x: isCurrent ? 0 : -18,
        scale: isCurrent ? 1 : 0.88,
        duration: DURATION * 0.9,
        ease: 'power3.out',
        overwrite: 'auto',
      });

      gsap.to(bar, {
        scaleY: isCurrent ? 1 : 0,
        duration: DURATION * 0.85,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    });
  }

  if (target && typeof clientY === 'number') {
    const rect = target.getBoundingClientRect();
    const relY = ((clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    const clampedY = Math.max(-1, Math.min(1, relY)) * MAGNET_Y;
    gsap.to(target.querySelector('[data-inner]'), {
      y: clampedY,
      duration: 0.25,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }
}

function resetRows() {
  activeRow = null;
  rows.forEach((row) => {
    row.classList.remove('is-active');
    gsap.to(row, { opacity: 1, duration: DURATION, ease: 'power3.out', overwrite: 'auto' });
    gsap.to(row.querySelector('[data-inner]'), {
      x: 0,
      y: 0,
      duration: DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(row.querySelector('[data-badge]'), {
      opacity: 0,
      x: -18,
      scale: 0.88,
      duration: DURATION * 0.8,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    gsap.to(row.querySelector('[data-bar]'), {
      scaleY: 0,
      duration: DURATION * 0.8,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
  });
}

list.addEventListener('pointermove', (event) => {
  const row = event.target.closest('[data-row]');
  if (row) {
    activateRow(row, event.clientY);
  }
});

list.addEventListener('pointerleave', resetRows);

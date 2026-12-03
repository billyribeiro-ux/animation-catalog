/**
 * Hover arrow reveal list.
 *
 * Tracks the hovered editorial row and smoothly slides a shared glowing indicator bar and
 * subtle highlight plane to match its geometry while gliding the row's title forward and
 * revealing its directional arrow.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.42; // seconds for the glowing indicator bar to glide between rows
const ARROW_DURATION = 0.34; // seconds for the directional arrow to slide in
const TITLE_SHIFT = 14; // px horizontal nudge applied to the active row title
const BAR_INSET = 14; // px vertical inset inside each row for the glowing bar
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = [...document.querySelectorAll('[data-row]')];
const indicator = document.querySelector('[data-indicator]');
const highlight = document.querySelector('[data-highlight]');

let activeRow = null;

function activate(row) {
  if (row === activeRow) return;

  if (activeRow) {
    activeRow.classList.remove('is-active');
    gsap.to(activeRow.querySelector('[data-title]'), {
      x: 0,
      duration: ARROW_DURATION,
      ease: EASE,
      overwrite: 'auto',
    });
    gsap.to(activeRow.querySelector('[data-arrow]'), {
      x: -26,
      opacity: 0,
      duration: ARROW_DURATION * 0.8,
      ease: 'power2.in',
      overwrite: 'auto',
    });
  }

  activeRow = row;
  row.classList.add('is-active');

  const listRect = list.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const y = rowRect.top - listRect.top;
  const h = rowRect.height;

  gsap.to(indicator, {
    y: y + BAR_INSET,
    height: Math.max(24, h - BAR_INSET * 2),
    opacity: 1,
    duration: SLIDE_DURATION,
    ease: EASE,
    overwrite: 'auto',
  });

  gsap.to(highlight, {
    y: y + 4,
    height: Math.max(32, h - 8),
    opacity: 1,
    duration: SLIDE_DURATION,
    ease: EASE,
    overwrite: 'auto',
  });

  gsap.to(row.querySelector('[data-title]'), {
    x: TITLE_SHIFT,
    duration: ARROW_DURATION,
    ease: EASE,
    overwrite: 'auto',
  });

  gsap.to(row.querySelector('[data-arrow]'), {
    x: 0,
    opacity: 1,
    duration: ARROW_DURATION,
    ease: EASE,
    overwrite: 'auto',
  });
}

function clearActive() {
  if (!activeRow) return;
  activeRow.classList.remove('is-active');
  gsap.to(activeRow.querySelector('[data-title]'), {
    x: 0,
    duration: ARROW_DURATION,
    ease: EASE,
    overwrite: 'auto',
  });
  gsap.to(activeRow.querySelector('[data-arrow]'), {
    x: -26,
    opacity: 0,
    duration: ARROW_DURATION * 0.8,
    ease: 'power2.in',
    overwrite: 'auto',
  });
  gsap.to([indicator, highlight], {
    opacity: 0,
    duration: 0.28,
    ease: 'power2.out',
    overwrite: 'auto',
  });
  activeRow = null;
}

rows.forEach((row) => {
  row.addEventListener('pointerenter', () => activate(row));
});

list.addEventListener('pointermove', (event) => {
  const hit = event.target.closest('[data-row]');
  if (hit) activate(hit);
});

list.addEventListener('pointerleave', clearActive);

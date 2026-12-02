/**
 * Sliding table row highlight: a single background band with a luminous left rail and
 * pointer-following sheen glides smoothly from row to row on hover instead of snapping
 * individual row backgrounds on and off.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 0.38; // seconds for the highlight band to slide between rows
const GLIDE_EASE = 'power3.out'; // easing curve for vertical row transitions
const SHEEN_DURATION = 0.45; // seconds the horizontal light sheen lags behind the pointer
const FADE_DURATION = 0.24; // seconds to fade the highlight in or out on table enter/leave
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-table-shell]');
const tbody = document.querySelector('[data-table-body]');
const highlight = document.querySelector('[data-highlight]');
const sheen = document.querySelector('[data-sheen]');
const activeLabel = document.querySelector('[data-active-label]');
const rows = [...tbody.querySelectorAll('[data-row]')];

let currentRow = null;
let hasEntered = false;

function rowAtPointer(clientY) {
  let nearest = rows[0];
  let bestDist = Infinity;
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (clientY >= rect.top && clientY <= rect.bottom) return row;
    const center = rect.top + rect.height * 0.5;
    const dist = Math.abs(clientY - center);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = row;
    }
  }
  return nearest;
}

function focusRow(row, clientX) {
  const shellRect = shell.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const targetY = rowRect.top - shellRect.top;
  const targetHeight = rowRect.height;
  const pointerX = Math.max(0, Math.min(shellRect.width, clientX - shellRect.left));

  if (row !== currentRow) {
    if (currentRow) currentRow.classList.remove('is-active');
    currentRow = row;
    currentRow.classList.add('is-active');
    activeLabel.textContent = row.dataset.ref;

    if (!hasEntered) {
      hasEntered = true;
      gsap.set(highlight, { y: targetY, height: targetHeight });
      gsap.set(sheen, { x: pointerX });
      gsap.to(highlight, { opacity: 1, duration: FADE_DURATION, ease: 'power2.out' });
    } else {
      gsap.to(highlight, {
        y: targetY,
        height: targetHeight,
        opacity: 1,
        duration: GLIDE_DURATION,
        ease: GLIDE_EASE,
        overwrite: 'auto',
      });
    }
  }

  gsap.to(sheen, {
    x: pointerX,
    duration: SHEEN_DURATION,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}

tbody.addEventListener('pointermove', (event) => {
  const row = event.target.closest('[data-row]') || rowAtPointer(event.clientY);
  if (row) focusRow(row, event.clientX);
});

tbody.addEventListener('pointerleave', () => {
  if (currentRow) currentRow.classList.remove('is-active');
  currentRow = null;
  hasEntered = false;
  activeLabel.textContent = 'None';
  gsap.to(highlight, { opacity: 0, duration: FADE_DURATION, ease: 'power2.in', overwrite: 'auto' });
});

window.addEventListener('resize', () => {
  if (!currentRow) return;
  const shellRect = shell.getBoundingClientRect();
  const rowRect = currentRow.getBoundingClientRect();
  gsap.set(highlight, { y: rowRect.top - shellRect.top, height: rowRect.height });
});

/**
 * Pricing feature comparison with a sliding highlight band across rows.
 *
 * A single backdrop band glides smoothly to whichever feature row the pointer crosses,
 * illuminating the active tier values and updating the live capability inspector note.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 0.34; // seconds for the highlight band to settle on a new row
const GLIDE_EASE = 'power3.out'; // easing curve for the sliding highlight band
const PUNCH_SCALE = 1.008; // subtle horizontal swell as the highlight arrives
// ---------------------------------------------------------------------------------------------

const rowsWrap = document.querySelector('[data-rows]');
const rows = [...document.querySelectorAll('[data-row]')];
const highlight = document.querySelector('[data-highlight]');
const noteEl = document.querySelector('[data-note]');
const activeNameEl = document.querySelector('[data-active-name]');

let activeIndex = 0;

function measureRow(index) {
  const row = rows[index];
  return { y: row.offsetTop, height: row.offsetHeight };
}

function positionImmediately(index) {
  const { y, height } = measureRow(index);
  gsap.set(highlight, { y, height });
}

function selectRow(index, instant = false) {
  if (index < 0 || index >= rows.length) return;
  if (index === activeIndex && !instant) return;

  rows[activeIndex].classList.remove('is-active');
  activeIndex = index;
  const row = rows[activeIndex];
  row.classList.add('is-active');

  const { y, height } = measureRow(activeIndex);
  const idxText = row.querySelector('.feat-index').textContent;
  const titleText = row.querySelector('.feat-name').textContent.replace(idxText, '').trim();
  noteEl.textContent = row.dataset.detail;
  activeNameEl.textContent = `${idxText} · ${titleText}`;

  if (instant) {
    gsap.set(highlight, { y, height });
    return;
  }

  gsap.killTweensOf(highlight);
  gsap.to(highlight, {
    y,
    height,
    duration: GLIDE_DURATION,
    ease: GLIDE_EASE,
    overwrite: true,
  });
  gsap.fromTo(
    highlight,
    { scaleX: PUNCH_SCALE },
    { scaleX: 1, duration: GLIDE_DURATION * 1.1, ease: 'power2.out', overwrite: false }
  );
}

function indexFromPointer(clientY) {
  const box = rowsWrap.getBoundingClientRect();
  const rel = Math.max(0, Math.min(box.height - 1, clientY - box.top));
  return Math.min(rows.length - 1, Math.floor((rel / box.height) * rows.length));
}

rowsWrap.addEventListener('pointermove', (event) => {
  selectRow(indexFromPointer(event.clientY));
});

rowsWrap.addEventListener('pointerenter', (event) => {
  selectRow(indexFromPointer(event.clientY));
});

rows.forEach((row, index) => {
  row.addEventListener('click', () => selectRow(index));
});

window.addEventListener('resize', () => positionImmediately(activeIndex));
positionImmediately(0);

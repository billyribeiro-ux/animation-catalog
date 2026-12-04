/**
 * Typeahead jump highlight.
 *
 * Each keystroke finds the first list row that starts with the query, glides a highlight
 * pill down to it with a quick ease and a soft background flash, dims the rows that no
 * longer match, and marks the matched letters. Arrow keys walk the highlight by hand.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 0.42; // seconds the pill takes to glide between rows
const FLASH = 0.7; // seconds of the soft flash on the landed row
const FLASH_COLOR = 'rgba(79, 70, 229, 0.14)';
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-input]');
const list = document.querySelector('[data-list]');
const pill = document.querySelector('[data-pill]');
const countEl = document.querySelector('[data-count]');
const rows = [...list.querySelectorAll('.opt')];
const TOTAL = rows.length;

let activeIndex = -1;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function flash(row) {
  gsap.fromTo(
    row,
    { backgroundColor: FLASH_COLOR },
    { backgroundColor: 'rgba(79, 70, 229, 0)', duration: FLASH, ease: 'power2.out', overwrite: true }
  );
}

function jump(index) {
  activeIndex = index;
  const row = rows[index];
  gsap.to(pill, {
    autoAlpha: 1,
    y: row.offsetTop,
    height: row.offsetHeight,
    duration: GLIDE,
    ease: 'power3.out',
    overwrite: true,
  });
  flash(row);
}

function render(raw) {
  const q = raw.toLowerCase();
  let first = -1;
  let hits = 0;
  rows.forEach((row, i) => {
    const name = row.dataset.name;
    const hit = q.length > 0 && name.toLowerCase().startsWith(q);
    if (hit) {
      hits += 1;
      if (first < 0) first = i;
    }
    row.classList.toggle('dim', q.length > 0 && !hit);
    const nameEl = row.querySelector('.name');
    if (hit) {
      nameEl.innerHTML = name.replace(new RegExp(`^(${escapeRe(raw)})`), '<mark>$1</mark>');
    } else {
      nameEl.textContent = name;
    }
  });
  countEl.textContent = q ? `${hits} of ${TOTAL} sections` : `${TOTAL} sections`;
  if (first >= 0) jump(first);
  else {
    activeIndex = -1;
    gsap.to(pill, { autoAlpha: 0, duration: 0.2 });
  }
}

input.addEventListener('input', () => render(input.value.trim()));

input.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  if (activeIndex < 0) return;
  const next = Math.max(0, Math.min(TOTAL - 1, activeIndex + (event.key === 'ArrowDown' ? 1 : -1)));
  if (next !== activeIndex) jump(next);
});

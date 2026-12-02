/**
 * Filter active count badge.
 *
 * Toggling any filter chip updates the active filter set, dims non-matching cards, and pops
 * the active-count badge with an elastic scale overshoot and an expanding accent ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_SCALE = 1.38; // peak scale of the count pill
const POP_DURATION = 1.5; // seconds for the full elastic pop and settle
const RING_SCALE = 1.65; // final scale of the expanding accent halo
// ---------------------------------------------------------------------------------------------

const chips = [...document.querySelectorAll('[data-filter-chip]')];
const items = [...document.querySelectorAll('[data-grid] .item')];
const badge = document.querySelector('[data-badge]');
const numEl = document.querySelector('[data-num]');
const ring = document.querySelector('[data-ring]');

const active = new Set(['geometric']);
let badgeTl = null;

function updateGrid(animate) {
  items.forEach((item) => {
    const tags = item.dataset.tags.split(' ');
    const match = active.size === 0 || [...active].some((f) => tags.includes(f));
    if (animate) {
      gsap.to(item, {
        opacity: match ? 1 : 0.28,
        scale: match ? 1 : 0.96,
        duration: 0.75,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    } else {
      gsap.set(item, { opacity: match ? 1 : 0.28, scale: match ? 1 : 0.96 });
    }
  });
}

function popBadge(count) {
  if (badgeTl) badgeTl.kill();
  numEl.textContent = String(count);

  gsap.set(ring, { scale: 0.95, opacity: 0.85 });
  badgeTl = gsap.timeline();
  badgeTl
    .to(badge, { scale: 1.09, duration: 0.28, ease: 'power2.out' }, 0)
    .to(badge, { scale: 1, duration: POP_DURATION * 0.75, ease: 'elastic.out(1, 0.4)' }, 0.28)
    .fromTo(
      numEl,
      { scale: 0.65, y: 6 },
      { scale: POP_SCALE, y: -2, duration: 0.34, ease: 'power2.out' },
      0
    )
    .to(numEl, { scale: 1, y: 0, duration: POP_DURATION * 0.75, ease: 'elastic.out(1.1, 0.38)' }, 0.34)
    .to(ring, { scale: RING_SCALE, opacity: 0, duration: POP_DURATION * 0.85, ease: 'power2.out' }, 0.05);
}

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const key = chip.dataset.filterChip;
    if (active.has(key)) {
      active.delete(key);
      chip.classList.remove('is-active');
    } else {
      active.add(key);
      chip.classList.add('is-active');
    }
    popBadge(active.size);
    updateGrid(true);
  });
});

updateGrid(false);

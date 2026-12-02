/**
 * Tag filter toggle crossfade: clicking a filter tag crossfades the pill fill and label colors
 * while an outgoing snapshot of the previous grid dissolves softly over the incoming filtered
 * grid, eliminating jarring card collisions and keeping the layout balanced across states.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSSFADE_DURATION = 1.5; // seconds for the outgoing and incoming grids to crossfade
const PILL_DURATION = 1.1; // seconds for the active tag pill fill and text crossfade
const OUTGOING_SCALE = 0.985; // subtle scale-back as the previous grid dissolves
const INCOMING_SCALE = 1.015; // subtle scale-in as the filtered grid emerges
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const buttons = [...document.querySelectorAll('[data-filter]')];
const stage = document.querySelector('[data-stage]');
const grid = document.querySelector('[data-grid]');
const cards = [...grid.querySelectorAll('.work')];
const activeLabel = document.querySelector('[data-active-label]');
const countReadout = document.querySelector('[data-count]');

let currentFilter = 'all';
let activeCrossfade = null;
let outgoingLayer = null;

function crossfadePills(selectedButton) {
  buttons.forEach((button) => {
    const active = button === selectedButton;
    const fill = button.querySelector('.tag-fill');
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));

    gsap.killTweensOf([button, fill]);
    gsap.to(fill, {
      opacity: active ? 1 : 0,
      duration: PILL_DURATION,
      ease: EASE,
    });
    gsap.to(button, {
      color: active ? '#14120f' : '#b7bdc9',
      borderColor: active ? '#f0a35e' : 'rgba(255, 255, 255, 0.13)',
      duration: PILL_DURATION,
      ease: EASE,
    });
  });
}

function updateSummary(filter, visibleCount) {
  const title = filter === 'all' ? 'Showing All Plates' : `Filtered by ${filter[0].toUpperCase()}${filter.slice(1)}`;
  gsap.killTweensOf([activeLabel, countReadout]);
  gsap.to([activeLabel, countReadout], {
    opacity: 0,
    duration: 0.35,
    ease: 'power1.in',
    onComplete() {
      activeLabel.textContent = title;
      countReadout.textContent = `${String(visibleCount).padStart(2, '0')} works`;
      gsap.to([activeLabel, countReadout], {
        opacity: 1,
        duration: 0.55,
        ease: 'power2.out',
      });
    },
  });
}

function applyFilter(filter, clickedButton) {
  const nextFilter = filter === currentFilter && filter !== 'all' ? 'all' : filter;
  const targetButton = buttons.find((button) => button.dataset.filter === nextFilter) || clickedButton;
  currentFilter = nextFilter;

  crossfadePills(targetButton);

  if (activeCrossfade) activeCrossfade.kill();
  if (outgoingLayer) {
    outgoingLayer.remove();
    outgoingLayer = null;
  }

  // Snapshot the current grid into an overlay layer so the old and new sets cross-dissolve cleanly.
  const ghost = grid.cloneNode(true);
  ghost.removeAttribute('data-grid');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('is-outgoing');
  stage.appendChild(ghost);
  outgoingLayer = ghost;

  let visibleCount = 0;
  cards.forEach((card) => {
    const tags = (card.dataset.tags || '').split(' ');
    const match = nextFilter === 'all' || tags.includes(nextFilter);
    card.classList.toggle('is-hidden', !match);
    if (match) visibleCount++;
  });
  grid.classList.toggle('is-filtered', nextFilter !== 'all');

  updateSummary(nextFilter, visibleCount);

  const tl = gsap.timeline({
    onComplete() {
      if (outgoingLayer === ghost) {
        ghost.remove();
        outgoingLayer = null;
      }
    },
  });
  activeCrossfade = tl;

  tl.fromTo(
    ghost,
    { opacity: 1, scale: 1 },
    { opacity: 0, scale: OUTGOING_SCALE, duration: CROSSFADE_DURATION, ease: EASE },
    0,
  );

  tl.fromTo(
    grid,
    { opacity: 0, scale: INCOMING_SCALE },
    { opacity: 1, scale: 1, duration: CROSSFADE_DURATION, ease: EASE },
    0.08,
  );
}

buttons.forEach((button) => {
  button.addEventListener('click', () => applyFilter(button.dataset.filter, button));
});

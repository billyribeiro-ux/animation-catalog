/**
 * Layout changes that move instead of jump, with GSAP's Flip plugin.
 *
 * Filtering: the boxes of all cards are recorded, the filter is applied as plain CSS
 * (display: none), and Flip animates every card from its old box to its new one. Cards that
 * stay glide across the grid, cards that leave shrink and fade in place, cards that appear
 * grow and fade in.
 *
 * Grid to list: only the pictures are flipped, because a picture can be scaled without
 * looking wrong. The text fades out and returns at its new place, so it is never stretched.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.75; // seconds for a filter change
const EASE = 'power3.out'; // cards move quickly, then settle
const STAGGER = 0.04; // seconds between cards
const SHRINK = 0.84; // scale at which cards leave and enter
const SWAP = 0.85; // seconds for the grid-to-list morph
const SWAP_EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const catalog = document.querySelector('.catalog');
const items = [...catalog.querySelectorAll('.item')];
const chips = [...document.querySelectorAll('[data-filter]')];
const viewButtons = [...document.querySelectorAll('[data-view-opt]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const visibleItems = () => items.filter((item) => getComputedStyle(item).display !== 'none');

function setFilter(name) {
  if (catalog.dataset.filter === name) return;
  chips.forEach((chip) => {
    const on = chip.dataset.filter === name;
    chip.classList.toggle('is-on', on);
    chip.setAttribute('aria-pressed', String(on));
  });
  if (reduceMotion) {
    catalog.dataset.filter = name;
    return;
  }

  // Record every card's box while the old filter is still applied.
  const state = Flip.getState(items);
  catalog.dataset.filter = name;
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
    scale: true,
    absoluteOnLeave: true,
    onEnter: (targets) =>
      gsap.fromTo(
        targets,
        { opacity: 0, scale: SHRINK },
        { opacity: 1, scale: 1, duration: DURATION * 0.6, ease: 'power2.out', delay: STAGGER * 4, overwrite: 'auto' },
      ),
    onLeave: (targets) => gsap.to(targets, { opacity: 0, scale: SHRINK, duration: DURATION * 0.5, ease: 'power2.in', overwrite: 'auto' }),
  });
}

function setView(name) {
  if (catalog.dataset.view === name) return;
  viewButtons.forEach((button) => {
    const on = button.dataset.viewOpt === name;
    button.classList.toggle('is-on', on);
    button.setAttribute('aria-pressed', String(on));
  });
  if (reduceMotion) {
    catalog.dataset.view = name;
    return;
  }

  const thumbs = visibleItems().map((item) => item.querySelector('.item__thumb'));
  const texts = visibleItems().map((item) => item.querySelector('.item__text'));
  const state = Flip.getState(thumbs);
  catalog.dataset.view = name;
  Flip.from(state, { duration: SWAP, ease: SWAP_EASE, scale: true, stagger: 0.012 });

  // Text cannot be scaled without distorting, so it swaps out and back in.
  gsap
    .timeline()
    .to(texts, { autoAlpha: 0, duration: 0.16, ease: 'power1.in', overwrite: 'auto' })
    .to(texts, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, SWAP * 0.5);
}

chips.forEach((chip) => chip.addEventListener('click', () => setFilter(chip.dataset.filter)));
viewButtons.forEach((button) => button.addEventListener('click', () => setView(button.dataset.viewOpt)));

/**
 * Print gallery filtered by tag chips. Flip records every card's grid slot before the
 * filter changes; after the DOM hides the cards that do not match, Flip.from glides the
 * survivors into their new slots with a light stagger while leaving cards shrink away and
 * returning ones scale back in.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1;     // seconds for the reflow to travel
const EASE = 'power2.inOut';
const STAGGER = 0.045;    // seconds between neighbouring cards' moves
const LEAVE_SHARE = 0.4;  // share of DURATION a leaving card takes to shrink away
const ENTER_SHARE = 0.65; // share of DURATION a returning card takes to scale in
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('.card');
const chips = [...document.querySelectorAll('.chip')];
const countEl = document.querySelector('[data-count]');

function applyFilter(key) {
  chips.forEach((chip) => chip.classList.toggle('is-active', chip.dataset.filter === key));
  const state = Flip.getState(cards);
  cards.forEach((card) => card.classList.toggle('is-hidden', key !== 'all' && !card.dataset.tags.split(' ').includes(key)));
  countEl.textContent = String(cards.filter((card) => !card.classList.contains('is-hidden')).length);
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    stagger: STAGGER,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: DURATION * ENTER_SHARE, delay: 0.1, ease: 'power2.out', overwrite: 'auto' }),
    onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.88, duration: DURATION * LEAVE_SHARE, ease: 'power2.in', overwrite: 'auto' }),
  });
}

chips.forEach((chip) => chip.addEventListener('click', () => applyFilter(chip.dataset.filter)));

/**
 * View toggle for a photo gallery. Flip records every card's rect, the container switches
 * between a square grid and full-width rows, and Flip.from morphs each card box to its new
 * shape while the captions stay pinned to their corner — the gallery's height is tweened
 * alongside so the page grows and shrinks in step with the cards.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.75; // seconds for the morph between grid and rows
const EASE = 'power2.inOut';
const STAGGER = 0.035; // seconds between neighbouring cards' moves
// ---------------------------------------------------------------------------------------------

const gallery = document.querySelector('[data-gallery]');
const cards = gsap.utils.toArray('.card');
const buttons = [...document.querySelectorAll('.toggle button')];

function setView(view) {
  buttons.forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const state = Flip.getState(cards);
  const before = gallery.offsetHeight;
  gallery.classList.toggle('is-rows', view === 'rows');
  const after = gallery.offsetHeight;
  gsap.fromTo(gallery, { height: before }, { height: after, duration: DURATION, ease: EASE, onComplete: () => gsap.set(gallery, { clearProps: 'height' }) });
  Flip.from(state, { duration: DURATION, ease: EASE, absolute: true, stagger: STAGGER });
}

buttons.forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));

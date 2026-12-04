/**
 * Card expands into a reading view. The preview card's hero image and serif headline are
 * shared elements: on click a full reading view appears and Flip morphs the card's image
 * into the full-bleed article hero and the headline into the article title, while the
 * byline and body paragraphs rise in behind them. The close button crossfades back.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 1.6; // seconds for the shared-element expansion
const OPEN_EASE = 'power4.inOut';
const BODY_DELAY = 0.55; // seconds before the article body starts arriving
// ---------------------------------------------------------------------------------------------

const reader = document.querySelector('[data-reader]');
const feature = document.querySelector('[data-feature]');
const closeBtn = document.querySelector('[data-close]');
const pieces = reader.querySelectorAll('[data-piece]');

feature.addEventListener('click', () => {
  const state = Flip.getState('[data-flip-id]');
  reader.classList.add('is-open');
  reader.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  Flip.from(state, { duration: OPEN_DURATION, ease: OPEN_EASE, scale: true, absolute: true });
  gsap.fromTo(
    pieces,
    { autoAlpha: 0, y: 26 },
    { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.07, delay: BODY_DELAY, ease: 'power2.out', overwrite: true }
  );
});

closeBtn.addEventListener('click', () => {
  gsap.to(pieces, { autoAlpha: 0, duration: 0.2, overwrite: true });
  gsap.to(reader, {
    autoAlpha: 0,
    scale: 0.985,
    transformOrigin: '50% 40%',
    duration: 0.4,
    ease: 'power2.in',
    overwrite: true,
    onComplete() {
      reader.classList.remove('is-open');
      gsap.set(reader, { scale: 1 });
      reader.scrollTop = 0;
      reader.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    },
  });
});

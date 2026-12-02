/**
 * Button morph to modal.
 *
 * A single shared shell transforms between an inline action pill and a centered modal dialog
 * via GSAP Flip, interpolating position, size, border radius and surface colour while the
 * backdrop dims and inner form rows stagger into place.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.35; // seconds for the shell to morph between button and modal
const MORPH_EASE = 'power3.inOut'; // smooth curve that stays visibly mid-flight across the middle
const CONTENT_DELAY = 0.72; // seconds into the morph when modal fields begin entering
const CONTENT_STAGGER = 0.09; // seconds between staggered modal blocks
const BACKDROP_DURATION = 0.85; // seconds for the page scrim to fade in
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const trigger = document.querySelector('[data-trigger]');
const modalBody = document.querySelector('[data-modal-body]');
const backdrop = document.querySelector('[data-backdrop]');
const staggerItems = [...document.querySelectorAll('[data-stagger]')];
const closeButtons = [...document.querySelectorAll('[data-close]')];

let isOpen = false;
let activeTl = null;

function setModalState(open) {
  if (open === isOpen) return;
  isOpen = open;
  if (activeTl) activeTl.kill();

  const state = Flip.getState(shell, {
    props: 'borderRadius,backgroundColor,color,boxShadow',
  });

  shell.classList.toggle('is-open', open);
  backdrop.classList.toggle('is-open', open);
  modalBody.setAttribute('aria-hidden', String(!open));

  const tl = gsap.timeline();
  activeTl = tl;

  if (open) {
    gsap.set(modalBody, { autoAlpha: 1 });
    gsap.set(staggerItems, { autoAlpha: 0, y: 18 });

    tl.to(trigger, { autoAlpha: 0, duration: 0.35, ease: 'power2.out' }, 0);
    tl.to(backdrop, { autoAlpha: 1, duration: BACKDROP_DURATION, ease: 'power2.out' }, 0);
    tl.add(
      Flip.from(state, {
        duration: MORPH_DURATION,
        ease: MORPH_EASE,
        prune: true,
      }),
      0,
    );
    tl.to(
      staggerItems,
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.55,
        stagger: CONTENT_STAGGER,
        ease: 'power3.out',
      },
      CONTENT_DELAY,
    );
  } else {
    tl.to(staggerItems, { autoAlpha: 0, y: 10, duration: 0.22, ease: 'power2.in' }, 0);
    tl.to(modalBody, { autoAlpha: 0, duration: 0.25 }, 0.1);
    tl.to(backdrop, { autoAlpha: 0, duration: 0.6, ease: 'power2.inOut' }, 0.08);
    tl.add(
      Flip.from(state, {
        duration: MORPH_DURATION * 0.82,
        ease: MORPH_EASE,
        prune: true,
      }),
      0.08,
    );
    tl.to(trigger, { autoAlpha: 1, duration: 0.35, ease: 'power2.out' }, MORPH_DURATION * 0.58);
  }
}

trigger.addEventListener('click', () => setModalState(true));
backdrop.addEventListener('click', () => setModalState(false));
closeButtons.forEach((btn) => btn.addEventListener('click', () => setModalState(false)));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) setModalState(false);
});

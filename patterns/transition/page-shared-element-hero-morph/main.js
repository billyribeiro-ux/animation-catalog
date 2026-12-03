/**
 * Shared-element hero image morph: a single hero image DOM node is captured with GSAP Flip,
 * reparented from its rounded card slot on the archive index into the full-bleed top banner
 * of the case study view, and morphed smoothly in position, size and corner radius while the
 * surrounding pages crossfade.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 2.15; // seconds for the shared hero image to morph between slots
const CONTENT_FADE = 0.72; // seconds for outgoing/incoming page copy to crossfade
const REVEAL_DELAY = 0.85; // seconds into the morph before detail copy starts rising in
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const indexView = document.querySelector('[data-view-index]');
const detailView = document.querySelector('[data-view-detail]');
const detailBg = document.querySelector('[data-detail-bg]');
const indexSlot = document.querySelector('[data-slot-index]');
const detailSlot = document.querySelector('[data-slot-detail]');
const sharedHero = document.querySelector('[data-shared-hero]');
const indexFades = [...document.querySelectorAll('[data-index-fade]')];
const detailReveals = [...document.querySelectorAll('[data-detail-reveal]')];
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let inDetail = false;
let isAnimating = false;

gsap.set(detailReveals, { autoAlpha: 0, y: 24 });

function morphTo(toDetail) {
  if (isAnimating || toDetail === inDetail) return;
  isAnimating = true;

  const state = Flip.getState(sharedHero, { props: 'borderRadius' });

  if (toDetail) {
    indexView.style.pointerEvents = 'none';
    gsap.set(detailView, { visibility: 'visible', pointerEvents: 'auto' });

    detailSlot.appendChild(sharedHero);
    sharedHero.classList.add('is-expanded');

    gsap.to(indexFades, { autoAlpha: 0, y: -18, duration: CONTENT_FADE, stagger: 0.05, ease: 'power2.in' });
    gsap.to(detailBg, { opacity: 1, duration: MORPH_DURATION * 0.65, ease: 'power2.inOut' });
    gsap.fromTo(
      detailReveals,
      { autoAlpha: 0, y: 26 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.95,
        delay: REVEAL_DELAY,
        stagger: 0.08,
        ease: 'power3.out',
      }
    );

    Flip.from(state, {
      duration: MORPH_DURATION,
      ease: EASE,
      absolute: true,
      zIndex: 20,
      onComplete() {
        inDetail = true;
        isAnimating = false;
      },
    });
  } else {
    detailView.style.pointerEvents = 'none';
    indexSlot.appendChild(sharedHero);
    sharedHero.classList.remove('is-expanded');

    gsap.to(detailReveals, { autoAlpha: 0, y: 18, duration: CONTENT_FADE * 0.75, stagger: 0.04, ease: 'power2.in' });
    gsap.to(detailBg, { opacity: 0, duration: MORPH_DURATION * 0.65, ease: 'power2.inOut' });
    gsap.fromTo(
      indexFades,
      { autoAlpha: 0, y: -18 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.95,
        delay: REVEAL_DELAY,
        stagger: 0.07,
        ease: 'power3.out',
      }
    );

    Flip.from(state, {
      duration: MORPH_DURATION,
      ease: EASE,
      absolute: true,
      zIndex: 20,
      onComplete() {
        gsap.set(detailView, { visibility: 'hidden' });
        indexView.style.pointerEvents = 'auto';
        inDetail = false;
        isAnimating = false;
      },
    });
  }
}

triggerBtn.addEventListener('click', () => morphTo(true));
backBtn.addEventListener('click', () => morphTo(false));

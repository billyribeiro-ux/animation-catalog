/**
 * Logo morph to icon: a wide brand lockup collapses its wordmark while MorphSVG reshapes its
 * geometric paths into a compact hexagonal aperture icon and Flip moves it to the nav corner.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(Flip, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.42; // seconds for the SVG path morph and corner Flip
const LETTER_STAGGER = 0.055; // seconds between collapsing wordmark characters
const VIEW_DELAY = 0.86; // seconds before the incoming view enters
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const SHAPES = {
  logo: {
    outer: 'M12 18 L88 18 L72 82 L28 82 Z',
    mid: 'M28 36 L72 36 L50 72 Z',
    core: 'M42 48 L58 48 L50 61 Z',
  },
  icon: {
    outer: 'M50 8 L88 29 L88 71 L50 92 L12 71 L12 29 Z',
    mid: 'M50 24 L74 50 L50 76 L26 50 Z',
    core: 'M50 38 A12 12 0 1 1 49.99 38 Z',
  },
};

const logoLockup = document.querySelector('[data-logo]');
const logoHome = document.querySelector('[data-logo-home]');
const iconSlot = document.querySelector('[data-icon-slot]');
const emblem = document.querySelector('.emblem');
const letters = gsap.utils.toArray('.wordmark .ch');
const outerPath = document.querySelector('[data-morph-outer]');
const midPath = document.querySelector('[data-morph-mid]');
const corePath = document.querySelector('[data-morph-core]');
const brandCopy = document.querySelector('[data-brand-copy]');
const brandVisual = document.querySelector('[data-brand-visual]');
const dossierView = document.querySelector('[data-view-dossier]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let isIcon = false;
let busy = false;

function setIconMode(nextIcon) {
  if (busy || isIcon === nextIcon) return;
  busy = true;
  isIcon = nextIcon;

  const lockupState = Flip.getState([logoLockup, emblem]);

  if (isIcon) {
    iconSlot.appendChild(logoLockup);
    logoLockup.classList.add('is-icon');
  } else {
    logoHome.appendChild(logoLockup);
    logoLockup.classList.remove('is-icon');
  }

  const targetShapes = isIcon ? SHAPES.icon : SHAPES.logo;

  const tl = gsap.timeline({
    onComplete() {
      dossierView.style.pointerEvents = isIcon ? 'auto' : 'none';
      dossierView.setAttribute('aria-hidden', String(!isIcon));
      busy = false;
    },
  });

  tl.add(
    Flip.from(lockupState, {
      duration: MORPH_DURATION,
      ease: EASE,
      absolute: true,
      nested: true,
    }),
    0
  );

  tl.to(outerPath, { morphSVG: targetShapes.outer, duration: MORPH_DURATION, ease: EASE }, 0);
  tl.to(midPath, { morphSVG: targetShapes.mid, duration: MORPH_DURATION, ease: EASE }, 0);
  tl.to(corePath, { morphSVG: targetShapes.core, duration: MORPH_DURATION, ease: EASE }, 0);

  if (isIcon) {
    tl.to(
      letters,
      {
        x: -24,
        autoAlpha: 0,
        duration: 0.56,
        stagger: { each: LETTER_STAGGER, from: 'end' },
        ease: 'power2.in',
      },
      0
    );
    tl.to([brandCopy, brandVisual], { autoAlpha: 0, y: -24, duration: 0.58, ease: 'power2.in' }, 0.1);
    tl.fromTo(
      dossierView,
      { autoAlpha: 0, y: 36 },
      { autoAlpha: 1, y: 0, duration: 0.56, ease: 'power3.out' },
      VIEW_DELAY
    );
    tl.to(backBtn, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, VIEW_DELAY + 0.15);
  } else {
    tl.to(dossierView, { autoAlpha: 0, y: 24, duration: 0.38, ease: 'power2.in' }, 0);
    tl.to(backBtn, { autoAlpha: 0, duration: 0.25 }, 0);
    tl.fromTo(
      letters,
      { x: -24, autoAlpha: 0 },
      {
        x: 0,
        autoAlpha: 1,
        duration: 0.44,
        stagger: { each: LETTER_STAGGER, from: 'start' },
        ease: 'power3.out',
      },
      VIEW_DELAY
    );
    tl.fromTo(
      [brandCopy, brandVisual],
      { autoAlpha: 0, y: -20 },
      { autoAlpha: 1, y: 0, duration: 0.54, ease: 'power3.out' },
      VIEW_DELAY
    );
  }
}

triggerBtn.addEventListener('click', () => setIconMode(true));
backBtn.addEventListener('click', () => setIconMode(false));
logoLockup.addEventListener('click', () => setIconMode(!isIcon));

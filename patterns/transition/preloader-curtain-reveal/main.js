/**
 * Preloader curtain reveal.
 * A full-screen dark preloader fills its progress rule, then lifts upward as a curtain to
 * reveal the light hero page while the hero image settles from an enlarged scale.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOAD_DURATION = 0.55; // seconds for the progress bar to fill
const LIFT_DURATION = 1.4; // seconds for the curtain to lift off screen
const HOLD_DURATION = 1.6; // seconds the revealed page holds before replaying
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const bar = document.querySelector('[data-bar]');
const heroImg = document.querySelector('[data-hero-img]');
const heroItems = document.querySelectorAll('[data-hero-item]');

const timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });

timeline
  .set(curtain, { yPercent: 0 })
  .set(bar, { scaleX: 0 })
  .set(heroImg, { scale: 1.14 })
  .set(heroItems, { y: 26, opacity: 0 })
  .to(bar, { scaleX: 1, duration: LOAD_DURATION, ease: 'power2.inOut' }, 0)
  .to(curtain, { yPercent: -100, duration: LIFT_DURATION, ease: EASE }, LOAD_DURATION)
  .to(heroImg, { scale: 1, duration: LIFT_DURATION * 0.9, ease: 'power3.out' }, LOAD_DURATION + 0.25)
  .to(
    heroItems,
    { y: 0, opacity: 1, duration: 0.95, stagger: 0.08, ease: 'power3.out' },
    LOAD_DURATION + 0.55
  );

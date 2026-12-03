/**
 * Pinned hero curtain raise exit.
 *
 * The hero section sits above the revealed editorial section like a weighted theatre curtain.
 * As the visitor scrolls, a single scrubbed timeline pulls the curtain straight up out of the
 * viewport while easing the understage forward and lifting the cast shadow off it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the curtain lift lags behind the scroll
const UNDERSTAGE_SCALE = 0.94; // starting scale of the content revealed behind the curtain
const UNDERSTAGE_SHIFT = 34; // starting downward offset in pixels of the revealed content
// ---------------------------------------------------------------------------------------------

const curtain = document.querySelector('[data-curtain]');
const understage = document.querySelector('[data-understage]');
const shadow = document.querySelector('[data-shadow]');
const liftReadout = document.querySelector('[data-lift]');

// Set resting initial states synchronously before building the scrubbed timeline.
gsap.set(curtain, { yPercent: 0 });
gsap.set(understage, { scale: UNDERSTAGE_SCALE, y: UNDERSTAGE_SHIFT });
gsap.set(shadow, { opacity: 1 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      liftReadout.textContent = `LIFT ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});

timeline
  .to(curtain, { yPercent: -102, duration: 1, ease: 'none' }, 0)
  .to(understage, { scale: 1, y: 0, duration: 1, ease: 'power1.out' }, 0)
  .to(shadow, { opacity: 0, duration: 0.85, ease: 'power1.out' }, 0);

window.addEventListener('resize', () => ScrollTrigger.refresh());

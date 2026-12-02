/**
 * Reveal from behind a panel. A solid colour panel owns the left of a pinned hero. The print
 * starts fully underneath it and scroll pulls it out into the empty slot on the right, while
 * the picture trails a little behind its own frame so the move reads as a reveal.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIN = 1.5; // viewports of scroll the hero stays pinned for
const SCRUB = 1; // seconds the print lags behind the scroll
const HIDDEN = -48; // vw offset of the print at rest: its right edge sits 2vw inside the panel
const LAG = 26; // percent of its width the picture trails the frame by at the start
const PULL = 0.85; // share of the scrub spent pulling the print out
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const print = document.querySelector('[data-print]');
const picture = print.querySelector('img');
const caption = document.querySelector('[data-caption]');
const pulled = document.querySelector('[data-pulled]');

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const slide = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        pulled.textContent = String(Math.round(Math.min(1, self.progress / PULL) * 100)).padStart(3, '0');
      },
    },
  });
  slide
    .fromTo(print, { x: () => (hero.clientWidth * HIDDEN) / 100 }, { x: 0, duration: PULL, ease: 'power2.inOut' }, 0)
    .fromTo(picture, { xPercent: LAG }, { xPercent: 0, duration: PULL, ease: 'power2.inOut' }, 0)
    .fromTo(caption, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.2 }, PULL - 0.12);
} else {
  gsap.set(caption, { autoAlpha: 1 });
}

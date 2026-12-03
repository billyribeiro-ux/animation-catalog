/**
 * Split door halves open: left and right sliding door panels part symmetrically on scroll
 * to reveal the full framed photograph while it gently settles from a slight zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_CRACK = 3; // starting xPercent offset so a narrow sliver of image peeks through
const OPEN_DISTANCE = 110; // final xPercent travel each door slides to clear the frame and its shadow
const ART_START_SCALE = 1.12; // initial scale of the photograph behind the closed doors
const SCRUB = 0.8; // seconds the doors lag behind the scroll
// ---------------------------------------------------------------------------------------------

const doorLeft = document.querySelector('[data-door-left]');
const doorRight = document.querySelector('[data-door-right]');
const artwork = document.querySelector('[data-art]');
const plaque = document.querySelector('[data-plaque]');
const pctReadout = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');

gsap.set(doorLeft, { xPercent: -INITIAL_CRACK });
gsap.set(doorRight, { xPercent: INITIAL_CRACK });
gsap.set(artwork, { scale: ART_START_SCALE });
gsap.set(plaque, { autoAlpha: 0, y: 14 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(6 + self.progress * 94);
      pctReadout.textContent = `${String(pct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: 0.06 + self.progress * 0.94 });
    },
  },
});

timeline
  .to(doorLeft, { xPercent: -OPEN_DISTANCE, ease: 'power1.inOut', duration: 1 }, 0)
  .to(doorRight, { xPercent: OPEN_DISTANCE, ease: 'power1.inOut', duration: 1 }, 0)
  .to(artwork, { scale: 1, ease: 'power2.out', duration: 1 }, 0)
  .to(plaque, { autoAlpha: 1, y: 0, ease: 'power2.out', duration: 0.28 }, 0.68);

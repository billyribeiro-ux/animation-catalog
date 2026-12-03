/**
 * Clip-path inset reveal, bottom to top.
 *
 * A full-bleed plate starts fully clipped (`inset(100% 0 0 0)`). A scroll-scrubbed
 * timeline animates only the top inset toward zero, so the photograph surfaces from its
 * bottom edge and fills upward while the image inside drifts a few percent for parallax.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the reveal lags behind the scroll
const REVEAL_END = 0.72; // fraction of the scroll at which the clip is fully open
const IMG_DRIFT = 7; // percent the image drifts down while the clip opens
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const plate = document.querySelector('[data-plate]');
const img = document.querySelector('[data-img]');
const hairline = document.querySelector('[data-hairline]');
const sub = document.querySelector('[data-sub]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
  defaults: { duration: 1, ease: 'none' },
});

timeline
  .fromTo(
    plate,
    { clipPath: 'inset(100% 0% 0% 0%)' },
    { clipPath: 'inset(0% 0% 0% 0%)', duration: REVEAL_END, ease: 'power1.inOut' },
    0
  )
  .fromTo(img, { yPercent: -IMG_DRIFT }, { yPercent: 0, duration: REVEAL_END }, 0)
  .fromTo(hairline, { scaleY: 0 }, { scaleY: 1, duration: REVEAL_END }, 0)
  .fromTo(sub, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out' }, REVEAL_END - 0.06);

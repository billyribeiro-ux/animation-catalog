/**
 * Blur-to-sharp reveal. The hero photograph starts under a heavy blur and a slight
 * overscale; one scrubbed timeline takes the filter to zero as the page scrolls, so the
 * image "pulls focus" like a lens racking. The headline and lede ride the same rack a
 * beat earlier so the type is legible before the photograph resolves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR_START = 42; // starting blur radius on the photograph, px
const SCRUB = 1.1; // seconds the focus lags behind the scroll
const TYPE_BLUR = 9; // starting blur on the headline, px
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const headline = document.querySelector('[data-headline]');
const sub = document.querySelector('[data-sub]');
const cue = document.querySelector('[data-cue]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const lock = document.querySelector('[data-lock]');

// Starting states live in the CSS; this timeline only carries the motion.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const px = BLUR_START * (1 - self.progress);
      readout.textContent = `${px.toFixed(0).padStart(3, '0')} px`;
      gsap.set(fill, { scaleX: self.progress });
      const done = self.progress > 0.95;
      lock.textContent = done ? 'AF locked' : 'AF hunting';
      lock.classList.toggle('locked', done);
    },
  },
  defaults: { duration: 1, ease: 'none' },
});

timeline
  .to(photo, { filter: 'blur(0px)', scale: 1 }, 0)
  .to(cue, { autoAlpha: 0, duration: 0.1 }, 0)
  .to(headline, { filter: 'blur(0px)', duration: 0.7, ease: 'power1.out' }, 0)
  .to(sub, { filter: 'blur(0px)', duration: 0.85, ease: 'power1.out' }, 0.05);

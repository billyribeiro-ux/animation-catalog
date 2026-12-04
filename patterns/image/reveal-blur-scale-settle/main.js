/**
 * Blur-scale settle. A full-bleed photograph starts heavily blurred, oversaturated and
 * pushed in to 1.18x. Scroll scrubs one timeline that racks the focus in while the scale
 * settles back to 1x, so the image both sharpens and eases into place at the same time —
 * the sense of a lens finding its subject. The caption and readout arrive once the picture
 * is nearly sharp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the settle lags behind the scroll
const START_BLUR = 26; // starting blur radius in pixels
const START_SCALE = 1.18; // starting scale of the photograph
const FOCUS_DURATION = 0.68; // share of the timeline spent racking focus
const SETTLE_DURATION = 0.9; // share of the timeline spent settling the scale
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-readout]');

// Starting states live outside the scrubbed timeline so the first frame never flashes them.
gsap.set(photo, { scale: START_SCALE, transformOrigin: '50% 55%' });
gsap.set(caption, { autoAlpha: 0, y: 22 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `focus ${String(Math.round(self.progress * 100)).padStart(3, '0')}`;
    },
  },
});

timeline
  .fromTo(
    photo,
    { filter: `blur(${START_BLUR}px) saturate(1.6) brightness(1.35)` },
    { filter: 'blur(0px) saturate(1.05) brightness(1)', duration: FOCUS_DURATION, ease: 'power2.inOut' },
    0.02
  )
  .to(photo, { scale: 1, duration: SETTLE_DURATION, ease: 'power2.out' }, 0)
  .to(caption, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, 0.56);

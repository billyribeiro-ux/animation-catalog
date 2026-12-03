/**
 * Text mask image reveal. Two copies of the same headline sit exactly on top of each other:
 * a solid ink version, and above it a version filled with a photograph through background-clip.
 * A scrubbed ScrollTrigger timeline wipes the photo copy upward with a clip-path inset while
 * the image pans inside the letterforms, so the picture surfaces through the type.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
const PAN_FROM = '50% 12%'; // image position inside the letters at the start
const PAN_TO = '50% 88%'; // image position inside the letters at the end
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// The starting state lives outside the timeline so scroll 0 always shows solid ink.
gsap.set(photo, { clipPath: 'inset(100% 0% 0% 0%)', backgroundPosition: PAN_FROM });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .to(photo, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.inOut' }, 0)
  .to(photo, { backgroundPosition: PAN_TO }, 0);

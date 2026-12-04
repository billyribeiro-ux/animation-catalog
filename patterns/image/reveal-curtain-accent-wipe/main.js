/**
 * Accent curtain wipe. Two opaque panels cover the photograph: a vermilion top sheet
 * carrying the studio monogram, and a darker under-sheet. Scroll scrubs one timeline that
 * sends the top sheet off to the right first and lets the under-sheet trail it, so the
 * photograph is unveiled by a single decisive layered pass instead of a fade.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
const CURTAIN_EXIT = 0.52; // share of the timeline the accent curtain takes to leave
const CURTAIN_LAG = 0.14; // how far the under-curtain trails the accent one
const SETTLE_SCALE = 1.18; // photo scale while the curtains still cover it
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const accent = document.querySelector('[data-accent]');
const under = document.querySelector('[data-under]');
const caption = document.querySelector('[data-caption]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

// Starting states live outside the scrubbed timeline so the first frame never flashes them.
gsap.set(photo, { scale: SETTLE_SCALE, transformOrigin: '50% 60%' });
gsap.set(caption, { autoAlpha: 0, y: 14 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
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
  .to(accent, { xPercent: 114, duration: CURTAIN_EXIT, ease: 'power3.inOut' }, 0.05)
  .to(under, { xPercent: 114, duration: CURTAIN_EXIT, ease: 'power3.inOut' }, 0.05 + CURTAIN_LAG)
  .to(photo, { scale: 1, duration: 0.78, ease: 'power2.out' }, 0.05)
  .to(caption, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power2.out' }, 0.62);

/**
 * Ribbon fold banner type: a sticky folded terracotta banner unfurls its left and right
 * swallowtail wings outward along a perspective hinge while the central plate and display title
 * scale cleanly into full width, driven by one scroll-scrubbed GSAP timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the banner lags behind scroll
const PLATE_SCALE_FROM = 0.76; // compact starting scale of the central ribbon plate
const TITLE_SCALE_FROM = 0.82; // starting scale of the central headline inside the plate
const TAIL_ANGLE_FROM = 78; // degrees the swallowtail wings start folded behind the plate
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const title = document.querySelector('[data-title]');
const tailLeft = document.querySelector('[data-tail-left]');
const tailRight = document.querySelector('[data-tail-right]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-readout]');
const statusEl = document.querySelector('[data-status]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  gsap.set(plate, { scale: PLATE_SCALE_FROM });
  gsap.set(title, { scale: TITLE_SCALE_FROM, letterSpacing: '0.1em' });
  gsap.set(tailLeft, { scaleX: 0.08, rotateY: TAIL_ANGLE_FROM, xPercent: 16 });
  gsap.set(tailRight, { scaleX: 0.08, rotateY: -TAIL_ANGLE_FROM, xPercent: -16 });
  gsap.set(caption, { y: 18, opacity: 0.25 });

  const tl = gsap.timeline({
    defaults: { duration: 1, ease: 'power2.out' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const pct = Math.round(self.progress * 100);
        readout.textContent = `UNFURL ${String(pct).padStart(3, '0')}%`;
        statusEl.textContent = pct < 15 ? 'FOLDED' : pct < 92 ? 'UNFURLING' : 'UNFURLED';
      },
    },
  });

  tl.to(plate, { scale: 1, duration: 0.75 }, 0)
    .to(title, { scale: 1, letterSpacing: '0.02em', duration: 0.75 }, 0)
    .to(tailLeft, { scaleX: 1, rotateY: 0, xPercent: 0, duration: 0.85 }, 0.12)
    .to(tailRight, { scaleX: 1, rotateY: 0, xPercent: 0, duration: 0.85 }, 0.12)
    .to(caption, { y: 0, opacity: 1, duration: 0.5 }, 0.45);
}

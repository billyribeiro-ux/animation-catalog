/**
 * Zoom detail on scroll: a pinned photograph zooms into a specific focal coordinate on the first
 * half of the scroll track, holds briefly with a detail callout, then zooms cleanly back out to
 * the full composition by the end of the track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the lens lags behind scroll
const PEAK_SCALE = 2.75; // maximum magnification on the detail region
const FOCAL_ORIGIN = '64% 38%'; // transform-origin targeted by the zoom
const PAN_X = -10; // extra horizontal nudge (%) at peak zoom to centre the subject
const PAN_Y = 7; // extra vertical nudge (%) at peak zoom
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const reticle = document.querySelector('[data-reticle]');
const detail = document.querySelector('[data-detail]');
const phaseEl = document.querySelector('[data-phase]');
const zoomEl = document.querySelector('[data-zoom]');
const fillEl = document.querySelector('[data-fill]');

gsap.set(photo, { transformOrigin: FOCAL_ORIGIN, scale: 1, xPercent: 0, yPercent: 0 });
gsap.set(reticle, { autoAlpha: 1, scale: 1 });
gsap.set(detail, { autoAlpha: 0, y: 16 });

const lens = { scale: 1 };

const tl = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fillEl, { scaleX: p });
      const current = lens.scale.toFixed(2);
      zoomEl.textContent = `${current}×`;
      const phase = p < 0.25 ? 'Establishing' : p < 0.75 ? 'Macro detail' : 'Full frame';
      phaseEl.textContent = `${phase} · ${current}×`;
    },
  },
});

// 0.00 -> 0.42: zoom into the focal region and hide the targeting reticle.
tl.to(photo, { scale: PEAK_SCALE, xPercent: PAN_X, yPercent: PAN_Y, duration: 0.42 }, 0);
tl.to(lens, { scale: PEAK_SCALE, duration: 0.42 }, 0);
tl.to(reticle, { autoAlpha: 0, scale: 1.5, duration: 0.22, ease: 'power2.in' }, 0.04);

// 0.32 -> 0.68: hold the detail inspection and show the macro annotation card.
tl.to(detail, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.30);
tl.to(detail, { autoAlpha: 0, y: 12, duration: 0.14, ease: 'power2.in' }, 0.62);

// 0.58 -> 1.00: pull back smoothly to the full composition and restore the reticle.
tl.to(photo, { scale: 1, xPercent: 0, yPercent: 0, duration: 0.42 }, 0.58);
tl.to(lens, { scale: 1, duration: 0.42 }, 0.58);
tl.to(reticle, { autoAlpha: 0.85, scale: 1, duration: 0.22, ease: 'power2.out' }, 0.78);

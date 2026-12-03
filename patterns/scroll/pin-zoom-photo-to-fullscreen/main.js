/**
 * Pin zoom photo to fullscreen.
 *
 * A centered photographic frame starts scaled down inside a pinned editorial stage flanked
 * by display typography and expands smoothly to exact full-bleed viewport scale as the user
 * scrolls, counter-zooming the inner image for optical depth before revealing a closing caption.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the zoom lags behind scroll
const START_SCALE = 0.36; // initial frame scale relative to full viewport
const START_RADIUS = 28; // initial frame corner radius in px (visually scaled by START_SCALE)
const INNER_SCALE = 1.18; // initial inner image magnification that relaxes to 1.0 at full bleed
const SCROLL_MULTIPLIER = 2.2; // viewport heights of pinned scroll travel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const frame = document.querySelector('[data-frame]');
const img = document.querySelector('[data-img]');
const scrim = document.querySelector('[data-scrim]');
const crops = gsap.utils.toArray('[data-crop]');
const introCopy = gsap.utils.toArray('[data-intro]');
const wingLeft = document.querySelector('[data-wing-left]');
const wingRight = document.querySelector('[data-wing-right]');
const fullCaption = document.querySelector('[data-full-caption]');
const fill = document.querySelector('[data-fill]');
const scaleReadout = document.querySelector('[data-scale-readout]');
const dimReadout = document.querySelector('[data-dim-readout]');

// Set explicit resting states before constructing the scrubbed timeline.
gsap.set(frame, { scale: START_SCALE, borderRadius: START_RADIUS });
gsap.set(img, { scale: INNER_SCALE });
gsap.set(scrim, { opacity: 0.15 });
gsap.set(crops, { opacity: 1 });
gsap.set(introCopy, { opacity: 1, y: 0 });
gsap.set(wingLeft, { x: 0, opacity: 1 });
gsap.set(wingRight, { x: 0, opacity: 1 });
gsap.set(fullCaption, { opacity: 0, y: 24 });
gsap.set(fill, { scaleX: 0 });

function updateReadout(progress) {
  const s = START_SCALE + (1 - START_SCALE) * progress;
  scaleReadout.textContent = `${s.toFixed(2)}×`;
  const w = Math.round(window.innerWidth * s);
  const h = Math.round(window.innerHeight * s);
  dimReadout.textContent = `${w} × ${h}`;
}
updateReadout(0);

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: stage,
    pin: true,
    start: 'top top',
    end: () => `+=${Math.round(window.innerHeight * SCROLL_MULTIPLIER)}`,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      updateReadout(self.progress);
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .to(frame, { scale: 1, borderRadius: 0, duration: 1 }, 0)
  .to(img, { scale: 1, duration: 1 }, 0)
  .to(scrim, { opacity: 1, duration: 0.45 }, 0.55)
  .to(crops, { opacity: 0, duration: 0.35 }, 0.62)
  .to(wingLeft, { x: '-16vw', opacity: 0, duration: 0.55 }, 0)
  .to(wingRight, { x: '16vw', opacity: 0, duration: 0.55 }, 0)
  .to(introCopy, { opacity: 0, duration: 0.4 }, 0)
  .to(fullCaption, { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out' }, 0.68);

/**
 * Horizontal film-strip pan. A strip of five framed photographs, dressed as a film roll with
 * sprocket holes, sits pinned while the scroll scrubs its translateX across the full width of
 * the strip. Captions, a frame counter and a progress rail are keyed to the same timeline, so
 * every element arrives on the same scrub.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the strip lags behind the scroll
const FRAME_COUNT = 5; // photographs on the roll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const strip = document.querySelector('[data-strip]');
const captions = [...document.querySelectorAll('[data-cap]')];
const counter = document.querySelector('[data-counter]');
const fill = document.querySelector('[data-fill]');

gsap.set(captions.slice(1), { autoAlpha: 0, yPercent: 24 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const frame = 1 + Math.round(self.progress * (FRAME_COUNT - 1));
      counter.textContent = `${String(frame).padStart(2, '0')} / ${String(FRAME_COUNT).padStart(2, '0')}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(
  strip,
  {
    x: () => Math.min(0, -(strip.scrollWidth - window.innerWidth)),
  },
  0
);

// Captions hand over while the strip is between frames.
const swap = (out, inn, at) => {
  timeline.to(out, { autoAlpha: 0, yPercent: -24, duration: 0.07 }, at);
  timeline.fromTo(
    inn,
    { autoAlpha: 0, yPercent: 24 },
    { autoAlpha: 1, yPercent: 0, duration: 0.07 },
    at + 0.03
  );
};
swap(captions[0], captions[1], 0.3);
swap(captions[1], captions[2], 0.62);

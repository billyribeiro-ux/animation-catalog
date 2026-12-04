/**
 * Diagonal polygon sweep. Each feature image is hidden behind a clip-path polygon parked
 * off one side of its frame; scroll scrubs the polygon's slanted leading edge across the
 * media panel, alternating sweep direction per row, while the copy follows the edge in.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = {
  left: {
    from: 'polygon(-32% 0%, -8% 0%, -28% 100%, -52% 100%)', // parked off the left edge
    to: 'polygon(-32% 0%, 136% 0%, 116% 100%, -52% 100%)', // leading edge driven fully across
  },
  right: {
    from: 'polygon(132% 0%, 108% 0%, 128% 100%, 152% 100%)', // parked off the right edge
    to: 'polygon(132% 0%, -36% 0%, -16% 100%, 152% 100%)',
  },
};
const IMG_DRIFT = 1.16; // scale the image settles down from while the edge crosses
const START = 'top 96%'; // a block begins sweeping as its top enters the viewport
const END = 'center 46%'; // ... and the panel is fully covered by the time it reaches centre
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-feature]').forEach((feature) => {
  const dir = feature.dataset.feature === 'right' ? 'right' : 'left';
  const media = feature.querySelector('[data-media]');
  const img = media.querySelector('img');
  const copy = feature.querySelector('[data-copy]');

  if (reduced) {
    gsap.set(media, { clipPath: SWEEP[dir].to });
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: feature, start: START, end: END, scrub: true } })
    .fromTo(media, { clipPath: SWEEP[dir].from }, { clipPath: SWEEP[dir].to, ease: 'none', duration: 0.85 }, 0)
    .fromTo(
      img,
      { scale: IMG_DRIFT, xPercent: dir === 'left' ? 5 : -5 },
      { scale: 1, xPercent: 0, ease: 'power1.out', duration: 1 },
      0
    )
    .fromTo(
      copy,
      { autoAlpha: 0, xPercent: dir === 'left' ? -12 : 12 },
      { autoAlpha: 1, xPercent: 0, ease: 'power2.out', duration: 0.28 },
      0.6
    );
});

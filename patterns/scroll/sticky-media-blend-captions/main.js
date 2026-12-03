/**
 * Sticky media blend captions.
 *
 * A centered sticky photographic layer sits in the root stacking context with
 * mix-blend-mode: multiply, overprinting directly onto oversized colored captions as they
 * scroll past underneath. A single scrubbed timeline gently drifts and crossfades three
 * artwork plates across the scroll track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the plate motion and crossfade trail scroll
const SCALE_FROM = 1.08; // starting zoom of the sticky photographic plate
const SCALE_TO = 1.0; // ending zoom of the sticky photographic plate
const DRIFT_Y = 26; // vertical parallax travel inside the sticky media frame in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const plates = gsap.utils.toArray('[data-plate]');
const label = document.querySelector('[data-plate-label]');
const ROMAN = ['Plate I / III', 'Plate II / III', 'Plate III / III'];

// Set initial plate visibility and drift before creating the scrubbed timeline.
plates.forEach((plate, index) => {
  gsap.set(plate, {
    opacity: index === 0 ? 1 : 0,
    scale: SCALE_FROM,
    y: -DRIFT_Y,
  });
});

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const idx = Math.min(ROMAN.length - 1, Math.round(self.progress * (ROMAN.length - 1)));
      label.textContent = ROMAN[idx];
    },
  },
});

// Subtle continuous parallax and zoom across the full 0..1 scroll track.
timeline.to(plates, { scale: SCALE_TO, y: DRIFT_Y, duration: 1 }, 0);

// Crossfade Plate I -> Plate II around 0.25..0.42, and Plate II -> Plate III around 0.62..0.80.
timeline
  .to(plates[1], { opacity: 1, duration: 0.18 }, 0.24)
  .to(plates[0], { opacity: 0, duration: 0.18 }, 0.24)
  .to(plates[2], { opacity: 1, duration: 0.18 }, 0.64)
  .to(plates[1], { opacity: 0, duration: 0.18 }, 0.64);

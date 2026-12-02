/**
 * Slice slide: every headline line exists twice inside its own clip window — a top half and a
 * bottom half cut at the midline. A scrubbed timeline slides the halves in opposite
 * directions, so each line tears apart along the cut as the page scrolls, one line after
 * another, while the artwork behind the hero emerges from under its tint.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the tear lags behind the scroll
const SLIDE_TOP = -34; // xPercent the top half travels
const SLIDE_BOTTOM = 26; // xPercent the bottom half travels
const TRACK_VH = 420; // scroll track height, in viewport heights
const WINDOWS = [
  // [start, span] on the 0-1 timeline for each slice, line by line
  [0.05, 0.24],
  [0.31, 0.24],
  [0.57, 0.24],
];
const OVERLAY_END = 0.14; // tint opacity once every line is torn
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const slices = [...document.querySelectorAll('[data-slice]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const overlay = document.querySelector('[data-overlay]');
const plate = document.querySelector('[data-plate]');
const note = document.querySelector('[data-note]');

track.style.height = TRACK_VH + 'vh';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(overlay, { opacity: 0.4 });
} else {
  // One timeline drives the tears, the tint, the plate and the note, so scroll progress maps
  // to the same moment for all of them. Total duration is 1 by construction.
  const timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'power1.inOut' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });

  slices.forEach((slice, index) => {
    const [start, span] = WINDOWS[index] || [0.05 + index * 0.26, 0.24];
    timeline
      .to(slice.querySelector('.half-top'), { xPercent: SLIDE_TOP }, start)
      .to(slice.querySelector('.half-bot'), { xPercent: SLIDE_BOTTOM }, start)
      .to(slice.querySelector('[data-cut]'), { opacity: 0.9, duration: span * 0.35 }, start);
  });

  timeline
    .to(overlay, { opacity: OVERLAY_END, duration: 0.8, ease: 'none' }, 0)
    .fromTo(plate, { scale: 1.1 }, { scale: 1, duration: 0.82, ease: 'none' }, 0)
    .fromTo(note, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.84);
}

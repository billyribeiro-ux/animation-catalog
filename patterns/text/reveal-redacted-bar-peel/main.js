/**
 * Redacted bar peel. The dossier opens fully censored: every sensitive phrase
 * sits under an opaque black bar. Pressing declassify peels the bars away
 * horizontally, one after another in document order — each collapses to its
 * right edge with a slight skew, so it lifts off like tape — and a DECLASSIFIED
 * stamp thumps onto the sheet as the last bars clear. Pressing again re-classifies.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_DURATION = 0.72; // seconds one bar takes to peel away
const BAR_STAGGER = 0.09; // seconds between successive bars in document order
const STAMP_AT = 1.55; // timeline position where the declassified stamp lands
const BAR_EASE = 'power3.inOut'; // peel curve; in-out reads as tape lifting
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-declassify]');
const stamp = document.querySelector('[data-stamp]');
const bars = gsap.utils.toArray('.redact .bar');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const timeline = gsap.timeline({ paused: true });
bars.forEach((bar, index) => {
  timeline.to(
    bar,
    { scaleX: 0, skewX: -10, y: -2, duration: BAR_DURATION, ease: BAR_EASE },
    index * BAR_STAGGER
  );
});
timeline.fromTo(
  stamp,
  { autoAlpha: 0, scale: 1.6, rotation: 0 },
  { autoAlpha: 1, scale: 1, rotation: -8, duration: 0.5, ease: 'power4.out' },
  STAMP_AT
);

let open = false;
button.addEventListener('click', () => {
  if (timeline.isActive()) return;
  open = !open;
  button.textContent = open ? 'Re-classify' : 'Declassify';
  if (reduced) {
    timeline.progress(open ? 1 : 0);
    return;
  }
  if (open) {
    timeline.play(0);
  } else {
    timeline.reverse();
  }
});

/**
 * Hover caption slide, bottom edge. Each card keeps its caption panel just below the frame,
 * hidden by an overflow window. Hovering slides the panel up with a long out-ease, staggers
 * its lines in behind it, darkens the image with a scrim and lets the image breathe forward
 * with a slow zoom; leaving runs the reverse, quicker.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_IN = 1.3; // seconds the caption panel takes to rise
const CHILD_DUR = 0.9; // seconds one caption line takes to arrive
const CHILD_STAGGER = 0.12; // seconds between caption lines
const ZOOM = 2.4; // seconds the image zoom keeps breathing after the caption lands
const ZOOM_TO = 1.06; // the image's hover scale
const LEAVE = 0.55; // seconds the retreat takes
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-card]').forEach((card) => {
  const inner = card.querySelector('[data-inner]');
  const lines = card.querySelectorAll('[data-line]');
  const scrim = card.querySelector('[data-scrim]');
  const media = card.querySelector('[data-media]');

  // Starting states are set up front; the timelines only carry the motion.
  gsap.set(inner, { yPercent: 106 });
  gsap.set(lines, { yPercent: 70, autoAlpha: 0 });
  gsap.set(scrim, { autoAlpha: 0 });

  const enter = () => {
    gsap.killTweensOf([inner, lines, scrim, media]);
    gsap
      .timeline()
      .to(inner, { yPercent: 0, duration: PANEL_IN, ease: 'power4.out' }, 0)
      .to(lines, { yPercent: 0, autoAlpha: 1, duration: CHILD_DUR, ease: 'power3.out', stagger: CHILD_STAGGER }, 0.1)
      .to(scrim, { autoAlpha: 1, duration: 1.2, ease: 'power1.out' }, 0)
      .to(media, { scale: ZOOM_TO, duration: ZOOM, ease: 'power2.out' }, 0);
  };

  const leave = () => {
    gsap.killTweensOf([inner, lines, scrim, media]);
    gsap
      .timeline()
      .to(inner, { yPercent: 106, duration: LEAVE, ease: 'power3.in' }, 0)
      .to(lines, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, 0)
      .to(scrim, { autoAlpha: 0, duration: 0.5, ease: 'power1.in' }, 0)
      .to(media, { scale: 1, duration: 0.7, ease: 'power2.out' }, 0);
  };

  card.addEventListener('mouseenter', enter);
  card.addEventListener('mouseleave', leave);
});

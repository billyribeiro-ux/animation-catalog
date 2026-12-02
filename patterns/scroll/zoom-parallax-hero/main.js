/**
 * Zoom parallax hero. The hero is position: sticky inside a wrapper one zoom-range taller than
 * itself, so it holds still for exactly that much scroll while the page moves. Over the same
 * stretch one scrubbed timeline zooms the picture out from a tight crop to the full frame and
 * drifts the headline upward. The content sheet below starts lifted far below the fold and sheds
 * that offset over the stretch, so it crosses the hero at almost twice the scroll speed and
 * lands exactly as the hero stops holding.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_FROM = 1.75; // scale of the picture at rest; it zooms out to 1
const ZOOM_EASE = 'power2.out'; // most of the zoom lands early, while the sheet is still low
const LIFT = 80; // vh the sheet starts below its layout position, shed across the zoom
const COPY_DRIFT = 12; // vh the headline rises while the hero is held
const FADE = 0.25; // share of the stretch in which the headline fades out
const SCRUB = 0.6; // seconds everything lags behind the scroll
// ---------------------------------------------------------------------------------------------

const vh = () => window.innerHeight / 100;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  // start 'top top' to end 'bottom bottom' of the wrapper is exactly its extra height: --zoom-range.
  // duration 1 on the defaults matters: without it a tween would last GSAP's 0.5s and finish at
  // half the scroll range while the fades, placed later, would still be waiting.
  const timeline = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: { trigger: '[data-range]', start: 'top top', end: 'bottom bottom', scrub: SCRUB, invalidateOnRefresh: true },
  });
  timeline
    .fromTo('[data-media]', { scale: ZOOM_FROM }, { scale: 1, ease: ZOOM_EASE }, 0)
    .to('[data-copy]', { y: () => -COPY_DRIFT * vh() }, 0)
    .to('[data-copy]', { autoAlpha: 0, duration: FADE }, 1 - FADE)
    .to('[data-foot]', { autoAlpha: 0, duration: 0.3 }, 0.25)
    .fromTo('[data-sheet]', { y: () => LIFT * vh() }, { y: 0 }, 0);
}

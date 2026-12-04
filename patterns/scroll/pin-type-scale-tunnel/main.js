/**
 * Pinned type tunnel. A giant display word accelerates past the camera — scaling far beyond
 * the viewport, blurring and fading as it passes — while a second outlined word approaches
 * from depth and the real next section resolves behind both, so the pin hands off into the
 * page's next section without a cut. A dot grid scales with the move to sell the zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 14; // final scale of the hero word as it passes the camera
const SCRUB = 0.9; // seconds the tunnel lags behind the scroll
// ---------------------------------------------------------------------------------------------

const w1 = document.querySelector('[data-w1]');
const w2 = document.querySelector('[data-w2]');
const content = document.querySelector('[data-content]');
const deep = document.querySelector('[data-deep]');

// Starting states live outside the scrubbed timeline: w2 and the section wait in depth.
gsap.set(w2, { autoAlpha: 0, scale: 0.5 });
gsap.set(content, { autoAlpha: 0, scale: 0.6 });

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

// The hero word accelerates past the camera and dissolves just before it would clip.
tl.to(w1, { scale: ZOOM, duration: 0.8, ease: 'power2.in' }, 0);
tl.to(w1, { filter: 'blur(6px)', duration: 0.3, ease: 'power1.in' }, 0.5);
tl.to(w1, { autoAlpha: 0, duration: 0.16, ease: 'power1.in' }, 0.58);

// The dot grid scales with the move; the hint yields immediately.
tl.to(deep, { scale: 1.6, duration: 1, ease: 'power2.in' }, 0);
tl.to('[data-hint]', { autoAlpha: 0, duration: 0.06, ease: 'none' }, 0.04);

// A second word approaches from depth, then also passes.
tl.fromTo(
  w2,
  { scale: 0.5, autoAlpha: 0 },
  { scale: 1.7, autoAlpha: 1, duration: 0.34, ease: 'power2.out', immediateRender: false },
  0.16,
);
tl.to(w2, { scale: 5.5, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, 0.52);

// The next section resolves from depth and holds as the pin releases.
tl.to(content, { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'power3.out' }, 0.46);

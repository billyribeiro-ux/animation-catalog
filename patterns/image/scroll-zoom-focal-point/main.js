/**
 * Focal-point zoom. The scroll scrubs a single camera value: the photograph scales up while
 * its framing drifts from the full view to the marked focal detail, which arrives centred
 * and fully scaled. Because translate and scale are solved from the same interpolated
 * camera, the push-in reads as one move rather than a pan bolted to a zoom. A surveyor's
 * ring marks the focal point and dissolves as the push-in commits.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the zoom lags behind the scroll
const ZOOM_END = 2.7; // final scale of the push-in
const FOCAL = { x: 0.66, y: 0.34 }; // focal point, as fractions of the frame's width and height
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const img = document.querySelector('[data-img]');
const ring = document.querySelector('[data-ring]');
const readout = document.querySelector('[data-zoom]');
const zoomFill = document.querySelector('[data-zoomfill]');

const apply = (u) => {
  const z = 1 + (ZOOM_END - 1) * u;
  const cx = 0.5 + (FOCAL.x - 0.5) * u;
  const cy = 0.5 + (FOCAL.y - 0.5) * u;
  gsap.set(img, {
    scale: z,
    xPercent: z * (0.5 - cx) * 100,
    yPercent: z * (0.5 - cy) * 100,
  });
  readout.textContent = `×${z.toFixed(2)}`;
  gsap.set(zoomFill, { scaleX: u });
};

apply(0);

const camera = { u: 0 };
gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
})
  .to(camera, { u: 1, ease: 'power1.inOut', onUpdate: () => apply(camera.u) }, 0)
  .to(ring, { autoAlpha: 0, scale: 0.7, duration: 0.18, ease: 'power2.out' }, 0.06);

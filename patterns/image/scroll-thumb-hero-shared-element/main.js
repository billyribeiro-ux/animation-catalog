/**
 * Thumbnail expands into its hero on scroll — the scroll-driven cousin of a shared-element
 * transition.
 *
 * One full-viewport layer is clipped down to a small rounded thumbnail. The scrubbed timeline
 * animates the clip-path inset to zero while the image counter-zooms, so the crop feels like a
 * card growing rather than a mask opening. The headline exits as the plate claims the page and
 * a caption arrives on a scrim once the expansion is done.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the morph lags behind the scroll
const THUMB = { x: 35, y: 30, radius: 20 }; // thumbnail inset % and corner radius px
const RANGE_VH = 460; // height of the scroll track in vh
// -----------------------------------------------------------------------------------------------

document.querySelector('[data-range]').style.height = `${RANGE_VH}vh`;

const frame = document.querySelector('[data-frame]');
const img = frame.querySelector('img');
const top = document.querySelector('[data-top]');
const under = document.querySelector('[data-under]');
const scrim = document.querySelector('[data-scrim]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-readout]');
const progress = { v: THUMB.x - 6 };

gsap.set(frame, { clipPath: `inset(${THUMB.y}% ${THUMB.x}% ${THUMB.y}% ${THUMB.x}% round ${THUMB.radius}px)` });
gsap.set(img, { scale: 1.42, transformOrigin: '50% 54%' });
gsap.set(scrim, { opacity: 0 });
gsap.set(caption, { autoAlpha: 0, y: 36 });

const tl = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: { trigger: '[data-range]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(frame, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.74 }, 0.04)
  .to(img, { scale: 1.1, duration: 0.74 }, 0.04)
  .to(img, { scale: 1, duration: 0.2, ease: 'power1.out' }, 0.78)
  .to(progress, {
    v: 100,
    duration: 0.74,
    ease: 'none',
    onUpdate: () => {
      readout.textContent = `${String(Math.round(progress.v)).padStart(3, '0')}%`;
    },
  }, 0.04)
  .to(top, { autoAlpha: 0, y: -40, duration: 0.18 }, 0.05)
  .to(under, { autoAlpha: 0, duration: 0.12 }, 0.03)
  .to(scrim, { opacity: 1, duration: 0.25 }, 0.55)
  .fromTo(caption, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 0.16, immediateRender: false }, 0.78);

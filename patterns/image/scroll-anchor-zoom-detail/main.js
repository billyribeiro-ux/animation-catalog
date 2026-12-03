/**
 * Scroll-anchored zoom into a gallery detail crop.
 *
 * A wall of three framed prints scales up about an anchor point — a chosen spot on the middle
 * print, marked by a reticle. Because the transform origin sits on the anchor and the wall is
 * translated by the same offset, the anchor travels to the viewport centre and stays locked
 * there: scrolling zooms the gallery into one detail crop. The reticle rides the same eased
 * motion and releases once the crop fills the screen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 3.4; // end scale of the wall
const ANCHOR_X = 0.62; // anchor point on the target print, as a fraction of its width
const ANCHOR_Y = 0.38; // anchor point on the target print, as a fraction of its height
const SCRUB = 0.9; // seconds the zoom lags behind the scroll
const RANGE_VH = 480; // height of the scroll track in vh
// -----------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const target = document.querySelector('[data-target]');
const reticle = document.querySelector('[data-reticle]');
const zoomValue = document.querySelector('[data-zoom]');
const copy = document.querySelector('[data-copy]');
const detail = document.querySelector('[data-detail]');
const zoom = { v: 1 };
let tl = null;

function build() {
  if (tl) tl.kill();
  gsap.set(wall, { clearProps: 'x,y,scale,transformOrigin' });
  gsap.set(reticle, { clearProps: 'x,y' });
  gsap.set(reticle, { autoAlpha: 1, xPercent: -50, yPercent: -50 });
  gsap.set(copy, { autoAlpha: 1, y: 0 });
  gsap.set(detail, { autoAlpha: 0, y: 30 });
  zoomValue.textContent = '×1.00';
  zoom.v = 1;

  const rect = target.getBoundingClientRect();
  const wallRect = wall.getBoundingClientRect();
  const ax = rect.left + rect.width * ANCHOR_X;
  const ay = rect.top + rect.height * ANCHOR_Y;
  const dx = window.innerWidth / 2 - ax;
  const dy = window.innerHeight / 2 - ay;
  gsap.set(wall, { transformOrigin: `${ax - wallRect.left}px ${ay - wallRect.top}px` });
  gsap.set(reticle, { x: ax, y: ay });

  tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '[data-range]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  tl.to(wall, { scale: ZOOM, x: dx, y: dy, duration: 0.82 }, 0.05)
    .to(reticle, { x: ax + dx, y: ay + dy, duration: 0.82 }, 0.05)
    .to(zoom, {
      v: ZOOM,
      duration: 0.87,
      onUpdate: () => {
        zoomValue.textContent = `×${zoom.v.toFixed(2)}`;
      },
    }, 0.05)
    .to(copy, { autoAlpha: 0, y: -28, duration: 0.14, ease: 'power2.in' }, 0.08)
    .fromTo(detail, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out', immediateRender: false }, 0.66)
    .to(reticle, { autoAlpha: 0, duration: 0.06 }, 0.82);
}

document.querySelector('[data-range]').style.height = `${RANGE_VH}vh`;
build();
window.addEventListener('resize', build);

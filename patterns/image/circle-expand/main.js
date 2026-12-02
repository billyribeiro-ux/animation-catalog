/**
 * Circle expand. The hero picture fills a fixed, full-viewport layer that is clipped to a
 * small circle. Scroll scrubs the circle's radius until it swallows the viewport. The picture
 * scales down at the same time, so the opening reads as a reveal rather than a zoom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the iris lags behind the scroll
const ORIGIN = [64, 50]; // centre of the circle, in percent of the viewport width and height
const PEEPHOLE = 0.27; // starting radius, as a share of the viewport height
const FROM_SCALE = 1.28; // zoom the picture settles from while the circle opens
const RIM_GAP = 14; // pixels between the circle's edge and the thin ring drawn around it
const OPEN = 0.82; // share of the scroll track spent opening; the rest holds the full frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const picture = stage.querySelector('img');
const rim = document.querySelector('.rim');
const readout = document.querySelector('[data-readout]');

const startRadius = () => PEEPHOLE * window.innerHeight;
// Radius that reaches the farthest viewport corner from the circle's centre: fully open.
const endRadius = () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const x = (ORIGIN[0] / 100) * w;
  const y = (ORIGIN[1] / 100) * h;
  return Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) + 2;
};

const iris = { r: startRadius() };
const render = () => {
  stage.style.clipPath = `circle(${iris.r}px at ${ORIGIN[0]}% ${ORIGIN[1]}%)`;
  rim.style.width = rim.style.height = `${(iris.r + RIM_GAP) * 2}px`;
};
render();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  iris.r = endRadius();
  render();
  gsap.set(['.intro', rim], { autoAlpha: 0 });
  gsap.set('.outro', { autoAlpha: 1 });
  readout.textContent = '100';
} else {
  gsap
    .timeline({
      scrollTrigger: {
        trigger: '[data-track]',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
        invalidateOnRefresh: true,
        onUpdate(self) {
          readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        },
      },
    })
    .fromTo(iris, { r: startRadius }, { r: endRadius, duration: OPEN, ease: 'power2.inOut', onUpdate: render }, 0)
    .fromTo(picture, { scale: FROM_SCALE }, { scale: 1, duration: OPEN, ease: 'power2.out' }, 0)
    .to('.intro', { autoAlpha: 0, y: -40, duration: 0.2, ease: 'power1.in' }, 0.02)
    .to(rim, { autoAlpha: 0, duration: 0.1 }, 0.7)
    .fromTo('.outro', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.84);
}

/**
 * Layered frame recede. Five identical rectangular frames sit nested at the centre of a
 * pinned stage. One scrubbed value drives an exponential zoom, so every frame scales by
 * the same factor each frame: the outer portals grow past the viewport edges while new
 * ones emerge from the centre, which reads as one continuous camera dolly with no pops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the zoom lags behind the scroll
const REST_SCALE = [0.22, 0.42, 0.68, 1.02, 1.5]; // nested sizes at scroll 0, innermost first
const ZOOM = 3.4; // total zoom factor applied across the full scroll range
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const frames = [...document.querySelectorAll('[data-frame]')];
const zoomReadout = document.querySelector('[data-zoom]');
const fill = document.querySelector('[data-fill]');

const apply = () => {
  const factor = Math.pow(ZOOM, move.p);
  frames.forEach((frame, i) => {
    gsap.set(frame, { scale: REST_SCALE[i] * factor, svgOrigin: '640 360' });
  });
};

gsap.set(frames, { svgOrigin: '640 360' });

const move = { p: 0 };
const timeline = gsap.timeline({
  onUpdate: apply,
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      zoomReadout.textContent = `${Math.pow(ZOOM, self.progress).toFixed(2)}×`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { p: 1, ease: 'none', duration: 1 }, 0);

apply();

/**
 * Scroll-scrubbed calligraphy. Every stroke is one SVG path whose stroke-dasharray equals its
 * own length; scroll progress feeds stroke-dashoffset, so the pen writes the word stroke by
 * stroke and the flourish last. A small accent dot rides the tip of whichever stroke is wet.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the ink lags behind the scroll
const PEN_SIZE = 6.5; // radius of the pen dot, in viewBox units
// ---------------------------------------------------------------------------------------------

const strokes = gsap.utils.toArray('.ink path');
const pen = document.querySelector('[data-pen]');
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const lengths = strokes.map((stroke) => stroke.getTotalLength());
const total = lengths.reduce((sum, length) => sum + length, 0);

// The hidden start state is set before the scrubbed timeline exists, so the first frame at
// scroll 0 always shows blank paper rather than a half-written word. A round cap is printed
// at every dash end that lies on the path, so the dash and the gap are both longer than the
// path by more than a cap radius, and the resting offset keeps every dash end off the path.
const CAP = 6; // units kept clear of both ends of a path at rest (cap radius is half the stroke)
strokes.forEach((stroke, index) => {
  const length = lengths[index];
  gsap.set(stroke, {
    strokeDasharray: `${length + 2 * CAP} ${length + 3 * CAP}`,
    strokeDashoffset: length + 3 * CAP,
  });
});

const start = strokes[0].getPointAtLength(0);
gsap.set(pen, { attr: { cx: start.x, cy: start.y, r: PEN_SIZE } });

// Map overall progress (0-1) onto the cumulative stroke lengths: find the wet stroke and put
// the pen at the matching point along it.
function placePen(progress) {
  const target = Math.min(total, Math.max(0, progress * total));
  let seen = 0;
  for (let index = 0; index < strokes.length; index++) {
    const length = lengths[index];
    if (target <= seen + length || index === strokes.length - 1) {
      const point = strokes[index].getPointAtLength(Math.min(length, Math.max(0, target - seen)));
      pen.setAttribute('cx', point.x.toFixed(2));
      pen.setAttribute('cy', point.y.toFixed(2));
      break;
    }
    seen += length;
  }
  pen.style.opacity = progress >= 0.999 ? '0' : '1';
}

// One timeline spans the whole track, so scroll progress maps onto the drawing's full length.
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillBar, { scaleX: self.progress });
      placePen(self.progress);
    },
  },
});

let seen = 0;
strokes.forEach((stroke, index) => {
  const share = lengths[index] / total;
  // the offset ends at 2 * CAP: the dash then starts just before the path and its far end,
  // the one cap that is drawn, sits exactly on the stroke's last point
  timeline.to(stroke, { strokeDashoffset: 2 * CAP, duration: share }, seen);
  seen += share;
});

placePen(0);

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
});

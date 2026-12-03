/**
 * Pinned map that zooms into a region, then releases into the next section.
 *
 * The whole map lives in one SVG group; the scrubbed timeline scales that group with
 * svgOrigin pinned to the reserve's coordinates, so the zoom lands exactly on the region.
 * Once close, a dashed ring draws around the boundary, the region name surfaces, and three
 * trailhead pins pop. The pin ends at the track's bottom and the guide section scrolls over.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the map lags behind the scroll
const ZOOM_ORIGIN = '790 330'; // user-space coordinates the zoom converges on
const ZOOM_STEPS = [[0, 0.32, 1.8], [0.34, 0.32, 2.95]]; // [start, duration, scale]
const RING_AT = 0.38; // timeline position the boundary ring starts drawing
const LABEL_AT = 0.44; // timeline position the region name surfaces
const PINS_AT = 0.56; // timeline position the first trailhead pops
const PIN_STAGGER = 0.06;
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.zoom-track');
const world = document.querySelector('[data-world]');
const ring = document.querySelector('[data-ring]');
const ringSoft = document.querySelector('[data-ring-soft]');
const regionLabel = document.querySelector('[data-region-label]');
const pins = gsap.utils.toArray('[data-trail-pin]');
const scaleReadout = document.querySelector('[data-scale]');

// Forest texture: small fir marks scattered over the reserve.
const forest = document.querySelector('[data-forest]');
const svgNS = 'http://www.w3.org/2000/svg';
let seed = 11;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 46; i++) {
  const x = 600 + random() * 420;
  const y = 210 + random() * 320;
  const s = 5 + random() * 5;
  const fir = document.createElementNS(svgNS, 'path');
  fir.setAttribute('d', `M${x.toFixed(1)},${y.toFixed(1)} l${(-s).toFixed(1)},${(s * 1.4).toFixed(1)} l${(s * 2).toFixed(1)},0 Z`);
  forest.appendChild(fir);
}

gsap.set(ring, { autoAlpha: 0 });
gsap.set(ringSoft, { autoAlpha: 0 });
gsap.set(regionLabel, { autoAlpha: 0 });
gsap.set(pins, { autoAlpha: 0 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      const scale = Number(gsap.getProperty(world, 'scale'));
      scaleReadout.textContent = `${scale.toFixed(1)}×`;
    },
  },
});

// Two zoom beats so the push-in reads as a move, not a slide.
ZOOM_STEPS.forEach(([at, duration, scale]) => {
  timeline.to(world, { scale, svgOrigin: ZOOM_ORIGIN, duration, ease: 'power1.inOut' }, at);
});

timeline
  .fromTo(ring, { autoAlpha: 0, drawSVG: '0%' }, { autoAlpha: 1, drawSVG: '100%', duration: 0.14, ease: 'power2.out' }, RING_AT)
  .to(ringSoft, { autoAlpha: 1, duration: 0.1 }, RING_AT + 0.08)
  .to(regionLabel, { autoAlpha: 1, duration: 0.1 }, LABEL_AT);

pins.forEach((pin, i) => {
  const [x, y] = (pin.getAttribute('transform').match(/translate\(([\d.]+)[,\s]+([\d.]+)\)/) || []).slice(1).map(Number);
  timeline.fromTo(pin, { autoAlpha: 0, scale: 0, svgOrigin: `${x} ${y}` }, {
    autoAlpha: 1, scale: 1, svgOrigin: `${x} ${y}`, duration: 0.09, ease: 'back.out(2.2)',
  }, PINS_AT + i * PIN_STAGGER);
});

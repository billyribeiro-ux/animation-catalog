/**
 * Pinned gallery with SVG mask wipes. Four plates are stacked in a full-viewport stage that
 * stays pinned while a single timeline is scrubbed. Every plate above the first is cut out by
 * an SVG mask, so the next plate arrives through a growing circle, a slanted band or a pair
 * of panels opening from the centre.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds each wipe lags behind the scroll
const PIN = '+=320%'; // scroll distance the stage stays pinned
const WIPE = 0.26; // share of the timeline one wipe takes; the rest is time spent on a plate
const EASE = 'power2.inOut';
const IRIS_END = 1.02; // final circle radius as a share of the centre-to-corner distance; 1 covers every corner
const SLANT = 20; // how far the diagonal band's edges lean across the stage's height, % of width
// ---------------------------------------------------------------------------------------------

const gallery = document.querySelector('[data-gallery]');
const captions = gsap.utils.toArray('.caption');
const entries = gsap.utils.toArray('.index-list li');
const current = document.querySelector('[data-current]');
const iris = document.querySelector('[data-wipe="iris"]');
const diagonal = document.querySelector('[data-wipe="diagonal"]');

// Wipes are spaced evenly, each followed by a dwell on the plate it revealed.
const starts = captions.slice(1).map((_, index) => (index * (1 - WIPE)) / (captions.length - 2));

// A mask's shapes are drawn in the stage's own pixels (SVG user units), measured here so the
// iris is a true circle at any aspect ratio. `band` places the diagonal band by `x`, where its
// leading edge meets the top of the stage as a share of the width: 1 + slant is fully off to
// the right, 0 covers all of the stage.
let width = 1;
let height = 1;
let reach = 1; // centre to the farthest corner
const measure = () => {
  width = gallery.offsetWidth;
  height = gallery.offsetHeight;
  reach = Math.hypot(width, height) / 2;
  iris.setAttribute('cx', String(width / 2));
  iris.setAttribute('cy', String(height / 2));
};
const band = (x) => {
  const lead = x * width;
  const lean = (SLANT / 100) * width;
  return `${lead} ${-0.1 * height} ${lead + width + lean} ${-0.1 * height} ${lead + width} ${1.1 * height} ${lead - lean} ${1.1 * height}`;
};
const progress = { iris: 0, band: 1 + SLANT / 100 };
const paint = () => {
  iris.setAttribute('r', String(progress.iris * reach));
  diagonal.setAttribute('points', band(progress.band));
};

const showPlate = (index) => {
  current.textContent = String(index + 1).padStart(2, '0');
  entries.forEach((entry, at) => entry.classList.toggle('is-active', at === index));
};

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  measure();
  progress.iris = IRIS_END;
  progress.band = 0;
  paint();
  gsap.set(captions, { autoAlpha: 0 });
  gsap.set(captions[captions.length - 1], { autoAlpha: 1 });
  showPlate(captions.length - 1);
  gallery.classList.add('is-ready');
} else {
  measure();
  const timeline = gsap.timeline({
    defaults: { ease: EASE },
    scrollTrigger: {
      trigger: gallery,
      start: 'top top',
      end: PIN,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      // A plate counts as current once a wipe has covered more than half the stage.
      onUpdate: (self) => showPlate(starts.filter((start) => self.progress >= start + WIPE / 2).length),
    },
  });

  timeline
    .fromTo(progress, { iris: 0 }, { iris: IRIS_END, duration: WIPE, onUpdate: paint }, starts[0])
    .fromTo(progress, { band: 1 + SLANT / 100 }, { band: 0, duration: WIPE, onUpdate: paint }, starts[1])
    .fromTo('[data-wipe="left"]', { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: WIPE }, starts[2])
    .fromTo('[data-wipe="right"]', { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: WIPE }, starts[2]);

  // The old caption leaves as a wipe gets going; the next one arrives while the wipe is still
  // running, so the title has settled by the time the new plate fills the stage.
  captions.forEach((caption, index) => {
    if (index > 0) {
      timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: WIPE * 0.3, ease: 'power2.out' }, starts[index - 1] + WIPE * 0.35);
    }
    if (index < captions.length - 1) {
      timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: WIPE * 0.25, ease: 'power2.in' }, starts[index] + WIPE * 0.1);
    }
  });

  paint();
  ScrollTrigger.addEventListener('refreshInit', measure);
  ScrollTrigger.addEventListener('refresh', paint);
  gallery.classList.add('is-ready');
}

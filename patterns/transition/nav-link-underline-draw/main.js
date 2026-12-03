/**
 * Directional nav link underline draw in and out.
 *
 * Entering or activating a link sets transform-origin on the left edge and scales the
 * underline from 0 to 1. Leaving or deactivating flips transform-origin to the right edge
 * before scaling back to 0, so the rule sweeps smoothly across in one continuous direction.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_OUT_DURATION = 1.35; // seconds for the outgoing active underline to retract right
const DRAW_IN_DURATION = 1.55; // seconds for the incoming underline to draw from left
const INCOMING_DELAY = 0.25; // seconds before the newly selected underline starts drawing
const HOVER_DURATION = 0.55; // seconds for interactive hover draw-in / draw-out
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const links = [...document.querySelectorAll('[data-nav]')];
const slides = [...document.querySelectorAll('[data-slide]')];
const copyPanel = document.querySelector('[data-copy-panel]');
const kicker = document.querySelector('[data-kicker]');
const title = document.querySelector('[data-title]');
const body = document.querySelector('[data-body]');
const specA = document.querySelector('[data-spec-a]');
const specB = document.querySelector('[data-spec-b]');

const VIEWS = [
  {
    kicker: '01 · Built Works',
    title: 'Timber pavilions tuned to alpine daylight.',
    body: 'Fourteen cultural buildings completed across Graubünden and Lombardy, pairing structural larch frames with cast terrazzo courtyards.',
    specA: '24 Commissions',
    specB: 'Civic & Cultural',
  },
  {
    kicker: '02 · Printed Volumes',
    title: 'Measured drawings bound at architectural scale.',
    body: 'Six cloth-bound monographs documenting structural joints, acoustic ceilings, and full-scale stone prototypes photographed in natural light.',
    specA: '6 Volumes',
    specB: 'Offset & Foil',
  },
  {
    kicker: '03 · Spatial Installations',
    title: 'Temporary rooms shaped by shadow and breeze.',
    body: 'Pavilion installations staged in Venice, Basel, and Tokyo exploring tensile timber vaults and raw mineral pigments.',
    specA: '11 Biennials',
    specB: '2019 — 2026',
  },
  {
    kicker: '04 · Studio Ethos',
    title: 'Slow detailing from quarry floor to roof ridge.',
    body: 'An independent partnership of twenty-two architects, timber engineers, and modelmakers sharing one workshop.',
    specA: '22 Partners',
    specB: 'Zurich & Milan',
  },
];

let activeIndex = 0;
let transitionTl = null;
const hoverTweens = new Map();

function lineOf(index) {
  return links[index].querySelector('[data-line]');
}

function setActiveView(nextIndex) {
  if (nextIndex === activeIndex) return;
  const prevIndex = activeIndex;
  activeIndex = nextIndex;

  if (transitionTl) transitionTl.kill();
  links.forEach((link, idx) => link.classList.toggle('is-active', idx === activeIndex));

  const prevLine = lineOf(prevIndex);
  const nextLine = lineOf(activeIndex);
  const prevSlide = slides[prevIndex];
  const nextSlide = slides[activeIndex];
  const view = VIEWS[activeIndex];

  hoverTweens.forEach((tw) => tw.kill());
  hoverTweens.clear();

  gsap.set(prevLine, { transformOrigin: '100% 50%' });
  gsap.set(nextLine, { transformOrigin: '0% 50%', scaleX: 0 });
  gsap.set(nextSlide, { opacity: 0, scale: 1.05, zIndex: 1 });
  gsap.set(prevSlide, { zIndex: 0 });

  transitionTl = gsap.timeline();
  transitionTl
    .to(prevLine, { scaleX: 0, duration: DRAW_OUT_DURATION, ease: EASE }, 0)
    .to(nextLine, { scaleX: 1, duration: DRAW_IN_DURATION, ease: EASE }, INCOMING_DELAY)
    .to(copyPanel, { autoAlpha: 0.15, y: 12, duration: 0.42, ease: 'power2.in' }, 0.06)
    .add(() => {
      kicker.textContent = view.kicker;
      title.textContent = view.title;
      body.textContent = view.body;
      specA.textContent = view.specA;
      specB.textContent = view.specB;
    }, 0.5)
    .to(copyPanel, { autoAlpha: 1, y: 0, duration: 0.85, ease: 'power2.out' }, 0.52)
    .to(nextSlide, { opacity: 1, scale: 1, duration: 1.35, ease: 'power2.inOut' }, 0.25)
    .to(prevSlide, { opacity: 0, duration: 1.0, ease: 'power2.inOut' }, 0.45)
    .add(() => {
      prevSlide.classList.remove('is-visible');
      nextSlide.classList.add('is-visible');
    }, 1.55);
}

links.forEach((link, index) => {
  const line = lineOf(index);
  link.addEventListener('click', () => setActiveView(index));

  link.addEventListener('pointerenter', () => {
    if (index === activeIndex) return;
    hoverTweens.get(index)?.kill();
    gsap.set(line, { transformOrigin: '0% 50%' });
    hoverTweens.set(index, gsap.to(line, { scaleX: 1, duration: HOVER_DURATION, ease: EASE }));
  });

  link.addEventListener('pointerleave', () => {
    if (index === activeIndex) return;
    hoverTweens.get(index)?.kill();
    gsap.set(line, { transformOrigin: '100% 50%' });
    hoverTweens.set(index, gsap.to(line, { scaleX: 0, duration: HOVER_DURATION, ease: EASE }));
  });
});

gsap.set(lineOf(activeIndex), { transformOrigin: '0% 50%', scaleX: 1 });

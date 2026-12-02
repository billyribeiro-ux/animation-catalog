/**
 * Circle reveal: the next view is clipped to a circle that grows from the point that was
 * clicked until it covers the viewport. A thin ring rides the expanding edge, the picture inside
 * settles from a slight zoom, and the view behind recedes and dims as it is covered.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL_DURATION = 1.25; // seconds for the circle to cover the viewport
const REVEAL_EASE = 'power3.inOut'; // growth curve of the circle
const RING_FADE = 0.25; // share of the reveal in which the edge ring dissolves
const IMAGE_SCALE = 1.14; // size the incoming picture starts at inside the circle
const RECEDE_SCALE = 0.94; // size the covered view shrinks to
const RECEDE_DIM = 0.35; // how far the covered view darkens
const EXIT_TEXT = 0.35; // seconds in which the covered view's text leaves
const ENTER_TEXT = 0.82; // seconds after the click that the incoming text starts rising
const TEXT_DURATION = 0.85; // seconds for one incoming title line to arrive
const STAGGER = 0.09; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ring = document.querySelector('.ring');
const ringCircle = ring.querySelector('circle');

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  dim: view.querySelector('.dim'),
  image: view.querySelector('.media img'),
  split: null,
  rest: [...view.querySelectorAll('.kicker, .text, .trigger')],
}));

let current = 0;
let busy = false;

const setCurrent = (index) => {
  current = index;
  parts.forEach((part, i) => {
    part.view.toggleAttribute('inert', i !== index);
    part.view.setAttribute('aria-hidden', String(i !== index));
  });
};

const hideText = (part) => {
  gsap.set(part.split.lines, { yPercent: 115 });
  gsap.set(part.rest, { autoAlpha: 0, y: 22 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

const exitText = (part, timeline) => {
  timeline
    .to(part.rest, { autoAlpha: 0, y: -16, duration: EXIT_TEXT, ease: 'power2.in' }, 0)
    .to(part.split.lines, { yPercent: -115, duration: EXIT_TEXT, ease: 'power2.in', stagger: 0.03 }, 0);
};

const reveal = (to, event) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(out.inner, { scale: 1 });
    gsap.set(out.dim, { opacity: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0, clipPath: 'none' });
    gsap.set(inn.image, { scale: 1 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    busy = false;
    return;
  }

  // The circle starts where the control was clicked and must reach the farthest corner.
  const width = window.innerWidth;
  const height = window.innerHeight;
  const origin = { x: event?.clientX || width / 2, y: event?.clientY || height / 2 };
  const reach = Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y));
  const circle = { r: 0 };

  const paint = () => {
    inn.view.style.clipPath = `circle(${circle.r}px at ${origin.x}px ${origin.y}px)`;
    ringCircle.setAttribute('cx', origin.x);
    ringCircle.setAttribute('cy', origin.y);
    ringCircle.setAttribute('r', Math.max(0, circle.r - 1.5));
  };

  gsap.set(inn.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(inn.image, { scale: IMAGE_SCALE });
  gsap.set(inn.dim, { opacity: 0 });
  gsap.set(out.view, { zIndex: 1 });
  gsap.set(out.inner, { scale: 1 });
  gsap.set(ring, { autoAlpha: 1 });
  hideText(inn);
  paint();

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      gsap.set(inn.view, { clipPath: 'none', zIndex: 0 });
      gsap.set(ring, { autoAlpha: 0 });
      busy = false;
    },
  });

  timeline
    .to(circle, { r: reach, duration: REVEAL_DURATION, ease: REVEAL_EASE, onUpdate: paint }, 0)
    .to(inn.image, { scale: 1, duration: REVEAL_DURATION * 1.3, ease: 'power3.out' }, 0)
    .to(out.inner, { scale: RECEDE_SCALE, duration: REVEAL_DURATION, ease: 'power2.inOut' }, 0)
    .to(out.dim, { opacity: RECEDE_DIM, duration: REVEAL_DURATION * 0.8, ease: 'power1.in' }, 0)
    .to(ring, { autoAlpha: 0, duration: REVEAL_DURATION * RING_FADE, ease: 'none' }, REVEAL_DURATION * (1 - RING_FADE));

  exitText(out, timeline);
  enterText(inn, timeline, ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', (event) => reveal(index + 1, event));
  part.view.querySelector('[data-back]')?.addEventListener('click', (event) => reveal(index - 1, event));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);
  hideText(first);

  const intro = gsap.timeline();
  intro.fromTo(first.image, { scale: 1.12 }, { scale: 1, duration: 1.7, ease: 'power3.out' }, 0);
  enterText(first, intro, 0.12);
});

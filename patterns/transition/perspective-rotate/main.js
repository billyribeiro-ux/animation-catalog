/**
 * Perspective rotate. Both pages hang from the same hinge, a good way behind the screen,
 * like two faces of a revolving drum. Turning rotates the current page away into the
 * dark and brings the next one round to the front. Each page is shaded in proportion to
 * how far it sits from the front, so the receding one sinks and the arriving one lights
 * up as it comes round.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 0.6; // distance of the hinge behind the pages, as a share of the viewport width
const ANGLE = 90; // degrees between the two pages; 90 keeps the waiting one exactly out of view
const TURN = 1.25; // seconds for one page to rotate out and the next to come round
const TURN_EASE = 'power1.out'; // a quick swing away that settles gently into place
const SHADE = 0.6; // how dark a page is while it rests at the side
const TEXT_AT = 0.42; // share of the turn after which the arriving page's text starts rising
const TEXT_DURATION = 0.7; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const [a, b] = [document.querySelector('.page--a'), document.querySelector('.page--b')].map((view) => ({
  view,
  shade: view.querySelector('.shade'),
  split: null,
  rest: [...view.querySelectorAll('.index, .text, .trigger')],
}));

let current = 0;
let busy = false;

// The hinge is a transform origin set back from the page, so a plain rotationY swings
// the page round a drum instead of spinning it on the spot.
const setHinge = () => gsap.set([a.view, b.view], { transformOrigin: `50% 50% ${-RADIUS * window.innerWidth}px` });
window.addEventListener('resize', setHinge);
setHinge();

const hideText = (part) => {
  gsap.set(part.split.lines, { yPercent: 115 });
  gsap.set(part.rest, { autoAlpha: 0, y: 18 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

// The resting state at `index`: one page at the front, the other at the side.
const rest = (index) => {
  const [front, side] = index ? [b, a] : [a, b];
  gsap.set(a.view, { rotationY: index ? -ANGLE : 0, autoAlpha: 1, zIndex: index ? 1 : 2 });
  gsap.set(b.view, { rotationY: index ? 0 : ANGLE, autoAlpha: 1, zIndex: index ? 2 : 1 });
  gsap.set(front.shade, { opacity: 0 });
  gsap.set(side.shade, { opacity: SHADE });
  front.view.toggleAttribute('inert', false);
  front.view.setAttribute('aria-hidden', 'false');
  side.view.toggleAttribute('inert', true);
  side.view.setAttribute('aria-hidden', 'true');
};

const turn = (to) => {
  if (busy || to === current || !b.split) return;
  busy = true;
  current = to;

  const out = to ? a : b;
  const inn = to ? b : a;

  if (reduced) {
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    rest(to);
    busy = false;
    return;
  }

  gsap.set([out.view, inn.view], { autoAlpha: 1, zIndex: (i) => (i ? 2 : 1) });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      rest(to);
      busy = false;
    },
  });

  timeline
    .to(out.view, { rotationY: to ? -ANGLE : ANGLE, duration: TURN, ease: TURN_EASE }, 0)
    .to(inn.view, { rotationY: 0, duration: TURN, ease: TURN_EASE }, 0)
    .to(out.shade, { opacity: SHADE, duration: TURN * 0.7, ease: 'power1.in' }, 0)
    .to(inn.shade, { opacity: 0, duration: TURN * 0.8, ease: 'power2.out' }, TURN * 0.2);

  enterText(inn, timeline, TURN * TEXT_AT);
};

document.querySelector('[data-next]').addEventListener('click', () => turn(1));
document.querySelector('[data-back]').addEventListener('click', () => turn(0));

document.fonts.ready.then(() => {
  [a, b].forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  rest(0);
  hideText(b);
  enterText(a, gsap.timeline(), 0.1);
});

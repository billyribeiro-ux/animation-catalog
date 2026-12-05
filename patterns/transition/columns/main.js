/**
 * Columns: five vertical panels rise from the bottom edge one after another until they cover
 * the screen, the views are swapped behind them, and each panel then lifts away through the top
 * in the same order. Both edges travel upward, so the cover reads as one continuous sweep.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_DURATION = 0.35; // seconds for one column to rise, or to lift away
const COLUMN_STAGGER = 0.06; // seconds between columns, left to right
const COLUMN_EASE = 'power3.inOut'; // travel curve of each column
const HOLD = 0.06; // seconds the full cover is held before it starts lifting
const EXIT_TEXT = 0.2; // seconds in which the covered view's text leaves
const ENTER_TEXT = 0.12; // seconds after the lift begins that the incoming text starts rising
const TEXT_DURATION = 0.45; // seconds for one incoming title line to arrive
const STAGGER = 0.05; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const columns = [...document.querySelectorAll('.curtain i')];

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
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
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1)
    .fromTo(part.image, { scale: 1.08 }, { scale: 1, duration: 0.6, ease: 'power3.out' }, at);
};

const cross = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    gsap.set(inn.image, { scale: 1 });
    busy = false;
    return;
  }

  // The last column finishes rising this long after the first one starts.
  const covered = COLUMN_DURATION + COLUMN_STAGGER * (columns.length - 1);
  const lift = covered + HOLD;

  gsap.set(columns, { scaleY: 0, transformOrigin: '50% 100%' });
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.view, { autoAlpha: 0, zIndex: 2 });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      busy = false;
    },
  });

  timeline
    .to(columns, { scaleY: 1, duration: COLUMN_DURATION, ease: COLUMN_EASE, stagger: COLUMN_STAGGER }, 0)
    // Swapped while every column is fully raised.
    .set(out.view, { autoAlpha: 0 }, covered)
    .set(inn.view, { autoAlpha: 1 }, covered)
    // Pivoting to the top edge makes each column lift away through the top instead of sinking back.
    .set(columns, { transformOrigin: '50% 0%' }, lift)
    .to(columns, { scaleY: 0, duration: COLUMN_DURATION, ease: COLUMN_EASE, stagger: COLUMN_STAGGER }, lift);

  timeline
    .to(out.rest, { autoAlpha: 0, y: -16, duration: EXIT_TEXT, ease: 'power2.in' }, 0)
    .to(out.split.lines, { yPercent: -115, duration: EXIT_TEXT, ease: 'power2.in', stagger: 0.03 }, 0);
  enterText(inn, timeline, lift + ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => cross(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => cross(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  gsap.set(columns, { scaleY: 0, transformOrigin: '50% 100%' });
  setCurrent(0);
  hideText(first);

  const intro = gsap.timeline();
  enterText(first, intro, 0.12);
});

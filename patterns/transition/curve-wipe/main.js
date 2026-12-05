/**
 * Curve wipe: two full-screen SVG paths sweep in from the right, cover the view, and leave to
 * the left. Their edges are quadratic curves rather than straight lines, and each path bends as
 * it travels: the leading edge bows forward, straightens as it lands, then the trailing edge
 * bows back on the way out. The pale path leads the way in and trails on the way out.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.35; // seconds for a path to sweep in
const SETTLE = 0.15; // seconds for its leading edge to straighten against the screen edge
const HOLD = 0.06; // seconds the full cover is held before it leaves
const LEAVE = 0.2; // seconds for a path's trailing edge to start moving
const FINISH = 0.3; // seconds for it to sweep out
const LAG = 0.06; // seconds by which the pale path leads in and trails out
const BOW = 24; // units (of 100) each edge bows at the height of its travel
const EXIT_TEXT = 0.2; // seconds in which the covered view's text leaves
const ENTER_TEXT = 0.12; // seconds after the cover starts leaving that the incoming text rises
const TEXT_DURATION = 0.45; // seconds for one incoming title line to arrive
const STAGGER = 0.05; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

// Every shape uses the same commands so the path data can be tweened number by number:
// leading edge down, across the bottom, trailing edge back up.
const shape = (lead, leadBow, trail, trailBow) => `M${lead},0 Q${leadBow},50 ${lead},100 L${trail},100 Q${trailBow},50 ${trail},0 Z`;
const SHAPES = {
  parked: shape(102, 102, 102, 102), // off screen to the right
  crest: shape(38, 38 - BOW, 102, 102), // leading edge mid-screen, bowed forward
  full: shape(-2, -2, 102, 102), // covering the viewport
  tail: shape(-2, -2, 60, 60 + BOW), // trailing edge mid-screen, bowed backward
  gone: shape(-2, -2, -130, -130), // off screen to the left
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const paths = { front: document.querySelector('.wipe__front'), back: document.querySelector('.wipe__back') };
const mark = { el: document.querySelector('.mark'), part: document.querySelector('[data-part]'), name: document.querySelector('[data-name]') };

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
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

const sweep = (timeline, path, enterAt, leaveAt) => {
  timeline
    .to(path, { attr: { d: SHAPES.crest }, duration: ENTER, ease: 'power2.in' }, enterAt)
    .to(path, { attr: { d: SHAPES.full }, duration: SETTLE, ease: 'power2.out' }, enterAt + ENTER)
    .to(path, { attr: { d: SHAPES.tail }, duration: LEAVE, ease: 'power2.in' }, leaveAt)
    .to(path, { attr: { d: SHAPES.gone }, duration: FINISH, ease: 'power2.inOut' }, leaveAt + LEAVE);
};

const wipe = (to) => {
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
    busy = false;
    return;
  }

  // The front path starts last and settles last, so it decides when the screen is fully covered.
  const covered = LAG + ENTER + SETTLE;
  const leave = covered + HOLD;

  Object.values(paths).forEach((path) => gsap.set(path, { attr: { d: SHAPES.parked } }));
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.view, { autoAlpha: 0, zIndex: 2 });
  gsap.set(mark.el, { autoAlpha: 0, y: 14 });
  mark.part.textContent = inn.view.dataset.part;
  mark.name.textContent = inn.view.dataset.name;
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      busy = false;
    },
  });

  sweep(timeline, paths.back, 0, leave + LAG);
  sweep(timeline, paths.front, LAG, leave);

  timeline
    // Swapped while the front path is flat against both edges of the screen.
    .set(out.view, { autoAlpha: 0 }, covered)
    .set(inn.view, { autoAlpha: 1 }, covered)
    // The next chapter's name rides the cover only while it is fully down.
    .to(mark.el, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, covered - 0.14)
    .to(mark.el, { autoAlpha: 0, y: -12, duration: 0.18, ease: 'power2.in' }, leave - 0.04);

  timeline
    .to(out.rest, { autoAlpha: 0, y: -16, duration: EXIT_TEXT, ease: 'power2.in' }, 0)
    .to(out.split.lines, { yPercent: -115, duration: EXIT_TEXT, ease: 'power2.in', stagger: 0.03 }, 0);
  enterText(inn, timeline, leave + ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => wipe(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => wipe(index - 1));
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
  enterText(first, gsap.timeline(), 0.12);
});

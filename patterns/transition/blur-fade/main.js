/**
 * Blur fade: the current view's picture and copy drift out of focus and fade, while the
 * next view's own picture and copy surface underneath, blurred and slightly enlarged,
 * then pull sharply into focus. Both views share one layout and similar fields, so the
 * two pictures and headlines dissolve into each other instead of sliding past.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 16; // pixels of blur at the height of the transition
const EXIT = 1; // seconds the outgoing picture and copy take to blur away
const EXIT_FADE = 0.8; // seconds for the outgoing view to fade, once it starts
const EXIT_FADE_AT = 0.4; // seconds before the outgoing view starts to fade
const EXIT_ZOOM = 0.06; // how far the outgoing picture and copy scale up as they leave
const ENTER_AT = 0.5; // seconds before the incoming picture and copy start to surface
const ENTER = 1.3; // seconds for the incoming picture and copy to pull into focus
const ENTER_EASE = 'sine.inOut'; // the focus pull hesitates, then resolves
const FADE_IN = 0.85; // seconds for them to reach full opacity
const ENTER_ZOOM = 0.1; // how far they start enlarged
const TEXT_AT = 0.85; // seconds before the incoming text starts arriving
const TEXT_DURATION = 0.8; // seconds for one incoming line to arrive
const STAGGER = 0.09; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const soft = `blur(${BLUR}px)`;
const sharp = 'blur(0px)';

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  focus: [...view.querySelectorAll('.copy, .media')], // what goes in and out of focus
  media: view.querySelector('.media img'),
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
  gsap.set(part.rest, { autoAlpha: 0, y: 18 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

const swap = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 0 });
    gsap.set(inn.focus, { autoAlpha: 1, filter: sharp, scale: 1 });
    gsap.set(inn.split.lines, { yPercent: 0 });
    gsap.set(inn.rest, { autoAlpha: 1, y: 0 });
    busy = false;
    return;
  }

  // The incoming view is already a solid field underneath, its picture and copy out of
  // focus; the outgoing view lies on top of it, still sharp.
  gsap.set(out.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(out.focus, { filter: sharp, scale: 1 });
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.focus, { autoAlpha: 0, filter: soft, scale: 1 + ENTER_ZOOM });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      gsap.set(inn.view, { zIndex: 0 });
      busy = false;
    },
  });

  timeline
    .to(out.focus, { filter: soft, scale: 1 + EXIT_ZOOM, duration: EXIT, ease: 'power2.in' }, 0)
    .to(out.view, { autoAlpha: 0, duration: EXIT_FADE, ease: 'power2.in' }, EXIT_FADE_AT)
    .to(inn.focus, { autoAlpha: 1, duration: FADE_IN, ease: 'power2.out' }, ENTER_AT)
    // Focus arrives last, so the last thing to settle is the headline itself.
    .to(inn.focus, { filter: sharp, scale: 1, duration: ENTER, ease: ENTER_EASE }, ENTER_AT);

  enterText(inn, timeline, TEXT_AT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => part.split && swap(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => part.split && swap(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  gsap.set(parts.flatMap((part) => part.focus), { filter: sharp });
  setCurrent(0);
  hideText(first);

  const intro = gsap.timeline();
  gsap.fromTo(first.media, { scale: 1.06 }, { scale: 1, duration: 1.5, ease: 'power3.out' });
  enterText(first, intro, 0.1);
});

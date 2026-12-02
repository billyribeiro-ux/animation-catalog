/**
 * Push: the incoming view slides in from the side and shoves the current one off screen.
 * The outgoing view only travels part of the way and darkens as it goes, while the content
 * of each view trails a little behind the panel that carries it. That difference in speed is
 * what gives the move its depth.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_DURATION = 1.3; // seconds for the incoming view to cross the viewport
const PUSH_EASE = 'power2.inOut'; // long middle, so both views share the screen for a while
const EXIT_SHIFT = 28; // percent of its own width the outgoing view is pushed before it stops
const EXIT_DIM = 0.45; // how far the outgoing view darkens by the end of the push
const CONTENT_LAG = 14; // percent the incoming content trails behind its panel
const EXIT_TEXT = 0.4; // share of the push in which the outgoing text leaves
const ENTER_TEXT = 0.46; // share of the push after which the incoming text starts arriving
const TEXT_DURATION = 0.85; // seconds for one incoming line to arrive
const STAGGER = 0.09; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  dim: view.querySelector('.dim'),
  shade: view.querySelector('.shade'),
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

// The incoming text rises into its masks a moment after the panel it belongs to.
const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

// The outgoing text leaves early so the departing panel reads as a clean field of colour.
const exitText = (part, timeline) => {
  const duration = PUSH_DURATION * EXIT_TEXT;
  timeline
    .to(part.rest, { autoAlpha: 0, y: -18, duration, ease: 'power2.in' }, 0)
    .to(part.split.lines, { yPercent: -115, duration, ease: 'power2.in', stagger: 0.04 }, 0);
};

const push = (to, direction) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  setCurrent(to);

  if (reduced) {
    gsap.set(out.view, { autoAlpha: 0, xPercent: 0 });
    gsap.set(out.inner, { xPercent: 0 });
    gsap.set(inn.view, { autoAlpha: 1, xPercent: 0, zIndex: 0 });
    gsap.set(inn.inner, { xPercent: 0 });
    busy = false;
    return;
  }

  // Starting positions: the incoming panel waits just off screen, its content already
  // shifted back so it has to catch up.
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 2, xPercent: direction * 100 });
  gsap.set(inn.inner, { xPercent: direction * -CONTENT_LAG });
  gsap.set(inn.dim, { opacity: 0 });
  gsap.set(inn.shade, { opacity: 1, scaleX: direction });
  gsap.set(inn.split.lines, { yPercent: 115 });
  gsap.set(inn.rest, { autoAlpha: 0, y: 22 });
  gsap.set(out.view, { zIndex: 1 });

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, xPercent: 0, zIndex: 0 });
      gsap.set(out.inner, { xPercent: 0 });
      busy = false;
    },
  });

  timeline
    .to(inn.view, { xPercent: 0, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(inn.inner, { xPercent: 0, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(out.view, { xPercent: direction * -EXIT_SHIFT, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(out.inner, { xPercent: direction * CONTENT_LAG * 0.5, duration: PUSH_DURATION, ease: PUSH_EASE }, 0)
    .to(out.dim, { opacity: EXIT_DIM, duration: PUSH_DURATION * 0.7, ease: 'power1.in' }, 0)
    // The shadow that leads the incoming panel dissolves as it comes to rest.
    .to(inn.shade, { opacity: 0, duration: PUSH_DURATION * 0.45, ease: 'none' }, PUSH_DURATION * 0.55);

  exitText(out, timeline);
  enterText(inn, timeline, PUSH_DURATION * ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => push(index + 1, 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => push(index - 1, -1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);
  gsap.set(first.rest, { autoAlpha: 0, y: 22 });
  const intro = gsap.timeline();
  gsap.fromTo(first.media, { scale: 1.08 }, { scale: 1, duration: 1.6, ease: 'power3.out' });
  enterText(first, intro, 0.1);
});

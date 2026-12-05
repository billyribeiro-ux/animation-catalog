/**
 * Image mask out: the first view is a single full-bleed photograph. Its caption leaves, then the
 * photograph's clip-path closes toward its centre while the picture itself shrinks and dims, as
 * if the whole page were collapsing into its image. The next view is already laid out behind it
 * and shows through the widening gap. Going back opens the mask again over the second view.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MASK_OPEN = 'inset(0% 0% 0% 0%)'; // the photograph filling the viewport
const MASK_SHUT = 'inset(50% 50% 50% 50%)'; // the photograph closed to a point in its centre
const SHRINK = 0.7; // seconds for the mask to close
const GROW = 1.25; // seconds for the mask to open again on the way back
const MASK_EASE = 'power3.inOut'; // curve of the mask
const IMAGE_END = 0.86; // scale the photograph reaches as its mask closes
const IMAGE_START = 1.06; // scale the photograph starts from when its mask opens
const EXIT_TEXT = 0.25; // seconds in which the caption leaves
const ENTER_TEXT = 0.5; // seconds after the click that the next view's text starts rising
const TEXT_DURATION = 0.45; // seconds for one incoming title line to arrive
const STAGGER = 0.05; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  hero: view.querySelector('.hero'),
  image: view.querySelector('.hero img'),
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
  gsap.set(part.rest, { autoAlpha: 0, y: 22 });
};

const showText = (part) => {
  gsap.set(part.split.lines, { yPercent: 0 });
  gsap.set(part.rest, { autoAlpha: 1, y: 0 });
};

const enterText = (part, timeline, at) => {
  timeline
    .fromTo(part.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, at)
    .fromTo(part.rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.05 }, at + 0.1);
};

const leaveText = (part, timeline) => {
  timeline.to(part.inner, { autoAlpha: 0, y: -20, duration: EXIT_TEXT, ease: 'power2.in' }, 0);
};

const mask = (to) => {
  if (busy || to === current) return;
  busy = true;

  const out = parts[current];
  const inn = parts[to];
  const closing = Boolean(out.hero); // the view with the photograph is the one that collapses

  if (reduced) {
    parts.forEach((part, i) => {
      const on = i === to;
      gsap.set(part.view, { autoAlpha: on ? 1 : 0, zIndex: on ? 2 : 0 });
      gsap.set(part.inner, { autoAlpha: 1, y: 0 });
      if (part.hero) gsap.set(part.hero, { clipPath: MASK_OPEN });
      if (part.image) gsap.set(part.image, { scale: 1 });
      showText(part);
    });
    setCurrent(to);
    busy = false;
    return;
  }

  setCurrent(to);

  if (closing) {
    // The next view waits behind the photograph and appears around it as the mask closes.
    gsap.set(out.view, { autoAlpha: 1, zIndex: 2 });
    gsap.set(out.hero, { clipPath: MASK_OPEN });
    gsap.set(out.image, { scale: 1 });
    gsap.set(out.inner, { autoAlpha: 1, y: 0 });
    gsap.set(inn.view, { autoAlpha: 1, zIndex: 1 });
    hideText(inn);

    gsap
      .timeline({
        onComplete() {
          gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
          gsap.set(out.hero, { clipPath: MASK_OPEN });
          gsap.set(out.image, { scale: 1 });
          busy = false;
        },
      })
      .fromTo(out.hero, { clipPath: MASK_OPEN }, { clipPath: MASK_SHUT, duration: SHRINK, ease: MASK_EASE }, 0)
      .to(out.image, { scale: IMAGE_END, duration: SHRINK, ease: MASK_EASE }, 0)
      .fromTo(inn.media, { scale: 1.08 }, { scale: 1, duration: SHRINK * 1.1, ease: 'power3.out' }, 0);
    const timeline = gsap.timeline();
    leaveText(out, timeline);
    enterText(inn, timeline, ENTER_TEXT);
    return;
  }

  // Going back: the photograph grows out of the centre of the page until it fills the screen.
  gsap.set(inn.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(inn.hero, { clipPath: MASK_SHUT });
  gsap.set(inn.image, { scale: IMAGE_START });
  hideText(inn);
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      busy = false;
    },
  });
  timeline
    .fromTo(inn.hero, { clipPath: MASK_SHUT }, { clipPath: MASK_OPEN, duration: GROW, ease: MASK_EASE }, 0.08)
    .to(inn.image, { scale: 1, duration: GROW, ease: MASK_EASE }, 0.08)
    // The page behind slips back a little as it is covered.
    .to(out.inner, { scale: 0.96, duration: GROW, ease: MASK_EASE }, 0.08);
  leaveText(out, timeline);
  timeline.add(() => gsap.set(out.inner, { scale: 1 }), GROW + 0.1);
  enterText(inn, timeline, GROW * 0.72);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', () => mask(index + 1));
  part.view.querySelector('[data-back]')?.addEventListener('click', () => mask(index - 1));
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  const first = parts[0];
  gsap.set(first.view, { autoAlpha: 1, zIndex: 2 });
  gsap.set(parts[1].view, { autoAlpha: 1, zIndex: 1 });
  setCurrent(0);
  hideText(first);

  const intro = gsap.timeline();
  intro.fromTo(first.image, { scale: 1.14 }, { scale: 1, duration: 2, ease: 'power3.out' }, 0);
  enterText(first, intro, 0.2);
});

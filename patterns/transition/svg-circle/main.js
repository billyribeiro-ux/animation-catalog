/**
 * SVG circle: a single circle in a full-screen SVG grows from the point that was clicked until
 * it covers the viewport, the views are swapped behind it, and then the circle grows a little
 * further while its centre rises far above the screen. Its lower edge sweeps upward like a
 * curved horizon and uncovers the next view from the bottom.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 0.45; // seconds for the circle to cover the viewport
const EXPAND_EASE = 'power3.inOut'; // growth curve of the cover
const HOLD = 0.06; // seconds the full cover is held before it rolls away
const ROLL = 0.42; // seconds for the circle to roll off the top of the screen
const ROLL_EASE = 'power2.inOut'; // travel curve of the reveal
const ROLL_SCALE = 1.15; // how much larger the circle grows while it rolls, relative to its cover size
const EXIT_TEXT = 0.2; // seconds in which the covered view's text leaves
const ENTER_TEXT = 0.12; // seconds after the roll begins that the incoming text starts rising
const TEXT_DURATION = 0.45; // seconds for one incoming title line to arrive
const STAGGER = 0.05; // seconds between incoming lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const orb = document.querySelector('.orb');
const disc = orb.querySelector('circle');
const label = { el: document.querySelector('.orb-label'), part: document.querySelector('[data-part]'), name: document.querySelector('[data-name]') };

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

const cover = (to, event) => {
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

  // The circle starts where the control was clicked. It must reach the farthest corner to
  // cover, and its centre must rise until even its lowest point has left the top of the screen.
  const width = window.innerWidth;
  const height = window.innerHeight;
  const x = event?.clientX || width / 2;
  const y = event?.clientY || height / 2;
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const rolled = { cy: y - (y + reach * ROLL_SCALE + 40), r: reach * ROLL_SCALE };
  const lift = EXPAND + HOLD;

  gsap.set(orb, { autoAlpha: 1 });
  gsap.set(disc, { attr: { cx: x, cy: y, r: 0 } });
  gsap.set(out.view, { autoAlpha: 1, zIndex: 1 });
  gsap.set(inn.view, { autoAlpha: 0, zIndex: 2 });
  gsap.set(label.el, { autoAlpha: 0, y: 14 });
  label.part.textContent = inn.view.dataset.part;
  label.name.textContent = inn.view.dataset.name;
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(orb, { autoAlpha: 0 });
      gsap.set(out.view, { autoAlpha: 0, zIndex: 0 });
      busy = false;
    },
  });

  timeline
    .to(disc, { attr: { r: reach }, duration: EXPAND, ease: EXPAND_EASE }, 0)
    // Swapped while the circle covers every corner.
    .set(out.view, { autoAlpha: 0 }, EXPAND)
    .set(inn.view, { autoAlpha: 1 }, EXPAND)
    .to(label.el, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, EXPAND - 0.3)
    .to(label.el, { autoAlpha: 0, y: -12, duration: 0.18, ease: 'power2.in' }, lift - 0.02)
    .to(disc, { attr: rolled, duration: ROLL, ease: ROLL_EASE }, lift);

  timeline
    .to(out.rest, { autoAlpha: 0, y: -16, duration: EXIT_TEXT, ease: 'power2.in' }, 0)
    .to(out.split.lines, { yPercent: -115, duration: EXIT_TEXT, ease: 'power2.in', stagger: 0.03 }, 0);
  enterText(inn, timeline, lift + ENTER_TEXT);
};

parts.forEach((part, index) => {
  part.view.querySelector('[data-next]')?.addEventListener('click', (event) => cover(index + 1, event));
  part.view.querySelector('[data-back]')?.addEventListener('click', (event) => cover(index - 1, event));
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

/**
 * Section pager. Full-screen sections stacked on top of each other; one wheel flick,
 * swipe, arrow key or click slides the current one out and brings the next in from the
 * same direction, so the move always agrees with the gesture. Content trails its panel,
 * which is what gives the slide its depth.
 */
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(Observer, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 1.4; // seconds for one section to replace another
const SLIDE_EASE = 'power2.inOut';
const LAG = 16; // percent the content of a section trails behind its panel
const EXIT_DIM = 0.4; // how far the leaving section darkens
const TEXT_AT = 0.4; // share of the slide after which the incoming text starts rising
const TEXT_DURATION = 0.8; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between lines
const WHEEL_THRESHOLD = 10; // wheel or drag pixels that count as a flick
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const readout = document.querySelector('[data-current]');
const dots = [...document.querySelectorAll('.dots i')];
const chrome = [...document.querySelectorAll('.chrome')];

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  inner: view.querySelector('.inner'),
  dim: view.querySelector('.dim'),
  split: null,
  rest: [...view.querySelectorAll('.day, .text')],
}));

let current = 0;
let busy = false;
let armed = true;

const setCurrent = (index) => {
  current = index;
  parts.forEach((part, i) => {
    part.view.toggleAttribute('inert', i !== index);
    part.view.setAttribute('aria-hidden', String(i !== index));
  });
  readout.textContent = String(index + 1).padStart(2, '0');
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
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

const go = (step) => {
  if (busy || !parts[0].split) return;
  const to = (current + step + parts.length) % parts.length;
  if (to === current) return;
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

  // The incoming panel waits a whole screen away in the direction of travel, its
  // content already shifted back so it has to catch up.
  gsap.set(inn.view, { autoAlpha: 1, yPercent: step * 100, zIndex: 2 });
  gsap.set(inn.inner, { yPercent: -step * LAG });
  gsap.set(out.view, { zIndex: 1 });
  hideText(inn);

  const timeline = gsap.timeline({
    onComplete() {
      gsap.set(out.view, { autoAlpha: 0, yPercent: 0, zIndex: 0 });
      gsap.set(out.inner, { yPercent: 0 });
      gsap.set(out.dim, { opacity: 0 });
      busy = false;
    },
  });

  timeline
    .to(inn.view, { yPercent: 0, duration: SLIDE, ease: SLIDE_EASE }, 0)
    .to(inn.inner, { yPercent: 0, duration: SLIDE, ease: SLIDE_EASE }, 0)
    .to(out.view, { yPercent: -step * 100, duration: SLIDE, ease: SLIDE_EASE }, 0)
    .to(out.inner, { yPercent: step * LAG * 0.5, duration: SLIDE, ease: SLIDE_EASE }, 0)
    .to(out.dim, { opacity: EXIT_DIM, duration: SLIDE * 0.6, ease: 'power1.in' }, 0)
    // The page furniture steps aside while the sections are moving underneath it.
    .to(chrome, { autoAlpha: 0, duration: 0.22, ease: 'power1.in' }, 0)
    .to(chrome, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, SLIDE * 0.6);

  enterText(inn, timeline, SLIDE * TEXT_AT);
};

document.querySelector('[data-next]').addEventListener('click', () => go(1));
document.querySelector('[data-prev]').addEventListener('click', () => go(-1));

// A flick counts once per gesture: the pager re-arms a quarter of a second after the
// wheel or the pointer comes to rest, so a long trackpad glide never skips a section.
const flick = (step) => {
  if (!armed) return;
  armed = false;
  go(step);
};

Observer.create({
  target: window,
  type: 'wheel,touch,pointer',
  wheelSpeed: -1, // a wheel downwards reads as "next"
  tolerance: WHEEL_THRESHOLD,
  preventDefault: true,
  ignore: 'button, a', // controls keep their own clicks
  onUp: () => flick(1),
  onDown: () => flick(-1),
  onStop: () => (armed = true),
});

const KEYS = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
window.addEventListener('keydown', (event) => {
  if (event.target.closest('button, a')) return;
  const step = KEYS[event.key];
  if (!step) return;
  event.preventDefault();
  go(step);
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });

  gsap.set(parts.map((part) => part.view), { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  setCurrent(0);
  parts.slice(1).forEach(hideText);
  enterText(parts[0], gsap.timeline(), 0.1);
});

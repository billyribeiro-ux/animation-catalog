/**
 * Accordion columns: a pinned row of image columns where the open one holds most of the width.
 * As you scroll, each column hands its width to the next in sequence: flex-grow is scrubbed,
 * the vertical title of the collapsing column fades in and the full body of the opening one
 * fades in from below.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the columns lag behind the scroll
const PIN_LENGTH = 200; // % of viewport height the section stays pinned
const OPEN = 2.6; // flex-grow of the open column
const CLOSED = 1; // flex-grow of the collapsed columns
const TRANSITION = 0.16; // scroll fraction each hand-off takes
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-accordion]');
const cols = [...section.querySelectorAll('[data-col]')];
const bodies = cols.map((col) => col.querySelector('.col__body'));
const sides = cols.map((col) => col.querySelector('.col__side'));

// states[i] is the flex-grow of every column while column i is open.
const states = cols.map((_, open) => cols.map((__, index) => (index === open ? OPEN : CLOSED)));

gsap.set(cols, { flexGrow: (index) => states[0][index] });
gsap.set(bodies, { autoAlpha: 0, y: 24 });
gsap.set(bodies[0], { autoAlpha: 1, y: 0 });
gsap.set(sides[0], { autoAlpha: 0 });

// One timeline spans the whole pin; every hand-off is centred between two states so each open
// column holds still before the next one takes over.
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: section,
    start: 'top top',
    end: `+=${PIN_LENGTH}%`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});

cols.slice(1).forEach((_, step) => {
  const at = (step + 1) / cols.length - TRANSITION / 2;
  const half = TRANSITION * 0.5;
  timeline
    .to(cols, { flexGrow: (index) => states[step + 1][index], duration: TRANSITION, ease: 'power1.inOut' }, at)
    .to(bodies[step], { autoAlpha: 0, y: -24, duration: TRANSITION * 0.6, ease: 'power1.in' }, at)
    .to(sides[step], { autoAlpha: 1, duration: TRANSITION * 0.6, ease: 'power1.out' }, at)
    .to(bodies[step + 1], { autoAlpha: 1, y: 0, duration: TRANSITION * 0.6, ease: 'power2.out' }, at + half)
    .to(sides[step + 1], { autoAlpha: 0, duration: TRANSITION * 0.6, ease: 'power1.in' }, at + half);
});
timeline.set({}, {}, 1);

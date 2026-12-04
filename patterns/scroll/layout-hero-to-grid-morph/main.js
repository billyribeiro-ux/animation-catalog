/**
 * Hero to grid morph: a full-bleed hero frame shrinks with the scroll and slots into the first
 * cell of a 3-column grid. The destination cell's geometry is computed from the same layout
 * constants the CSS grid uses, so the landing is exact; the other cells brighten and rise
 * around the travelling frame, and the big hero title hands off to a small in-cell caption.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PAD = 26; // px stage inset — matches the grid's inset
const GAP = 18; // px gap between cells — matches the grid's gap
const COLS = 3; // grid columns
const ROWS = 2; // grid rows
const END_AT = '+=240%'; // scroll distance the morph is scrubbed over
const RADIUS = 16; // px corner radius the frame lands with
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const hero = document.querySelector('[data-hero]');

const cellWidth = () => (window.innerWidth - 2 * PAD - (COLS - 1) * GAP) / COLS;
const cellHeight = () => (window.innerHeight - 2 * PAD - (ROWS - 1) * GAP) / ROWS;

// Starting state lives outside the scrubbed timeline so the first frame is always right.
gsap.set('[data-cell]', { autoAlpha: 0.1, y: 14 });
gsap.set(hero, { boxShadow: '0 0px 0px rgba(0, 0, 0, 0)' });

const tl = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: { trigger: stage, start: 'top top', end: END_AT, pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true },
});

// The frame travels from full-bleed to the first grid cell; function-based values keep the
// landing exact on resize.
tl.fromTo(
  hero,
  { top: 0, left: 0, width: () => window.innerWidth, height: () => window.innerHeight, borderRadius: 0 },
  { top: PAD, left: PAD, width: cellWidth, height: cellHeight, borderRadius: RADIUS, duration: 1, ease: 'power2.inOut' },
  0
)
  .fromTo(hero, { boxShadow: '0 0px 0px rgba(0, 0, 0, 0)' }, { boxShadow: '0 30px 60px rgba(0, 0, 0, 0.45)', duration: 0.6, ease: 'power1.inOut' }, 0)
  .fromTo('.hero > img', { scale: 1.12 }, { scale: 1.02, duration: 1, ease: 'power2.inOut' }, 0);

// The grid wakes up around the travelling frame.
tl.to('[data-cell]', { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }, 0.2);

// The big title hands off to a small in-cell caption.
tl.to('[data-hero-title]', { autoAlpha: 0, y: -60, scale: 0.94, duration: 0.4, ease: 'power2.in' }, 0.05).fromTo(
  '[data-hero-credit]',
  { autoAlpha: 0, y: 10 },
  { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' },
  0.62
);

/**
 * Bento expand: a pinned bento grid of compact, dimmed tiles expands with the scroll. The grid
 * widens from a centered slab to near full-bleed, gaps and row heights grow, images brighten
 * and scale back to rest, and hidden captions, notes and a pull quote rise into view — so a
 * tight mosaic becomes a set of full editorial modules, all on one scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COMPACT_WIDTH = '62%'; // grid width before the expand
const FULL_WIDTH = '94%'; // grid width after the expand
const COMPACT_GAP = 10; // px between tiles before the expand
const FULL_GAP = 24; // px between tiles after the expand
const ROW_COMPACT = 150; // px grid row height before the expand
const ROW_FULL = 240; // px grid row height after the expand
const REVEAL_AT = 0.42; // timeline position where hidden copy starts arriving
const REVEAL_STAGGER = 0.1; // seconds between each piece of hidden copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const grid = document.querySelector('[data-grid]');

// Starting state lives outside the scrubbed timeline so the first frame is always right.
gsap.set('[data-reveal]', { autoAlpha: 0, y: 16 });

const tl = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: { trigger: stage, start: 'top top', end: '+=260%', pin: true, scrub: true, anticipatePin: 1 },
});

tl.fromTo(
  grid,
  { width: COMPACT_WIDTH, gap: COMPACT_GAP, gridAutoRows: ROW_COMPACT },
  { width: FULL_WIDTH, gap: FULL_GAP, gridAutoRows: ROW_FULL },
  0
).fromTo(
  '.tile img',
  { filter: 'brightness(0.55) saturate(0.6)', scale: 1.18 },
  { filter: 'brightness(1) saturate(1)', scale: 1.04 },
  0
);

tl.to('[data-reveal]', { autoAlpha: 1, y: 0, duration: 0.26, stagger: REVEAL_STAGGER, ease: 'power2.out' }, REVEAL_AT);

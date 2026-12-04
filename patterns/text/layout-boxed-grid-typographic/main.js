/**
 * Boxed grid typographic: a Swiss poster grid of twelve ruled cells. Oversized single
 * glyphs spelling MODULAR stamp up out of their cells one after another as you scroll,
 * with red squares, rings, diamonds and small labels landing in the empty cells between.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the sequence lags behind the scroll
const GLYPH_STEP = 0.115; // timeline gap between successive letters
const GLYPH_DUR = 0.13; // seconds one letter takes to land
const MARK_TIMES = { sq: 0.02, vt: 0.16, ci: 0.34, lb: 0.52, di: 0.68 }; // when each mark lands
const FOOT_AT = 0.86;
// ---------------------------------------------------------------------------------------------

const glyphs = gsap.utils.toArray('[data-glyph]');
const marks = {
  sq: document.querySelector('[data-mark="sq"]'),
  vt: document.querySelector('[data-mark="vt"]'),
  ci: document.querySelector('[data-mark="ci"]'),
  lb: document.querySelector('[data-mark="lb"]'),
  di: document.querySelector('[data-mark="di"]'),
};

// Set the resting states before the timeline exists, so the first scroll frame is clean.
gsap.set([marks.sq, marks.ci, marks.di], { scale: 0 });
gsap.set([marks.vt, marks.lb], { autoAlpha: 0 });
gsap.set('[data-foot]', { autoAlpha: 0 });

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(marks.sq, { scale: 1, duration: 0.1, ease: 'power3.out' }, MARK_TIMES.sq)
  .to(marks.vt, { autoAlpha: 1, duration: 0.08, ease: 'none' }, MARK_TIMES.vt)
  .to(marks.ci, { scale: 1, duration: 0.1, ease: 'back.out(2)' }, MARK_TIMES.ci)
  .to(marks.lb, { autoAlpha: 1, duration: 0.08, ease: 'none' }, MARK_TIMES.lb)
  .to(marks.di, { scale: 1, duration: 0.1, ease: 'power3.out' }, MARK_TIMES.di);

glyphs.forEach((glyph, i) => {
  tl.fromTo(
    glyph,
    { yPercent: 118 },
    { yPercent: 0, duration: GLYPH_DUR, ease: 'power4.out' },
    0.05 + i * GLYPH_STEP
  );
});

tl.to('[data-foot]', { autoAlpha: 1, duration: 0.08, ease: 'power2.out' }, FOOT_AT);

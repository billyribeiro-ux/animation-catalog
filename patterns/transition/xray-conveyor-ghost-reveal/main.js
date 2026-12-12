/**
 * X-ray conveyor ghost reveal.
 *
 * The old page rides the conveyor into the scanner on the right — flaps shiver as it passes
 * — and the whole viewport becomes the fluoroscope. Four trays carry the old page's own
 * elements (headline block, art card, lede, button) across the screen as ghost-blue outlines
 * riding the belt; partway across, each resolves into the new page's matching piece — the
 * contents crossfade while the box morphs — before the real page fades in beneath and the
 * screen lifts. Every tween after the ride runs on compositor channels only (x/y, scale,
 * opacity), so software-rendered gates keep producing frames quickly enough to sample the
 * pass mid-flight. The rects are percentage-based, so the morph survives resize.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const T_RIDE = 0.05;     // when the old page starts riding the belt
const RIDE = 0.45;       // seconds the ride into the scanner takes
const T_SCOPE = 0.5;     // when the fluoroscope lights up
const T_BELT = 0.55;     // when the first tray starts crossing the fluoroscope
const BELT_EACH = 0.12;  // stagger between trays entering the belt
const BELT_DUR = 1.0;    // seconds each tray takes to cross
const BELT_SHIFT = 0.55; // fraction of the viewport width the trays enter from (right side)
const RES_LEAD = 0.65;   // how far into a tray's crossing it resolves into the new page
const RES_DUR = 0.3;     // seconds a tray's box morph takes
const FADE_DUR = 0.35;   // seconds a tray's contents take to resolve (old ghost into new piece)
const T_SWAP = 1.72;     // when the real new page is set beneath the screen
const T_OUT = 1.72;      // when the fluoroscope lifts — gone by about 1.95 s
// ---------------------------------------------------------------------------------------------

// Tray rects for the old page's elements, kept clear of the corner readouts. The resolve
// morphs each box with translate/scale from its old rect to its new one, so each element
// keeps its left edge (the boxes grow and settle downward, never sideways).
const OLD_RECTS = [
  { left: '5%', top: '13%', width: '46%', height: '26%' },  // headline block
  { left: '52%', top: '15%', width: '29%', height: '30%' }, // art card
  { left: '5%', top: '48%', width: '31%', height: '13%' },  // lede
  { left: '5%', top: '76%', width: '24%', height: '8%' },   // button
];
const NEW_RECTS = [
  { left: '5%', top: '19%', width: '47%', height: '24%' },
  { left: '52%', top: '20%', width: '29%', height: '62%' },
  { left: '5%', top: '52%', width: '31%', height: '11%' },
  { left: '5%', top: '78%', width: '24%', height: '8%' },
];

const viewA = document.querySelector('[data-a]');
const viewB = document.querySelector('[data-b]');
const mouth = document.querySelector('.mouth');
const scope = document.querySelector('[data-scope]');
const status = document.querySelector('[data-status]');
const ghosts = gsap.utils.toArray('.ghost');

gsap.set(viewB, { autoAlpha: 0 });
gsap.set(scope, { autoAlpha: 0 });
ghosts.forEach((ghost, i) => {
  gsap.set(ghost, { ...OLD_RECTS[i], x: window.innerWidth * BELT_SHIFT, transformOrigin: '0% 0%' });
});

document.querySelector('.go').addEventListener('click', () => {
  const tl = gsap
    .timeline()
    .to('.go', { autoAlpha: 0, duration: 0.2 }, 0)
    .to('.flap', { x: 4, duration: 0.05, yoyo: true, repeat: 3, stagger: { each: 0.015, from: 'end' } }, 0)
    .to(viewA, { xPercent: 70, scale: 0.72, autoAlpha: 0, duration: RIDE, ease: 'power3.in' }, T_RIDE)
    .to(mouth, { autoAlpha: 0, duration: 0.16 }, T_RIDE + RIDE - 0.1)
    .to(scope, { autoAlpha: 1, duration: 0.16, ease: 'power1.out' }, T_SCOPE);

  // Each tray crosses the screen right-to-left on the belt; partway across it resolves into
  // the new page's piece: the box morphs (translate/scale) into the new layout while the new
  // contents materialise over the old ghost through a darkening veil — for half a second the
  // tray reads as both pages superimposed, an X-ray double exposure. Every tween runs on
  // compositor channels only (x/y, scale, opacity), so software-rendered gates keep producing
  // frames quickly enough to sample the pass mid-flight.
  ghosts.forEach((ghost, i) => {
    const start = T_BELT + i * BELT_EACH;
    const oldRect = OLD_RECTS[i];
    const newRect = NEW_RECTS[i];
    const rise = ((parseFloat(newRect.top) - parseFloat(oldRect.top)) / 100) * window.innerHeight;
    const scaleX = parseFloat(newRect.width) / parseFloat(oldRect.width);
    const scaleY = parseFloat(newRect.height) / parseFloat(oldRect.height);
    tl.to(ghost, { x: 0, duration: BELT_DUR, ease: 'none' }, start)
      .to(ghost, { y: rise, scaleX, scaleY, duration: RES_DUR, ease: 'power2.inOut' }, start + RES_LEAD)
      .to(ghost.querySelector('.g-new'), { opacity: 1, duration: FADE_DUR, ease: 'power1.inOut' }, start + RES_LEAD);
  });

  tl.add(() => {
    status.textContent = 'LAYOUT LOCK · COPY OK';
  }, T_OUT - 0.1)
    .set(viewB, { autoAlpha: 1 }, T_SWAP)
    .to(scope, { autoAlpha: 0, duration: 0.23, ease: 'power1.inOut' }, T_OUT);
});

document.querySelector('.ret').addEventListener('click', () => window.location.reload());

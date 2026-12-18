/**
 * Letraset rub-down burnish.
 *
 * A dry-transfer carrier sheet drops over the page, aligned to the baseline
 * rule. A pencil travels along the row, burnishing glyph after glyph: each
 * letter leaves the translucent film and lands on the page as crisp black
 * type, with a shine at the tip. When the headline is complete the carrier
 * peels away and the new page settles. The back control lays a fresh sheet.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHEET_AT = 0.1; // seconds after the click when the carrier sheet drops in
const BURNISH_START = 0.5; // seconds after the click when the pencil reaches the first glyph
const GLYPH_STEP = 0.105; // seconds from one glyph to the next
const MOVE_TIME = 0.055; // seconds to travel to the next glyph
const WIGGLE_TIME = 0.025; // seconds of one burnishing scrub
const PEEL_AT = 1.5; // seconds after the click when the carrier peels away
// ----------------------------------------------------------------------------------------------

const pageGlyphs = [...document.querySelectorAll('.headlineB .glyph')];
const carrierGlyphs = [...document.querySelectorAll('.sheet-row .glyph')];
const pencil = document.querySelector('[data-pencil]');
const headline = document.querySelector('.headlineB');

let tl = null;

function glyphPoints() {
  return pageGlyphs.map((g) => ({
    x: headline.offsetLeft + g.offsetLeft + g.offsetWidth * 0.5,
    y: headline.offsetTop + g.offsetTop + g.offsetHeight * 0.62,
  }));
}

function build() {
  if (tl) return;
  const pts = glyphPoints();

  gsap.set(pageGlyphs, { autoAlpha: 0, y: 2 });
  gsap.set(carrierGlyphs, { autoAlpha: 1 });
  gsap.set('.rule', { autoAlpha: 0 });
  gsap.set('[data-introa]', { autoAlpha: 1, y: 0 });
  gsap.set('[data-introb]', { autoAlpha: 0, y: 14 });
  gsap.set('[data-sheet]', { autoAlpha: 0, y: -60, rotation: -3 });
  gsap.set(pencil, { autoAlpha: 0, x: pts[0].x - 70, y: pts[0].y });

  tl = gsap.timeline({ paused: true });

  // Hard reset at time zero, so replay lays a fresh sheet.
  tl.set(pageGlyphs, { autoAlpha: 0, y: 2 }, 0.01);
  tl.set(carrierGlyphs, { autoAlpha: 1 }, 0.01);
  tl.set('.rule', { autoAlpha: 0 }, 0.01);
  tl.set('[data-introa]', { autoAlpha: 1, y: 0 }, 0.01);
  tl.set('[data-introb]', { autoAlpha: 0, y: 14 }, 0.01);
  tl.set('[data-sheet]', { autoAlpha: 0, y: -60, rotation: -3 }, 0.01);
  tl.set(pencil, { autoAlpha: 0, x: pts[0].x - 70, y: pts[0].y }, 0.01);

  // The sheet drops over the old headline; the old copy leaves with it.
  tl.to('[data-sheet]', { autoAlpha: 1, y: 0, rotation: -1.2, duration: 0.32, ease: 'power2.out' }, SHEET_AT);
  tl.to('[data-introa]', { autoAlpha: 0, y: -18, duration: 0.3, ease: 'power2.in' }, 0.08);
  tl.to(pencil, { autoAlpha: 1, duration: 0.2 }, SHEET_AT + 0.1);

  // Burnish glyph after glyph: travel, scrub, and the letter transfers.
  pageGlyphs.forEach((g, i) => {
    const t = BURNISH_START + i * GLYPH_STEP;
    tl.to(pencil, { x: pts[i].x, y: pts[i].y, duration: MOVE_TIME, ease: 'power1.in' }, t - MOVE_TIME);
    tl.to(pencil, { x: pts[i].x + 6, duration: WIGGLE_TIME, ease: 'sine.inOut' }, t);
    tl.to(pencil, { x: pts[i].x - 5, duration: WIGGLE_TIME, ease: 'sine.inOut' }, t + WIGGLE_TIME);
    tl.to(carrierGlyphs[i], { autoAlpha: 0, duration: 0.09, ease: 'power1.in' }, t + 0.02);
    tl.fromTo(g, { autoAlpha: 0, y: 2 }, { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' }, t + 0.02);
  });
  tl.to('.rule', { autoAlpha: 0.75, duration: 0.3 }, BURNISH_START + 0.1);

  // The carrier peels away; the new page settles complete.
  tl.to('[data-sheet]', { autoAlpha: 0, y: -46, x: 26, rotation: 4, duration: 0.35, ease: 'power2.in' }, PEEL_AT);
  tl.to(pencil, { x: '+=44', y: '-=84', autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, PEEL_AT + 0.02);
  tl.to('[data-introb]', { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, PEEL_AT + 0.05);
}

// Measure once the typeface is ready so the pencil lands on true glyph centres.
Promise.race([document.fonts.ready, new Promise((res) => setTimeout(res, 1500))]).then(build);

document.querySelector('.go-btn').addEventListener('click', () => {
  if (!tl || tl.isActive() || tl.progress() > 0) return;
  tl.play();
});
document.querySelector('.again-btn').addEventListener('click', () => {
  if (!tl || tl.isActive()) return;
  tl.restart();
});
window.addEventListener('resize', () => {
  if (!tl) return;
  if (tl.progress() === 0 && !tl.isActive()) {
    tl.kill();
    tl = null;
    build();
  }
});

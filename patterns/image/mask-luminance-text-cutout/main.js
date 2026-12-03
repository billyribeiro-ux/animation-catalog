/**
 * Luminance-mask text cutout.
 *
 * An SVG <mask> holds a black field and two rows of white display type; the photograph
 * carries the mask, so it appears only where the glyphs are bright. Each row is the same
 * phrase twice, one phrase-width apart, and the rows are tweened by exactly one phrase
 * width on an endless repeat — a seamless marquee of cutout letters.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 95; // px per second for the slow row
const SPEED_RATIO = 1.45; // the second row runs this much faster, the other way
// ---------------------------------------------------------------------------------------------

const rows = [
  { g: document.querySelector('[data-row="0"]'), phrase: document.querySelector('[data-row="0"] [data-phrase]'), echo: document.querySelector('[data-row="0"] [data-echo]'), dir: -1, speed: SPEED },
  { g: document.querySelector('[data-row="1"]'), phrase: document.querySelector('[data-row="1"] [data-phrase]'), echo: document.querySelector('[data-row="1"] [data-echo]'), dir: 1, speed: SPEED * SPEED_RATIO },
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  rows.forEach((row) => {
    // One phrase is the loop unit; the echo copy sits one phrase away and fills the seam.
    const span = row.phrase.getComputedTextLength();
    row.echo.setAttribute('x', String(60 + -row.dir * span));
    if (reduced) return;
    gsap.to(row.g, {
      x: row.dir * span,
      duration: span / row.speed,
      ease: 'none',
      repeat: -1,
      modifiers: {
        x: gsap.utils.unitize((x) => parseFloat(x) % span),
      },
    });
  });
});

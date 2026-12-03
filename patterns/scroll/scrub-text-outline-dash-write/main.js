/**
 * Outlined text that writes itself on scroll.
 *
 * The headline is rebuilt as per-glyph SVG <text> nodes after the fonts are ready. Each glyph
 * is ghosted (7% ink) and carries a stroke whose dasharray/dashoffset hide it; the scrubbed
 * timeline walks stroke-dashoffset to zero glyph by glyph — the pen rhythm — then inks each
 * glyph's fill as its stroke completes. A measured flourish underline draws last and the
 * editors' signature fades in. Every glyph reads its progress from the one scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the writing lags behind the scroll
const WRITE_START = 0.06; // timeline position the first glyph starts
const WRITE_SPAN = 0.66; // timeline span the whole word takes
const STROKE_DURATION = 0.1; // duration of one glyph's stroke draw
const INK_DELAY = 0.09; // after its stroke starts, when a glyph's fill inks in
const FLOURISH_AT = 0.78; // timeline position the underline flourish draws
const SIG_AT = 0.88; // timeline position the signature fades in
const DASH = 480; // dash length that safely covers any glyph outline
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.write-track');
const ink = document.querySelector('[data-ink]');
const flourish = document.querySelector('[data-flourish]');
const sig = document.querySelector('[data-sig]');
const svgNS = 'http://www.w3.org/2000/svg';

const LINES = [
  { text: 'Write it', y: 172 },
  { text: 'by hand.', y: 352 },
];

gsap.set(sig, { autoAlpha: 0, y: 8 });

document.fonts.ready.then(() => {
  // Build one <text> per glyph, advancing x by the measured advance width.
  const glyphs = [];
  LINES.forEach((line) => {
    let x = 8;
    for (const ch of line.text) {
      if (ch === ' ') {
        x += 40;
        continue;
      }
      const node = document.createElementNS(svgNS, 'text');
      node.textContent = ch;
      node.setAttribute('x', x.toFixed(1));
      node.setAttribute('y', line.y);
      node.setAttribute('class', 'glyph');
      ink.appendChild(node);
      x += node.getComputedTextLength();
      glyphs.push(node);
    }
  });

  // Hidden stroke + ghost fill before the timeline exists.
  glyphs.forEach((glyph) => {
    gsap.set(glyph, { attr: { 'stroke-dasharray': DASH, 'stroke-dashoffset': DASH, 'fill-opacity': 0.07 } });
  });

  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });

  const stagger = WRITE_SPAN / glyphs.length;
  glyphs.forEach((glyph, i) => {
    const at = WRITE_START + i * stagger;
    timeline.to(glyph, { attr: { 'stroke-dashoffset': 0 }, duration: STROKE_DURATION, ease: 'none' }, at);
    timeline.to(glyph, { attr: { 'fill-opacity': 1 }, duration: 0.07, ease: 'power1.out' }, at + INK_DELAY);
  });

  // A real <path>: measure it and draw the flourish the same way.
  const flourishLength = flourish.getTotalLength();
  gsap.set(flourish, { attr: { 'stroke-dasharray': flourishLength, 'stroke-dashoffset': flourishLength } });
  timeline.to(flourish, { attr: { 'stroke-dashoffset': 0 }, duration: 0.12, ease: 'power1.inOut' }, FLOURISH_AT);

  timeline.to(sig, { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' }, SIG_AT);
});

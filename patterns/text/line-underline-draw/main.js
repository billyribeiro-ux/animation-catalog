/**
 * Line underline draw: each line of a headline (and each ruled statement further down) gets a
 * hand-drawn SVG stroke. The stroke's dash offset follows the scroll, so the line draws itself
 * as the block enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the stroke lags behind the scroll
const START = 'top 88%'; // a block starts drawing when its top crosses 88% of the viewport
const END = 'top 52%'; // ...and has finished by the time it reaches 52%
const STAGGER = 0.35; // timeline time between the lines of one block
const PATH = 'M2 7 C 22 2 40 10 58 5 S 86 8 98 4'; // the stroke, drawn in a 100 x 12 box
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Appends a stroke that spans `width` pixels under `host` and returns its path. */
function mark(host, width) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 12');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('mark');
  svg.style.width = `${Math.round(width)}px`;
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATH);
  path.setAttribute('pathLength', '1');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.appendChild(path);
  host.appendChild(svg);
  return path;
}

/** Width of the text inside a block-level line, which is wider than its text. */
const textWidth = (line) => {
  const range = document.createRange();
  range.selectNodeContents(line);
  return range.getBoundingClientRect().width;
};

const draw = (path, trigger) =>
  gsap.from(path, {
    strokeDashoffset: 1,
    duration: 1,
    ease: 'none',
    scrollTrigger: { trigger, start: START, end: END, scrub: SCRUB },
  });

document.fonts.ready.then(() => {
  if (reduced) {
    document.querySelectorAll('.rule-text, .outro p').forEach((el) => mark(el, el.offsetWidth));
    return;
  }
  document.querySelectorAll('.rule-text, .outro p').forEach((el) => draw(mark(el, el.offsetWidth - 2), el));

  SplitText.create('.title', {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: '.title', start: START, end: END, scrub: SCRUB },
      });
      // One stroke per line, each starting a beat after the previous one.
      self.lines.forEach((line, index) => {
        line.classList.add('u-line');
        tl.add(draw(mark(line, textWidth(line) - 2), '.title'), index * STAGGER);
      });
      return tl;
    },
  });
});

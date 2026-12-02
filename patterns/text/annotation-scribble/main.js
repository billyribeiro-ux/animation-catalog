/**
 * Hand-drawn annotations. Each word marked with data-note gets an inline SVG scribble —
 * circle, underline, arrow, brackets or burst — whose strokes draw themselves in with
 * DrawSVG when the word scrolls into view, like a reader picking up a pencil.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.05; // seconds one scribble takes to draw
const STAGGER = 0.14; // seconds between the strokes of one scribble
const EASE = 'power2.inOut';
const START = 'top 82%'; // when a word gets annotated
const STROKE_WIDTH = 2.4; // pen line width, px
// ---------------------------------------------------------------------------------------------

// Each scribble is a list of path descriptions drawn in a 100 x 44 box stretched over the word.
const SHAPES = {
  circle: {
    box: 'left:-7%; top:-18%; width:114%; height:136%',
    paths: [
      'M 14 24 C 15 10, 42 3, 66 6 C 88 9, 97 22, 82 32 C 64 43, 26 42, 15 31 C 6 21, 26 8, 54 6',
    ],
  },
  underline: {
    box: 'left:-2%; bottom:-16%; width:104%; height:36%',
    paths: [
      'M 2 20 C 22 15, 44 24, 64 19 C 80 15, 92 21, 98 18',
      'M 8 32 C 34 28, 62 35, 94 30',
    ],
  },
  arrow: {
    box: 'left:-52%; top:-72%; width:66%; height:78%',
    paths: [
      'M 4 6 C 28 8, 58 18, 90 36',
      'M 90 36 L 72 32',
      'M 90 36 L 82 20',
    ],
  },
  bracket: {
    box: 'left:-5%; top:-16%; width:110%; height:132%',
    paths: [
      'M 12 4 C 6 8, 9 20, 5 22 C 9 24, 6 36, 12 40',
      'M 88 4 C 94 8, 91 20, 95 22 C 91 24, 94 36, 88 40',
    ],
  },
  burst: {
    box: 'right:-30%; top:-46%; width:42%; height:70%',
    paths: [
      'M 50 4 L 50 40',
      'M 30 10 L 70 34',
      'M 70 10 L 30 34',
      'M 34 22 C 44 18, 56 18, 66 22',
    ],
  },
};
const COLORS = { pencil: '#b3402c', ink: '#2d4c9b', graphite: '#57503e' };

const SVG_NS = 'http://www.w3.org/2000/svg';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-note]').forEach((word) => {
  const shape = SHAPES[word.dataset.note];
  if (!shape) return;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 44');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('scribble');
  svg.setAttribute('style', `position:absolute; ${shape.box}`);
  const color = COLORS[word.dataset.color] || COLORS.pencil;
  const paths = shape.paths.map((d) => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', STROKE_WIDTH);
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(path);
    return path;
  });
  word.appendChild(svg);

  if (reduced) {
    gsap.set(paths, { drawSVG: '100%' });
    return;
  }
  gsap.set(paths, { drawSVG: 0 });
  gsap.to(paths, {
    drawSVG: '100%',
    duration: DURATION,
    ease: EASE,
    stagger: STAGGER,
    scrollTrigger: { trigger: word, start: START, once: true },
  });
  gsap.from(svg, {
    rotation: -4,
    duration: DURATION + 0.2,
    ease: 'power2.out',
    scrollTrigger: { trigger: word, start: START, once: true },
  });
});

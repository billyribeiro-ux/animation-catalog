/**
 * Architectural elevation drawn stroke by stroke, foundation to roof. The draw order is not
 * hand-sequenced: strokes are sorted by how low they sit, so the footings always draw before
 * the parapet. DrawSVG scrubs every stroke across one shared timeline, and a survey line
 * rides the current construction height.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the drawing lags behind the scroll
const DRAW_SPAN = 0.68; // share of the timeline one stroke spends drawing
const STAGGER_SPAN = 0.26; // how far the last stroke lags the first
const NOTES_AT = 0.6; // timeline moment the level annotations begin arriving
// ---------------------------------------------------------------------------------------------

const bottomOf = (node) => {
  const box = node.getBBox();
  return box.y + box.height;
};
const strokes = gsap.utils.toArray('[data-draw]').sort((a, b) => bottomOf(b) - bottomOf(a));
const notes = gsap.utils.toArray('[data-note]');
const scan = document.querySelector('[data-scan]');
const level = document.querySelector('[data-level]');
const pct = document.querySelector('[data-pct]');

gsap.set(strokes, { drawSVG: '0%' });
gsap.set(notes, { opacity: 0 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const y = 700 - p * 520; // survey line rides the construction frontier
      scan.setAttribute('y1', y.toFixed(1));
      scan.setAttribute('y2', y.toFixed(1));
      level.textContent = '+' + (Math.max(0, 640 - y) * 0.0346).toFixed(1) + ' m';
      pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
    },
  },
});

timeline.to(
  strokes,
  {
    drawSVG: '100%',
    duration: DRAW_SPAN,
    stagger: STAGGER_SPAN / (strokes.length - 1),
    ease: 'power1.inOut',
  },
  0.02
);
timeline.to(notes, { opacity: 1, duration: 0.14, stagger: 0.03, ease: 'none' }, NOTES_AT);

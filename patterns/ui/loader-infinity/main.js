/**
 * Infinity loader: a single stroke traces the loop from one tip, rests a beat once complete,
 * then lifts off from the tail, so the symbol is drawn and un-drawn without end.
 *
 * DrawSVG drives the dash pattern of one path. The faint track underneath is the same path, so
 * the loop stays legible even at the instant no stroke is on it.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1.5; // seconds for the stroke to trace the whole loop
const HOLD = 0.35; // seconds the finished loop rests before it un-draws
const ERASE = 1.25; // seconds for the stroke to lift off from the tail
const REST = 0.15; // seconds the bare track rests before the pen returns
const EASE = 'power2.inOut'; // the pen eases in and out of each pass
const CAP = 100; // percent the counter reaches when the sync is done
const CREEP = 40; // seconds the counter takes to get there
const TOTAL = 2410; // episodes in the library
// ---------------------------------------------------------------------------------------------

const stroke = document.querySelector('[data-loop]');
const readout = document.querySelector('[data-readout]');
const count = document.querySelector('[data-count]');

gsap.set(stroke, { drawSVG: '0% 0%' });

gsap
  .timeline({ repeat: -1, repeatDelay: REST })
  .to(stroke, { drawSVG: '0% 100%', duration: DRAW, ease: EASE })
  .to(stroke, { drawSVG: '100% 100%', duration: ERASE, ease: EASE }, `+=${HOLD}`);

const progress = { value: 41 };
gsap.to(progress, {
  value: CAP,
  duration: CREEP,
  ease: 'none',
  onUpdate: () => {
    const percent = Math.floor(progress.value);
    readout.textContent = percent;
    count.textContent = Math.round((TOTAL * percent) / 100).toLocaleString('en-US');
  },
});

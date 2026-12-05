/**
 * Infinite vertical loop. Eight index rows sit on a circuit exactly as tall as the list: as the
 * page scrolls, each row is carried upward and, once it falls off the circuit, is placed back at
 * the far end. The scroll stays native, so nothing is pinned and nothing is hijacked.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the loop lags behind the scroll
const VISIBLE_ROWS = 4.5; // row heights that fill the viewport; a half row keeps both edges moving
const LOOPS = 2.6; // times the list travels past before the page ends
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const rows = [...track.querySelectorAll('[data-row]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.body.classList.add('reduced');
} else {
  const setY = rows.map((row) => gsap.quickSetter(row, 'y', 'px'));
  const wrap = gsap.utils.wrap(0, 1);
  const move = { offset: 0 };

  // The circuit is the list's own height, so row heights and scroll length follow the viewport.
  const size = () => {
    const rowHeight = window.innerHeight / VISIBLE_ROWS;
    track.style.setProperty('--row', `${rowHeight}px`);
    track.style.setProperty('--run', `${rowHeight * rows.length * LOOPS}px`);
  };

  const layout = () => {
    const rowHeight = rows[0].offsetHeight;
    const circuit = rowHeight * rows.length;
    const travel = move.offset * circuit;
    rows.forEach((row, index) => setY[index](wrap((index * rowHeight - travel) / circuit) * circuit));
    readout.textContent = move.offset.toFixed(2);
    fill.style.transform = `scaleX(${move.offset / LOOPS})`;
  };

  ScrollTrigger.addEventListener('refreshInit', size);
  // layout rides on the tween, not the trigger: the scrubbed value keeps easing after the
  // last scroll event, and a trigger onUpdate would freeze the drawn rows one scroll stop
  // behind the readout's target.
  gsap.to(move, {
    offset: LOOPS,
    ease: 'none',
    onUpdate: layout,
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  size();
  layout();
}

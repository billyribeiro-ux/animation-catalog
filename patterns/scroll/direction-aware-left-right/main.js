/**
 * Direction-aware reveals. Every row is wired with a ScrollTrigger that watches both
 * crossings: entering while the page travels down slides the row in from the left,
 * re-entering while it travels up slides it in from the right. Leaving in either
 * direction parks the row on the side it will next arrive from, and a corner badge
 * names the current direction of travel.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 88%'; // when a row begins to arrive
const TRAVEL = 9; // how far a hidden row stands off sideways, % of its own width
const DURATION = 1.1; // seconds a row takes to arrive
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const arrowOut = document.querySelector('[data-arrow]');
const labelOut = document.querySelector('[data-label]');
const rows = [...document.querySelectorAll('[data-row]')];

let direction = 1;
let lastY = window.scrollY;

function onScroll() {
  const y = window.scrollY;
  if (y !== lastY) direction = y > lastY ? 1 : -1;
  lastY = y;
  const down = direction === 1;
  arrowOut.textContent = down ? '↓' : '↑';
  labelOut.textContent = down
    ? 'travelling down — rows enter from the left'
    : 'travelling up — rows enter from the right';
}
window.addEventListener('scroll', onScroll, { passive: true });

for (const row of rows) {
  gsap.set(row, { autoAlpha: 0, xPercent: -TRAVEL }); // parked for a downward arrival
  let tween = null;
  const arrive = (fromDir) => {
    if (tween) tween.kill();
    tween = gsap.fromTo(
      row,
      { autoAlpha: 0, xPercent: fromDir === 1 ? -TRAVEL : TRAVEL },
      { autoAlpha: 1, xPercent: 0, duration: DURATION, ease: EASE }
    );
  };
  const park = (towardDir) => {
    if (tween) tween.kill();
    tween = gsap.to(row, {
      autoAlpha: 0,
      xPercent: towardDir === 1 ? -TRAVEL : TRAVEL,
      duration: 0.4,
      ease: 'power2.in',
    });
  };
  ScrollTrigger.create({
    trigger: row,
    start: START,
    onEnter: () => arrive(1), // scrolled down past the start: in from the left
    onEnterBack: () => arrive(-1), // scrolled back up into it: in from the right
    onLeaveBack: () => park(1), // parked above, ready to enter from the left
    onLeave: () => park(-1), // parked below, ready to re-enter from the right
  });
}

onScroll();

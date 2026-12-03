/**
 * Diagonal ribbon cross type: two diagonal typographic tapes cross at center and scroll
 * continuously in opposite directions with multiply blend contrast at the intersection.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_A = 140; // pixels per second for the dark ribbon (leftward)
const SPEED_B = 165; // pixels per second for the vermilion ribbon (rightward)
// ---------------------------------------------------------------------------------------------

const beltA = document.querySelector('[data-belt="left"]');
const beltB = document.querySelector('[data-belt="right"]');

let widthA = 1;
let widthB = 1;

function measure() {
  widthA = Math.max(1, beltA.scrollWidth / 2);
  widthB = Math.max(1, beltB.scrollWidth / 2);
}

document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

gsap.ticker.add((time) => {
  const xA = -((time * SPEED_A) % widthA);
  const xB = -widthB + ((time * SPEED_B) % widthB);
  gsap.set(beltA, { x: xA });
  gsap.set(beltB, { x: xB });
});

/**
 * Scrambling price reveal. The price sits masked until the visitor asks for it;
 * a click starts a ScrambleText tween restricted to digit glyphs, so every
 * unresolved character cycles through currency digits before the figure locks in
 * from the left. Clicking again re-masks and runs the reveal once more.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const PRICE = '$4,280.00'; // the figure the digits lock onto
const MASKED = '$ ••••.••'; // what the slot shows before a reveal
const DURATION = 2.3; // seconds from first cycle to the locked figure
const CHARS = '0123456789'; // the glyphs cycled while unresolved
const REVEAL_DELAY = 0.4; // seconds of pure cycling before digits begin to lock
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const price = document.querySelector('[data-price]');
const button = document.querySelector('[data-reveal]');

let running = null;

function reveal() {
  if (running) running.kill();
  price.textContent = MASKED;
  running = gsap.to(price, {
    duration: DURATION,
    ease: 'none',
    scrambleText: { text: PRICE, chars: CHARS, revealDelay: REVEAL_DELAY },
    onComplete() {
      running = null;
    },
  });
}

button.addEventListener('click', reveal);

if (reduced) price.textContent = PRICE;

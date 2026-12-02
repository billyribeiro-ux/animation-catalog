/**
 * Infinite logo wall. Each row holds one lane of logos; the lane is cloned once so the two
 * copies butt together, and both are tweened by exactly one lane width (xPercent 0 to -100, or
 * the reverse) on a linear, repeating tween. When the tween loops the copies have swapped
 * places, which is invisible, so the row never shows a seam.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 62; // pixels per second at data-speed="1"
const CELL = 212; // width of one logo cell, kept in step with the CSS so lanes never underfill
// ---------------------------------------------------------------------------------------------

const rows = gsap.utils.toArray('[data-marquee]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let loops = [];

// A second, silent copy of each lane is what makes the loop seamless.
rows.forEach((row) => {
  const copy = row.querySelector('[data-lane]').cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  row.append(copy);
});

function run() {
  loops.forEach((loop) => loop.kill());
  loops = rows.map((row) => {
    const lanes = row.querySelectorAll('[data-lane]');
    const leftward = row.dataset.marquee !== 'right';
    const duration = Math.max(lanes[0].offsetWidth, CELL * lanes[0].children.length) / (SPEED * Number(row.dataset.speed));
    return gsap.fromTo(
      lanes,
      { xPercent: leftward ? 0 : -100 },
      { xPercent: leftward ? -100 : 0, duration, ease: 'none', repeat: -1 },
    );
  });
}

if (!reduced) {
  run();
  window.addEventListener('resize', run);
}

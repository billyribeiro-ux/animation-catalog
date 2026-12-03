/**
 * Diagonal marquee ribbons. Three full-width bands share one tilt (set once on the ribbon,
 * which also keeps the animated track untransformed); each carries its own duplicated group
 * track and runs at its own speed and direction, so the stack reads as one diagonal current
 * whose crossings keep drifting.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SECONDS_A = 26; // seconds per group width, cream band (leftward)
const SECONDS_B = 22; // seconds per group width, orange band (rightward)
const SECONDS_C = 32; // seconds per group width, deep green band (leftward)
// ---------------------------------------------------------------------------------------------

const run = (selector, seconds, direction) => {
  const track = document.querySelector(`${selector} .track`);
  const from = direction === 1 ? -50 : 0;
  gsap.fromTo(track, { xPercent: from }, { xPercent: from - direction * 50, duration: seconds, ease: 'none', repeat: -1 });
};

run('[data-ribbon-a]', SECONDS_A, -1);
run('[data-ribbon-b]', SECONDS_B, 1);
run('[data-ribbon-c]', SECONDS_C, -1);

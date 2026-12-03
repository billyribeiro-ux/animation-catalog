/**
 * Two marquee rows on one poster, travelling in opposite directions. Each track carries two
 * identical groups; the upper loop starts at 0 and slides to -50 (leftward), the lower
 * starts at -50 and slides to 0 (rightward), so both wrap exactly on the seam. Different
 * speeds keep the crossing points drifting, so the composition never repeats exactly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_A_SECONDS = 21; // seconds for the upper band to cross one group width (leftward)
const ROW_B_SECONDS = 27; // seconds for the lower band to cross one group width (rightward)
// ---------------------------------------------------------------------------------------------

const run = (track, seconds, direction) => {
  const from = direction === 1 ? -50 : 0;
  gsap.fromTo(track, { xPercent: from }, { xPercent: from - direction * 50, duration: seconds, ease: 'none', repeat: -1 });
};

run(document.querySelector('[data-row-a]'), ROW_A_SECONDS, -1);
run(document.querySelector('[data-row-b]'), ROW_B_SECONDS, 1);

/**
 * Boom-over-the-wall transition. A crane move, not a cube flip: the foreground parapet slides
 * down through frame on a hard accelerating curve, the rooftop layer splits away in parallax,
 * the far sky barely shifts while the world dollies in slightly — and the new page opens
 * beyond the ridge. Mid-rise the wall is half-descended. Clicking again booms back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOOM = 1.5;         // seconds for the whole boom; everything settles here
const WALL_TRAVEL = 0.42; // wall drop, in viewport heights (leaves frame in the last fifth)
const WALL_EASE = 'power3.in'; // slow rise off the parapet, hard drop at the end of the move
const MID_TRAVEL = 0.44;  // rooftop layer drop, in viewport heights
const FAR_TRAVEL = 0.13;  // sky layer drop, in viewport heights
const DOLLY = 1.07;       // world scale at the top of the boom
// ---------------------------------------------------------------------------------------------

const world = document.querySelector('.world');
const wall = document.querySelector('.wall');
const mid = document.querySelector('.mid');
const far = document.querySelector('.far');
const skyA = document.querySelector('.sky-a');
const copyA = document.querySelector('.copy-a');
const copyB = document.querySelector('.copy-b');

gsap.set(copyB, { autoAlpha: 0, y: 26 });

const tl = gsap.timeline({ paused: true });
tl.to(wall, { y: () => window.innerHeight * WALL_TRAVEL, duration: BOOM, ease: WALL_EASE }, 0)
  .to(mid, { y: () => window.innerHeight * MID_TRAVEL, duration: BOOM, ease: 'power1.inOut' }, 0)
  .to(far, { y: () => window.innerHeight * FAR_TRAVEL, duration: BOOM, ease: 'power1.inOut' }, 0)
  .to(world, { scale: DOLLY, transformOrigin: '50% 60%', duration: BOOM, ease: 'power1.inOut' }, 0)
  .to(skyA, { autoAlpha: 0, duration: 0.35, ease: 'power2.out' }, 0.4)
  .to(copyA, { autoAlpha: 0, y: -18, duration: 0.3, ease: 'power2.in' }, 0.15)
  .to(copyB, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.75);

let up = true;
function toggle() {
  if (up) tl.play();
  else tl.reverse();
  up = !up;
}

// The target button lives on the first view; the way-back button on the second view uses its
// own class so ".play" always resolves to the visible, clickable trigger.
document.querySelectorAll('.play, .play-back').forEach((button) => button.addEventListener('click', toggle));

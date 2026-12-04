/**
 * Louvre slats rotate.
 *
 * A portrait wall is built from fourteen vertical slats, each showing its slice of
 * exposure A on the front and the mirrored slice of exposure B on the back. Entering the
 * wall spins every slat 180 degrees around its own vertical axis in a left-to-right
 * stagger; entering again turns them back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLATS = 14;
const FLIP = 0.9; // seconds one slat takes to turn
const STAGGER = 0.055; // seconds between the starts of neighbouring slats
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');

for (let i = 0; i < SLATS; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  slat.innerHTML = '<div class="a"></div><div class="b"></div>';
  wall.appendChild(slat);
}

const slats = [...wall.children];
const fronts = slats.map((slat) => slat.querySelector('.a'));
const backs = slats.map((slat) => slat.querySelector('.b'));

// Slices are cut from one full-width image per face; the back face shows the mirrored
// column so exposure B lands upright in the grid once its slat has turned.
const layout = () => {
  const width = Math.max(1, wall.clientWidth);
  const slatWidth = width / SLATS;
  const size = `${width}px 100%`;
  slats.forEach((_, i) => {
    fronts[i].style.backgroundSize = size;
    fronts[i].style.backgroundPosition = `${-i * slatWidth}px 0`;
    backs[i].style.backgroundSize = size;
    backs[i].style.backgroundPosition = `${-(SLATS - 1 - i) * slatWidth}px 0`;
  });
};
layout();
window.addEventListener('resize', layout);

let flipped = false;
let tween = null;
wall.addEventListener('pointerenter', () => {
  flipped = !flipped;
  // gsap.killTweensOf(slats) would miss the staggered children, so keep and kill the tween.
  if (tween) tween.kill();
  tween = gsap.to(slats, {
    rotationY: flipped ? 180 : 0,
    duration: FLIP,
    ease: EASE,
    stagger: STAGGER,
  });
});

/**
 * 3D press tactile. A raised keycap depresses on click: the top face travels down over its
 * darker side wall while the ground shadow collapses, then an elastic release springs it
 * back with a small tilt around its bottom edge. A credit counter and an LED flash sell the
 * mechanism.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 16; // px of travel; matches the visible side wall
const PRESS_TIME = 0.3; // seconds going down
const HOLD = 0.5; // seconds held fully depressed
const RELEASE_TIME = 1.2; // seconds for the elastic return
const ELASTIC = [1.05, 0.45]; // overshoot and damping of the spring back
const TILT = 12; // degrees the cap dips forward while pressed
const DIM = 0.75; // brightness of the top face while pressed
// ---------------------------------------------------------------------------------------------

const cap = document.querySelector('.keycap');
const shadow = document.querySelector('.keyshadow');
const flash = document.querySelector('[data-flash]');
const credits = document.querySelector('[data-credits]');

let count = 0;

// The mechanism is powered: the LED breathes while idle.
gsap.to('.led', { opacity: 0.45, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 });

cap.addEventListener('click', () => {
  count += 1;
  credits.textContent = String(count).padStart(2, '0');

  gsap.fromTo(flash, { opacity: 1 }, { opacity: 0, duration: 0.9, ease: 'power2.out', overwrite: true });

  gsap.killTweensOf([cap, shadow]);
  const spring = `elastic.out(${ELASTIC[0]}, ${ELASTIC[1]})`;
  gsap
    .timeline()
    .to(cap, { y: DEPTH, rotationX: TILT, filter: `brightness(${DIM})`, transformPerspective: 520, transformOrigin: '50% 100%', duration: PRESS_TIME, ease: 'power3.in' }, 0)
    .to(shadow, { scaleX: 0.78, opacity: 0.72, duration: PRESS_TIME, ease: 'power3.in' }, 0)
    .to(cap, { y: 0, rotationX: 0, filter: 'brightness(1)', duration: RELEASE_TIME, ease: spring }, PRESS_TIME + HOLD)
    .to(shadow, { scaleX: 1, opacity: 1, duration: RELEASE_TIME, ease: spring }, PRESS_TIME + HOLD);
});

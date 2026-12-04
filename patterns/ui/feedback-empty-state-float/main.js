/**
 * Empty state float. The illustration breathes on a set of layered ambient loops: the whole
 * group rises and falls on a sine wave with a slow tilt, the drop shadow counter-scales so
 * the object reads as weightless, a dashed orbit ring rotates with satellite dots riding it,
 * and a sparkle pulses in place. Everything loops forever with no scroll or pointer needed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLOAT_TIME = 3.2; // seconds for one rise-and-settle of the illustration
const FLOAT_DISTANCE = 13; // px the illustration travels up from its rest point
const TILT = 1.6; // degrees the illustration leans as it floats
const ORBIT_TIME = 26; // seconds for one full lap of the dashed ring and its satellites
const SPARK_TIME = 2.2; // seconds for one sparkle pulse
// ---------------------------------------------------------------------------------------------

const floater = document.querySelector('[data-floater]');
const shadow = document.querySelector('[data-shadow]');
const orbit = document.querySelector('[data-orbit]');
const sheet = document.querySelector('[data-sheet]');
const spark = document.querySelector('[data-spark]');
const spark2 = document.querySelector('[data-spark2]');

// The bob and the tilt run at different speeds so the drift never repeats exactly.
gsap.to(floater, { y: -FLOAT_DISTANCE, duration: FLOAT_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });
gsap.to(floater, { rotation: TILT, duration: FLOAT_TIME * 1.43, ease: 'sine.inOut', yoyo: true, repeat: -1 });

// The shadow flattens and fades as the object rises, then recovers as it settles.
gsap.to(shadow, {
  scaleX: 0.84,
  autoAlpha: 0.5,
  transformOrigin: '50% 50%',
  duration: FLOAT_TIME,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

// The sheet inside the folder lifts a little further than the group, on its own phase.
gsap.to(sheet, { y: -6, duration: FLOAT_TIME * 0.78, ease: 'sine.inOut', yoyo: true, repeat: -1 });

// Dashed ring and the satellite dots ride one slow rotation about the ring's centre.
gsap.to(orbit, { rotation: 360, svgOrigin: '160 116', duration: ORBIT_TIME, ease: 'none', repeat: -1 });

gsap.to(spark, {
  scale: 1.28,
  rotation: 22,
  svgOrigin: '258 75',
  duration: SPARK_TIME,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});
gsap.to(spark2, {
  y: -7,
  autoAlpha: 0.45,
  duration: SPARK_TIME * 0.82,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

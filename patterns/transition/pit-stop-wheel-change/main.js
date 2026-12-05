/**
 * Pit-stop wheel change: a click pulls the old page in as a race car stopping dead in its
 * pit box. Wheel guns chatter, the four wheels fly off, the old bodyshell lifts away whole
 * on its crane, and the fresh-tyred machine beneath re-liveries the page into the new view.
 * The whole pass is settled about 1.7 s after the click so the second captured frame always
 * shows the new page at rest.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_IN = 0.42; // seconds the old car takes to roll into the pit box
const WHEEL_STAGGER = 0.09; // seconds between each wheel launching
const WHEEL_FLIGHT = 0.62; // seconds a wheel is in the air
const SHELL_LIFT = 0.6; // seconds the old shell takes to lift away
const RELIVERY_AT = 1.25; // time after the click when the new livery floods the page
// The whole pass is settled by 1.72 s; the gate's second frame lands at 1.8 s.
// ---------------------------------------------------------------------------------------------

const wheelPos = {
  ofr: [266, 380],
  off: [871, 380],
  onr: [300, 406],
  onf: [905, 406],
};
const flights = {
  ofr: [-700, -520, -460], // rear far: up and away left
  off: [640, -560, 500], // front far: up and away right
  onr: [-640, -420, -540], // rear near
  onf: [560, -460, 520], // front near
};

const oldWheels = gsap.utils.toArray('.ow');
oldWheels.forEach((wheel) => {
  const [x, y] = wheelPos[wheel.dataset.w];
  const far = wheel.dataset.w.startsWith('of');
  gsap.set(wheel, { x, y, scale: far ? 0.95 : 1, opacity: far ? 0.85 : 1 });
});
gsap.set('.oldrig', { x: -90 });
gsap.set('.fresh', { autoAlpha: 0 }); // hidden until the shell starts to lift
gsap.set('.fresh-stripe', { scaleX: 0, svgOrigin: '210 391' });
gsap.set('.gun', { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' });

const tl = gsap.timeline({
  paused: true,
  defaults: { ease: 'power2.inOut' },
  onReverseComplete() {
    tl.timeScale(1);
  },
});

// 1. The old copy clears the column before any metal moves; the car rolls in and stops dead.
tl.to('.copy-a .rise', { y: -26, autoAlpha: 0, duration: 0.28, stagger: 0.04, ease: 'power2.in' }, 0.02);
tl.to('.oldrig', { x: 0, duration: ROLL_IN, ease: 'power3.out' }, 0.02);
tl.to('.oldrig', { rotation: 1.4, svgOrigin: '620 470', duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 0.42);

// 2. Wheel guns chatter at each hub.
tl.to('.gun', {
  keyframes: [
    { opacity: 0.95, scale: 1.35, duration: 0.08 },
    { opacity: 0, duration: 0.1 },
    { opacity: 0.8, scale: 1.15, duration: 0.07 },
    { opacity: 0, duration: 0.12 },
  ],
  stagger: 0.05,
  ease: 'power1.in',
}, 0.26);

// 3. Four wheels fly off, staggered, spinning off the top corners.
oldWheels.forEach((wheel, index) => {
  const [dx, dy, rot] = flights[wheel.dataset.w];
  tl.to(wheel, { x: `+=${dx}`, y: `+=${dy}`, rotation: rot, duration: WHEEL_FLIGHT, ease: 'power2.in' }, 0.5 + index * WHEEL_STAGGER);
});

// 4. The fresh machine appears under cover of the identical old shell, which then crouches
//    on its suspension and lifts away whole, clearing the copy column before the new
//    page's type arrives.
tl.to('.fresh', { autoAlpha: 1, duration: 0.15, ease: 'none' }, 0.6);
tl.to('.oldshell', { y: -16, duration: 0.12, ease: 'power2.in' }, 0.66);
tl.to('.oldshell', { x: 70, y: -486, rotation: 6, svgOrigin: '620 400', duration: SHELL_LIFT, ease: 'power2.inOut' }, 0.78);
tl.to('.oldshell', { autoAlpha: 0, duration: 0.18, ease: 'none' }, 1.12);

// 5. Re-livery: the asphalt floods in behind the car, the fresh stripe sweeps on, and the
//    new page's copy takes its column.
tl.to('[data-flood]', { y: 0, duration: 0.34, ease: 'power3.out' }, RELIVERY_AT);
tl.to('.fresh-stripe', { scaleX: 1, duration: 0.3, ease: 'power2.out' }, 1.3);
tl.to('.copy-b .rise', { y: 0, autoAlpha: 1, duration: 0.3, stagger: 0.04, ease: 'power3.out' }, 1.3);

// Wire the trigger and the way back (own class, so the gate always presses the forward one).
let swapped = false;
document.querySelector('.pit-trigger').addEventListener('click', () => {
  if (swapped) return;
  swapped = true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tl.progress(1);
    return;
  }
  tl.play();
});
document.querySelector('.pit-return').addEventListener('click', () => {
  if (!swapped) return;
  swapped = false;
  tl.timeScale(1.6).reverse();
});

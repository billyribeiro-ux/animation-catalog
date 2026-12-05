/**
 * Flag etiquette as a page transition.
 *
 * The cleat turns, the halyard hauls, and a bunched roll of new cloth rides up the pole,
 * paying the new page out beneath it in snapping waves. In the same beat the old flag
 * slides down and furls into its own roll. Every value is driven from one eased progress,
 * so the whole pass ends inside the capture window and reverses cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOIST_SECONDS = 1.6; // the whole hoist-and-furl pass
const EASE = 'power1.in'; // haul curve; the roll is on the pole, mid-hoist, in the middle frame
const WOBBLE = 2.4; // degrees of skew in the snapping cloth
const CLEAT_TURNS = 560; // degrees the cleat spins during one pass
// ---------------------------------------------------------------------------------------------

const flagOld = document.querySelector('[data-flag-old]');
const flagNew = document.querySelector('[data-flag-new]');
const clothOld = document.querySelector('[data-cloth-old]');
const clothNew = document.querySelector('[data-cloth-new]');
const foldsOld = document.querySelector('[data-folds-old]');
const foldsNew = document.querySelector('[data-folds-new]');
const rollOld = document.querySelector('[data-roll-old]');
const rollNew = document.querySelector('[data-roll-new]');
const cleat = document.querySelector('[data-cleat]');
const button = document.querySelector('[data-go]');

const FLAG_TOP = 10; // vh, resting top edge of a fully hoisted flag
const FULL_H = 80; // vh, flag height when fully unfurled
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

const state = { e: 0 };
let hoisted = false;
let tl = null;

function apply() {
  const e = state.e;
  // the new roll rises up the pole while its cloth pays out below it
  flagNew.style.top = `${lerp(84, FLAG_TOP, e)}vh`;
  flagNew.style.height = `${lerp(6, FULL_H, e)}vh`;
  // the old flag slides down and furls into its own roll
  flagOld.style.top = `${lerp(FLAG_TOP, 72, e)}vh`;
  flagOld.style.height = `${lerp(FULL_H, 8, e)}vh`;
  flagOld.style.opacity = String(1 - sstep((e - 0.8) / 0.2));
  // rolls thin out as their cloth is paid away, then fade
  rollNew.style.transform = `scaleX(${lerp(1, 0.14, e)})`;
  rollNew.style.opacity = String(1 - sstep((e - 0.86) / 0.14));
  rollOld.style.transform = `scaleX(${lerp(0.14, 1, e)})`;
  rollOld.style.opacity = String(1 - sstep((e - 0.86) / 0.14));
  // folds smooth out once the cloth fills
  const fold = lerp(0.9, 0.12, Math.min(1, e * 1.5));
  foldsNew.style.opacity = String(fold);
  foldsOld.style.opacity = String(fold);
  cleat.style.transform = `translateX(-50%) rotate(${e * CLEAT_TURNS}deg)`;
}
apply();

function snapCloth(el, amp) {
  gsap.fromTo(
    el,
    { skewX: 0 },
    {
      keyframes: [{ skewX: amp }, { skewX: -amp * 0.7 }, { skewX: amp * 0.4 }, { skewX: 0 }],
      duration: HOIST_SECONDS,
      ease: 'sine.inOut',
    }
  );
}

button.addEventListener('click', () => {
  if (tl && tl.isActive()) return;
  hoisted = !hoisted;
  button.textContent = hoisted ? 'Run the old colours up' : 'Hoist the new colours';
  tl = gsap.timeline();
  tl.to(state, { e: hoisted ? 1 : 0, duration: HOIST_SECONDS, ease: EASE, onUpdate: apply }, 0);
  if (hoisted) {
    snapCloth(clothNew, WOBBLE);
    snapCloth(clothOld, -WOBBLE * 0.6);
  } else {
    snapCloth(clothOld, WOBBLE * 0.9);
    snapCloth(clothNew, -WOBBLE * 0.5);
  }
});

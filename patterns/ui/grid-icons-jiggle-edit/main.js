/**
 * Home-screen edit jiggle. A tap (or a long press on an icon) puts the springboard into
 * edit mode: every icon starts wobbling around its own center with a staggered phase, a
 * delete badge pops onto each icon and a Done chip appears; Done (or tapping the empty
 * wallpaper) stills everything again with a soft elastic settle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LONG_PRESS_MS = 460; // how long a press must be held before edit mode engages
const WIGGLE_ROTATION = 3.4; // peak tilt of the jiggle, degrees
const WIGGLE_DURATION = 0.36; // seconds for one left-right tilt cycle
const EDIT_SCALE = 1.05; // icon scale while jiggling
// ---------------------------------------------------------------------------------------------

const home = document.querySelector('.home');
const apps = [...document.querySelectorAll('.app')];
const badges = [...document.querySelectorAll('.app-x')];
const chip = document.querySelector('.done-chip');

let editing = false;
const spins = [];

gsap.from(apps, { scale: 0.5, autoAlpha: 0, duration: 0.55, ease: 'back.out(1.7)', stagger: 0.028, delay: 0.08 });

function enterEdit() {
  if (editing) return;
  editing = true;
  chip.classList.add('show');
  gsap.to(chip, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(1.8)' });
  apps.forEach((app) => {
    // Random delay and a slightly different period per icon give the staggered phase.
    spins.push(
      gsap.fromTo(
        app,
        { rotation: -WIGGLE_ROTATION },
        {
          rotation: WIGGLE_ROTATION,
          duration: WIGGLE_DURATION * (0.9 + Math.random() * 0.3),
          delay: Math.random() * WIGGLE_DURATION,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        }
      )
    );
    gsap.to(app, { scale: EDIT_SCALE, duration: 0.32, ease: 'power2.out', overwrite: 'auto' });
  });
  gsap.fromTo(badges, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'back.out(2.2)', stagger: 0.014, overwrite: 'auto' });
}

function exitEdit() {
  if (!editing) return;
  editing = false;
  gsap.to(chip, { autoAlpha: 0, scale: 0.7, duration: 0.25, ease: 'power2.in' });
  spins.forEach((tween) => tween.kill());
  spins.length = 0;
  gsap.to(apps, { rotation: 0, scale: 1, duration: 0.85, ease: 'elastic.out(1, 0.55)', stagger: { each: 0.012, from: 'center' }, overwrite: 'auto' });
  gsap.to(badges, { scale: 0, duration: 0.24, ease: 'back.in(1.8)', overwrite: 'auto' });
}

// A held press also enters edit mode, the way a long press does on a phone.
let holdTimer = null;
home.addEventListener('pointerdown', () => {
  if (editing) return;
  clearTimeout(holdTimer);
  holdTimer = setTimeout(enterEdit, LONG_PRESS_MS);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => home.addEventListener(type, () => clearTimeout(holdTimer)));

home.addEventListener('click', (event) => {
  if (event.target.closest('.done-chip')) {
    exitEdit();
    return;
  }
  if (!editing) enterEdit();
  else if (!event.target.closest('.app')) exitEdit();
});

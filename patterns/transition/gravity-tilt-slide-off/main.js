/**
 * Gravity tilt slide-off. The viewport rig tilts twelve degrees and the old page's layers slide
 * off the lowered edge at different frictions — the base panel leaves first, pictures lag, type
 * hangs on longest. The new page's layers slide in on the level and stack with a rebound.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 12; // degrees the old rig tips
const TILT_END = 0.32; // when the tilt reaches full
const PANEL_START = 0.28; // panels (lowest friction) let go first
const PICTURE_START = 0.42; // pictures lag behind
const TYPE_START = 0.55; // type hangs on longest
const EXIT = 1.7; // slide distance as a multiple of the viewport width
const NEW_START = 0.46; // the new page's base panel starts sliding in
const REBOUND = 1.4; // back.out strength on the incoming stack
const PASS_END = 1.12; // the whole pass is over by here
// ---------------------------------------------------------------------------------------------

const oldRig = document.querySelector('[data-old]');
const newRig = document.querySelector('[data-new]');
const trigger = document.querySelector('[data-trigger]');

const group = (root, mass) => [...root.querySelectorAll(`[data-mass="${mass}"]`)];
const oldPanel = group(oldRig, 'panel');
const oldPicture = group(oldRig, 'picture');
const oldType = group(oldRig, 'type');
const newPanel = group(newRig, 'panel');
const newPicture = group(newRig, 'picture');
const newType = group(newRig, 'type');

gsap.set(newRig.querySelectorAll('[data-mass]'), { x: () => -window.innerWidth * EXIT });

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power1.in' } });
tl.to(oldRig, { rotation: TILT, duration: TILT_END, ease: 'power2.inOut' }, 0)
  .to(oldPanel, { x: () => window.innerWidth * EXIT, duration: 0.34 }, PANEL_START)
  .to(oldPicture, { x: () => window.innerWidth * EXIT, duration: 0.36 }, PICTURE_START)
  .to(oldType, { x: () => window.innerWidth * EXIT, duration: 0.4 }, TYPE_START)
  .to(newPanel, { x: 0, duration: 0.38, ease: `back.out(${REBOUND})` }, NEW_START)
  .to(newPicture, { x: 0, duration: 0.4, ease: `back.out(${REBOUND - 0.1})` }, NEW_START + 0.08)
  .to(newType, { x: 0, duration: 0.42, ease: `back.out(${REBOUND - 0.2})` }, NEW_START + 0.16);

let playing = false;
trigger.addEventListener('click', () => {
  if (playing || tl.isActive()) return;
  playing = true;
  tl.restart();
  tl.eventCallback('onComplete', () => {
    playing = false;
    trigger.textContent = 'Tilt it again';
  });
});

window.addEventListener('resize', () => {
  if (!tl.isActive()) gsap.set(newRig.querySelectorAll('[data-mass]'), { x: () => -window.innerWidth * EXIT });
});

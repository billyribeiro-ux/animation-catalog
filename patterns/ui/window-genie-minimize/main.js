/**
 * Genie minimize. Clicking the window's yellow dot stretches the window tall and narrow,
 * then squashes it into its dock icon (transform-origin aimed at the icon, so the collapse
 * lands exactly there). Clicking the dock icon plays the same timeline backwards. The dock
 * icon keeps a soft pulse while the window lives inside it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GENIE_STRETCH = 0.34; // seconds of the tall stretch before the squash
const STRETCH_Y = 1.3; // how tall the window gets mid-flight
const GENIE_SINK = 0.95; // seconds of the squash into the icon
const SQUEEZE_X = 0.15; // width at touchdown, as a fraction of the window
const SQUEEZE_Y = 0.05; // height at touchdown
const RESTORE_SPEED = 1.6; // reverse plays this much faster
// ---------------------------------------------------------------------------------------------

const win = document.querySelector('[data-win]');
const minBtn = document.querySelector('[data-min]');
const item = document.querySelector('[data-home]');

let home = false;

// Aim the transform origin at the dock icon so the squash collapses toward it.
function aim() {
  const w = win.getBoundingClientRect();
  const i = item.getBoundingClientRect();
  win.style.transformOrigin =
    (i.left + i.width / 2 - w.left).toFixed(1) + 'px ' + Math.max(10, i.top - w.top).toFixed(1) + 'px';
}

const genie = gsap.timeline({
  paused: true,
  onReverseComplete() {
    home = false;
    win.style.transformOrigin = '50% 50%';
  },
});
genie
  .to(win, { scaleY: STRETCH_Y, scaleX: 0.8, duration: GENIE_STRETCH, ease: 'power2.out' })
  .to(win, { scaleY: SQUEEZE_Y, scaleX: SQUEEZE_X, rotation: -3, duration: GENIE_SINK, ease: 'power3.in' })
  .set(win, { autoAlpha: 0 })
  .add(() => {
    home = true;
    item.classList.add('is-home');
  }, '-=0.04')
  .fromTo(item, { scale: 1 }, { scale: 1.24, duration: 0.19, yoyo: true, repeat: 3, ease: 'power1.inOut' });

function minimize() {
  if (home || genie.isActive()) return;
  aim();
  genie.timeScale(1).play();
}

function restore() {
  if (!home || genie.isActive()) return;
  aim();
  item.classList.remove('is-home');
  genie.timeScale(RESTORE_SPEED).reverse();
}

minBtn.addEventListener('click', minimize);
item.addEventListener('click', restore);

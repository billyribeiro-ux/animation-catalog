/**
 * Fullscreen takeover. The trigger button expands into a full-viewport panel via an
 * animated clip-path: the inset starts at the button's own rect (with its pill radius)
 * and every edge tweens to zero, so the dark takeover looks like it grows out of the
 * button. Closing shrinks the window back onto the trigger's rect.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for the expansion; long enough to stay mid-flight in captures
const EASE = 'power4.inOut';
const CLOSE_TIME = 1.0; // seconds for the collapse back onto the button
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-layer]');
const takeover = document.querySelector('[data-takeover]');
const trigger = document.querySelector('[data-open]');

let current = null;
let openNow = false;

const clipFor = (s) => `inset(${s.t}px ${s.r}px ${s.b}px ${s.l}px round ${s.rad}px)`;

function triggerRect() {
  const r = trigger.getBoundingClientRect();
  return {
    t: r.top,
    r: window.innerWidth - r.right,
    b: window.innerHeight - r.bottom,
    l: r.left,
    rad: r.height / 2,
  };
}

function openTakeover() {
  if (current) current.kill();
  openNow = true;
  gsap.set(layer, { visibility: 'visible' });
  const from = triggerRect();
  gsap.set(takeover, { clipPath: clipFor(from) });
  current = gsap.to(from, {
    t: 0,
    r: 0,
    b: 0,
    l: 0,
    rad: 0,
    duration: DURATION,
    ease: EASE,
    onUpdate: () => {
      takeover.style.clipPath = clipFor(from);
    },
  });
}

function closeTakeover() {
  if (current) current.kill();
  const target = triggerRect();
  current = gsap.to(target, {
    t: 0,
    r: 0,
    b: 0,
    l: 0,
    rad: 0,
    duration: CLOSE_TIME,
    ease: 'power3.inOut',
    onUpdate: () => {
      takeover.style.clipPath = clipFor(target);
    },
    onComplete: () => {
      openNow = false;
      gsap.set(layer, { visibility: 'hidden' });
    },
  });
}

// Buttons inside the form should not submit; the close path is the trigger-shaped collapse.
document.querySelectorAll('.takeover button').forEach((el) => {
  if (el.closest('[data-close]')) return;
  el.addEventListener('click', (event) => event.preventDefault());
});

document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', openTakeover));
document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeTakeover));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openNow) closeTakeover();
});

/**
 * Nested drill-down slide. Tapping a parent row slides the parent list out to the left while
 * the matching child panel arrives from the right on the same eased clock, and a back step
 * plays the whole thing in reverse. The breadcrumb tracks the depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.5; // seconds for one drill or one back step
const EASE = 'power3.inOut';
const PUSH = 30; // percent of its own width the parent list travels left
// ---------------------------------------------------------------------------------------------

const parentPanel = document.querySelector('[data-parent]');
const childPanels = [...document.querySelectorAll('[data-child]')];
const crumb = document.querySelector('[data-crumb]');
const crumbChild = document.querySelector('[data-crumb-child]');
const childTitles = {
  appearance: 'Appearance',
  playback: 'Playback',
  notifications: 'Notifications',
};

// Children wait off-stage to the right, hidden.
gsap.set(childPanels, { xPercent: 100, autoAlpha: 0 });

let current = null; // id of the open child panel, if any
let busy = false;

function drill(id) {
  if (busy || current === id) return;
  busy = true;
  current = id;
  const child = childPanels.find((panel) => panel.dataset.child === id);
  crumbChild.textContent = childTitles[id];
  crumb.classList.add('drilled');
  gsap.to(parentPanel, { xPercent: -PUSH, autoAlpha: 0, duration: DURATION, ease: EASE, overwrite: 'auto' });
  gsap.fromTo(
    child,
    { xPercent: 100, autoAlpha: 1 },
    {
      xPercent: 0,
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
      onComplete() {
        busy = false;
      },
    }
  );
  gsap.fromTo(crumbChild, { autoAlpha: 0, x: 10 }, { autoAlpha: 1, x: 0, duration: 0.7, delay: 0.45, ease: 'power2.out', overwrite: 'auto' });
}

function undrill() {
  if (busy || !current) return;
  busy = true;
  const child = childPanels.find((panel) => panel.dataset.child === current);
  current = null;
  gsap.to(parentPanel, { xPercent: 0, autoAlpha: 1, duration: DURATION, ease: EASE, overwrite: 'auto' });
  gsap.to(child, {
    xPercent: 100,
    duration: DURATION,
    ease: EASE,
    overwrite: 'auto',
    onComplete() {
      gsap.set(child, { autoAlpha: 0 });
      busy = false;
    },
  });
  gsap.to(crumbChild, { autoAlpha: 0, x: 10, duration: 0.4, ease: 'power2.in', overwrite: 'auto' });
  gsap.delayedCall(0.4, () => crumb.classList.remove('drilled'));
}

document.querySelectorAll('[data-panel]').forEach((row) => {
  row.addEventListener('click', () => drill(row.dataset.panel));
});
document.querySelectorAll('[data-back]').forEach((button) => {
  button.addEventListener('click', undrill);
});

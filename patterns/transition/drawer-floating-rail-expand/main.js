/**
 * Floating rail expand. A compact icon rail floats over the board; expanding tweens its width
 * while each label slides in from behind its icon with a short stagger and the toggle chevron
 * flips around. Collapsing runs the same moves in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_W = 76; // px, the icon-only rail
const EXPANDED_W = 268; // px, the labeled drawer
const RAIL_EXPAND = 1.5; // seconds the width change takes
const LABEL_STAGGER = 0.07; // seconds between labels sliding in
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const trigger = document.querySelector('[data-trigger]');
const toggleIcon = document.querySelector('[data-toggle-icon]');
const labels = rail.querySelectorAll('[data-label]');

let open = false;
let tl = null;

gsap.set(labels, { x: -10, autoAlpha: 0 }); // matches the CSS resting state

function setOpen(next) {
  if (next === open) return;
  if (tl) tl.kill();
  open = next;
  trigger.setAttribute('aria-expanded', String(next));
  tl = gsap.timeline();
  if (next) {
    tl.to(rail, { width: EXPANDED_W, duration: RAIL_EXPAND, ease: EASE }, 0)
      .to(labels, { x: 0, autoAlpha: 1, duration: 0.85, ease: 'power3.out', stagger: LABEL_STAGGER }, 0.55)
      .to(toggleIcon, { rotation: 180, duration: RAIL_EXPAND, ease: EASE }, 0);
  } else {
    tl.to(labels, { x: -10, autoAlpha: 0, duration: 0.3, ease: 'power2.in', stagger: 0.02 }, 0)
      .to(rail, { width: COLLAPSED_W, duration: RAIL_EXPAND * 0.8, ease: EASE }, 0.15)
      .to(toggleIcon, { rotation: 0, duration: RAIL_EXPAND * 0.8, ease: EASE }, 0.15);
  }
}

trigger.addEventListener('click', () => setOpen(!open));

/**
 * Dropdown origin expand: anchors transform-origin directly to the trigger corner and
 * combines scale with an animated CSS clip-path inset so the panel unfurls seamlessly out
 * of its trigger button while items stagger into focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // seconds for the panel to expand from the trigger origin
const START_SCALE = 0.7; // initial scale at the trigger corner before unfurling
const EASE = 'power2.inOut'; // symmetric curve keeping the clip & scale visibly mid-flight
const ITEM_STAGGER = 0.08; // seconds between successive menu items
// ---------------------------------------------------------------------------------------------

const root = document.querySelector('[data-dropdown-root]');
const trigger = document.querySelector('[data-dropdown-trigger]');
const chevron = document.querySelector('[data-chevron]');
const panel = document.querySelector('[data-dropdown-panel]');
const items = [...panel.querySelectorAll('[data-menu-item]')];

let open = false;

gsap.set(panel, {
  autoAlpha: 0,
  scale: START_SCALE,
  y: -10,
  clipPath: 'inset(0% 0% 100% 0% round 16px)',
});
gsap.set(items, { opacity: 0, y: -10 });

const tl = gsap.timeline({
  paused: true,
  onStart() {
    panel.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  },
  onReverseComplete() {
    panel.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  },
});

tl.to(
  panel,
  {
    autoAlpha: 1,
    scale: 1,
    y: 0,
    clipPath: 'inset(0% 0% 0% 0% round 16px)',
    duration: DURATION,
    ease: EASE,
  },
  0
)
  .to(
    chevron,
    {
      rotate: 225,
      y: 2,
      duration: DURATION * 0.7,
      ease: EASE,
    },
    0
  )
  .to(
    items,
    {
      opacity: 1,
      y: 0,
      duration: 0.65,
      stagger: ITEM_STAGGER,
      ease: 'power2.out',
    },
    DURATION * 0.36
  );

function toggle() {
  open = !open;
  if (open) {
    tl.play();
  } else {
    tl.reverse();
  }
}

function close() {
  if (!open) return;
  open = false;
  tl.reverse();
}

trigger.addEventListener('click', (event) => {
  event.stopPropagation();
  toggle();
});

items.forEach((item) => {
  if (item.tagName === 'BUTTON') {
    item.addEventListener('click', close);
  }
});

document.addEventListener('click', (event) => {
  if (!root.contains(event.target)) close();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});

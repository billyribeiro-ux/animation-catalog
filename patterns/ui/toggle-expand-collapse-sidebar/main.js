/**
 * Toggle expand/collapse sidebar: a single reversible GSAP timeline coordinates the sidebar
 * width contraction into an icon rail, fades and nudges text labels out during the first half,
 * rotates the toggle chevron, and lets the fluid dashboard canvas expand smoothly beside it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPANDED_WIDTH = 268; // sidebar width in pixels when open
const COLLAPSED_WIDTH = 76; // compact icon-rail width in pixels when collapsed
const DURATION = 1.55; // seconds for the full expand or collapse move
const LABEL_SHIFT = -12; // subtle horizontal offset in pixels as text labels fade out
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const sidebar = document.querySelector('[data-sidebar]');
const toggleBtn = document.querySelector('[data-toggle-sidebar]');
const toggleLabel = document.querySelector('[data-toggle-label]');
const chevron = document.querySelector('[data-chevron]');
const modeChip = document.querySelector('[data-mode-chip]');
const fadeEls = [...document.querySelectorAll('[data-fade-el]')];
const navItems = [...document.querySelectorAll('[data-nav]')];

let collapsed = false;
const state = { width: EXPANDED_WIDTH };

function updateReadout() {
  const px = Math.round(state.width);
  const label = px <= COLLAPSED_WIDTH + 4 ? 'Collapsed' : px >= EXPANDED_WIDTH - 4 ? 'Expanded' : 'Resizing';
  modeChip.textContent = `${label} · ${px}px`;
}

// One paused timeline represents expanded (progress 0) to collapsed (progress 1).
const timeline = gsap.timeline({ paused: true });

timeline.to(
  sidebar,
  {
    width: COLLAPSED_WIDTH,
    duration: DURATION,
    ease: EASE,
  },
  0,
);

timeline.to(
  state,
  {
    width: COLLAPSED_WIDTH,
    duration: DURATION,
    ease: EASE,
    onUpdate: updateReadout,
  },
  0,
);

timeline.to(
  chevron,
  {
    rotation: 180,
    duration: DURATION * 0.75,
    ease: EASE,
  },
  0.08,
);

timeline.to(
  fadeEls,
  {
    autoAlpha: 0,
    x: LABEL_SHIFT,
    duration: DURATION * 0.42,
    stagger: 0.015,
    ease: 'power2.inOut',
  },
  0,
);

toggleBtn.addEventListener('click', () => {
  collapsed = !collapsed;
  toggleBtn.setAttribute('aria-expanded', String(!collapsed));
  toggleLabel.textContent = collapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
  if (collapsed) {
    timeline.play();
  } else {
    timeline.reverse();
  }
});

navItems.forEach((item) => {
  item.addEventListener('click', () => {
    navItems.forEach((other) => other.classList.toggle('is-active', other === item));
  });
});

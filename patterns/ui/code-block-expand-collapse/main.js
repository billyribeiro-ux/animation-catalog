/**
 * Code block expand/collapse: animates the viewport height between a collapsed preview
 * and the full measured snippet while fading the bottom gradient veil and rotating the chevron.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSED_HEIGHT = 176; // px height when collapsed
const DURATION = 1.6; // seconds to expand or collapse
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const code = document.querySelector('[data-code]');
const veil = document.querySelector('[data-veil]');
const toggleBtn = document.querySelector('[data-toggle]');
const label = document.querySelector('[data-label]');
const chevron = document.querySelector('[data-chevron]');

let expanded = false;

gsap.set(viewport, { height: COLLAPSED_HEIGHT });

function setExpanded(next) {
  expanded = next;
  const fullHeight = code.scrollHeight;
  toggleBtn.setAttribute('aria-expanded', String(expanded));
  label.textContent = expanded ? 'Collapse snippet' : 'Expand full snippet';

  gsap.killTweensOf([viewport, veil, chevron]);
  gsap.to(viewport, {
    height: expanded ? fullHeight : COLLAPSED_HEIGHT,
    duration: DURATION,
    ease: EASE,
  });
  gsap.to(veil, {
    autoAlpha: expanded ? 0 : 1,
    duration: DURATION * 0.65,
    ease: 'power2.out',
  });
  gsap.to(chevron, {
    rotation: expanded ? 180 : 0,
    duration: DURATION * 0.5,
    ease: 'power2.inOut',
  });
}

toggleBtn.addEventListener('click', () => setExpanded(!expanded));

window.addEventListener('resize', () => {
  if (expanded) gsap.set(viewport, { height: code.scrollHeight });
});

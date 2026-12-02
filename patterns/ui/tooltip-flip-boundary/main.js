/**
 * Tooltip Flip Boundary.
 * Measures available clearance between the anchor and viewport boundaries (accounting for
 * the fixed header) and smoothly flips the tooltip between top and bottom placements while
 * clamping its horizontal position and keeping its arrow locked to the anchor center.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PREFERRED_PLACEMENT = 'top'; // default side when enough clearance exists
const OFFSET = 14; // gap in px between anchor edge and tooltip
const BOUNDARY_PAD = 36; // minimum clearance in px from viewport and fixed header
const HEADER_HEIGHT = 64; // height in px of the fixed top navigation bar
const FLIP_DURATION = 0.42; // seconds for the flip spring transition
const FLIP_EASE = 'power3.out';
const FLIP_TRAVEL = 14; // px kick from the anchor edge on flip
// ---------------------------------------------------------------------------------------------

const tooltip = document.querySelector('[data-tooltip]');
const arrow = document.querySelector('[data-arrow]');
const tipTitle = document.querySelector('[data-tip-title]');
const tipBody = document.querySelector('[data-tip-body]');
const tipMeta = document.querySelector('[data-tip-meta]');
const tipBadge = document.querySelector('[data-tip-badge]');
const tipClearance = document.querySelector('[data-tip-clearance]');
const anchors = [...document.querySelectorAll('[data-tip-anchor]')];

let activeAnchor = anchors[0];
let currentPlacement = null;
let flipTween = null;

function setAnchorContent(anchor) {
  anchors.forEach((btn) => btn.classList.toggle('is-active', btn === anchor));
  tipTitle.textContent = anchor.dataset.title;
  tipBody.textContent = anchor.dataset.body;
  tipMeta.textContent = anchor.dataset.meta;
}

function positionTooltip(animateFlip = true) {
  const rect = activeAnchor.getBoundingClientRect();
  const tipW = tooltip.offsetWidth;
  const tipH = tooltip.offsetHeight;

  const spaceAbove = rect.top - HEADER_HEIGHT - BOUNDARY_PAD;
  const spaceBelow = window.innerHeight - rect.bottom - BOUNDARY_PAD;
  const needed = tipH + OFFSET;

  let placement = PREFERRED_PLACEMENT;
  if (placement === 'top' && spaceAbove < needed && spaceBelow > spaceAbove) {
    placement = 'bottom';
  } else if (placement === 'bottom' && spaceBelow < needed && spaceAbove > spaceBelow) {
    placement = 'top';
  }

  const rawX = rect.left + rect.width / 2 - tipW / 2;
  const x = Math.max(BOUNDARY_PAD, Math.min(window.innerWidth - tipW - BOUNDARY_PAD, rawX));
  const y = placement === 'top' ? rect.top - tipH - OFFSET : rect.bottom + OFFSET;

  const arrowX = Math.max(20, Math.min(tipW - 20, rect.left + rect.width / 2 - x));
  arrow.style.left = `${arrowX}px`;

  tipBadge.textContent = placement.toUpperCase();
  const clearance = Math.max(0, Math.round(placement === 'top' ? spaceAbove : spaceBelow));
  tipClearance.textContent = `${clearance}px ${placement === 'top' ? 'above' : 'below'}`;

  const flipped = currentPlacement !== null && currentPlacement !== placement;
  currentPlacement = placement;
  tooltip.dataset.placement = placement;

  if (flipped && animateFlip) {
    if (flipTween) flipTween.kill();
    const startY = placement === 'bottom' ? y - FLIP_TRAVEL : y + FLIP_TRAVEL;
    flipTween = gsap.fromTo(
      tooltip,
      { x, y: startY, scale: 0.94, opacity: 0.8 },
      { x, y, scale: 1, opacity: 1, duration: FLIP_DURATION, ease: FLIP_EASE, overwrite: 'auto' },
    );
  } else {
    if (flipTween && flipTween.isActive()) {
      gsap.set(tooltip, { x, y });
    } else {
      gsap.set(tooltip, { x, y, scale: 1, opacity: 1 });
    }
  }
}

anchors.forEach((anchor) => {
  const activate = () => {
    if (activeAnchor === anchor) return;
    activeAnchor = anchor;
    currentPlacement = null;
    setAnchorContent(anchor);
    positionTooltip(false);
    gsap.fromTo(tooltip, { scale: 0.96, opacity: 0.7 }, { scale: 1, opacity: 1, duration: 0.25, ease: FLIP_EASE });
  };
  anchor.addEventListener('pointerenter', activate);
  anchor.addEventListener('focus', activate);
  anchor.addEventListener('click', activate);
});

setAnchorContent(activeAnchor);
positionTooltip(false);

window.addEventListener('scroll', () => positionTooltip(true), { passive: true });
window.addEventListener('resize', () => positionTooltip(false));

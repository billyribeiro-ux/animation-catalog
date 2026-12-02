/**
 * Popover Arrow Morph.
 * A single persistent popover glides between anchors of different placements (bottom, left,
 * top, right) while its arrow slides smoothly around the popover perimeter and rotates to
 * point directly at the newly active trigger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_DURATION = 1.85; // seconds for the popover body to travel to the new anchor
const ARROW_DURATION = 1.7; // seconds for the arrow to slide and rotate to its new edge
const EASE = 'power2.inOut';
const GAP = 18; // gap in px between anchor and popover edge
const ARROW_SIZE = 14; // width and height in px of the rotated arrow square
const VIEWPORT_PAD = 16; // minimum margin in px from viewport edges
// ---------------------------------------------------------------------------------------------

const PANELS = {
  type: {
    title: 'Typography Scale',
    desc: 'Display headings use Mona Sans with optical tracking tightened at large viewport widths.',
    rows: [
      ['Display', '44px / 1.04'],
      ['Body', '15px / 1.55'],
      ['Tracking', '-0.03em'],
    ],
  },
  color: {
    title: 'Color Tokens',
    desc: 'Semantic surface tokens keep contrast above 7:1 across dark canvas layers and dialogs.',
    rows: [
      ['Accent', '#6E7BFF'],
      ['Surface', '#1A1F2D'],
      ['Contrast', '11.4 : 1'],
    ],
  },
  motion: {
    title: 'Motion Curve',
    desc: 'Shared cubic timing keeps floating surfaces coupled to pointer intent without overshoot.',
    rows: [
      ['Curve', 'power2.inOut'],
      ['Duration', '420 ms'],
      ['Stagger', '45 ms'],
    ],
  },
  grid: {
    title: 'Spacing Grid',
    desc: 'Baseline rhythm follows a 4px sub-grid with 26px canvas guides for layout alignment.',
    rows: [
      ['Base Unit', '4 px'],
      ['Card Padding', '36 px'],
      ['Corner Radius', '18 px'],
    ],
  },
};

const popover = document.querySelector('[data-popover]');
const arrow = document.querySelector('[data-arrow]');
const popInner = document.querySelector('[data-pop-inner]');
const popTitle = document.querySelector('[data-pop-title]');
const popPlace = document.querySelector('[data-pop-place]');
const popDesc = document.querySelector('[data-pop-desc]');
const popRows = document.querySelector('[data-pop-rows]');
const status = document.querySelector('[data-status]');
const anchors = [...document.querySelectorAll('[data-anchor]')];

let activeAnchor = anchors[0];
let moveTl = null;

function renderPanel(key, placement) {
  const data = PANELS[key];
  popTitle.textContent = data.title;
  popPlace.textContent = placement.toUpperCase();
  popDesc.textContent = data.desc;
  popRows.innerHTML = data.rows
    .map(([label, val]) => `<div class="pop-row"><span>${label}</span><b>${val}</b></div>`)
    .join('');
  status.textContent = `Active: ${data.title} · ${placement}`;
}

function computeGeometry(anchor) {
  const rect = anchor.getBoundingClientRect();
  const placement = anchor.dataset.placement;
  const popW = popover.offsetWidth;
  const popH = popover.offsetHeight;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let x = 0;
  let y = 0;
  if (placement === 'bottom') {
    x = cx - popW / 2;
    y = rect.bottom + GAP;
  } else if (placement === 'top') {
    x = cx - popW / 2;
    y = rect.top - popH - GAP;
  } else if (placement === 'left') {
    x = rect.left - popW - GAP;
    y = cy - popH / 2;
  } else {
    x = rect.right + GAP;
    y = cy - popH / 2;
  }

  x = Math.max(VIEWPORT_PAD, Math.min(window.innerWidth - popW - VIEWPORT_PAD, x));
  y = Math.max(VIEWPORT_PAD, Math.min(window.innerHeight - popH - VIEWPORT_PAD, y));

  const half = ARROW_SIZE / 2;
  let ax = 0;
  let ay = 0;
  let rotation = 45;

  if (placement === 'bottom') {
    ax = Math.max(26, Math.min(popW - 26, cx - x)) - half;
    ay = -half;
    rotation = 45;
  } else if (placement === 'left') {
    ax = popW - half;
    ay = Math.max(26, Math.min(popH - 26, cy - y)) - half;
    rotation = 135;
  } else if (placement === 'top') {
    ax = Math.max(26, Math.min(popW - 26, cx - x)) - half;
    ay = popH - half;
    rotation = 225;
  } else {
    ax = -half;
    ay = Math.max(26, Math.min(popH - 26, cy - y)) - half;
    rotation = 315;
  }

  return { x, y, ax, ay, rotation, placement };
}

function moveToAnchor(anchor, immediate = false) {
  activeAnchor = anchor;
  anchors.forEach((btn) => btn.classList.toggle('is-active', btn === anchor));

  if (immediate) {
    renderPanel(anchor.dataset.anchor, anchor.dataset.placement);
    const g = computeGeometry(anchor);
    gsap.set(popover, { x: g.x, y: g.y });
    gsap.set(arrow, { x: g.ax, y: g.ay, rotation: g.rotation });
    return;
  }

  if (moveTl) moveTl.kill();
  const g = computeGeometry(anchor);

  moveTl = gsap.timeline();
  moveTl.to(popover, { x: g.x, y: g.y, duration: MOVE_DURATION, ease: EASE }, 0);
  moveTl.to(
    arrow,
    { x: g.ax, y: g.ay, rotation: `${g.rotation}_short`, duration: ARROW_DURATION, ease: EASE },
    0,
  );
  moveTl.to(popInner, { opacity: 0.25, duration: MOVE_DURATION * 0.3, ease: 'power1.in' }, 0);
  moveTl.call(() => renderPanel(anchor.dataset.anchor, g.placement), null, MOVE_DURATION * 0.34);
  moveTl.to(popInner, { opacity: 1, duration: MOVE_DURATION * 0.45, ease: 'power2.out' }, MOVE_DURATION * 0.38);
}

anchors.forEach((anchor) => {
  anchor.addEventListener('click', () => {
    if (anchor === activeAnchor) return;
    moveToAnchor(anchor, false);
  });
});

moveToAnchor(activeAnchor, true);
window.addEventListener('resize', () => moveToAnchor(activeAnchor, true));

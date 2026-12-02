/**
 * Diamond expand transition.
 *
 * The incoming view sits above the outgoing view and expands outward from the viewport center
 * through a 45-degree diamond clip-path polygon. Exact Manhattan radius (w + h) / 2 ensures
 * all four corners clear cleanly while double brass SVG strokes trace the expanding edges.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.32; // seconds for the diamond to expand across the full viewport
const LEAD_IN = 0.16; // brief center bloom before the main expansion
const EASE = 'power2.inOut'; // pacing curve of the diamond expansion
const ECHO_RATIO = 0.88; // relative scale of the trailing inner brass diamond outline
const IMAGE_ZOOM = 1.09; // starting scale of the incoming artwork as it reveals
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const svg = document.querySelector('[data-diamond-svg]');
const polyOuter = document.querySelector('[data-poly-outer]');
const polyInner = document.querySelector('[data-poly-inner]');

let activeIndex = 0;
let busy = false;
let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let maxRadius = 1;
let enteringView = null;

const state = { progress: 0 };

function diamondPoints(radius) {
  const top = `${cx.toFixed(1)},${(cy - radius).toFixed(1)}`;
  const right = `${(cx + radius).toFixed(1)},${cy.toFixed(1)}`;
  const bottom = `${cx.toFixed(1)},${(cy + radius).toFixed(1)}`;
  const left = `${(cx - radius).toFixed(1)},${cy.toFixed(1)}`;
  return `${top} ${right} ${bottom} ${left}`;
}

function diamondClip(radius) {
  return `polygon(${cx.toFixed(1)}px ${(cy - radius).toFixed(1)}px, ${(cx + radius).toFixed(1)}px ${cy.toFixed(1)}px, ${cx.toFixed(1)}px ${(cy + radius).toFixed(1)}px, ${(cx - radius).toFixed(1)}px ${cy.toFixed(1)}px)`;
}

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  cx = width * 0.5;
  cy = height * 0.5;
  // For |x - cx| + |y - cy| <= r to contain every corner, r must reach (width + height) / 2.
  maxRadius = (width + height) * 0.5 + 8;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  if (busy && enteringView) renderDiamond();
}

function renderDiamond() {
  const r = state.progress * maxRadius;
  enteringView.style.clipPath = diamondClip(r);
  polyOuter.setAttribute('points', diamondPoints(r));
  polyInner.setAttribute('points', diamondPoints(Math.max(0, r * ECHO_RATIO)));
}

function runDiamond() {
  if (busy) return;
  busy = true;

  const outgoing = views[activeIndex];
  const nextIndex = (activeIndex + 1) % views.length;
  enteringView = views[nextIndex];
  const incomingImg = enteringView.querySelector('.folio img');

  state.progress = 0;
  enteringView.classList.add('is-entering');
  svg.style.visibility = 'visible';
  gsap.set(incomingImg, { scale: IMAGE_ZOOM });
  renderDiamond();

  const timeline = gsap.timeline({
    onUpdate: renderDiamond,
    onComplete() {
      outgoing.classList.remove('is-active');
      enteringView.classList.remove('is-entering');
      enteringView.classList.add('is-active');
      enteringView.style.clipPath = 'none';
      svg.style.visibility = 'hidden';
      activeIndex = nextIndex;
      trigger.classList.toggle('is-light', activeIndex === 1);
      triggerLabel.textContent = activeIndex === 0 ? 'Reveal Facet' : 'Previous Facet';
      enteringView = null;
      busy = false;
    },
  });

  timeline
    .to(state, {
      progress: 0.08,
      duration: LEAD_IN,
      ease: 'power2.out',
    }, 0)
    .to(state, {
      progress: 1,
      duration: DURATION,
      ease: EASE,
    }, LEAD_IN)
    .to(incomingImg, {
      scale: 1,
      duration: LEAD_IN + DURATION,
      ease: 'power2.out',
    }, 0);
}

trigger.addEventListener('click', runDiamond);
window.addEventListener('resize', layout);
layout();

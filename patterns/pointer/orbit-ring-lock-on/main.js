/**
 * Orbit ring lock-on: hovering any of four target nodes snaps a counter-rotating dashed SVG
 * targeting reticle and alignment crosshairs cleanly onto the active node.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_DURATION = 0.42; // seconds for the reticle to glide and lock onto a node
const SNAP_EASE = 'back.out(1.45)'; // crisp magnetic overshoot on target acquisition
const OUTER_SPIN = 12; // seconds per full clockwise rotation of the outer dashed ring
const INNER_SPIN = 7.5; // seconds per full counter-clockwise rotation of the inner dashed ring
const CAPTURE_RADIUS = 135; // px hover proximity radius around each target node
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const nodes = [...document.querySelectorAll('[data-node]')];
const reticle = document.querySelector('[data-reticle]');
const outerRing = document.querySelector('[data-outer-ring]');
const innerRing = document.querySelector('[data-inner-ring]');
const brackets = document.querySelector('[data-brackets]');
const crossH = document.querySelector('[data-cross-h]');
const crossV = document.querySelector('[data-cross-v]');
const statusEl = document.querySelector('[data-status]');
const targetEl = document.querySelector('[data-target]');
const bearingEl = document.querySelector('[data-bearing]');

let activeNode = null;
let snapTween = null;
let bracketTween = null;

// Continuous counter-rotation for the outer and inner dashed reticle rings.
gsap.to(outerRing, {
  rotation: 360,
  duration: OUTER_SPIN,
  repeat: -1,
  ease: 'none',
  svgOrigin: '88 88',
});
gsap.to(innerRing, {
  rotation: -360,
  duration: INNER_SPIN,
  repeat: -1,
  ease: 'none',
  svgOrigin: '88 88',
});

function nodeCenter(node) {
  const fRect = field.getBoundingClientRect();
  const nRect = node.getBoundingClientRect();
  return {
    x: nRect.left - fRect.left + nRect.width * 0.5,
    y: nRect.top - fRect.top + nRect.height * 0.5,
    fx: (nRect.left - fRect.left + nRect.width * 0.5) / Math.max(1, fRect.width),
    fy: (nRect.top - fRect.top + nRect.height * 0.5) / Math.max(1, fRect.height),
  };
}

function parkStandby(immediate = false) {
  const fRect = field.getBoundingClientRect();
  const x = fRect.width * 0.78;
  const y = fRect.height * 0.44;
  activeNode = null;
  nodes.forEach((n) => n.classList.remove('is-active'));
  statusEl.textContent = 'Standby';
  statusEl.classList.remove('is-locked');
  targetEl.textContent = 'None';
  bearingEl.textContent = '---.-°';
  crossH.setAttribute('opacity', '0');
  crossV.setAttribute('opacity', '0');
  const vars = { x, y, scale: 1.38, opacity: 0.28 };
  if (immediate) {
    gsap.set(reticle, vars);
    gsap.set(brackets, { scale: 1.18, svgOrigin: '88 88' });
  } else {
    if (snapTween) snapTween.kill();
    snapTween = gsap.to(reticle, { ...vars, duration: 0.5, ease: 'power3.out' });
    if (bracketTween) bracketTween.kill();
    bracketTween = gsap.to(brackets, { scale: 1.18, duration: 0.45, ease: 'power2.out', svgOrigin: '88 88' });
  }
}

function lockOnto(node) {
  if (activeNode === node) return;
  activeNode = node;
  nodes.forEach((n) => n.classList.toggle('is-active', n === node));

  const pos = nodeCenter(node);
  if (snapTween) snapTween.kill();
  snapTween = gsap.to(reticle, {
    x: pos.x,
    y: pos.y,
    scale: 1,
    opacity: 1,
    duration: SNAP_DURATION,
    ease: SNAP_EASE,
  });

  if (bracketTween) bracketTween.kill();
  bracketTween = gsap.fromTo(
    brackets,
    { scale: 1.24, svgOrigin: '88 88' },
    { scale: 0.94, duration: SNAP_DURATION * 0.95, ease: 'power3.out', svgOrigin: '88 88' },
  );

  crossH.setAttribute('y1', (pos.fy * 500).toFixed(1));
  crossH.setAttribute('y2', (pos.fy * 500).toFixed(1));
  crossV.setAttribute('x1', (pos.fx * 1000).toFixed(1));
  crossV.setAttribute('x2', (pos.fx * 1000).toFixed(1));
  crossH.setAttribute('opacity', '1');
  crossV.setAttribute('opacity', '1');

  statusEl.textContent = 'Locked';
  statusEl.classList.add('is-locked');
  targetEl.textContent = node.dataset.id;
  bearingEl.textContent = node.dataset.bearing;
}

nodes.forEach((node) => {
  node.addEventListener('pointerenter', () => lockOnto(node));
  node.addEventListener('focus', () => lockOnto(node));
});

field.addEventListener('pointermove', (event) => {
  const fRect = field.getBoundingClientRect();
  const px = event.clientX - fRect.left;
  const py = event.clientY - fRect.top;
  let nearest = null;
  let minDist = CAPTURE_RADIUS;
  for (const node of nodes) {
    const pos = nodeCenter(node);
    const d = Math.hypot(px - pos.x, py - pos.y);
    if (d < minDist) {
      minDist = d;
      nearest = node;
    }
  }
  if (nearest) lockOnto(nearest);
});

field.addEventListener('pointerleave', () => parkStandby(false));

window.addEventListener('resize', () => {
  if (activeNode) {
    const pos = nodeCenter(activeNode);
    gsap.set(reticle, { x: pos.x, y: pos.y });
  } else {
    parkStandby(true);
  }
});

parkStandby(true);

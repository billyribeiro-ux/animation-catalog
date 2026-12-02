/**
 * Camera shutter transition.
 *
 * Ten overlapping mechanical blades pivot around pins on a circle outside the viewport.
 * Clicking the shutter button swings the blades inward to a complete dark seal, swaps the
 * active plate, and retracts the diaphragm open to reveal the next view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 10; // number of overlapping leaf blades
const OPEN_ANGLE = 70; // degrees each blade swings outward when fully open
const CLOSE_DURATION = 0.56; // seconds to snap the shutter shut
const HOLD_DURATION = 0.06; // brief mechanical dwell at full closure
const OPEN_DURATION = 1.02; // seconds to retract the blades open
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const svg = document.querySelector('[data-shutter]');
const bladesGroup = document.querySelector('[data-blades]');
const apertureRing = document.querySelector('[data-aperture-ring]');

let activeIndex = 0;
let busy = false;
let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let ringRadius = 1;

const blades = [];
for (let index = 0; index < BLADE_COUNT; index++) {
  const group = document.createElementNS(SVG_NS, 'g');
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('fill', 'url(#bladeGrad)');
  poly.setAttribute('stroke', 'rgba(240, 236, 228, 0.24)');
  poly.setAttribute('stroke-width', '1.25');
  const edge = document.createElementNS(SVG_NS, 'line');
  edge.setAttribute('stroke', 'rgba(255, 255, 255, 0.28)');
  edge.setAttribute('stroke-width', '1');
  group.appendChild(poly);
  group.appendChild(edge);
  bladesGroup.appendChild(group);
  blades.push({ group, poly, edge, baseDeg: (index * 360) / BLADE_COUNT });
}

const state = { angle: OPEN_ANGLE };

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  cx = width * 0.5;
  cy = height * 0.5;
  ringRadius = Math.hypot(cx, cy) * 1.18;

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  // Local blade polygon with pivot at (0, 0) on the outer ring and straight leading edge
  // running along y = -3 from the pivot across the center to -1.35 * R.
  const len = ringRadius * 1.42;
  const sweep = ringRadius * 1.12;
  const points = [
    `${ringRadius * 0.15},-3`,
    `${-len},-3`,
    `${-len * 0.78},${sweep}`,
    `${ringRadius * 0.22},${sweep * 0.85}`,
  ].join(' ');

  for (const blade of blades) {
    blade.poly.setAttribute('points', points);
    blade.edge.setAttribute('x1', String(ringRadius * 0.12));
    blade.edge.setAttribute('y1', '-2');
    blade.edge.setAttribute('x2', String(-len));
    blade.edge.setAttribute('y2', '-2');
  }

  apertureRing.setAttribute('cx', String(cx));
  apertureRing.setAttribute('cy', String(cy));
  renderBlades();
}

function renderBlades() {
  const angle = state.angle;
  const rad = (angle * Math.PI) / 180;
  const apertureRadius = Math.max(0, ringRadius * Math.sin(rad) - 3);

  for (const blade of blades) {
    blade.group.setAttribute(
      'transform',
      `translate(${cx},${cy}) rotate(${blade.baseDeg}) translate(${ringRadius},0) rotate(${-angle})`
    );
  }

  apertureRing.setAttribute('r', String(apertureRadius));
  apertureRing.setAttribute('stroke-opacity', angle < OPEN_ANGLE - 2 ? '0.8' : '0');
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  triggerLabel.textContent = activeIndex === 0 ? 'Release Shutter' : 'Next Exposure';
}

function fireShutter() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const incomingPlate = views[nextIndex].querySelector('.plate img');
  svg.style.visibility = 'visible';

  const timeline = gsap.timeline({
    onUpdate: renderBlades,
    onComplete() {
      svg.style.visibility = 'hidden';
      busy = false;
    },
  });

  timeline
    .to(state, {
      angle: 0,
      duration: CLOSE_DURATION,
      ease: 'power2.in',
    })
    .call(() => {
      swapView(nextIndex);
      gsap.set(incomingPlate, { scale: 1.07 });
    }, null, CLOSE_DURATION + HOLD_DURATION * 0.5)
    .to(state, {
      angle: OPEN_ANGLE,
      duration: OPEN_DURATION,
      ease: 'power2.inOut',
    }, CLOSE_DURATION + HOLD_DURATION)
    .to(incomingPlate, {
      scale: 1,
      duration: OPEN_DURATION,
      ease: 'power2.out',
    }, CLOSE_DURATION + HOLD_DURATION);
}

trigger.addEventListener('click', fireShutter);
window.addEventListener('resize', layout);
layout();

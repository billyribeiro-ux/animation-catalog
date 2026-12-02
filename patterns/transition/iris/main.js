/**
 * Iris open and close transition.
 *
 * A circular clip-path shrinks to the viewport center against a dark calibrated lens barrel,
 * swaps between a daylight and nocturnal view, then expands back to half the viewport diagonal
 * with a brass aperture ring tracking the circular boundary.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.52; // seconds for the iris aperture to contract to zero
const HOLD_DURATION = 0.05; // brief pause while the views swap
const OPEN_DURATION = 0.94; // seconds for the iris to bloom back open
const RING_TWIST = 42; // degrees the dashed inner scale rotates during the move
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const mask = document.querySelector('[data-mask]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const irisSvg = document.querySelector('[data-iris-svg]');
const ringOuter = document.querySelector('[data-ring-outer]');
const ringInner = document.querySelector('[data-ring-inner]');
const barrelSvg = document.querySelector('[data-barrel-ticks]');

let activeIndex = 0;
let busy = false;
let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let maxRadius = 1;

const state = { radius: 1, twist: 0 };

function buildBarrelMarkings() {
  barrelSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  barrelSvg.replaceChildren();

  const radii = [0.24, 0.38, 0.52];
  for (const frac of radii) {
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', String(cx));
    circle.setAttribute('cy', String(cy));
    circle.setAttribute('r', String(Math.round(maxRadius * frac)));
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', 'rgba(230, 168, 104, 0.16)');
    circle.setAttribute('stroke-width', '1');
    barrelSvg.appendChild(circle);
  }

  const tickCount = 36;
  const rBase = maxRadius * 0.42;
  for (let index = 0; index < tickCount; index++) {
    const theta = (index / tickCount) * Math.PI * 2;
    const major = index % 3 === 0;
    const r0 = rBase;
    const r1 = rBase + (major ? 16 : 8);
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', String(cx + Math.cos(theta) * r0));
    line.setAttribute('y1', String(cy + Math.sin(theta) * r0));
    line.setAttribute('x2', String(cx + Math.cos(theta) * r1));
    line.setAttribute('y2', String(cy + Math.sin(theta) * r1));
    line.setAttribute('stroke', major ? 'rgba(230, 168, 104, 0.34)' : 'rgba(239, 234, 224, 0.16)');
    line.setAttribute('stroke-width', major ? '1.5' : '1');
    barrelSvg.appendChild(line);
  }
}

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  cx = width * 0.5;
  cy = height * 0.5;
  maxRadius = Math.hypot(cx, cy) + 8;

  irisSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  ringOuter.setAttribute('cx', String(cx));
  ringOuter.setAttribute('cy', String(cy));
  ringInner.setAttribute('cx', String(cx));
  ringInner.setAttribute('cy', String(cy));

  buildBarrelMarkings();
  if (!busy) {
    state.radius = maxRadius;
    mask.style.clipPath = 'none';
  } else {
    renderIris();
  }
}

function renderIris() {
  const r = Math.max(0, state.radius);
  mask.style.clipPath = `circle(${r.toFixed(1)}px at ${cx}px ${cy}px)`;
  ringOuter.setAttribute('r', String(r));
  ringInner.setAttribute('r', String(Math.max(0, r + 14)));
  ringInner.setAttribute('transform', `rotate(${state.twist.toFixed(2)} ${cx} ${cy})`);
}

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  const night = activeIndex === 1;
  trigger.classList.toggle('is-night', night);
  triggerLabel.textContent = night ? 'Return to Daylight' : 'Close & Open Iris';
}

function runIris() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const incomingImg = views[nextIndex].querySelector('.artwork img');
  state.radius = maxRadius;
  state.twist = -RING_TWIST;
  irisSvg.style.visibility = 'visible';
  renderIris();

  const timeline = gsap.timeline({
    onUpdate: renderIris,
    onComplete() {
      mask.style.clipPath = 'none';
      irisSvg.style.visibility = 'hidden';
      busy = false;
    },
  });

  timeline
    .to(state, {
      radius: 0,
      twist: 0,
      duration: CLOSE_DURATION,
      ease: 'power2.in',
    })
    .call(() => {
      swapView(nextIndex);
      gsap.set(incomingImg, { scale: 1.1 });
    }, null, CLOSE_DURATION + HOLD_DURATION * 0.5)
    .to(state, {
      radius: maxRadius,
      twist: RING_TWIST,
      duration: OPEN_DURATION,
      ease: 'power2.inOut',
    }, CLOSE_DURATION + HOLD_DURATION)
    .to(incomingImg, {
      scale: 1,
      duration: OPEN_DURATION,
      ease: 'power2.out',
    }, CLOSE_DURATION + HOLD_DURATION);
}

trigger.addEventListener('click', runIris);
window.addEventListener('resize', layout);
layout();

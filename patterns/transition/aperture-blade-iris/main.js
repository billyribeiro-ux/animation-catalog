/**
 * Aperture blade iris transition.
 *
 * Six overlapping geometric camera-aperture blades rotate and contract radially in SVG to close
 * into a hexagonal shutter rosette at center, swap the underlying scene, and twist back open.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 6; // number of geometric shutter blades
const CLOSE_DURATION = 0.5; // seconds for the iris to contract to center
const HOLD_CLOSED = 0.1; // seconds the shutter stays closed on the scene swap
const OPEN_DURATION = 1.0; // seconds for the iris to reopen onto the next view
const OPEN_RADIUS = 820; // inradius in SVG units when blades clear the viewport corners
const TWIST_DEG = 36; // degrees the shutter wheel rotates while closing and opening
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const scenes = [...document.querySelectorAll('[data-scene]')];
const svg = document.querySelector('[data-iris]');
const wheel = document.querySelector('[data-iris-wheel]');
const ring = document.querySelector('[data-iris-ring]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const readoutEl = document.querySelector('[data-readout]');

// Build six machined shutter blades evenly spaced every 60 degrees around the optical center.
const bladeEls = Array.from({ length: BLADES }, (_, i) => {
  const angle = (360 / BLADES) * i;
  const sector = document.createElementNS(SVG_NS, 'g');
  sector.setAttribute('transform', `rotate(${angle})`);

  const mover = document.createElementNS(SVG_NS, 'g');

  // Wedge polygon whose bottom edge sits on y = 0; translating by -radius forms an exact hexagon.
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', '-980,-1680 1200,-1680 1200,0 -2,0');
  poly.setAttribute('fill', 'url(#bladeMetal)');
  poly.setAttribute('stroke', 'rgba(58, 48, 28, 0.5)');
  poly.setAttribute('stroke-width', '2');

  // Subtle machined specular bevel along the inner cutting edge.
  const bevel = document.createElementNS(SVG_NS, 'line');
  bevel.setAttribute('x1', '-2');
  bevel.setAttribute('y1', '-1');
  bevel.setAttribute('x2', '1180');
  bevel.setAttribute('y2', '-1');
  bevel.setAttribute('stroke', 'rgba(242, 224, 190, 0.55)');
  bevel.setAttribute('stroke-width', '1.5');

  mover.append(poly, bevel);
  sector.appendChild(mover);
  wheel.appendChild(sector);
  return mover;
});

let active = 0;
let busy = false;

function renderIris(openness, twist) {
  const radius = openness * OPEN_RADIUS;
  const cornerX = radius * Math.tan(Math.PI / BLADES);
  wheel.setAttribute('transform', `translate(640 360) rotate(${twist.toFixed(2)})`);
  bladeEls.forEach((mover) => {
    mover.setAttribute('transform', `translate(${(-cornerX).toFixed(2)} ${(-radius).toFixed(2)})`);
  });
  ring.setAttribute('r', String(Math.max(0, radius * 1.16).toFixed(1)));
}

renderIris(1, 0);

function triggerShutter() {
  if (busy) return;
  busy = true;
  const next = 1 - active;
  const state = { open: 1, twist: 0 };

  renderIris(1, 0);
  gsap.set(svg, { autoAlpha: 1 });

  const tl = gsap.timeline({
    onUpdate() {
      renderIris(state.open, state.twist);
    },
    onComplete() {
      gsap.set(svg, { autoAlpha: 0 });
      busy = false;
    },
  });

  // Close blades into a tight hexagonal shutter rosette.
  tl.to(state, { open: 0, twist: TWIST_DEG, duration: CLOSE_DURATION, ease: 'power3.inOut' }, 0);

  // Swap the scene while the shutter is closed at center.
  tl.call(() => {
    scenes[active].classList.remove('is-active');
    scenes[next].classList.add('is-active');
    active = next;
    document.body.classList.toggle('is-light', next === 1);
    readoutEl.textContent = next === 1 ? 'f/8.0 · Frame 02 / 02' : 'f/1.4 · Frame 01 / 02';
    labelEl.textContent = next === 1 ? 'Return to Noctilux' : 'Release Shutter';
  }, null, CLOSE_DURATION + 0.04);

  // Reopen the six blades smoothly onto the incoming frame.
  tl.to(
    state,
    { open: 1, twist: TWIST_DEG * 2, duration: OPEN_DURATION, ease: 'power3.inOut' },
    CLOSE_DURATION + HOLD_CLOSED
  );
}

trigger.addEventListener('click', triggerShutter);

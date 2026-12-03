/**
 * Split-quadrant outward 90-degree pivot transition. The outgoing scene is sliced into four
 * quadrants pinned to the four viewport corners; each quadrant swings 90 degrees outward to
 * unveil the incoming full-bleed scene beneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.95; // seconds for each quadrant to pivot 90° out of the viewport
const STAGGER = 0.08; // slight delay between diagonal pairs for mechanical grace
const PIVOT_ANGLE = 90; // degrees each quadrant rotates around its outer corner
const UNDERLAY_SCALE = 1.06; // subtle zoom-out settle on the incoming scene
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const VIEWS = [
  { id: 'tpl-north', nextLabel: 'Enter South Pavilion' },
  { id: 'tpl-south', nextLabel: 'Return to North Pavilion' },
];

const QUADS = [
  { left: '0vw', top: '0vh', ox: '0%', oy: '0%', sx: '0vw', sy: '0vh', dir: -1, delay: 0 },
  { left: '50vw', top: '0vh', ox: '100%', oy: '0%', sx: '-50vw', sy: '0vh', dir: 1, delay: STAGGER },
  { left: '0vw', top: '50vh', ox: '0%', oy: '100%', sx: '0vw', sy: '-50vh', dir: 1, delay: STAGGER },
  { left: '50vw', top: '50vh', ox: '100%', oy: '100%', sx: '-50vw', sy: '-50vh', dir: -1, delay: 0 },
];

const baseEl = document.querySelector('[data-base]');
const quadsEl = document.querySelector('[data-quads]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

let current = 0;
let busy = false;

function cloneView(index) {
  return document.getElementById(VIEWS[index].id).content.firstElementChild.cloneNode(true);
}

function mountBase(index) {
  baseEl.replaceChildren(cloneView(index));
  labelEl.textContent = VIEWS[index].nextLabel;
}

function buildQuads(fromIndex) {
  quadsEl.replaceChildren();
  return QUADS.map((cfg) => {
    const quad = document.createElement('div');
    quad.className = 'quad';
    quad.style.left = cfg.left;
    quad.style.top = cfg.top;
    quad.style.transformOrigin = `${cfg.ox} ${cfg.oy}`;

    const inner = document.createElement('div');
    inner.className = 'quad-inner';
    inner.style.transform = `translate(${cfg.sx}, ${cfg.sy})`;
    inner.appendChild(cloneView(fromIndex));

    quad.appendChild(inner);
    quadsEl.appendChild(quad);
    return { el: quad, cfg };
  });
}

function swap() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % VIEWS.length;
  const items = buildQuads(current);
  quadsEl.classList.add('is-active');

  mountBase(next);
  gsap.set(baseEl, { scale: UNDERLAY_SCALE });

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      quadsEl.classList.remove('is-active');
      quadsEl.replaceChildren();
      busy = false;
    },
  });

  items.forEach(({ el, cfg }) => {
    tl.to(el, { rotation: cfg.dir * PIVOT_ANGLE, duration: DURATION, ease: EASE }, cfg.delay);
  });
  tl.to(baseEl, { scale: 1, duration: DURATION + STAGGER, ease: 'power2.out' }, 0);
}

mountBase(current);
trigger.addEventListener('click', swap);

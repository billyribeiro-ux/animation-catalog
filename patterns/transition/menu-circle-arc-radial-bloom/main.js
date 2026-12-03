/**
 * Circular arc radial bloom menu.
 *
 * Menu items expand from a central hub along polar coordinates (radius + angular fan sweep)
 * so each node arcs outward into a 160-degree semicircle while an SVG perimeter arc and
 * radial spokes draw in sync.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ARC_RADIUS = 198; // distance in px from hub center to each bloomed item
const START_ANGLE = -170; // leftmost angle of the semicircular arc in degrees
const END_ANGLE = -10; // rightmost angle of the semicircular arc in degrees
const SWEEP_OFFSET = 28; // degrees each item fans through as it blooms outward
const BLOOM_DURATION = 1.05; // seconds for each radial petal to reach the perimeter
const BLOOM_STAGGER = 0.17; // seconds between successive petals blooming along the arc
const ARC_DURATION = 1.65; // seconds for the perimeter SVG arc to draw across
// ---------------------------------------------------------------------------------------------

const HUB_X = 290;
const HUB_Y = 360;
const RAD = Math.PI / 180;

const trigger = document.querySelector('[data-trigger]');
const plus = document.querySelector('[data-plus]');
const halo = document.querySelector('[data-halo]');
const hubLabel = document.querySelector('[data-hub-label]');
const arcGuide = document.querySelector('[data-arc-guide]');
const arcActive = document.querySelector('[data-arc-active]');
const spokesGroup = document.querySelector('[data-spokes]');
const petals = [...document.querySelectorAll('[data-petal]')];
const kicker = document.querySelector('[data-kicker]');
const title = document.querySelector('[data-title]');
const copy = document.querySelector('[data-copy]');
const metaA = document.querySelector('[data-meta-a]');
const metaB = document.querySelector('[data-meta-b]');
const bg = document.querySelector('[data-bg]');

const DISCIPLINES = [
  {
    kicker: '01 · Selected Work',
    title: 'Light calibrated for quiet architecture.',
    copy: 'An interdisciplinary direction studio crafting acoustic rooms, architectural lighting installations, and kinetic brand systems.',
    metaA: 'Environments',
    metaB: 'Copenhagen',
    img: '/assets/abstract-01.jpg',
  },
  {
    kicker: '02 · Motion Systems',
    title: 'Choreographed surfaces that respond to breath.',
    copy: 'Real-time kinetic typography and spatial interfaces engineered for exhibitions, opera stages, and broadcast identities.',
    metaA: 'Kinetic Design',
    metaB: 'Zurich',
    img: '/assets/abstract-02.jpg',
  },
  {
    kicker: '03 · Spatial Sound',
    title: 'Resonant chambers tuned to timber and stone.',
    copy: 'Multi-channel acoustic environments sculpted to shape how visitors move through public galleries and listening rooms.',
    metaA: 'Acoustics',
    metaB: 'Oslo',
    img: '/assets/abstract-07.jpg',
  },
  {
    kicker: '04 · Architectural Light',
    title: 'Daylight baffles and nocturnal color fields.',
    copy: 'Custom optical diffusers and circadian fixtures built with glassblowers and electrical engineers across Scandinavia.',
    metaA: 'Luminaires',
    metaB: 'Stockholm',
    img: '/assets/abstract-05.jpg',
  },
  {
    kicker: '05 · Research Lab',
    title: 'Material prototypes before digital renders.',
    copy: 'Physical optical benches, brushed brass sensors, and custom shader tools tested at full scale inside our harbor workshop.',
    metaA: 'Prototyping',
    metaB: 'Refshaleøen',
    img: '/assets/abstract-04.jpg',
  },
  {
    kicker: '06 · Publications & Press',
    title: 'Essays, exhibitions and archived dispatches.',
    copy: 'Catalog notes, biennial installations, and conversations with collaborating architects and sound designers.',
    metaA: 'Monographs',
    metaB: '2018 — 2026',
    img: '/assets/abstract-08.jpg',
  },
];

// Build exact SVG arc geometry from polar tunables.
const startRad = START_ANGLE * RAD;
const endRad = END_ANGLE * RAD;
const sx = HUB_X + Math.cos(startRad) * ARC_RADIUS;
const sy = HUB_Y + Math.sin(startRad) * ARC_RADIUS;
const ex = HUB_X + Math.cos(endRad) * ARC_RADIUS;
const ey = HUB_Y + Math.sin(endRad) * ARC_RADIUS;
const arcD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
arcGuide.setAttribute('d', arcD);
arcActive.setAttribute('d', arcD);
const arcLength = arcActive.getTotalLength();
arcActive.setAttribute('stroke-dasharray', `${arcLength}`);
arcActive.setAttribute('stroke-dashoffset', `${arcLength}`);

const states = petals.map((el, index) => {
  const ratio = petals.length > 1 ? index / (petals.length - 1) : 0.5;
  const targetAngle = START_ANGLE + (END_ANGLE - START_ANGLE) * ratio;
  const spoke = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  spoke.setAttribute('x1', `${HUB_X}`);
  spoke.setAttribute('y1', `${HUB_Y}`);
  spoke.setAttribute('x2', `${HUB_X}`);
  spoke.setAttribute('y2', `${HUB_Y}`);
  spokesGroup.appendChild(spoke);
  return { el, spoke, targetAngle, r: 0, angle: targetAngle - SWEEP_OFFSET };
});

function syncNode(node) {
  const rad = node.angle * RAD;
  const dx = Math.cos(rad) * node.r;
  const dy = Math.sin(rad) * node.r;
  gsap.set(node.el, { x: dx, y: dy });
  node.spoke.setAttribute('x2', (HUB_X + dx).toFixed(1));
  node.spoke.setAttribute('y2', (HUB_Y + dy).toFixed(1));
}

let isOpen = false;
let bloomTl = null;
const arcProxy = { offset: arcLength };

function setRadialOpen(open) {
  isOpen = open;
  trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  hubLabel.textContent = open ? 'Close Radial' : 'Open Radial';

  if (bloomTl) bloomTl.kill();
  bloomTl = gsap.timeline();

  if (open) {
    bloomTl
      .to(plus, { rotation: 45, duration: 0.85, ease: 'back.out(1.6)' }, 0)
      .to(halo, { scale: 1.55, opacity: 0.25, duration: 1.2, ease: 'power2.out' }, 0)
      .to(
        arcProxy,
        {
          offset: 0,
          duration: ARC_DURATION,
          ease: 'power2.inOut',
          onUpdate: () => arcActive.setAttribute('stroke-dashoffset', arcProxy.offset.toFixed(1)),
        },
        0.06
      );

    states.forEach((node, index) => {
      const startAt = 0.08 + index * BLOOM_STAGGER;
      bloomTl
        .to(
          node,
          {
            r: ARC_RADIUS,
            duration: BLOOM_DURATION,
            ease: 'back.out(1.35)',
            onUpdate: () => syncNode(node),
          },
          startAt
        )
        .to(
          node,
          {
            angle: node.targetAngle,
            duration: BLOOM_DURATION,
            ease: 'power2.out',
            onUpdate: () => syncNode(node),
          },
          startAt
        )
        .to(
          node.el,
          { autoAlpha: 1, scale: 1, duration: BLOOM_DURATION * 0.72, ease: 'power2.out' },
          startAt
        );
    });
  } else {
    bloomTl
      .to(plus, { rotation: 0, duration: 0.65, ease: 'power2.inOut' }, 0.1)
      .to(halo, { scale: 1, opacity: 0.75, duration: 0.7, ease: 'power2.out' }, 0.1)
      .to(
        arcProxy,
        {
          offset: arcLength,
          duration: 0.9,
          ease: 'power2.inOut',
          onUpdate: () => arcActive.setAttribute('stroke-dashoffset', arcProxy.offset.toFixed(1)),
        },
        0
      );

    states.forEach((node, index) => {
      const startAt = (states.length - 1 - index) * 0.06;
      bloomTl
        .to(
          node,
          {
            r: 0,
            angle: node.targetAngle - SWEEP_OFFSET,
            duration: 0.62,
            ease: 'power2.in',
            onUpdate: () => syncNode(node),
          },
          startAt
        )
        .to(node.el, { autoAlpha: 0, scale: 0.28, duration: 0.48, ease: 'power2.in' }, startAt + 0.08);
    });
  }
}

trigger.addEventListener('click', () => setRadialOpen(!isOpen));

petals.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    const view = DISCIPLINES[idx];
    kicker.textContent = view.kicker;
    title.textContent = view.title;
    copy.textContent = view.copy;
    metaA.textContent = view.metaA;
    metaB.textContent = view.metaB;
    bg.src = view.img;
    setRadialOpen(false);
  });
});

states.forEach((node) => {
  gsap.set(node.el, { autoAlpha: 0, scale: 0.28 });
  syncNode(node);
});

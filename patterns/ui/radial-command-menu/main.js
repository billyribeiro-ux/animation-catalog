/**
 * Radial command menu: clicking the central trigger button blooms six action nodes outward
 * along a circular orbit with staggered spring timing, animated radial spokes and an expanding
 * orbital halo ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 142; // px distance from center trigger to each radial action node
const BLOOM_DURATION = 1.05; // seconds for each node to spring into its orbital slot
const NODE_STAGGER = 0.14; // seconds between consecutive nodes blooming around the arc
const SPRING_EASE = 'back.out(1.65)'; // overshoot curve for blooming nodes
const START_ANGLE = -90; // degrees where the first node sits (-90 = 12 o'clock)
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const plusIcon = document.querySelector('[data-plus]');
const halo = document.querySelector('[data-halo]');
const hint = document.querySelector('[data-hint]');
const statusEl = document.querySelector('[data-status]');
const spokesSvg = document.querySelector('[data-spokes]');
const nodes = [...document.querySelectorAll('[data-node]')];

const CENTER = 190;
const spokes = nodes.map((_, index) => {
  const angle = ((START_ANGLE + (360 / nodes.length) * index) * Math.PI) / 180;
  const x2 = CENTER + Math.cos(angle) * RADIUS;
  const y2 = CENTER + Math.sin(angle) * RADIUS;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', String(CENTER));
  line.setAttribute('y1', String(CENTER));
  line.setAttribute('x2', String(x2));
  line.setAttribute('y2', String(y2));
  line.setAttribute('stroke', 'rgba(255, 112, 61, 0.38)');
  line.setAttribute('stroke-width', '1.5');
  spokesSvg.appendChild(line);
  gsap.set(line, { strokeDasharray: RADIUS, strokeDashoffset: RADIUS, opacity: 0 });
  return { line, tx: Math.cos(angle) * RADIUS, ty: Math.sin(angle) * RADIUS };
});

gsap.set(nodes, { x: 0, y: 0, scale: 0.25, opacity: 0 });

let isOpen = false;
let bloomTl = null;

function setMenu(open) {
  isOpen = open;
  trigger.setAttribute('aria-expanded', String(open));
  nodes.forEach((node) => node.classList.toggle('is-open', open));

  if (bloomTl) bloomTl.kill();
  bloomTl = gsap.timeline();

  if (open) {
    statusEl.textContent = 'Palette open · Select a tool';
    bloomTl
      .to(plusIcon, { rotation: 135, duration: 0.75, ease: 'back.out(1.7)' }, 0)
      .to(trigger, { scale: 0.92, duration: 0.22, ease: 'power2.out' }, 0)
      .to(trigger, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.6)' }, 0.22)
      .to(hint, { opacity: 0, y: 8, duration: 0.3, ease: 'power2.in' }, 0)
      .to(halo, { scale: 1, opacity: 1, rotation: 45, duration: 1.45, ease: 'power3.out' }, 0.08);

    nodes.forEach((node, index) => {
      const delay = 0.08 + index * NODE_STAGGER;
      const { line, tx, ty } = spokes[index];
      bloomTl
        .to(
          line,
          { strokeDashoffset: 0, opacity: 1, duration: 0.65, ease: 'power2.out' },
          delay
        )
        .to(
          node,
          { x: tx, y: ty, scale: 1, opacity: 1, duration: BLOOM_DURATION, ease: SPRING_EASE },
          delay
        );
    });
  } else {
    statusEl.textContent = 'Ready · Click center trigger';
    bloomTl
      .to(plusIcon, { rotation: 0, duration: 0.55, ease: 'power3.out' }, 0)
      .to(halo, { scale: 0.35, opacity: 0, rotation: 0, duration: 0.6, ease: 'power2.in' }, 0)
      .to(
        spokes.map((s) => s.line),
        { strokeDashoffset: RADIUS, opacity: 0, duration: 0.4, stagger: 0.04, ease: 'power2.in' },
        0
      )
      .to(
        nodes,
        { x: 0, y: 0, scale: 0.25, opacity: 0, duration: 0.5, stagger: { each: 0.05, from: 'end' }, ease: 'back.in(1.4)' },
        0.04
      )
      .to(hint, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 0.35);
  }
}

trigger.addEventListener('click', () => setMenu(!isOpen));

nodes.forEach((node) => {
  node.addEventListener('click', () => {
    statusEl.textContent = `${node.dataset.label} selected`;
    gsap.fromTo(node, { scale: 1.18 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' });
  });
});

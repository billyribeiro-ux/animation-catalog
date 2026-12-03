/**
 * Compass needle waypoints: vertical scroll scrubs a pinned nautical compass needle across
 * four cardinal bearings while the matching logbook bearing cards crossfade beside it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the needle and cards lag behind scroll
const BEARINGS = [0, 90, 180, 270]; // degrees for each cardinal waypoint
const DIRECTIONS = ['NORTH', 'EAST', 'SOUTH', 'WEST'];
const ROSE_COUNTER_TURN = -36; // subtle counter-rotation of the inner rose in degrees
const TICK_COUNT = 72; // outer bezel degree ticks
// ---------------------------------------------------------------------------------------------

const ticksGroup = document.querySelector('[data-ticks]');
const needle = document.querySelector('[data-needle]');
const rose = document.querySelector('[data-rose]');
const bearingText = document.querySelector('[data-bearing]');
const fill = document.querySelector('[data-fill]');
const cards = [...document.querySelectorAll('[data-card]')];
const dirLabels = [...document.querySelectorAll('[data-dir]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const navItems = [...document.querySelectorAll('[data-nav]')];

const SVG_NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < TICK_COUNT; i++) {
  const angle = (i * 360) / TICK_COUNT;
  const rad = (angle - 90) * (Math.PI / 180);
  const major = i % 18 === 0;
  const medium = i % 6 === 0;
  const rOut = 186;
  const rIn = major ? 168 : medium ? 174 : 179;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (Math.cos(rad) * rIn).toFixed(2));
  line.setAttribute('y1', (Math.sin(rad) * rIn).toFixed(2));
  line.setAttribute('x2', (Math.cos(rad) * rOut).toFixed(2));
  line.setAttribute('y2', (Math.sin(rad) * rOut).toFixed(2));
  line.setAttribute('stroke', major ? '#d6a856' : 'rgba(214, 168, 86, 0.35)');
  line.setAttribute('stroke-width', major ? '2' : '1');
  ticksGroup.appendChild(line);
}

const state = { progress: 0 };
const maxAngle = BEARINGS[BEARINGS.length - 1];
const segments = cards.length - 1;

function apply(p) {
  const angle = p * maxAngle;
  gsap.set(needle, { rotation: angle, svgOrigin: '0 0' });
  gsap.set(rose, { rotation: p * ROSE_COUNTER_TURN, svgOrigin: '0 0' });
  gsap.set(fill, { scaleX: p });

  const exact = p * segments;
  const active = Math.round(exact);
  const deg = String(Math.round(angle)).padStart(3, '0');
  bearingText.textContent = `${deg}° TRUE · ${DIRECTIONS[active]}`;

  cards.forEach((card, i) => {
    const dist = exact - i;
    const abs = Math.abs(dist);
    const alpha = Math.max(0, 1 - abs * 1.85);
    gsap.set(card, {
      autoAlpha: alpha,
      y: dist * -26,
      scale: 0.96 + alpha * 0.04,
    });
  });

  dirLabels.forEach((el, i) => el.classList.toggle('is-active', i === active));
  dots.forEach((el, i) => el.classList.toggle('is-active', i === active));
  navItems.forEach((el, i) => el.classList.toggle('is-active', i === active));
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});

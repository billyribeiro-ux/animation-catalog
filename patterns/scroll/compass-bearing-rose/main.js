/**
 * Compass bearing rose: a pinned nautical compass rose rotates smoothly with scroll progress
 * while directional waypoint notes crossfade and the live heading updates.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the compass dial trails scroll
const MAX_BEARING = 315; // degrees rotated across the full scroll track
// ---------------------------------------------------------------------------------------------

const dial = document.querySelector('[data-dial]');
const ticksGroup = document.querySelector('[data-ticks]');
const headingEl = document.querySelector('[data-heading]');
const badgeEl = document.querySelector('[data-badge]');
const waypoints = [...document.querySelectorAll('[data-wp]')];

// Build 72 crisp degree ticks around the 158px dial
const SVG_NS = 'http://www.w3.org/2000/svg';
for (let deg = 0; deg < 360; deg += 5) {
  const rad = (deg * Math.PI) / 180;
  const major = deg % 30 === 0;
  const rOuter = 158;
  const rInner = major ? 142 : 150;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (200 + Math.cos(rad) * rInner).toFixed(1));
  line.setAttribute('y1', (200 + Math.sin(rad) * rInner).toFixed(1));
  line.setAttribute('x2', (200 + Math.cos(rad) * rOuter).toFixed(1));
  line.setAttribute('y2', (200 + Math.sin(rad) * rOuter).toFixed(1));
  if (major) line.setAttribute('stroke', '#d9b061');
  ticksGroup.appendChild(line);
}

const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function formatBearing(deg) {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  const dir = cardinals[Math.round(norm / 45) % 8];
  return `${String(norm).padStart(3, '0')}° ${dir}`;
}

gsap.set(dial, { rotation: 0, svgOrigin: '200 200' });
gsap.set(waypoints[0], { opacity: 1, y: 0 });
gsap.set(waypoints[1], { opacity: 0, y: 20 });
gsap.set(waypoints[2], { opacity: 0, y: 20 });

const proxy = { bearing: 0 };
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  proxy,
  {
    bearing: MAX_BEARING,
    duration: 1,
    onUpdate() {
      const deg = proxy.bearing;
      gsap.set(dial, { rotation: -deg, svgOrigin: '200 200' });
      headingEl.textContent = formatBearing(deg);
      badgeEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}° TRUE`;
    },
  },
  0
)
  // Crossfade waypoint 0 -> 1 around 0.26..0.46
  .to(waypoints[0], { opacity: 0, y: -18, duration: 0.16 }, 0.24)
  .to(waypoints[1], { opacity: 1, y: 0, duration: 0.16 }, 0.34)
  // Crossfade waypoint 1 -> 2 around 0.66..0.86
  .to(waypoints[1], { opacity: 0, y: -18, duration: 0.16 }, 0.64)
  .to(waypoints[2], { opacity: 1, y: 0, duration: 0.16 }, 0.74);

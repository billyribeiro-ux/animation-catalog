/**
 * Scroll-scrubbed circular optical loupe tracking along a curved SVG path over a blueprint.
 *
 * The lens clones the blueprint SVG at MAGNIFICATION scale and repositions the clone inversely
 * around each sampled point along the SVG path (`getPointAtLength`), keeping the magnified
 * drafting lines optically locked to the underlying schematic across any viewport resize.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the optical loupe lags behind scroll
const MAGNIFICATION = 2.2; // optical zoom ratio rendered inside the circular lens
const LOUPE_SIZE = 196; // lens diameter in px
const VIEWBOX_W = 860;
const VIEWBOX_H = 490;
const WAYPOINTS = [
  {
    id: 'WAYPOINT A-01',
    title: 'Stator Bearing Ring',
    desc: 'Concentric 184 mm outer stator housing machined to ±0.02 mm radial runout.',
  },
  {
    id: 'WAYPOINT B-02',
    title: 'Planetary Gear Hub',
    desc: 'Triple-carrier planetary reduction stage rated at 3.45:1 torque transfer.',
  },
  {
    id: 'WAYPOINT C-03',
    title: 'Escapement Valve Block',
    desc: 'Four-bolt pressurized metering manifold calibrated to 0.008 mm clearance.',
  },
];
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const baseSvg = document.querySelector('[data-base-svg]');
const pathEl = document.querySelector('[data-path]');
const traceEl = document.querySelector('[data-trace]');
const loupe = document.querySelector('[data-loupe]');
const zoomHost = document.querySelector('[data-zoom]');
const nodeIdEl = document.querySelector('[data-node-id]');
const nodeTitleEl = document.querySelector('[data-node-title]');
const nodeDescEl = document.querySelector('[data-node-desc]');
const cxEl = document.querySelector('[data-cx]');
const cyEl = document.querySelector('[data-cy]');

// Clone the blueprint into the optical lens with brighter stroke contrast.
const zoomSvg = baseSvg.cloneNode(true);
zoomSvg.removeAttribute('data-base-svg');
zoomSvg.classList.remove('blueprint-base');
zoomSvg.querySelectorAll('[data-path], [data-trace]').forEach((el) => el.remove());
zoomSvg.style.display = 'block';
zoomHost.appendChild(zoomSvg);

const totalLength = pathEl.getTotalLength();
traceEl.setAttribute('stroke-dasharray', `${totalLength.toFixed(1)} ${totalLength.toFixed(1)}`);
traceEl.setAttribute('stroke-dashoffset', totalLength.toFixed(1));

let frameW = 860;
let frameH = 490;

function measure() {
  frameW = Math.max(1, frame.clientWidth);
  frameH = Math.max(1, frame.clientHeight);
  zoomSvg.style.width = `${frameW}px`;
  zoomSvg.style.height = `${frameH}px`;
  zoomHost.style.width = `${frameW}px`;
  zoomHost.style.height = `${frameH}px`;
}

function render(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const pt = pathEl.getPointAtLength(clamped * totalLength);
  const px = (pt.x / VIEWBOX_W) * frameW;
  const py = (pt.y / VIEWBOX_H) * frameH;
  const radius = LOUPE_SIZE * 0.5;

  // Position the circular lens centered at (px, py) and align the magnified clone to the same point.
  gsap.set(loupe, { x: px - radius, y: py - radius });
  gsap.set(zoomHost, {
    x: radius - px * MAGNIFICATION,
    y: radius - py * MAGNIFICATION,
    scale: MAGNIFICATION,
  });

  traceEl.setAttribute('stroke-dashoffset', (totalLength * (1 - clamped)).toFixed(1));
  cxEl.textContent = pt.x.toFixed(1);
  cyEl.textContent = pt.y.toFixed(1);

  const wpIndex = clamped < 0.32 ? 0 : clamped < 0.72 ? 1 : 2;
  const wp = WAYPOINTS[wpIndex];
  nodeIdEl.textContent = `${wp.id} · ${String(Math.round(clamped * 100)).padStart(2, '0')}%`;
  nodeTitleEl.textContent = wp.title;
  nodeDescEl.textContent = wp.desc;
}

measure();
render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});

window.addEventListener('resize', () => {
  measure();
  render(state.progress);
});

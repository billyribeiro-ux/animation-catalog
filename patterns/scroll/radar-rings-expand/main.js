/**
 * Radar Rings Expand.
 *
 * Four concentric dashed radar rings expand smoothly from the center emitter on scroll
 * while a sweep beam rotates across the compass. Four plotted range markers and their
 * matching telemetry cards lock into view as the expanding rings reach each marker's radius.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the radar expansion lags behind scroll
const CENTER = 320; // SVG center coordinate
const START_RADII = [24, 34, 44, 54]; // collapsed ring radii at scroll 0
const END_RADII = [92, 164, 228, 294]; // expanded ring radii at scroll 1
const MAX_RANGE_KM = 320; // numeric km readout at full expansion
const MARKERS = [
  { id: 'MK-01', angleDeg: 42, radius: 92, label: '092 KM' },
  { id: 'MK-02', angleDeg: 134, radius: 164, label: '164 KM' },
  { id: 'MK-03', angleDeg: 226, radius: 224, label: '224 KM' },
  { id: 'MK-04', angleDeg: 320, radius: 266, label: '266 KM' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const rings = [...document.querySelectorAll('[data-ring]')];
const sweep = document.querySelector('[data-sweep]');
const markerLayer = document.querySelector('[data-markers]');
const logItems = [...document.querySelectorAll('[data-log-item]')];
const rangeEl = document.querySelector('[data-range]');
const lockedEl = document.querySelector('[data-locked]');
const fillEl = document.querySelector('[data-fill]');

// Build the four SVG range markers at their exact polar positions.
const markerNodes = MARKERS.map((m) => {
  const rad = ((m.angleDeg - 90) * Math.PI) / 180;
  const x = CENTER + Math.cos(rad) * m.radius;
  const y = CENTER + Math.sin(rad) * m.radius;
  const rightSide = x >= CENTER;
  const tx = x + (rightSide ? 16 : -16);
  const ty = y - 12;

  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('opacity', '0');

  const halo = document.createElementNS(SVG_NS, 'circle');
  halo.setAttribute('cx', x.toFixed(1));
  halo.setAttribute('cy', y.toFixed(1));
  halo.setAttribute('r', '13');
  halo.setAttribute('fill', 'rgba(245, 166, 35, 0.14)');
  halo.setAttribute('stroke', '#f5a623');
  halo.setAttribute('stroke-width', '1.2');

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', x.toFixed(1));
  dot.setAttribute('cy', y.toFixed(1));
  dot.setAttribute('r', '4');
  dot.setAttribute('fill', '#f5a623');

  const leader = document.createElementNS(SVG_NS, 'polyline');
  leader.setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)} ${(tx + (rightSide ? 54 : -54)).toFixed(1)},${ty.toFixed(1)}`);
  leader.setAttribute('fill', 'none');
  leader.setAttribute('stroke', 'rgba(245, 166, 35, 0.72)');
  leader.setAttribute('stroke-width', '1');

  const tag = document.createElementNS(SVG_NS, 'text');
  tag.setAttribute('x', (tx + (rightSide ? 4 : -4)).toFixed(1));
  tag.setAttribute('y', (ty - 5).toFixed(1));
  tag.setAttribute('text-anchor', rightSide ? 'start' : 'end');
  tag.setAttribute('fill', '#e3f0f4');
  tag.setAttribute('font-size', '10');
  tag.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
  tag.setAttribute('letter-spacing', '1.4');
  tag.textContent = `${m.id} · ${m.label}`;

  group.append(halo, dot, leader, tag);
  markerLayer.appendChild(group);

  return { group, halo, radius: m.radius };
});

function renderRadar(p) {
  const outerRadius = START_RADII[3] + (END_RADII[3] - START_RADII[3]) * p;

  rings.forEach((ring, i) => {
    const r = START_RADII[i] + (END_RADII[i] - START_RADII[i]) * p;
    ring.setAttribute('r', r.toFixed(1));
    ring.setAttribute('stroke-opacity', (0.35 + p * 0.55 - i * 0.06).toFixed(2));
  });

  sweep.setAttribute('transform', `rotate(${(p * 320).toFixed(1)} ${CENTER} ${CENTER})`);

  let locked = 0;
  markerNodes.forEach((node, i) => {
    const reveal = gsap.utils.clamp(0, 1, (outerRadius - (node.radius - 26)) / 28);
    node.group.setAttribute('opacity', reveal.toFixed(2));
    node.halo.setAttribute('r', (8 + reveal * 7).toFixed(1));
    const isLocked = reveal > 0.65;
    if (isLocked) locked++;
    logItems[i].classList.toggle('locked', isLocked);
  });

  const km = Math.round(48 + p * (MAX_RANGE_KM - 48));
  rangeEl.textContent = `${String(km).padStart(3, '0')} KM`;
  lockedEl.textContent = `${locked} / ${MARKERS.length}`;
  gsap.set(fillEl, { scaleX: p });
}

const state = { progress: 0 };
renderRadar(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => renderRadar(state.progress),
});

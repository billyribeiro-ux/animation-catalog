/**
 * Orbit satellite chapters: a glowing satellite travels along a tilted 3D-layered elliptical
 * orbit around a central globe on scroll, passing behind and in front of the sphere while
 * drawing its luminous trail and activating four chapter cards at its orbital nodes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the orbital satellite lags behind scroll
const CX = 580; // globe center x in SVG coordinate space
const CY = 280; // globe center y in SVG coordinate space
const RX = 326; // semi-major axis of the elliptical orbit
const RY = 96; // semi-minor axis of the elliptical orbit
const TILT_DEG = -12; // orbital inclination angle in degrees
const START_DEG = 215; // initial satellite azimuth in degrees (upper-left node)
const SWEEP_DEG = 280; // total angular sweep along the orbit (215 -> 495 = 135 deg)
const CHAPTER_STOPS = [0, 0.36, 0.68, 1]; // progress positions of the four chapter nodes
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const tiltRad = (TILT_DEG * Math.PI) / 180;
const cosT = Math.cos(tiltRad);
const sinT = Math.sin(tiltRad);

const starsGroup = document.querySelector('[data-stars]');
const orbitBack = document.querySelector('[data-orbit-back]');
const orbitFront = document.querySelector('[data-orbit-front]');
const trailBack = document.querySelector('[data-trail-back]');
const trailFront = document.querySelector('[data-trail-front]');
const nodesGroup = document.querySelector('[data-nodes]');
const satBack = document.querySelector('[data-sat-back]');
const satFront = document.querySelector('[data-sat-front]');
const meridianA = document.querySelector('[data-meridian-a]');
const meridianB = document.querySelector('[data-meridian-b]');
const cards = [...document.querySelectorAll('[data-card]')];
const badges = [...document.querySelectorAll('[data-badge]')];
const readout = document.querySelector('[data-readout]');

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function orbitPoint(deg) {
  const rad = (deg * Math.PI) / 180;
  const ex = RX * Math.cos(rad);
  const ey = RY * Math.sin(rad);
  return {
    x: CX + ex * cosT - ey * sinT,
    y: CY + ex * sinT + ey * cosT,
    isFront: Math.sin(rad) >= 0,
  };
}

function sampleArc(fromDeg, toDeg, step = 4) {
  if (toDeg <= fromDeg) return '';
  let d = '';
  for (let a = fromDeg; a <= toDeg; a += step) {
    const pt = orbitPoint(a);
    d += `${d ? ' L ' : 'M '}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }
  const end = orbitPoint(toDeg);
  d += ` L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  return d;
}

// Deterministic background starfield
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 64; i++) {
  starsGroup.appendChild(svgEl('circle', {
    cx: (rand() * 1160).toFixed(1),
    cy: (rand() * 560).toFixed(1),
    r: (0.7 + rand() * 1.4).toFixed(2),
    fill: '#cfe4ff',
    opacity: (0.18 + rand() * 0.55).toFixed(2),
  }));
}

// Full back (180..360 deg) and front (0..180 deg) static orbit guides
orbitBack.setAttribute('d', sampleArc(180, 360, 4));
orbitFront.setAttribute('d', sampleArc(0, 180, 4));

// Chapter node markers along the orbit
const nodeMarkers = CHAPTER_STOPS.map((stop, idx) => {
  const deg = START_DEG + stop * SWEEP_DEG;
  const pt = orbitPoint(deg);
  const g = svgEl('g');
  const ring = svgEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 10, fill: 'none', stroke: '#63d8ff', 'stroke-width': 1.2, opacity: 0.35 });
  const dot = svgEl('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 4.5, fill: '#0b182e', stroke: '#63d8ff', 'stroke-width': 1.6 });
  const label = svgEl('text', {
    x: (pt.x + (idx === 0 || idx === 3 ? -18 : 18)).toFixed(1),
    y: (pt.y + 4).toFixed(1),
    'text-anchor': idx === 0 || idx === 3 ? 'end' : 'start',
    fill: '#89c4ee', 'font-size': 10, 'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  label.textContent = `N0${idx + 1}`;
  g.append(ring, dot, label);
  nodesGroup.appendChild(g);
  return { ring, dot };
});

// Build glowing satellite vector icon (moved between back/front layers based on orbital z-depth)
const satellite = svgEl('g');
satellite.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 28, fill: 'url(#satGlow)' }));
satellite.appendChild(svgEl('rect', { x: -18, y: -4, width: 11, height: 8, rx: 1.5, fill: '#4ec6ff', stroke: '#d8f4ff', 'stroke-width': 1 }));
satellite.appendChild(svgEl('rect', { x: 7, y: -4, width: 11, height: 8, rx: 1.5, fill: '#4ec6ff', stroke: '#d8f4ff', 'stroke-width': 1 }));
satellite.appendChild(svgEl('rect', { x: -5, y: -6, width: 10, height: 12, rx: 2.5, fill: '#fff5dc', stroke: '#ffae42', 'stroke-width': 1.4 }));
satellite.appendChild(svgEl('circle', { cx: 0, cy: 0, r: 2.5, fill: '#ff8a1f' }));
satBack.appendChild(satellite);

const state = { progress: 0 };

function renderOrbit(p) {
  const currentDeg = START_DEG + p * SWEEP_DEG;
  const pt = orbitPoint(currentDeg);

  // Split active luminous trail cleanly into back-arc (215..360) and front-arc (360..495)
  const backEnd = Math.min(currentDeg, 360);
  trailBack.setAttribute('d', backEnd > START_DEG ? sampleArc(START_DEG, backEnd, 3) : '');
  trailFront.setAttribute('d', currentDeg > 360 ? sampleArc(360, currentDeg, 3) : '');

  // Move satellite group into the proper depth layer relative to the globe
  const targetParent = pt.isFront ? satFront : satBack;
  if (satellite.parentNode !== targetParent) targetParent.appendChild(satellite);
  const scale = pt.isFront ? 1.08 : 0.84;
  satellite.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) scale(${scale.toFixed(2)})`);

  // Subtle planetary longitude rotation synced with scroll
  const rotA = 16 + Math.abs(Math.sin(p * Math.PI * 1.2 + 0.4)) * 78;
  const rotB = 16 + Math.abs(Math.cos(p * Math.PI * 1.2 + 0.4)) * 78;
  meridianA.setAttribute('rx', rotA.toFixed(1));
  meridianB.setAttribute('rx', rotB.toFixed(1));

  // Determine nearest active orbital chapter
  let activeIdx = 0;
  let bestDist = Infinity;
  CHAPTER_STOPS.forEach((stop, i) => {
    const d = Math.abs(p - stop);
    if (d < bestDist) {
      bestDist = d;
      activeIdx = i;
    }
  });

  cards.forEach((card, i) => {
    const active = i === activeIdx;
    const passed = i < activeIdx;
    card.classList.toggle('is-active', active);
    card.classList.toggle('is-passed', passed);
    badges[i].textContent = active ? 'ACTIVE' : passed ? 'LOGGED' : 'STANDBY';
    nodeMarkers[i].dot.setAttribute('fill', active ? '#ffba52' : passed ? '#63d8ff' : '#0b182e');
    nodeMarkers[i].ring.setAttribute('opacity', active ? '0.9' : passed ? '0.45' : '0.25');
    nodeMarkers[i].ring.setAttribute('r', active ? '13' : '9');
  });

  const az = String(Math.round(currentDeg % 360)).padStart(3, '0');
  readout.textContent = `AZ ${az}° · NODE 0${activeIdx + 1} / 04`;
}

renderOrbit(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderOrbit(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderOrbit(state.progress),
}, 0);

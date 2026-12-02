/**
 * Background Rays Rotate: two layered SVG sunburst wheels rotate continuously behind
 * editorial content at harmonic speeds, creating warm optical motion without distracting
 * from foreground typography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRIMARY_RAYS = 14; // bold tapered sunburst beams in the main wheel
const SECONDARY_RAYS = 20; // finer counter-rotating accent beams
const PRIMARY_DURATION = 22; // seconds per full 360-degree clockwise turn
const SECONDARY_DURATION = 34; // seconds per full counter-clockwise turn
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const primaryWheel = document.querySelector('[data-rays-primary]');
const secondaryWheel = document.querySelector('[data-rays-secondary]');
const primarySvg = document.querySelector('[data-svg-primary]');
const secondarySvg = document.querySelector('[data-svg-secondary]');
const azimuthEl = document.querySelector('[data-azimuth]');

function makeWedge(startDeg, endDeg, radius, fill) {
  const a1 = (startDeg * Math.PI) / 180;
  const a2 = (endDeg * Math.PI) / 180;
  const x1 = Math.cos(a1) * radius;
  const y1 = Math.sin(a1) * radius;
  const x2 = Math.cos(a2) * radius;
  const y2 = Math.sin(a2) * radius;
  const poly = document.createElementNS(SVG_NS, 'polygon');
  poly.setAttribute('points', `0,0 ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`);
  poly.setAttribute('fill', fill);
  return poly;
}

// Build primary sunburst with alternating wide and narrow rays for unmistakable rotation cues.
const stepA = 360 / PRIMARY_RAYS;
for (let i = 0; i < PRIMARY_RAYS; i++) {
  const center = i * stepA;
  const halfWidth = i % 2 === 0 ? stepA * 0.27 : stepA * 0.16;
  const fill = i % 3 === 0 ? '#e8a845' : i % 2 === 0 ? '#f0c46c' : '#f4d998';
  primarySvg.appendChild(makeWedge(center - halfWidth, center + halfWidth, 500, fill));
}

// Build secondary counter-rotating thin beams + compass ticks.
const stepB = 360 / SECONDARY_RAYS;
for (let i = 0; i < SECONDARY_RAYS; i++) {
  const center = i * stepB + stepB * 0.3;
  const halfWidth = i % 2 === 0 ? 1.6 : 0.9;
  const fill = i % 2 === 0 ? 'rgba(196, 74, 31, 0.26)' : 'rgba(224, 146, 46, 0.28)';
  secondarySvg.appendChild(makeWedge(center - halfWidth, center + halfWidth, 500, fill));
}

// Add delicate concentric dial ring on the secondary wheel.
const ring = document.createElementNS(SVG_NS, 'circle');
ring.setAttribute('cx', '0');
ring.setAttribute('cy', '0');
ring.setAttribute('r', '210');
ring.setAttribute('fill', 'none');
ring.setAttribute('stroke', 'rgba(196, 74, 31, 0.25)');
ring.setAttribute('stroke-width', '1.4');
ring.setAttribute('stroke-dasharray', '6 10');
secondarySvg.appendChild(ring);

const state = { angle: 0 };

gsap.to(primaryWheel, {
  rotation: 360,
  duration: PRIMARY_DURATION,
  ease: 'none',
  repeat: -1,
});

gsap.to(secondaryWheel, {
  rotation: -360,
  duration: SECONDARY_DURATION,
  ease: 'none',
  repeat: -1,
});

gsap.to(state, {
  angle: 360,
  duration: PRIMARY_DURATION,
  ease: 'none',
  repeat: -1,
  onUpdate() {
    azimuthEl.textContent = `AZIMUTH ${String(Math.round(state.angle) % 360).padStart(3, '0')}°`;
  },
});

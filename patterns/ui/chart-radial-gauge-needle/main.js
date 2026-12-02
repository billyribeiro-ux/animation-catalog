/**
 * Radial gauge needle sweeping smoothly to a target value with subtle physical overshoot.
 * A single animated proxy value drives the needle rotation, glowing arc offset, zone status
 * badge and digital readouts so every indicator stays locked in sync.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_ANGLE = -120; // needle angle at 0% (degrees from 12 o'clock)
const MAX_ANGLE = 120; // needle angle at 100% (degrees from 12 o'clock)
const SWEEP_DURATION = 1.65; // seconds for the primary needle sweep
const SETTLE_DURATION = 0.42; // seconds for the damped recoil settle after overshoot
const OVERSHOOT_UNITS = 3.2; // extra percentage units the needle overshoots before settling
const INITIAL_VALUE = 22; // resting load percentage on load
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 220;
const CY = 220;
const ARC_R = 166;

const trackArc = document.querySelector('[data-track-arc]');
const activeArc = document.querySelector('[data-active-arc]');
const ticksGroup = document.querySelector('[data-ticks]');
const needleGroup = document.querySelector('[data-needle]');
const readoutEl = document.querySelector('[data-readout]');
const tempEl = document.querySelector('[data-temp]');
const kwEl = document.querySelector('[data-kw]');
const zoneEl = document.querySelector('[data-zone]');
const presetBtns = [...document.querySelectorAll('[data-preset]')];

const degToRad = (deg) => (deg * Math.PI) / 180;

function polar(r, clockDeg) {
  const rad = degToRad(clockDeg - 90);
  return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r };
}

function arcPath(r, startDeg, endDeg) {
  const p1 = polar(r, startDeg);
  const p2 = polar(r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

const fullArcD = arcPath(ARC_R, MIN_ANGLE, MAX_ANGLE);
trackArc.setAttribute('d', fullArcD);
activeArc.setAttribute('d', fullArcD);
const ARC_LEN = (ARC_R * degToRad(MAX_ANGLE - MIN_ANGLE));
activeArc.setAttribute('stroke-dasharray', ARC_LEN.toFixed(2));

// Build 40 calibrated ticks and numeric scale labels.
const tickEls = [];
for (let i = 0; i <= 40; i++) {
  const pct = (i / 40) * 100;
  const deg = MIN_ANGLE + (pct / 100) * (MAX_ANGLE - MIN_ANGLE);
  const major = i % 10 === 0;
  const mid = i % 5 === 0;
  const innerR = major ? 132 : mid ? 138 : 143;
  const outerR = 149;
  const p1 = polar(innerR, deg);
  const p2 = polar(outerR, deg);

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', p1.x.toFixed(1));
  line.setAttribute('y1', p1.y.toFixed(1));
  line.setAttribute('x2', p2.x.toFixed(1));
  line.setAttribute('y2', p2.y.toFixed(1));
  line.setAttribute('stroke-width', major ? '2.5' : '1.3');
  line.setAttribute('stroke', 'rgba(244,247,252,0.22)');
  ticksGroup.appendChild(line);
  tickEls.push({ line, pct });

  if (major) {
    const lp = polar(114, deg);
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', lp.x.toFixed(1));
    label.setAttribute('y', (lp.y + 4).toFixed(1));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('class', 'tick-label');
    label.textContent = String(Math.round(pct));
    ticksGroup.appendChild(label);
  }
}

const gauge = { value: INITIAL_VALUE };
let activeTimeline = null;

function zoneStyle(v) {
  if (v >= 80) return { label: 'Overdrive', color: '#ff5c4d', bg: 'rgba(239, 68, 68, 0.18)' };
  if (v >= 52) return { label: 'Elevated', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.18)' };
  return { label: 'Optimal', color: '#4ade80', bg: 'rgba(34, 197, 94, 0.16)' };
}

function render(val) {
  const clamped = gsap.utils.clamp(0, 100, val);
  const angle = MIN_ANGLE + (clamped / 100) * (MAX_ANGLE - MIN_ANGLE);
  needleGroup.setAttribute('transform', `rotate(${angle.toFixed(2)} ${CX} ${CY})`);
  activeArc.setAttribute('stroke-dashoffset', (ARC_LEN * (1 - clamped / 100)).toFixed(2));

  const zone = zoneStyle(clamped);
  readoutEl.textContent = `${Math.round(clamped)}%`;
  readoutEl.style.color = zone.color;
  tempEl.textContent = `${Math.round(36 + clamped * 0.62)}°C`;
  kwEl.textContent = `${Math.round(clamped * 3.85)} kW`;
  zoneEl.textContent = zone.label;
  zoneEl.style.color = zone.color;
  zoneEl.style.background = zone.bg;

  for (const tick of tickEls) {
    const lit = tick.pct <= clamped;
    tick.line.setAttribute('stroke', lit ? zone.color : 'rgba(244,247,252,0.18)');
  }
}

function sweepTo(target) {
  if (activeTimeline) activeTimeline.kill();
  const dir = target >= gauge.value ? 1 : -1;
  const peak = gsap.utils.clamp(0, 100, target + dir * OVERSHOOT_UNITS);

  activeTimeline = gsap.timeline({ onUpdate: () => render(gauge.value) });
  activeTimeline
    .to(gauge, { value: peak, duration: SWEEP_DURATION, ease: 'power2.inOut' })
    .to(gauge, { value: target, duration: SETTLE_DURATION, ease: 'power2.out' });
}

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
    sweepTo(Number(btn.dataset.value));
  });
});

render(INITIAL_VALUE);

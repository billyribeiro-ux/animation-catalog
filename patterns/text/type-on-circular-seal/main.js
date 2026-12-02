/**
 * Type on circular seal: counter-rotating SVG textPath rings orbit a central monogram
 * while inner kerning and compass ticks pulse smoothly via sinusoidal modulation.
 */

// --- Tunables ---------------------------------------------------------------------------------
const OUTER_SPEED_DEG = 26; // clockwise rotation speed of outer textPath ring (deg/sec)
const INNER_SPEED_DEG = -18; // counter-clockwise rotation speed of inner ring (deg/sec)
const KERN_MIN_PX = 2.6; // tightest inner ring letter-spacing in px
const KERN_MAX_PX = 8.4; // widest inner ring letter-spacing in px
const KERN_PERIOD_SEC = 2.8; // seconds per kerning pulse cycle
const OUTER_TRACKING_PX = 4.6; // steady outer ring letter-spacing in px
const TICK_COUNT = 48; // radial graduation marks between outer and inner rings
// ---------------------------------------------------------------------------------------------

const outerRingEl = document.querySelector('[data-outer-ring]');
const innerRingEl = document.querySelector('[data-inner-ring]');
const outerTpEl = document.querySelector('[data-outer-tp]');
const innerTpEl = document.querySelector('[data-inner-tp]');
const ticksGroup = document.querySelector('[data-ticks]');
const emblemEl = document.querySelector('[data-emblem]');
const outerDegEl = document.querySelector('[data-outer-deg]');
const kerningEl = document.querySelector('[data-kerning]');

const SVG_NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < TICK_COUNT; i++) {
  const angle = (i / TICK_COUNT) * Math.PI * 2;
  const major = i % 4 === 0;
  const r1 = major ? 166 : 172;
  const r2 = 180;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (260 + Math.cos(angle) * r1).toFixed(2));
  line.setAttribute('y1', (260 + Math.sin(angle) * r1).toFixed(2));
  line.setAttribute('x2', (260 + Math.cos(angle) * r2).toFixed(2));
  line.setAttribute('y2', (260 + Math.sin(angle) * r2).toFixed(2));
  line.setAttribute('stroke', major ? '#d9c191' : 'rgba(217, 193, 145, 0.42)');
  line.setAttribute('stroke-width', major ? '1.5' : '1');
  ticksGroup.appendChild(line);
}

outerTpEl.setAttribute('letter-spacing', String(OUTER_TRACKING_PX));

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowMs) {
  const t = reduced ? 0 : (nowMs - startTime) / 1000;
  const outerAngle = (t * OUTER_SPEED_DEG) % 360;
  const innerAngle = (t * INNER_SPEED_DEG) % 360;
  const pulse = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / KERN_PERIOD_SEC);
  const kern = KERN_MIN_PX + (KERN_MAX_PX - KERN_MIN_PX) * pulse;
  const emblemScale = 1 + 0.03 * pulse;

  outerRingEl.setAttribute('transform', `rotate(${outerAngle.toFixed(2)} 260 260)`);
  innerRingEl.setAttribute('transform', `rotate(${innerAngle.toFixed(2)} 260 260)`);
  ticksGroup.setAttribute('transform', `rotate(${(outerAngle * -0.35).toFixed(2)} 260 260)`);
  innerTpEl.setAttribute('letter-spacing', kern.toFixed(2));
  emblemEl.setAttribute(
    'transform',
    `translate(260 260) scale(${emblemScale.toFixed(4)}) translate(-260 -260)`
  );

  const displayDeg = Math.round(((outerAngle % 360) + 360) % 360);
  outerDegEl.textContent = `${String(displayDeg).padStart(3, '0')}°`;
  kerningEl.textContent = `${kern.toFixed(1)} px`;

  if (!reduced) requestAnimationFrame(render);
}

render(performance.now());

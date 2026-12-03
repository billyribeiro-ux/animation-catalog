/**
 * Rotating wheel adjective: five radial typography spokes spaced at 72-degree intervals rotate
 * smoothly around a compass hub so the active adjective locks horizontally along 3 o'clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_SEC = 0.65; // seconds each adjective holds locked horizontally at 3 o'clock
const TURN_SEC = 0.95; // seconds for the wheel to step 72 degrees to the next spoke
const ACTIVE_COLOR = '#2447e5';
const REST_COLOR = '#141311';
const REST_OPACITY = 0.24;
const NOTES = [
  'Calibrated margins, legible proportions, and transitions paced down to the millisecond.',
  'Controls answer with weight, resistance, and immediate visual feedback on every input.',
  'Layouts adapt seamlessly across viewports without interrupting the reader’s rhythm.',
  'Hierarchy removes noise so structure, intent, and next actions stay self-evident.',
  'Strong typographic contrast anchors the page with unmistakable editorial confidence.',
];
// ---------------------------------------------------------------------------------------------

const spokes = [...document.querySelectorAll('[data-spoke]')];
const noteEl = document.querySelector('[data-note]');
const indexEl = document.querySelector('[data-index]');
const angleEl = document.querySelector('[data-angle]');
const ticksGroup = document.querySelector('[data-ticks]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const count = spokes.length;
const stepDeg = 360 / count;
const stepSec = HOLD_SEC + TURN_SEC;
const easeTurn = gsap.parseEase('power3.inOut');

// Build subtle compass tick marks around the dial perimeter.
const SVG_NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < 60; i++) {
  const rad = (i * 6 * Math.PI) / 180;
  const major = i % 12 === 0;
  const r0 = major ? 204 : 211;
  const r1 = 218;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (260 + Math.cos(rad) * r0).toFixed(1));
  line.setAttribute('y1', (260 + Math.sin(rad) * r0).toFixed(1));
  line.setAttribute('x2', (260 + Math.cos(rad) * r1).toFixed(1));
  line.setAttribute('y2', (260 + Math.sin(rad) * r1).toFixed(1));
  line.setAttribute('stroke', major ? 'rgba(36, 71, 229, 0.5)' : 'rgba(20, 19, 17, 0.16)');
  line.setAttribute('stroke-width', major ? '1.5' : '1');
  ticksGroup.appendChild(line);
}

let startMs = performance.now();
let clockShift = 0.25;
let lastActive = -1;

function wrap180(deg) {
  let d = ((deg % 360) + 540) % 360 - 180;
  return d;
}

function render(nowSec) {
  const clock = nowSec + clockShift;
  const stepFloat = clock / stepSec;
  const stepIdx = Math.floor(stepFloat);
  const local = clock - stepIdx * stepSec;

  const turnProgress = local > HOLD_SEC ? easeTurn(Math.min(1, (local - HOLD_SEC) / TURN_SEC)) : 0;
  const wheelAngle = -(stepIdx + turnProgress) * stepDeg;

  let nearest = 0;
  let nearestDist = 999;

  for (let i = 0; i < count; i++) {
    const spokeAngle = i * stepDeg + wheelAngle;
    const dist = Math.abs(wrap180(spokeAngle));
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = i;
    }
    const focus = Math.max(0, 1 - dist / 46);
    const smoothFocus = focus * focus * (3 - 2 * focus);
    const scale = 0.86 + 0.22 * smoothFocus;
    const opacity = REST_OPACITY + (1 - REST_OPACITY) * smoothFocus;

    const el = spokes[i];
    el.style.transform = `translateY(-50%) rotate(${spokeAngle.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    el.style.opacity = opacity.toFixed(4);
    el.style.color = smoothFocus > 0.55 ? ACTIVE_COLOR : REST_COLOR;
    el.style.zIndex = smoothFocus > 0.55 ? '3' : '1';
  }

  if (nearest !== lastActive) {
    lastActive = nearest;
    noteEl.textContent = NOTES[nearest];
    indexEl.textContent = `0${nearest + 1} / 0${count}`;
  }
  const normalizedWheel = (((-wheelAngle % 360) + 360) % 360).toFixed(1).padStart(5, '0');
  angleEl.textContent = `WHEEL ${normalizedWheel}° · 3 O'CLOCK LOCK`;
}

spokes.forEach((spoke, index) => {
  spoke.addEventListener('click', () => {
    startMs = performance.now();
    clockShift = index * stepSec;
    render(0);
  });
});

if (reduced) {
  render(0);
} else {
  render(0);
  gsap.ticker.add(() => {
    render((performance.now() - startMs) / 1000);
  });
}

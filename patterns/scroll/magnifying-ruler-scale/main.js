/**
 * Magnifying ruler scale: scrubs a 120 mm precision metric scale past a fixed center hairline,
 * magnifying nearby tick marks and unit labels with a Gaussian optical loupe falloff.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_MM = 120; // total scale span in millimeters
const PX_PER_MM = 18; // pixel spacing between 1 mm ticks
const LOUPE_RADIUS_MM = 7.5; // Gaussian magnification half-width in mm
const MAGNIFY_BOOST = 0.95; // extra tick height multiplier at the center hairline
const SCRUB = 0.8; // seconds the ruler lags behind scroll
// ---------------------------------------------------------------------------------------------

const MILESTONES = [
  { at: 0, text: '00 mm · Zero Datum' },
  { at: 30, text: '30 mm · Barrel Seating' },
  { at: 55, text: '60 mm · Optical Focal Plane' },
  { at: 90, text: '90 mm · Telephoto Collar' },
  { at: 112, text: '120 mm · Full Travel Stop' },
];

const rail = document.querySelector('[data-rail]');
const mmOut = document.querySelector('[data-mm]');
const cmOut = document.querySelector('[data-cm]');
const inchOut = document.querySelector('[data-inch]');
const milestoneOut = document.querySelector('[data-milestone]');
const pctOut = document.querySelector('[data-pct]');

const ticks = [];
for (let mm = 0; mm <= MAX_MM; mm++) {
  const major = mm % 10 === 0;
  const medium = !major && mm % 5 === 0;
  const baseH = major ? 76 : medium ? 50 : 28;

  const tick = document.createElement('div');
  tick.className = 'tick';
  tick.style.left = `${mm * PX_PER_MM}px`;

  const line = document.createElement('div');
  line.className = 'tick-line';
  line.style.height = `${baseH}px`;
  line.style.width = major ? '2.2px' : medium ? '1.6px' : '1.2px';
  tick.appendChild(line);

  let label = null;
  if (major) {
    label = document.createElement('span');
    label.className = 'tick-label';
    label.textContent = String(mm).padStart(2, '0');
    tick.appendChild(label);
  }

  rail.appendChild(tick);
  ticks.push({ mm, major, line, label });
}

const state = { progress: 0 };

function apply(p) {
  const currentMm = p * MAX_MM;
  gsap.set(rail, { x: -currentMm * PX_PER_MM });

  for (let i = 0; i < ticks.length; i++) {
    const { mm, major, line, label } = ticks[i];
    const dist = Math.abs(mm - currentMm);
    const focus = Math.exp(-((dist / LOUPE_RADIUS_MM) ** 2));

    const scaleY = 1 + focus * MAGNIFY_BOOST;
    const scaleX = 1 + focus * 0.45;
    line.style.transform = `scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
    line.style.backgroundColor = focus > 0.55 ? '#d9381e' : major ? '#16181c' : '#555860';

    if (label) {
      const labelScale = 1 + focus * 0.85;
      const liftY = -focus * 44;
      label.style.transform = `translateY(${liftY.toFixed(1)}px) scale(${labelScale.toFixed(3)})`;
      label.style.color = focus > 0.45 ? '#d9381e' : '#4b4d52';
    }
  }

  mmOut.textContent = currentMm.toFixed(1).padStart(4, '0');
  cmOut.textContent = `${(currentMm / 10).toFixed(2)} cm`;
  inchOut.textContent = `${(currentMm / 25.4).toFixed(3)} in`;
  pctOut.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  let mText = MILESTONES[0].text;
  for (let i = MILESTONES.length - 1; i >= 0; i--) {
    if (currentMm >= MILESTONES[i].at) {
      mText = MILESTONES[i].text;
      break;
    }
  }
  milestoneOut.textContent = mText;
}

apply(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => apply(state.progress),
});

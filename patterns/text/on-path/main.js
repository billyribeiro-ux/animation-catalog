/**
 * Text on a path. Two SVG textPath lines sit on hand-drawn wave lanes and the scroll scrubs
 * each line's startOffset, so the sentence travels along the curve — a wide grotesque rides
 * with the scroll while a serif italic line travels against it on the lower lane.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the ride lags behind the scroll
const TRAVEL_A = [0, 32]; // startOffset % of the upper line, at scroll 0 → scroll end
const TRAVEL_B = [46, 14]; // the serif line rides the other way
const SEGMENTS = 18; // samples per lane; more means a smoother wave
const AMP_A = 0.11; // upper wave height, share of viewport height
const AMP_B = 0.085; // lower wave height
const CYCLES_A = 1.15; // wave periods across the upper lane
const CYCLES_B = 1.4; // wave periods across the lower lane
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-svg]');
const laneA = document.querySelector('#lane-a');
const laneB = document.querySelector('#lane-b');
const rideA = document.querySelector('[data-ride-a]');
const rideB = document.querySelector('[data-ride-b]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// A smooth sine sampled into cubic segments with horizontal control handles.
const buildWave = (w, h, baseY, amp, cycles, phase) => {
  const x0 = -w * 0.35;
  const span = w * 1.7;
  const points = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    points.push([x0 + span * t, baseY + Math.sin(t * Math.PI * 2 * cycles + phase) * h * amp]);
  }
  const seg = span / SEGMENTS;
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i <= SEGMENTS; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    d += ` C ${(ax + seg / 2).toFixed(1)} ${ay.toFixed(1)} ${(bx - seg / 2).toFixed(1)} ${by.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  return d;
};

const layout = () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  laneA.setAttribute('d', buildWave(w, h, h * 0.42, AMP_A, CYCLES_A, 0));
  laneB.setAttribute('d', buildWave(w, h, h * 0.7, AMP_B, CYCLES_B, Math.PI * 0.85));
};

layout();
window.addEventListener('resize', layout);

// One timeline spans the whole track, so scroll progress maps onto the full ride.
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(rideA, { attr: { startOffset: `${TRAVEL_A[1]}%` } }, 0);
timeline.to(rideB, { attr: { startOffset: `${TRAVEL_B[1]}%` } }, 0);

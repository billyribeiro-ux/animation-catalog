/**
 * Radial Pie Breakdown.
 * Draws four color-coded SVG donut segments sequentially on scroll and highlights
 * the corresponding legend callouts and center total readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = [
  { share: 0.38, color: '#d94e2a' },
  { share: 0.26, color: '#1f6feb' },
  { share: 0.21, color: '#15803d' },
  { share: 0.15, color: '#c58917' },
];
const RADIUS = 118;
const STROKE_WIDTH = 34;
const SCRUB = 0.7;
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const ringsGroup = document.querySelector('[data-rings]');
const totalEl = document.querySelector('[data-total]');
const legendItems = gsap.utils.toArray('[data-item]');

const circumference = 2 * Math.PI * RADIUS;
const circles = [];
let offsetShare = 0;

SEGMENTS.forEach((seg) => {
  const arcLen = seg.share * circumference;
  const circle = document.createElementNS(NS, 'circle');
  circle.setAttribute('cx', '160');
  circle.setAttribute('cy', '160');
  circle.setAttribute('r', String(RADIUS));
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', seg.color);
  circle.setAttribute('stroke-width', String(STROKE_WIDTH));
  circle.setAttribute('stroke-dasharray', `${arcLen} ${circumference}`);
  circle.setAttribute('stroke-dashoffset', String(arcLen));
  circle.setAttribute('transform', `rotate(${offsetShare * 360} 160 160)`);
  ringsGroup.appendChild(circle);
  circles.push({ el: circle, arcLen, startShare: offsetShare, share: seg.share });
  offsetShare += seg.share;
});

const state = { progress: 0 };

function render(p) {
  totalEl.textContent = `${Math.round(p * 100)}%`;
  circles.forEach((seg, idx) => {
    const local = gsap.utils.clamp(0, 1, (p - seg.startShare) / seg.share);
    const dashOffset = seg.arcLen * (1 - local);
    seg.el.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
    legendItems[idx].classList.toggle('is-shown', local > 0.05);
  });
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---
const SCRUB = 0.5;
const ARC_BOW_PX = 86;
const EDGE_MARGIN_PX = 54;
const TOP_OFFSET_PX = 76;
const BOTTOM_OFFSET_PX = 88;

const btt = document.getElementById('btt');
const progressCircle = document.getElementById('btt-progress');
const pctLabel = document.getElementById('btt-pct');

const RING_RADIUS = 36;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

progressCircle.setAttribute('stroke-dasharray', String(RING_CIRCUMFERENCE));
progressCircle.setAttribute('stroke-dashoffset', String(RING_CIRCUMFERENCE));

const state = { t: 0 };

function renderArc(t) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const btnHalf = 34;

  const y0 = TOP_OFFSET_PX;
  const y1 = vh - BOTTOM_OFFSET_PX;
  const y = y0 + (y1 - y0) * t;

  // Quadratic Bezier bow inward along the right edge
  const bow = 4 * t * (1 - t) * ARC_BOW_PX;
  const x = vw - EDGE_MARGIN_PX - bow;

  gsap.set(btt, {
    x: x - btnHalf,
    y: y - btnHalf,
    rotation: (t - 0.5) * 18,
    scale: 0.92 + 0.14 * Math.sin(t * Math.PI),
  });

  const offset = RING_CIRCUMFERENCE * (1 - t);
  progressCircle.setAttribute('stroke-dashoffset', offset.toFixed(2));
  pctLabel.textContent = `${Math.round(t * 100)}%`;
}

renderArc(0);

gsap.to(state, {
  t: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => renderArc(state.t),
});

btt.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

window.addEventListener('resize', () => renderArc(state.t));

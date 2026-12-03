/**
 * Ten horizontal photo strips oscillate left and right in opposing sine phases
 * before locking into a crisp aligned photograph as the user scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 10; // number of horizontal photo strips
const MAX_OFFSET = 46; // peak horizontal oscillation in px
const FREQ = 1.9; // oscillation speed in radians per second
const SCRUB = 0.8; // seconds the alignment lags behind scroll
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const phaseEl = document.querySelector('[data-phase]');
const syncEl = document.querySelector('[data-sync]');

const strips = Array.from({ length: STRIP_COUNT }, (_, index) => {
  const el = document.createElement('div');
  el.className = 'strip';
  plate.appendChild(el);
  return { el, index, sign: index % 2 === 0 ? 1 : -1 };
});

function sizeStrips() {
  const rect = plate.getBoundingClientRect();
  const stripH = rect.height / STRIP_COUNT;
  strips.forEach(({ el, index }) => {
    el.style.backgroundSize = `${rect.width}px ${rect.height}px`;
    el.style.backgroundPosition = `0 ${-index * stripH}px`;
  });
}

const state = { progress: 0 };

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

function render(now) {
  const t = now / 1000;
  const amp = (1 - state.progress) * MAX_OFFSET;

  strips.forEach(({ el, index, sign }) => {
    const wave = Math.sin(t * FREQ + index * 0.55) * 0.45 + 0.55;
    const x = sign * amp * wave;
    el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  });

  const pct = Math.round(state.progress * 100);
  phaseEl.textContent = pct >= 98 ? 'ALIGNED CRISP' : `PHASE OFFSET ${String(100 - pct).padStart(2, '0')}%`;
  syncEl.textContent = `SYNC ${String(pct).padStart(2, '0')}%`;
}

window.addEventListener('resize', sizeStrips);
sizeStrips();
render(0);

function loop(now) {
  render(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

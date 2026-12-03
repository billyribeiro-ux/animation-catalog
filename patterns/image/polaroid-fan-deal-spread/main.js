/**
 * Polaroid Fan Deal Spread.
 *
 * Five instant prints start as a neat centered stack (tiny deterministic jitters so it reads
 * like a physical pile) and deal outward into a fanned arc, each print rising, rotating and
 * settling into an overlapping rhythm scrubbed by ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAMES = 5; // prints in the deck
const FAN_ARC_DEG = 64; // total angular spread of the dealt arc
const FAN_RADIUS_X = 0.58; // horizontal deal distance as a fraction of viewport width
const LIFT = 130; // px a print rises mid-deal before settling onto the arc
const SCRUB = 0.55; // seconds the deal lags behind scroll
const IMAGES = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-06.jpg',
  '/assets/abstract-08.jpg',
];
const LABELS = ['Dune study', 'Ring test', 'Fog pass', 'Ember chart', 'Mosaic plate'];
// ---------------------------------------------------------------------------------------------

const fanArea = document.querySelector('[data-fan]');
const dealtEl = document.querySelector('[data-dealt]');
const angEl = document.querySelector('[data-ang]');

// Deterministic jitter so the resting stack feels hand-placed, never random per load
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const prints = [];
for (let i = 0; i < FRAMES; i++) {
  const el = document.createElement('div');
  el.className = 'print';
  el.innerHTML = `<img class="photo" src="${IMAGES[i % IMAGES.length]}" alt="${LABELS[i % LABELS.length]}" />
    <span class="hand-label">${LABELS[i % LABELS.length]}</span>`;
  fanArea.appendChild(el);

  // Stack order: last child paints on top; deal from the top of the pile outward
  const jitterX = (rnd() - 0.5) * 7;
  const jitterY = (rnd() - 0.5) * 6;
  const jitterRot = (rnd() - 0.5) * 3.4;

  gsap.set(el, {
    xPercent: -50,
    yPercent: -50,
    x: jitterX * 0.3,
    y: jitterY * 0.3,
    rotation: jitterRot * 0.3,
    zIndex: i + 1,
  });
  prints.push({ el, jitterX, jitterY, jitterRot });
}

// Deal order: top of stack first (index 4 .. 0)
const dealOrder = [...prints.keys()].reverse();

const state = { progress: 0 };
let radiusX = 420;

function measure() {
  radiusX = Math.min(window.innerWidth * FAN_RADIUS_X, 640);
  apply();
}

function apply() {
  const p = state.progress;

  prints.forEach((print, i) => {
    // Stagger each print slightly from top of stack outward so cards deal in sequence
    const dealIndex = dealOrder.indexOf(i);
    const localStart = dealIndex * 0.08;
    const localEnd = 0.68 + dealIndex * 0.08;
    const local = Math.max(0, Math.min(1, (p - localStart) / (localEnd - localStart)));
    const ease = 1 - Math.pow(1 - local, 3);

    // Symmetrical 5-card overlapping arc from -2 to +2
    const offset = i - (FRAMES - 1) / 2; // -2, -1, 0, 1, 2
    const norm = offset / ((FRAMES - 1) / 2); // -1 .. +1
    const targetX = norm * radiusX * 0.56;
    const targetY = norm * norm * 52 - 14;
    const targetRot = norm * (FAN_ARC_DEG * 0.34);

    const arcLift = Math.sin(local * Math.PI) * LIFT * (0.45 + 0.55 * Math.abs(norm));
    const x = print.jitterX + (targetX - print.jitterX) * ease;
    const y = print.jitterY + (targetY - print.jitterY) * ease - arcLift;
    const rot = print.jitterRot + (targetRot - print.jitterRot) * ease;

    gsap.set(print.el, { x, y, rotation: rot });
  });

  const dealt = Math.min(FRAMES, Math.round(p * FRAMES));
  dealtEl.textContent = `${dealt} / ${FRAMES}`;
  angEl.textContent = `${Math.round(p * FAN_ARC_DEG)}°`;
}

new ResizeObserver(measure).observe(document.body);
measure();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: apply,
  },
  0,
);

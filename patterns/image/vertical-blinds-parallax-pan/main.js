/**
 * Vertical Blinds Parallax Pan.
 *
 * Splits a photograph across eight vertical fluted-glass louvers. Each louver translates its
 * own inner image focal crop horizontally and vertically at a distinct staggered velocity as
 * ScrollTrigger scrubs across the track, creating crisp architectural glass parallax.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LOUVER_COUNT = 8; // number of vertical glass strips
const IMAGE_SRC = '/assets/depth-color.jpg'; // refracted landscape artwork
const BASE_PAN_PX = 160; // horizontal focal crop travel in pixels
const VERTICAL_PAN_PX = 48; // subtle vertical counter-drift in pixels
const SPEED_RANGE = [0.4, 1.6]; // min and max staggered speed multipliers across louvers
const SCRUB = 0.55; // seconds the glass parallax lags behind scroll
// ---------------------------------------------------------------------------------------------

const blinds = document.querySelector('[data-blinds]');
const readoutEl = document.querySelector('[data-readout]');
const numSpans = [...document.querySelectorAll('[data-nums] span')];

const louvers = [];
const frag = document.createDocumentFragment();

for (let i = 0; i < LOUVER_COUNT; i++) {
  const pane = document.createElement('div');
  pane.className = 'louver';

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = '';
  // Oversized width gives ample room for staggered horizontal focal panning without exposing edges
  img.style.width = `${(LOUVER_COUNT + 5) * 100}%`;
  img.style.left = `${-(i + 2.5) * 100}%`;

  pane.appendChild(img);
  frag.appendChild(pane);

  // Staggered speeds alternating slightly so adjacent panes shear like optical prisms
  const norm = i / Math.max(1, LOUVER_COUNT - 1);
  const waveSpeed = SPEED_RANGE[0] + (SPEED_RANGE[1] - SPEED_RANGE[0]) * norm;
  const parityOffset = i % 2 === 0 ? 1 : -0.68;

  louvers.push({
    img,
    speed: waveSpeed,
    dirY: parityOffset,
    refractBase: (i - (LOUVER_COUNT - 1) * 0.5) * 9,
  });
}
blinds.appendChild(frag);

const state = { progress: 0 };

function render() {
  const p = state.progress;
  const bipolar = p * 2 - 1; // -1 at top, 0 at mid, +1 at bottom

  louvers.forEach((louver, i) => {
    const x = bipolar * BASE_PAN_PX * louver.speed + louver.refractBase * (1 - p * 0.45);
    const y = bipolar * VERTICAL_PAN_PX * louver.dirY * (0.65 + (i % 3) * 0.25);
    const scale = 1.04 + Math.abs(bipolar) * 0.03 * (i % 2 === 0 ? 1 : 0.5);

    gsap.set(louver.img, { x, y, scale });
  });

  readoutEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  const activeIdx = Math.min(LOUVER_COUNT - 1, Math.floor(p * LOUVER_COUNT));
  numSpans.forEach((span, idx) => {
    span.classList.toggle('active', idx <= activeIdx);
  });
}

render();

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
    onUpdate: render,
  },
  0,
);

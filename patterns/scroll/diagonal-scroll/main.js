/**
 * Diagonal scroll. A board twice the viewport in each direction travels from its top-left
 * corner to its bottom-right as the page scrolls, so the content moves on both axes at once
 * along one diagonal rail. Stops light up as they are reached, a traveller rides the viewport
 * centre, and a backdrop grid and two rulers move at their own rates for depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the board lags behind the scroll
const STOPS = [0, 0.25, 0.5, 0.75, 1]; // progress at each stop; a dot sits at (50 + 100p) vw and vh
const PARALLAX = 0.5; // share of the board's travel that the backdrop grid moves
const WALK = { km: 4.2, rise: 114 }; // kilometres along the top ruler, metres climbed along the left
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const board = document.querySelector('[data-board]');
const grid = document.querySelector('[data-grid]');
const dots = [...document.querySelectorAll('[data-dot]')];
const count = document.querySelector('[data-count]');
const coords = document.querySelector('[data-coords]');
const pad = (n, width = 2) => String(n).padStart(width, '0');

// Rulers: kilometres along the top, metres climbed along the left.
const tapeX = document.querySelector('[data-tape-x]');
const tapeY = document.querySelector('[data-tape-y]');
for (let i = 0; i <= 8; i++) {
  const km = document.createElement('span');
  km.style.left = `${i * 25}vw`;
  km.textContent = `${((i * WALK.km) / 8).toFixed(1)} km`;
  tapeX.append(km);
  const m = document.createElement('span');
  m.style.top = `${i * 25}vh`;
  m.textContent = `${Math.round((i * WALK.rise) / 8)} m`;
  tapeY.append(m);
}

// The rail runs corner to corner, so its angle follows the aspect ratio of the viewport.
const aim = () => stage.style.setProperty('--angle', `${Math.atan2(window.innerHeight, window.innerWidth)}rad`);

const update = (progress) => {
  const here = Math.round(progress * (STOPS.length - 1));
  dots.forEach((dot, index) => {
    dot.classList.toggle('is-reached', progress >= STOPS[index] - 0.001);
    dot.classList.toggle('is-here', index === here);
  });
  count.textContent = `${here + 1} / ${STOPS.length}`;
  coords.textContent = `x ${pad(Math.round((0.5 + progress) * window.innerWidth), 4)} · y ${pad(Math.round((0.5 + progress) * window.innerHeight), 4)}`;
};

// The board is 200vw by 200vh, so half of it is exactly one viewport on each axis. The grid
// is 150vw, so half a viewport is a third of it.
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline
  .to(board, { xPercent: -50, yPercent: -50 }, 0)
  .to(grid, { xPercent: (-100 * PARALLAX) / 1.5, yPercent: (-100 * PARALLAX) / 1.5 }, 0)
  .to(tapeX, { xPercent: -50 }, 0)
  .to(tapeY, { yPercent: -50 }, 0)
  .to('[data-fill]', { scaleX: 1 }, 0);
timeline.eventCallback('onUpdate', () => update(timeline.progress()));

window.addEventListener('resize', aim);
aim();
update(0);

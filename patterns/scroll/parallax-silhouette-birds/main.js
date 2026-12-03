/**
 * Silhouette birds over a parallax dusk.
 *
 * Three ridge layers, a mist band and the sun each translate by their own share of the
 * scroll (data-speed, far layers slower), while the flock crosses the whole frame — the
 * fastest layer of all — at roughly five times the nearest ridge. Each bird bobs and beats
 * its wings as a function of scroll progress alone, so every pose holds once the page
 * settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the scene lags behind the scroll
const FLOCK_SPAN = 1.35; // widths of viewport the flock travels, as a multiple
const FLOCK_START = -0.3; // flock position at scroll 0, in viewport widths
const BIRD_SIZE = 40; // px of a unit bird before its personal scale
// ---------------------------------------------------------------------------------------------

// [x %, y %, scale] — a loose line kept within 55% of the frame, nearer birds larger
const BIRDS = [
  [2, 30, 1.7], [8, 14, 1.15], [14, 44, 2.2], [20, 8, 1.0], [26, 26, 1.5],
  [33, 40, 2.4], [39, 12, 1.35], [45, 30, 1.8], [50, 18, 1.05], [55, 46, 1.6],
];

const layers = [...document.querySelectorAll('[data-layer]')].map((el) => ({
  el,
  speed: parseFloat(el.dataset.speed),
}));
const sun = document.querySelector('[data-sun]');
const flock = document.querySelector('[data-flock]');
const alt = document.querySelector('[data-alt]');

const birds = BIRDS.map(([x, y, s], i) => {
  const el = document.createElement('span');
  el.className = 'bird';
  el.style.left = `${x}%`;
  el.style.top = `${y}%`;
  el.innerHTML =
    '<svg viewBox="0 0 34 22"><path d="M1 15 C7 5 12 4 17 11 C22 4 27 5 33 15" fill="none" stroke="#150d20" stroke-width="4" stroke-linecap="round"/></svg>';
  flock.appendChild(el);
  return { el, s, phase: i * 1.7, bobX: BIRD_SIZE * s };
});

const state = { p: 0 };

function layout() {
  const p = state.p;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const { el, speed } of layers) {
    el.style.transform = `translate3d(${(-p * speed * vw).toFixed(1)}px, 0, 0)`;
  }
  sun.style.transform = `translate3d(${(-p * 0.09 * vw).toFixed(1)}px, ${(p * 0.2 * vh).toFixed(1)}px, 0)`;
  flock.style.transform = `translate3d(${((FLOCK_START + p * FLOCK_SPAN) * vw).toFixed(1)}px, ${(p * 0.12 * vh).toFixed(1)}px, 0)`;
  for (const bird of birds) {
    const bob = Math.sin(p * Math.PI * 6 + bird.phase) * 8;
    const flap = 0.72 + 0.28 * Math.sin(p * Math.PI * 18 + bird.phase * 2);
    bird.el.style.transform = `translate3d(${bob.toFixed(1)}px, ${(bob * 0.4).toFixed(1)}px, 0) scale(${bird.s}) scaleY(${flap.toFixed(3)})`;
  }
  alt.textContent = String(Math.round(980 + p * 720));
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
      layout();
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

layout();

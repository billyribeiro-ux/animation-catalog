/**
 * Water reflection stirred by scroll.
 *
 * The valley scene fills the top of the viewport; the water floor below holds the same
 * picture flipped vertically and run through an SVG turbulence + displacement filter, so
 * it reads as a reflection. Scroll progress drives the displacement amplitude, the noise
 * anisotropy, the seed, a lateral drift of the mirrored copy, the water tint and a slow
 * push-in on the scene — a calm pane at the top of the page, churned chop at the bottom.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const AMP_START = 5; // displacement scale at scroll 0 — near-glass
const AMP_END = 62; // displacement scale at scroll 1 — chop
const FREQ_Y_MIN = 0.008; // vertical noise frequency when calm
const FREQ_Y_MAX = 0.03; // vertical noise frequency when stirred
const DARKEN = 0.55; // extra shade opacity the water gains by the end
const DRIFT = 18; // px of lateral sway in the mirrored copy across the run
const PUSH = 0.06; // scene zoom across the run
// ---------------------------------------------------------------------------------------------

const turb = document.querySelector('[data-turb]');
const disp = document.querySelector('[data-disp]');
const mirror = document.querySelector('[data-mirror]');
const shade = document.querySelector('[data-shade]');
const sceneImg = document.querySelector('[data-scene-img]');
const swellReadout = document.querySelector('[data-swell]');
const stateReadout = document.querySelector('[data-state]');

const STATES = ['glassy', 'riffled', 'churned'];
let progress = 0;
let stateShown = '';

function apply() {
  const p = progress;
  const amp = AMP_START + (AMP_END - AMP_START) * p;
  const freqY = FREQ_Y_MIN + (FREQ_Y_MAX - FREQ_Y_MIN) * p;

  disp.setAttribute('scale', amp.toFixed(1));
  turb.setAttribute('baseFrequency', `0.011 ${freqY.toFixed(4)}`);
  turb.setAttribute('seed', String(3 + Math.round(p * 9)));
  // scaleX overscans the mirror so displacement gaps never expose the water's backdrop.
  mirror.style.transform = `scaleY(-1) scaleX(1.1) translateX(${(Math.sin(p * Math.PI * 2) * DRIFT).toFixed(2)}px)`;
  shade.style.opacity = (0.2 + DARKEN * p).toFixed(3);
  sceneImg.style.transform = `scale(${(1 + PUSH * p).toFixed(4)})`;

  swellReadout.textContent = String(Math.round(amp)).padStart(2, '0');
  const state = STATES[Math.min(2, Math.floor(p * 3))];
  if (state !== stateShown) {
    stateShown = state;
    stateReadout.textContent = state;
  }
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    apply();
  },
});

apply();
window.addEventListener('resize', apply);

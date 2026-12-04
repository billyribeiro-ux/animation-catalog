/**
 * Wheel-driven horizontal gallery.
 *
 * The page scrolls vertically; ScrollTrigger reports the progress and a ticker loop chases
 * that target with an exponential lerp, which is what gives the sideways drift its inertia.
 * The residual gap between the scroll target and the gallery is the live velocity, and it
 * drives the counter-rotation on every card — the faster the drift, the stronger the tilt,
 * easing back to level when the gallery comes to rest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.085; // fraction of the remaining distance closed every frame (inertia)
const TILT = 240; // degrees of counter-rotation per unit of velocity in progress space
const MAX_TILT = 7; // clamp so a hard jump never tips the cards too far
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const strip = document.querySelector('[data-strip]');
const cards = [...document.querySelectorAll('[data-card]')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const meter = document.querySelector('[data-meter]');

let maxX = 1;
const measure = () => {
  maxX = Math.max(1, strip.scrollWidth - window.innerWidth);
};
measure();

const setStripX = gsap.quickSetter(strip, 'x', 'px');
const setMeter = gsap.quickSetter(meter, 'scaleX');
const state = { target: 0, current: 0 };

ScrollTrigger.create({
  trigger: track,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.target = self.progress;
    readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    gsap.set(fill, { scaleX: self.progress });
  },
});

gsap.ticker.add(() => {
  state.current += (state.target - state.current) * LERP;
  const velocity = state.target - state.current;
  setStripX(-state.current * maxX);
  const tilt = gsap.utils.clamp(-MAX_TILT, MAX_TILT, velocity * TILT);
  for (const card of cards) card.style.transform = `rotate(${tilt.toFixed(3)}deg)`;
  setMeter(Math.min(1, Math.abs(velocity) * 16));
});

window.addEventListener('resize', measure);

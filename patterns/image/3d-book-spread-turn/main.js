/**
 * Book spread turn.
 *
 * A photographic monograph lies open at spread one. The scroll scrubs the right leaf
 * through a smooth -180 degree turn around the spine: it lifts toward the viewer, passes
 * edge-on with a shading peak and a cast shadow on the page beneath, and settles as the
 * verso of the next spread while the legend swaps underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.3; // seconds the turn lags behind the scroll
const TURN = -180; // degrees the leaf sweeps; -180 is one full page turn
const PEAK_SHADE = 0.42; // strongest shading as the leaf passes edge-on
const CAST_PEAK = 0.55; // strongest shadow the turning leaf throws on the page beneath
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const shades = [...document.querySelectorAll('[data-shade]')];
const cast = document.querySelector('[data-cast]');
const legends = [...document.querySelectorAll('[data-legend]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const state = { t: 0 };

const apply = () => {
  const t = state.t;
  leaf.style.transform = `translateZ(3px) rotateY(${(TURN * t).toFixed(3)}deg)`;
  const peak = Math.sin(Math.PI * t);
  const shade = (peak * PEAK_SHADE).toFixed(3);
  shades.forEach((element) => {
    element.style.opacity = shade;
  });
  cast.style.opacity = (peak * CAST_PEAK).toFixed(3);
  readout.textContent = `${String(Math.round(t * 100)).padStart(3, '0')}%`;
};

// Starting states outside the scrubbed timeline: legend one visible, leaf closed.
gsap.set(legends, { autoAlpha: 0 });
gsap.set(legends[0], { autoAlpha: 1 });
apply();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(state, { t: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
timeline.to(legends[0], { autoAlpha: 0, duration: 0.1, ease: 'power2.inOut' }, 0.42);
timeline.to(legends[1], { autoAlpha: 1, duration: 0.1, ease: 'power2.inOut' }, 0.55);

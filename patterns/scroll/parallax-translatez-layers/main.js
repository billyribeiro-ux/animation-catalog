/**
 * Layers on true translateZ depths, scrolled with a perspective dolly.
 *
 * Every panel sits at its own translateZ inside a preserve-3d world under a perspective
 * stage; scroll moves only the world along z. The browser's perspective does the rest:
 * near layers swell and rush past much faster than far ones, no per-layer speeds needed.
 * Script only fades panels in as they emerge tiny at the far end and out as they pass the
 * camera plane, where perspective scale would blow up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 820; // px between adjacent panels along z
const NEAR_FADE = 560; // z distance past the stage plane where panels begin to fade out
const FAR_FADE = 320; // px of depth over which the deepest panel fades in
const SCRUB = 1.0; // seconds the dolly lags behind the scroll
// ---------------------------------------------------------------------------------------------

const world = document.querySelector('[data-world]');
const depth = document.querySelector('[data-depth]');
const panels = [...world.querySelectorAll('.panel')].map((el) => ({
  el,
  z: parseFloat(el.style.getPropertyValue('--z')),
}));
const deepest = Math.min(...panels.map((p) => p.z));
const travel = -deepest - 260; // stop with the last panel slightly receded
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const state = { t: 0 };

function layout() {
  world.style.transform = `translate3d(0, 0, ${state.t.toFixed(1)}px)`;
  for (const { el, z } of panels) {
    const rel = z + state.t;
    const op = clamp01((NEAR_FADE - rel) / 180) * clamp01((rel - deepest + FAR_FADE) / FAR_FADE);
    el.style.opacity = op.toFixed(3);
    el.style.visibility = op <= 0.01 ? 'hidden' : 'visible';
  }
  depth.textContent = (state.t / 1000).toFixed(2);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.t = self.progress * travel;
      layout();
    },
  },
});
timeline.to(state, { t: travel, ease: 'none', duration: 1 }, 0);

layout();

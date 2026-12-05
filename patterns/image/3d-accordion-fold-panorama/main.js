/**
 * Accordion fold panorama.
 *
 * One wide photograph is printed across four panels nested inside each other, so every
 * hinge composes with the ones before it and the brochure can close into a real stack.
 * The scroll opens the hinges one after another (alternating mountain/valley) while the
 * assembly yaws upright; at the end the panorama lies flat and seamless.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the fold lags behind the scroll
const FOLD = 180; // degrees each hinge closes through
const PANEL_W = 230; // must match .panel width in the CSS
const STAGGER = 0.12; // share of the scroll each later hinge waits before opening
const WINDOW = 0.64; // share of the scroll one hinge takes to open
const SWING = -24; // degrees the assembly yaws while fully closed
const FIT = 0.78; // scale the open panorama down to so it fits beside the copy column
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const skins = panels.map((panel) => panel.querySelector('.skin'));
const tilt = document.querySelector('[data-tilt]');
const shadow = document.querySelector('[data-shadow]');
const readout = document.querySelector('[data-readout]');

// The concertina closes onto its first panel, which sits at the fold box's left edge; this
// shift walks the box right as it closes so the folded stack stays on the same axis as the
// flat panorama instead of sweeping across the copy column.
const COMPENSATE = ((panels.length - 1) * PANEL_W) / 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// A hair of Z separation per panel keeps the closed stack from z-fighting; the offsets
// compose through the nested frames, so the closed packet shows one clean face.
skins.forEach((skin, i) => {
  skin.style.transform = `translateZ(${(i * 2.4).toFixed(1)}px)`;
});

const state = { t: 0 };

const apply = () => {
  const t = state.t;
  panels.forEach((panel, i) => {
    if (i === 0) return; // the first panel is the base the rest fold onto
    const local = clamp01((t - i * STAGGER) / WINDOW);
    const dir = i % 2 === 1 ? -1 : 1; // alternating mountain / valley folds
    panel.style.transform = `rotateY(${(dir * FOLD * (1 - local)).toFixed(3)}deg)`;
  });
  const fit = FIT + (1 - FIT) * (1 - t); // the open panorama settles smaller so it clears the copy
  tilt.style.transform =
    `translate(-50%, -50%) translateX(${(COMPENSATE * (1 - t)).toFixed(1)}px) scale(${fit.toFixed(3)}) rotateX(9deg) rotateY(${(SWING * (1 - t)).toFixed(3)}deg)`;
  shadow.style.transform = `translate(-50%, 330px) scaleX(${((0.34 + 0.66 * t) * fit).toFixed(3)})`;
  readout.textContent = `${String(Math.round(t * 100)).padStart(3, '0')}%`;
};

apply();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { t: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);

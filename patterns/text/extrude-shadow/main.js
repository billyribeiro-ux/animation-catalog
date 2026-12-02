/**
 * Extrude shadow: on hover a word grows a stack of hard text-shadows, each one step further
 * down and to the right, so the type stands up as a solid extruded block. The layers build
 * one after another from the letterform outward and retract in reverse when the pointer
 * leaves; while the pointer stays, the stack breathes gently.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAYERS = 9; // number of shadow layers in the stack
const STEP = 7; // px each layer is offset further than the one below it (x and y)
const LIFT = 10; // px the word itself rises up and to the left, to sit on top of the stack
const STAGGER = 0.06; // delay between neighbouring layers, as a share of the build
const LAYER_FROM = '#ff7d4d'; // colour of the layer nearest the letterform
const LAYER_TO = '#b0170f'; // colour of the deepest layer
const BUILD = 0.55; // seconds for the stack to grow on hover
const SETTLE = 0.45; // seconds for it to retract on leave
const BREATHE = 0.5; // how much the stack swells while hovered, per unit of overshoot
// ---------------------------------------------------------------------------------------------

const words = gsap.utils.toArray('[data-extrude]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const shade = gsap.utils.interpolate(LAYER_FROM, LAYER_TO);
const COLORS = Array.from({ length: LAYERS }, (_, index) => shade(index / (LAYERS - 1)));
const snap = gsap.parseEase('power3.out');
const runs = new Map();

// t runs 0 → 1 as the stack builds. Each layer starts STAGGER after the previous one.
const paint = (word, t) => {
  const shadows = [];
  const swell = 1 + Math.max(0, t - 1) * BREATHE;
  for (let layer = 1; layer <= LAYERS; layer++) {
    const progress = gsap.utils.clamp(0, 1, t * (1 + STAGGER * (LAYERS - 1)) - STAGGER * (layer - 1));
    if (progress <= 0) break;
    const reach = layer * STEP * swell * snap(progress);
    shadows.push(`${reach.toFixed(2)}px ${reach.toFixed(2)}px 0 ${COLORS[layer - 1]}`);
  }
  word.style.textShadow = shadows.join(',');
  const rise = LIFT * snap(gsap.utils.clamp(0, 1, t));
  gsap.set(word, { x: -rise, y: -rise });
};

const rest = (word) => {
  const run = runs.get(word);
  run?.timeline?.kill();
  gsap.to(run.state, { t: 0, duration: SETTLE, ease: 'power3.inOut', overwrite: true, onUpdate: () => paint(word, run.state.t) });
};

words.forEach((word) => {
  const state = { t: 0 };
  runs.set(word, { state, timeline: null });
  if (reduced) return;

  word.addEventListener('pointerenter', () => {
    const run = runs.get(word);
    run.timeline?.kill();
    run.timeline = gsap
      .timeline({ onUpdate: () => paint(word, state.t) })
      .to(state, { t: 1, duration: BUILD, ease: 'power2.out', overwrite: true })
      .to(state, { t: 1.14, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }, '+=0.35');
  });
  word.addEventListener('pointerleave', () => rest(word));
});

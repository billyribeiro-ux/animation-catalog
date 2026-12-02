/**
 * Concertina paper-ribbon fold cards driven by scroll.
 *
 * Four nested editorial leaves share horizontal hinge origins at each bottom crease. Scroll
 * unfolds the leaves in a top-to-bottom cascade while computing each leaf's relative hinge
 * rotation from its target world angle, keeping every seam locked tight and dynamically
 * shading each plane according to its pitch.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the paper fold lags behind scroll
const MAX_FOLD_DEG = 58; // initial folded pitch angle of each panel in degrees
const LEAF_HEIGHT = 140; // height in pixels of each folded panel
const CASCADE_STAGGER = 0.16; // scroll stagger between consecutive panels unfolding
const LEAF_WINDOW = 0.52; // scroll progress span for one leaf to unfold from folded to flat
// ---------------------------------------------------------------------------------------------

const anchor = document.querySelector('[data-anchor]');
const leaves = [...document.querySelectorAll('[data-leaf]')];
const shades = [...document.querySelectorAll('[data-shade]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const degLabels = [...document.querySelectorAll('[data-deg]')];

const fullHeight = leaves.length * LEAF_HEIGHT;
const state = { progress: 0 };

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smoothstep = (t) => t * t * (3 - 2 * t);

function render() {
  const p = clamp(state.progress, 0, 1);
  let prevWorld = 0;
  let projectedHeight = 0;

  leaves.forEach((leaf, index) => {
    const start = index * CASCADE_STAGGER;
    const local = smoothstep(clamp((p - start) / LEAF_WINDOW, 0, 1));
    const foldMag = MAX_FOLD_DEG * (1 - local);
    const sign = index % 2 === 0 ? -1 : 1;
    const worldAngle = sign * foldMag;
    const relAngle = worldAngle - prevWorld;
    prevWorld = worldAngle;

    leaf.style.transform = `rotateX(${relAngle.toFixed(2)}deg)`;
    shades[index].style.opacity = ((foldMag / MAX_FOLD_DEG) * 0.88).toFixed(3);

    projectedHeight += LEAF_HEIGHT * Math.cos((foldMag * Math.PI) / 180);

    degLabels[index].textContent = `${String(Math.round(foldMag)).padStart(2, '0')}°`;
    gsap.set(bars[index], { scaleX: local });
  });

  const centerOffset = (fullHeight - projectedHeight) * 0.5;
  anchor.style.transform = `translate3d(0, ${centerOffset.toFixed(1)}px, 0)`;
}

render();

const timeline = gsap.timeline({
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
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

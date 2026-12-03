/**
 * Morph SVG path shape transition.
 *
 * Clicking the trigger morphs a full-viewport SVG <path> with MorphSVGPlugin through an organic
 * wave silhouette that fills the frame, swaps the active view underneath, and morphs away into
 * a receding arch at the top edge.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COVER_DURATION = 0.95; // seconds for the SVG path to morph in and cover the screen
const REVEAL_DURATION = 1.05; // seconds for the SVG path to morph out and reveal the next view
const WAVE_EASE = 'power2.inOut';
const COLORS = ['#1b2233', '#c24d23']; // morphing curtain color per target view
// ---------------------------------------------------------------------------------------------

const views = gsap.utils.toArray('[data-view]');
const morphPath = document.querySelector('[data-morph-path]');
const trigger = document.querySelector('[data-trigger]');
const badge = document.querySelector('[data-badge]');

const SHAPE_BOTTOM_FLAT = 'M 0,1000 L 1000,1000 L 1000,1000 C 750,1000 250,1000 0,1000 Z';
const SHAPE_WAVE_MID = 'M 0,1000 L 1000,1000 L 1000,420 C 740,180 300,680 0,340 Z';
const SHAPE_FULL = 'M 0,1000 L 1000,1000 L 1000,0 C 750,0 250,0 0,0 Z';
const SHAPE_ARCH_OUT = 'M 0,560 C 280,180 720,180 1000,560 L 1000,0 L 0,0 Z';
const SHAPE_TOP_FLAT = 'M 0,0 C 250,0 750,0 1000,0 L 1000,0 L 0,0 Z';

let current = 0;
let busy = false;

function switchView() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  const curtainColor = COLORS[next];

  gsap.set(morphPath, { attr: { d: SHAPE_BOTTOM_FLAT, fill: curtainColor } });

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      busy = false;
    },
  });

  tl.to(morphPath, {
    morphSVG: SHAPE_WAVE_MID,
    duration: COVER_DURATION * 0.55,
    ease: 'power2.in',
  })
    .to(morphPath, {
      morphSVG: SHAPE_FULL,
      duration: COVER_DURATION * 0.45,
      ease: 'power2.out',
    })
    .call(() => {
      views[current].classList.remove('is-active');
      views[next].classList.add('is-active');
      trigger.classList.toggle('is-dark', next === 1);
      badge.textContent = `0${next + 1} / 02`;
    })
    .to(morphPath, {
      morphSVG: SHAPE_ARCH_OUT,
      duration: REVEAL_DURATION * 0.55,
      ease: WAVE_EASE,
    })
    .to(morphPath, {
      morphSVG: SHAPE_TOP_FLAT,
      duration: REVEAL_DURATION * 0.45,
      ease: 'power2.out',
    });
}

trigger.addEventListener('click', switchView);

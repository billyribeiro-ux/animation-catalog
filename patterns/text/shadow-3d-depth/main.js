/**
 * Shadow 3D depth: the headline's extrusion is a stack of text shadows, one sheet per step.
 * Scrolling through the pinned section adds sheets one at a time, so the type steps out of
 * the page in discrete layers instead of sliding.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 14; // sheets in the stack when the section is fully scrolled
const STEP_X = 5; // pixels each sheet steps to the right
const STEP_Y = 7; // pixels each sheet steps down
const EDGE = 2; // pixels of dark rim that separate one sheet from the next
const FROM = '#ffd23f'; // colour of the sheet nearest the face
const TO = '#d12a6e'; // colour of the deepest sheet
const TRACK = 3; // viewport heights the pinned section spans
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('.title');
const depthLabel = document.querySelector('.depth');
const ramp = gsap.utils.interpolate(FROM, TO);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { value: 0 };
let sheets = -1;

/** Rebuilds the shadow stack when the number of sheets changes. */
function render() {
  const next = Math.max(1, Math.round(state.value * MAX_DEPTH));
  if (next === sheets) return;
  sheets = next;
  const layers = [];
  for (let i = 1; i <= next; i++) {
    const x = i * STEP_X;
    const y = i * STEP_Y;
    layers.push(`${x}px ${y}px 0 ${ramp(i / MAX_DEPTH)}`, `${x + EDGE}px ${y + EDGE}px 0 rgba(0, 0, 0, 0.4)`);
  }
  title.style.textShadow = layers.join(', ');
  // Shift the face back by half the stack so the whole form stays centred.
  gsap.set(title, { x: (-next * STEP_X) / 2, y: (-next * STEP_Y) / 2 });
  depthLabel.textContent = String(next).padStart(2, '0');
}

document.querySelector('.stage').style.height = `${TRACK * 100}vh`;
if (reduced) {
  state.value = 1;
  render();
} else {
  gsap.to(state, {
    value: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: true },
  });
}
render();

/**
 * Frosted glass card over a photograph. The card itself is plain DOM; the effect lives in
 * `backdrop-filter: blur() saturate()`, which blurs whatever pixels sit behind the card as
 * it moves. Draggable makes it free-moving on x and y with inertia, and the stage bounds
 * keep it on the page.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_RESISTANCE = 0.78; // how much the edges soak up an over-throw
const PRESS_SCALE = 1.03; // card grows slightly while held
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-glass]');

const draggable = Draggable.create(card, {
  type: 'x,y',
  inertia: true,
  edgeResistance: EDGE_RESISTANCE,
  bounds: stage,
  cursor: 'grab',
  activeCursor: 'grabbing',
  onPress() {
    gsap.to(card, { scale: PRESS_SCALE, duration: 0.3, ease: 'power2.out' });
  },
  onRelease() {
    gsap.to(card, { scale: 1, duration: 0.45, ease: 'power2.out' });
  },
})[0];

window.addEventListener('resize', () => draggable.applyBounds(stage));

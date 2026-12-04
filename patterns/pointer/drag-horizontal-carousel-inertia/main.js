/**
 * Horizontal carousel with drag inertia. Draggable tracks the pointer one-to-one while
 * held, InertiaPlugin keeps the release velocity going, the same snap function eases the
 * strip onto the nearest card pitch when the throw ends, and bounds with an edge resistance
 * give the ends their rubber-band. A progress rail and card counter read the same position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CARD = 340; // card width, px — keep in step with the CSS
const GAP = 28; // gap between cards, px — keep in step with the CSS
const EDGE_RESISTANCE = 0.72; // 1 = hard stop at the ends; lower stretches the rubber band
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

const rail = document.querySelector('[data-rail]');
const strip = document.querySelector('[data-strip]');
const fill = document.querySelector('[data-fill]');
const indexEl = document.querySelector('[data-index]');

const COUNT = strip.children.length;
const PITCH = CARD + GAP;

// maxX is 0 (strip flush with its padding); minX hides all but the last card.
const minX = () => Math.min(0, rail.clientWidth - strip.scrollWidth);

const paint = () => {
  const x = Number(gsap.getProperty(strip, 'x')) || 0;
  const range = -minX();
  const progress = range > 0 ? gsap.utils.clamp(0, 1, -x / range) : 0;
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
  const index = Math.round(-x / PITCH);
  indexEl.textContent = String(gsap.utils.clamp(1, COUNT, index + 1)).padStart(2, '0');
};

const snapX = (value) => Math.round(value / PITCH) * PITCH;

const draggable = Draggable.create(strip, {
  type: 'x',
  bounds: { minX: minX(), maxX: 0 },
  edgeResistance: EDGE_RESISTANCE,
  inertia: true,
  snap: { x: snapX },
  cursor: 'grab',
  activeCursor: 'grabbing',
  allowNativeTouchScrolling: false,
  onDrag: paint,
  onThrowUpdate: paint,
})[0];

rail.addEventListener('pointerdown', () => rail.classList.add('is-dragging'));
window.addEventListener('pointerup', () => rail.classList.remove('is-dragging'));

paint();

window.addEventListener('resize', () => {
  draggable.applyBounds({ minX: minX(), maxX: 0 });
  paint();
});

/**
 * Drag gallery track. Draggable turns the strip into a one-dimensional slider on x;
 * InertiaPlugin reads the release velocity and keeps the strip gliding, while the
 * bounds plus an edge resistance absorb the leftover energy at either end.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_RESISTANCE = 0.82; // 0 = rubber wall, 1 = none: how much the ends soak up a drag
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('[data-window]');
const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const range = () => Math.max(0, track.scrollWidth - windowEl.clientWidth);

const paint = (x) => {
  const progress = range() > 0 ? gsap.utils.clamp(0, 1, -x / range()) : 0;
  gsap.set(fill, { scaleX: progress });
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
};

const draggable = Draggable.create(track, {
  type: 'x',
  inertia: true,
  edgeResistance: EDGE_RESISTANCE,
  bounds: { minX: -range(), maxX: 0 },
  cursor: 'grab',
  activeCursor: 'grabbing',
  allowNativeTouchScrolling: false,
  onDrag: () => paint(draggable.x),
  onThrowUpdate: () => paint(draggable.x),
})[0];

paint(draggable.x);

window.addEventListener('resize', () => {
  draggable.applyBounds({ minX: -range(), maxX: 0 });
});

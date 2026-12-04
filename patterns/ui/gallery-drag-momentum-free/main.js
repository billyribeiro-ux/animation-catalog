/**
 * Free-drag photo strip with momentum and edge resistance.
 *
 * Draggable moves the strip on x with soft bounds at both ends (edgeResistance gives the
 * rubber feel when pulled past an end) and InertiaPlugin carries the release velocity into a
 * glide. No snap is configured, so the strip settles wherever its momentum runs out instead
 * of docking to a slide. A hairline and counter track the position while it moves.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_RESISTANCE = 0.78; // how much the strip gives when pulled past an end (1 = free)
const TOTAL = 6; // figures in the strip
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const count = document.querySelector('[data-count]');

let range = 0;

const draggable = Draggable.create(track, {
  type: 'x',
  bounds: { minX: 0, maxX: 0 },
  edgeResistance: EDGE_RESISTANCE,
  inertia: true,
  cursor: 'grab',
  activeCursor: 'grabbing',
  allowNativeTouchScrolling: false,
  onDrag: updateHud,
  onThrowUpdate: updateHud,
  overscrollTolerance: 0.6,
})[0];

function measure() {
  range = Math.max(0, track.scrollWidth - strip.clientWidth);
  draggable.applyBounds({ minX: -range, maxX: 0 });
  updateHud();
}

function updateHud() {
  const x = Number(gsap.getProperty(track, 'x'));
  const progress = range > 0 ? Math.min(1, Math.max(0, -x / range)) : 0;
  gsap.set(fill, { scaleX: 0.2 + progress * 0.8 });
  const step = range / (TOTAL - 1);
  const index = range > 0 ? Math.round(-x / step) : 0;
  count.textContent = `${String(Math.min(TOTAL, index + 1)).padStart(2, '0')} / ${String(TOTAL).padStart(2, '0')}`;
}

window.addEventListener('resize', measure);
measure();

/**
 * Draggable scatter board. Each print is a GSAP Draggable: grabbing one lifts it
 * (scales up, straightens, deepens its shadow, jumps to the top of the stack) and
 * dropping it lets it settle back to its resting tilt. If a print is dropped so
 * that it mostly covers another, the covered one slides into the slot the dragged
 * print came from, so the board reorders like physical prints on a desk.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 0.45; // seconds the grab-and-lift takes
const SETTLE = 0.7; // seconds the release settle takes
const SCALE = 1.07; // lift scale of the held print
const OVERLAP = 0.42; // share of a print another must cover to swap slots
const LIFT_SHADOW = '0 30px 60px rgba(8, 6, 3, 0.62)'; // shadow while held
// ---------------------------------------------------------------------------------------------

const desk = document.querySelector('.desk');
const prints = gsap.utils.toArray('.print');
let topZ = 10;

const area = (rect) => rect.width * rect.height;
function overlapShare(a, b) {
  const w = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const h = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return (w * h) / Math.min(area(a), area(b));
}

prints.forEach((print) => {
  const baseRotation = parseFloat(print.dataset.rot);
  const restShadow = getComputedStyle(print).boxShadow;

  Draggable.create(print, {
    type: 'x,y',
    bounds: desk,
    edgeResistance: 0.75,
    onPress() {
      gsap.killTweensOf(print);
      print.style.zIndex = String(++topZ);
      print._z = topZ;
      print._origin = { x: this.x, y: this.y };
      gsap.to(print, { scale: SCALE, rotation: 0, boxShadow: LIFT_SHADOW, duration: LIFT, ease: 'power2.out' });
    },
    onRelease() {
      const origin = print._origin;
      gsap.to(print, { scale: 1, rotation: baseRotation, boxShadow: restShadow, duration: SETTLE, ease: 'power3.out' });

      const dropped = print.getBoundingClientRect();
      const moved = Math.hypot(gsap.getProperty(print, 'x') - origin.x, gsap.getProperty(print, 'y') - origin.y);
      if (moved < 24) return;

      // Which print does the dropped one mostly cover?
      let best = null;
      let bestShare = 0;
      prints.forEach((other) => {
        if (other === print) return;
        const share = overlapShare(dropped, other.getBoundingClientRect());
        if (share > bestShare) {
          bestShare = share;
          best = other;
        }
      });
      if (!best || bestShare < OVERLAP) return;

      // Send the covered print to the slot the dragged print came from.
      const dx0 = gsap.getProperty(print, 'x') - origin.x;
      const dy0 = gsap.getProperty(print, 'y') - origin.y;
      const originRect = {
        left: dropped.left - dx0,
        top: dropped.top - dy0,
        width: dropped.width,
        height: dropped.height,
      };
      const rect = best.getBoundingClientRect();
      const dx = originRect.left + originRect.width / 2 - (rect.left + rect.width / 2);
      const dy = originRect.top + originRect.height / 2 - (rect.top + rect.height / 2);
      best.style.zIndex = String(print._z - 1);
      gsap.to(best, {
        x: `+=${dx}`,
        y: `+=${dy}`,
        duration: SETTLE + 0.3,
        ease: 'power3.inOut',
        onComplete() {
          const inst = Draggable.get(best);
          if (inst) inst.update();
        },
      });
    },
  });
});

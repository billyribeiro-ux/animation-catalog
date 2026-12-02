/**
 * Drag to reorder. Each row is a GSAP Draggable. While it is dragged it is hit-tested against
 * the other rows (Draggable.hitTest, half overlap); the row it lands on loses its place, the
 * dragged row takes it and the rows in between step aside with a tween. Released, it drops
 * into its slot with a small spring and the ranks renumber. While the pointer rests on the
 * list without dragging, the rows float a few pixels in a slow wave, as a nudge that they move.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const HIT = '50%'; // overlap at which the dragged row takes another row's place
const SHUFFLE = { duration: 0.32, ease: 'power3.out' }; // the rows stepping aside
const DROP = { duration: 0.5, ease: 'back.out(1.5)' }; // the dragged row settling into its slot
const DRIFT = { height: 4, period: 2.2, stagger: 0.22 }; // the float while hovered: px, seconds per swing, seconds between rows
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const list = document.querySelector('[data-queue]');
const rows = [...list.children];
const cards = rows.map((row) => row.querySelector('.card'));
const order = rows.slice(); // the current ranking
let dragged = null;
let lastHit = null;
let drift = null;

const home = (row) => rows.indexOf(row);
const step = () => (rows.length > 1 ? rows[1].offsetTop - rows[0].offsetTop : 0);
const slotY = (row) => (order.indexOf(row) - home(row)) * step();
const renumber = () => rows.forEach((row) => (row.querySelector('[data-rank]').textContent = String(order.indexOf(row) + 1).padStart(2, '0')));
const layout = () => rows.forEach((row) => row !== dragged && gsap.to(row, { y: slotY(row), ...SHUFFLE, overwrite: true }));

// The dragged row leaves its place and takes index `to`, the place of the row it landed on.
const moveTo = (row, to) => {
  order.splice(order.indexOf(row), 1);
  order.splice(to, 0, row);
  renumber();
  layout();
};

const stopDrift = (duration = 0.6) => {
  drift?.kill();
  drift = null;
  gsap.to(cards, { y: 0, rotation: 0, duration, ease: 'power2.out', overwrite: true });
};

const startDrift = () => {
  drift = gsap.to(cards, {
    y: (index) => (index % 2 ? DRIFT.height : -DRIFT.height),
    rotation: (index) => (index % 2 ? 0.4 : -0.4),
    duration: DRIFT.period / 2,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
    stagger: DRIFT.stagger,
  });
};

rows.forEach((row) => {
  Draggable.create(row, {
    type: 'y',
    cursor: 'grab',
    activeCursor: 'grabbing',
    onPress() {
      dragged = row;
      lastHit = null;
      stopDrift(0.15);
      row.classList.add('is-dragging');
    },
    onDrag() {
      for (const other of rows) {
        if (other === row) continue;
        // The row it just displaced is ignored until it has moved clear, so a swap cannot ping-pong.
        if (!Draggable.hitTest(row, other, HIT)) {
          if (other === lastHit) lastHit = null;
          continue;
        }
        if (other === lastHit) continue;
        lastHit = other;
        moveTo(row, order.indexOf(other));
        break;
      }
    },
    onRelease() {
      gsap.to(row, {
        y: slotY(row),
        ...DROP,
        overwrite: true,
        onComplete() {
          row.classList.remove('is-dragging');
          dragged = null;
          if (list.matches(':hover') && !reduced) startDrift();
        },
      });
    },
  });
});

list.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && !dragged && !reduced && startDrift());
list.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && !dragged && stopDrift());
window.addEventListener('resize', () => !dragged && rows.forEach((row) => gsap.set(row, { y: slotY(row) })));

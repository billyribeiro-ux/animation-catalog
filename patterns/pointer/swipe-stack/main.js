/**
 * Swipe stack: the top card of a pile can be dragged. It turns with its travel, the card
 * behind steps up, and a release past the threshold (or a flick) throws it off the pile while
 * the rest re-deal. While the pointer merely rests on the pile the top card swings gently.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const ROT = 0.07; // degrees the card turns per px it is dragged sideways
const DISMISS = 130; // px of drag past which a released card is dismissed
const FLICK = 650; // px per second past which a released card is dismissed wherever it is
const FLY = { x: 640, y: -70, rot: 28, duration: 0.5, ease: 'power2.in' }; // the throw off the pile
const RETURN = { duration: 0.8, ease: 'elastic.out(1, 0.5)' }; // the way back when kept in place
const BEHIND = { scale: 0.055, y: 14 }; // shrink and drop per level behind the top card
const SWAY = { x: 18, rot: 3.6, half: 1.4 }; // ambient swing of the top card while hovered
const TRAIL = 0.26; // share of that swing the card behind leans the other way
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const clamp01 = gsap.utils.clamp(0, 1);
let cards = [...stack.querySelectorAll('.card')].map((element) => {
  const grab = element.querySelector('.grab');
  return { element, grab, stamps: [grab.querySelector('.keep'), grab.querySelector('.pass')] };
});
const tally = {
  kept: [0, document.querySelector('[data-kept]')],
  passed: [0, document.querySelector('[data-passed]')],
};
document.querySelector('[data-reset]').addEventListener('click', () => {
  tally.kept[0] = tally.passed[0] = 0;
  tally.kept[1].textContent = tally.passed[1].textContent = '0';
});

let hovered = false;
let sway = null;

const draggables = Draggable.create(
  cards.map((card) => card.grab),
  {
    type: 'x,y',
    cursor: 'grab',
    activeCursor: 'grabbing',
    allowNativeTouchScrolling: false,
    onPress: stopSway,
    onDrag() {
      const x = this.x;
      const travel = clamp01(Math.abs(x) / DISMISS);
      const [top, next] = cards;
      gsap.set(this.target, { rotation: x * ROT });
      if (next) {
        gsap.set(next.element, { x: 0, scale: 1 - BEHIND.scale * (1 - travel), y: BEHIND.y * (1 - travel) });
      }
      gsap.set(top.stamps[0], { opacity: clamp01((x - 30) / 70) });
      gsap.set(top.stamps[1], { opacity: clamp01((-x - 30) / 70) });
    },
    onDragEnd() {
      const velocity = InertiaPlugin.getVelocity(this.target, 'x');
      if (Math.abs(this.x) > DISMISS || Math.abs(velocity) > FLICK) {
        dismiss(Math.sign(this.x || velocity));
      } else {
        gsap.to(this.target, { x: 0, y: 0, rotation: 0, ...RETURN, onComplete: resumeSway });
      }
    },
  },
);
const draggableOf = new Map(draggables.map((draggable) => [draggable.target, draggable]));

// Stack order lives in the array: index 0 is the top card.
function layout() {
  cards.forEach((card, index) => {
    gsap.set(card.element, { zIndex: cards.length - index, scale: 1 - index * BEHIND.scale, y: index * BEHIND.y });
    draggableOf.get(card.grab).enabled(index === 0);
  });
}
layout();

function dismiss(direction) {
  const [card, ...rest] = cards;
  stopSway();
  const key = direction > 0 ? 'kept' : 'passed';
  tally[key][0] += 1;
  tally[key][1].textContent = tally[key][0];

  gsap.to(card.grab, {
    x: direction * FLY.x,
    y: FLY.y,
    rotation: direction * FLY.rot,
    duration: FLY.duration,
    ease: FLY.ease,
    onComplete() {
      // The thrown card goes to the back of the pile, ready to come round again.
      gsap.set(card.grab, { x: 0, y: 0, rotation: 0 });
      gsap.set(card.stamps, { opacity: 0 });
      cards = [...rest, card];
      draggableOf.get(card.grab).update(true);
      layout();
      gsap.fromTo(card.element, { opacity: 0 }, { opacity: 1, duration: 0.35 });
      resumeSway();
    },
  });
  if (rest[0]) gsap.to(rest[0].element, { x: 0, scale: 1, y: 0, duration: 0.3, ease: 'power2.out' });
}

function startSway() {
  stopSway();
  const [top, next] = cards;
  sway = gsap.timeline({
    onUpdate() {
      if (next) gsap.set(next.element, { x: -Number(gsap.getProperty(top.element, 'x')) * TRAIL });
    },
  });
  sway
    .to(top.element, { x: SWAY.x, rotation: SWAY.rot, duration: SWAY.half, ease: 'sine.inOut' })
    .to(top.element, { x: -SWAY.x, rotation: -SWAY.rot, duration: SWAY.half * 2, ease: 'sine.inOut', repeat: -1, yoyo: true });
}

function stopSway() {
  if (sway) sway.kill();
  sway = null;
}

function settle() {
  gsap.to(cards.slice(0, 2).map((card) => card.element), { x: 0, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.5)' });
}

function resumeSway() {
  if (hovered) startSway();
  else settle();
}

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (finePointer && !reduced) {
  stack.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    if (!sway) startSway();
  });
  stack.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    stopSway();
    settle();
  });
}

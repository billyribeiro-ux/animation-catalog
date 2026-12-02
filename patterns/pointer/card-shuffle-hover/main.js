/**
 * Card shuffle on hover: while the pointer rests on the deck its top card eases out to one
 * side, tucks under the pile and the rest step up, so the deck keeps riffling and alternates
 * direction. The pile also leans toward the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEEL_X = 150; // px the top card travels sideways before it tucks under
const PEEL_Y = -64; // px it lifts on the way out
const PEEL_ROT = 10; // degrees it turns on the way out; the sign follows the direction
const OUT = { duration: 0.8, ease: 'power2.inOut' }; // the slow move out to the side
const TUCK = { duration: 0.38, ease: 'power3.in' }; // the quick slide under the pile
const STEP = 0.5; // seconds the other cards take to step up one level
const STEP_AT = 0.72; // seconds after the peel starts when the pile steps up
const PAUSE = 0.12; // seconds between two shuffles
const FAN = { x: 3, y: -2.5, rot: 1.5, shrink: 0.03 }; // offset, turn and shrink per level
const LEAN = { x: 12, rot: 2.4, follow: 0.6 }; // how the pile leans toward the pointer
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const cards = [...deck.querySelectorAll('.card')];
const canHover = window.matchMedia('(hover: hover)').matches;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// level 0 is the top of the pile
const pose = (level) => ({
  x: level * FAN.x,
  y: level * FAN.y,
  rotation: (level - (cards.length - 1) / 2) * FAN.rot,
  scale: 1 - level * FAN.shrink,
});
const zIndex = (level) => cards.length - level;

let order = cards.map((_, index) => index);
let direction = 1;
let hovered = false;
let riffle = null;
let timer = null;

const layout = () => order.forEach((id, level) => gsap.set(cards[id], { ...pose(level), zIndex: zIndex(level) }));
layout();

function shuffle() {
  const [top, ...rest] = order;
  direction = -direction;
  order = [...rest, top];
  const card = cards[top];

  riffle = gsap.timeline({ onComplete: queue });
  riffle
    .set(card, { zIndex: cards.length + 1 }, 0)
    .to(card, { x: direction * PEEL_X, y: PEEL_Y, rotation: direction * PEEL_ROT, ...OUT }, 0)
    .set(card, { zIndex: 0 }, OUT.duration)
    .to(card, { ...pose(cards.length - 1), ...TUCK }, OUT.duration);
  rest.forEach((id, level) => {
    riffle
      .set(cards[id], { zIndex: zIndex(level) }, STEP_AT)
      .to(cards[id], { ...pose(level), duration: STEP, ease: 'power3.out' }, STEP_AT);
  });
}

// One shuffle always finishes; the next one only follows while the pointer is still here.
function queue() {
  riffle = null;
  if (hovered) timer = gsap.delayedCall(PAUSE, shuffle);
}

if (canHover && !reduced) {
  const leanX = gsap.quickTo(deck, 'x', { duration: LEAN.follow, ease: 'power3.out' });
  const leanR = gsap.quickTo(deck, 'rotation', { duration: LEAN.follow, ease: 'power3.out' });

  deck.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    if (!riffle && !timer) shuffle();
  });
  deck.addEventListener('pointermove', (event) => {
    const box = deck.getBoundingClientRect();
    const across = ((event.clientX - box.left) / box.width) * 2 - 1;
    leanX(gsap.utils.clamp(-1, 1, across) * LEAN.x);
    leanR(gsap.utils.clamp(-1, 1, across) * LEAN.rot);
  });
  deck.addEventListener('pointerleave', () => {
    hovered = false;
    if (timer) timer.kill();
    timer = null;
    leanX(0);
    leanR(0);
  });
}

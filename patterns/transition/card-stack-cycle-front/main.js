/**
 * Card stack cycle. The front card of a deck arcs up and over to the back of the stack
 * while every other card steps one place forward. Each stack depth is a fixed transform,
 * and the flight itself is a parametric arc (a sine lift over an eased linear move), so
 * the click simply rotates the order and can be repeated forever.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT = 1.7; // seconds for one full cycle
const EASE = 'power2.inOut';
const X_STEP = 20; // px each deeper card shifts right
const Y_STEP = -14; // px each deeper card shifts up
const SCALE_STEP = 0.05; // scale lost per depth level
const ROT_STEP = 1.6; // deg each deeper card tilts
const ARC = 130; // px height of the flight arc over the stack
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const counter = document.querySelector('[data-counter]');
const cards = [...deck.querySelectorAll('.card')];
const N = cards.length;

// Transform that belongs to stack depth i (0 = front, N-1 = back).
const depth = (i) => ({ x: i * X_STEP, y: i * Y_STEP, scale: 1 - i * SCALE_STEP, rotation: i * ROT_STEP });

cards.forEach((card, i) => {
  gsap.set(card, { ...depth(i), transformOrigin: '50% 60%', zIndex: 100 - i * 10 });
});

let front = 0; // index into cards of the current front card
let flying = false;

deck.addEventListener('click', () => {
  if (flying) return;
  flying = true;

  const order = cards.slice(front).concat(cards.slice(0, front));
  const lead = order[0]; // the card leaving the front
  lead.style.zIndex = 200; // it flies over everything until the last stretch

  // Everyone behind the lead steps one place shallower while the lead is in the air.
  order.slice(1).forEach((card, k) => {
    card.style.zIndex = 120 - k * 10;
    gsap.to(card, { ...depth(k), duration: FLIGHT, ease: EASE, overwrite: true });
  });

  const back = depth(N - 1);
  const flight = { t: 0 };
  gsap.to(flight, {
    t: 1,
    duration: FLIGHT,
    ease: EASE,
    onUpdate() {
      const t = flight.t;
      const lift = Math.sin(Math.PI * t);
      gsap.set(lead, {
        x: gsap.utils.interpolate(0, back.x, t),
        y: gsap.utils.interpolate(0, back.y, t) - lift * ARC,
        scale: gsap.utils.interpolate(1, back.scale, t) + lift * 0.04,
        rotation: gsap.utils.interpolate(0, back.rotation, t) - lift * 7,
      });
      if (t > 0.74) lead.style.zIndex = 100 - (N - 1) * 10; // slip beneath the stack for landing
    },
    onComplete() {
      gsap.set(lead, depth(N - 1));
      front = (front + 1) % N;
      counter.textContent = `${cards[front].dataset.no} / ${String(N).padStart(2, '0')}`;
      flying = false;
    },
  });
});

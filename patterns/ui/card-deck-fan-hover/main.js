/**
 * Fan on hover. A hand of cards sits stacked; hovering eases it out along an arc with a
 * stagger-like ramp (each card reads its own share of the same eased progress), and while
 * hovered the whole arc leans toward the pointer and sways gently, so the fan never sits
 * still. Leaving lets the same eased progress gather the hand back into a stack.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 15; // degrees between neighbouring cards in the fan
const RADIUS = 330; // arc radius, px
const LEAN = 26; // degrees the arc can lean toward the pointer
const GATHER = 0.07; // how fast the eased fan progress chases its target (per frame)
const SWAY = 1.7; // degrees of ambient sway while hovered
// ---------------------------------------------------------------------------------------------

const hand = document.querySelector('[data-hand]');
const cards = [...hand.children];

const moves = cards.map((card) => ({
  x: gsap.quickTo(card, 'x', { duration: 0.5, ease: 'power3.out' }),
  y: gsap.quickTo(card, 'y', { duration: 0.5, ease: 'power3.out' }),
  r: gsap.quickTo(card, 'rotation', { duration: 0.5, ease: 'power3.out' }),
}));

let hover = 0;
let hoverTarget = 0;
let lean = 0;
let leanTarget = 0;

hand.addEventListener('pointerenter', () => {
  hoverTarget = 1;
});
hand.addEventListener('pointerleave', () => {
  hoverTarget = 0;
  leanTarget = 0;
});
hand.addEventListener('pointermove', (event) => {
  const r = hand.getBoundingClientRect();
  leanTarget = ((event.clientX - r.left) / r.width - 0.5) * 2 * LEAN;
});

gsap.ticker.add((time) => {
  hover += (hoverTarget - hover) * GATHER;
  lean += (leanTarget - lean) * 0.09;
  cards.forEach((card, i) => {
    const n = i - (cards.length - 1) / 2;
    const a = (n * STEP + lean * hover) * hover * Math.PI / 180;
    const sway = Math.sin(time * 1.3 + i * 0.9) * SWAY * hover;
    moves[i].x(Math.sin(a) * RADIUS * hover + n * 6 * (1 - hover));
    moves[i].y(RADIUS * (1 - Math.cos(a)) * hover + i * 4 * (1 - hover));
    moves[i].r((n * STEP + lean) * hover + n * 3 * (1 - hover) + sway);
  });
});

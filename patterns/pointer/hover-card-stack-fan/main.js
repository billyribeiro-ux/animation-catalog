/**
 * Card stack fan. Six print cards rest as a slightly jumbled pile. The horizontal pointer
 * position across the table maps to t in [-1, 1]; every card's rotation, sideways drift and
 * lift scale with t times its signed offset from the middle of the pile, so the stack fans
 * open like a hand of cards in the direction of the sweep and folds closed when the pointer
 * recentres or leaves. Each card follows through gsap.quickTo, giving the pile its lag.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPREAD = 10; // degrees of extra rotation at full sweep for the outer cards
const DRIFT = 92; // px of sideways drift at full sweep for the outer cards
const ARC = 26; // px of lift at full sweep for the outer cards
const FOLLOW = 0.6; // seconds each card trails the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stack = document.querySelector('[data-stack]');
const cards = [...document.querySelectorAll('.card')];
const middle = (cards.length - 1) / 2;

// Resting pose: a small hand-placed jumble so the pile never looks mechanically centred.
const BASE = [
  { x: -10, y: 6, r: -5 },
  { x: 6, y: -4, r: 3 },
  { x: -4, y: 10, r: -2 },
  { x: 12, y: 2, r: 5 },
  { x: -14, y: -8, r: -4 },
  { x: 4, y: -12, r: 2.5 },
];

cards.forEach((card, i) => {
  gsap.set(card, { x: BASE[i].x, y: BASE[i].y, rotation: BASE[i].r });
  card.xTo = gsap.quickTo(card, 'x', { duration: FOLLOW, ease: 'power3.out' });
  card.yTo = gsap.quickTo(card, 'y', { duration: FOLLOW, ease: 'power3.out' });
  card.rTo = gsap.quickTo(card, 'rotation', { duration: FOLLOW, ease: 'power3.out' });
});

const fan = (t) => {
  cards.forEach((card, i) => {
    const off = (i - middle) / middle; // -1 .. 1 from the middle of the pile outward
    card.xTo(BASE[i].x + t * DRIFT * off);
    card.yTo(BASE[i].y - Math.abs(t) * ARC * Math.abs(off));
    card.rTo(BASE[i].r + t * SPREAD * off);
  });
};

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const t = gsap.utils.clamp(-1, 1, ((e.clientX - rect.left) / rect.width - 0.5) * 2);
  fan(t);
});
stage.addEventListener('pointerleave', () => fan(0));

// Ambient life: the whole pile sways a degree or so while nobody is sweeping it.
gsap.to(stack, { rotation: 1.4, duration: 6, yoyo: true, repeat: -1, ease: 'sine.inOut' });

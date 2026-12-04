/**
 * Deck cut, shuffle and redeal. The current page sits as the top card of a deck on a felt
 * table. On click the deck lifts, is cut into two piles, the piles riffle back together
 * card by card, the leftovers are dealt off to a player and the new page is dealt on top
 * face up, then spreads into the full view. All cards share one centre anchor and are
 * moved only with transforms, so the stack geometry never reflows.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CUT_R = () => window.innerWidth * 0.17;  // px the right pile travels on the cut
const CUT_L = () => -window.innerWidth * 0.12; // px the left pile travels on the cut
const RIFFLE_STEP = 0.085;                     // seconds between cards entering the riffle
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const live = document.querySelector('[data-live]');
const newCard = document.querySelector('[data-new]');
const backs = [...document.querySelectorAll('[data-back]')];
const viewb = document.querySelector('[data-viewb]');
const vbEls = [...document.querySelectorAll('[data-vb]')];
const btn = document.querySelector('[data-deal]');

// Riffle cards are plain backs that start hidden inside the two cut piles.
const flyers = [];
for (let i = 0; i < 6; i++) {
  const el = document.createElement('div');
  el.className = 'card card--back card--fly';
  deck.appendChild(el);
  flyers.push(el);
}

const allCards = [live, newCard, ...backs, ...flyers];
const size = () => {
  const w = Math.min(window.innerWidth * 0.76, 1150);
  const h = window.innerHeight * 0.8;
  allCards.forEach((el) => {
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
  });
};
size();
window.addEventListener('resize', size);

const put = (el, x, y, r, z) => gsap.set(el, { xPercent: -50, yPercent: -50, x, y, rotation: r, zIndex: z });
put(live, 0, 0, 0, 12);
put(backs[0], 6, 8, 2.2, 11);
put(backs[1], -6, -7, -2.6, 10);
put(backs[2], 4, -4, 1.4, 9);
flyers.forEach((el, i) => put(el, 0, 0, 0, 2 + i));
put(newCard, 0, -window.innerHeight, -8, 40); // parked off-screen until the deal
gsap.set(viewb, { autoAlpha: 0 });

const j = (i) => Math.sin(i * 7.31 + 2.4); // deterministic landing jitter

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
    btn.textContent = 'Deal again';
  },
});

tl.to(allCards, { y: '-=16', duration: 0.2, ease: 'power2.out' }, 0)
  .to([live, backs[0]], { x: CUT_R, rotation: 5, duration: 0.45, ease: 'power2.inOut' }, 0.22)
  .to([backs[1], backs[2]], { x: CUT_L, rotation: -4, duration: 0.45, ease: 'power2.inOut' }, 0.22)
  .to(flyers.slice(0, 3), { x: CUT_R, rotation: 4.6, duration: 0.45, ease: 'power2.inOut' }, 0.22)
  .to(flyers.slice(3), { x: CUT_L, rotation: -3.4, duration: 0.45, ease: 'power2.inOut' }, 0.22);

// Riffle: the live page goes in first and ends up buried under the shuffled backs.
const order = [live, flyers[3], flyers[0], flyers[4], flyers[1], flyers[5], flyers[2], backs[0]];
order.forEach((el, i) => {
  const t = 0.78 + i * RIFFLE_STEP;
  tl.set(el, { zIndex: 20 + i }, t)
    .to(el, { x: 9 * j(i + 3), y: 7 * j(i + 1), rotation: 3.4 * j(i + 2), duration: 0.42, ease: 'power2.inOut' }, t);
});

tl
  .to([backs[1], backs[2]], {
    x: () => window.innerWidth * 0.31,
    y: () => window.innerHeight * 0.17,
    rotation: 12,
    duration: 0.5,
    ease: 'power2.in',
  }, 1.72)
  .fromTo(newCard,
    { x: window.innerWidth * 0.12, y: -window.innerHeight * 0.8, rotation: -8 },
    { x: 5, y: -2, rotation: 1.6, duration: 0.55, ease: 'power2.out' },
    2.0)
  .from(vbEls, { y: 30, autoAlpha: 0, duration: 0.5, stagger: 0.07, ease: 'power3.out' }, 2.7)
  .to(viewb, { autoAlpha: 1, duration: 0.4, ease: 'none' }, 2.6)
  .to(newCard, { scale: 1.07, autoAlpha: 0, duration: 0.42, ease: 'power1.in' }, 2.6);

btn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});

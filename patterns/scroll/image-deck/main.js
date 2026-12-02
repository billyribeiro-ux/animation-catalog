/**
 * Image deck. A pile of prints rests in a pinned scene while scroll peels the top card away:
 * it lifts, tilts back in 3D, scales down and fades, the cards beneath step forward and the
 * caption swaps to the next print. One progress value poses every card, so the deck is always
 * in a consistent state at any scroll speed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the deck lags behind the scroll
const LEAD = 0.25; // share of each step the top card rests before it peels
const SPAN = 0.5; // share of each step spent peeling one card
const PEEL = { x: 180, y: -150, scale: 0.84, rot: 11, tilt: -46 }; // end pose of a leaving card
const PILE = { x: 10, y: 13, scale: 0.045, rot: 1.8 }; // offset, shrink and tilt per depth level
const FADE_AT = 0.55; // peel progress at which the leaving card starts to fade
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('.card')];
const notes = [...document.querySelectorAll('.note')];
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');
const last = cards.length - 1;
const clamp = gsap.utils.clamp(0, 1);
const state = { p: 0 };

function render() {
  // How many cards have left, as a continuous number: the integer part is the card in flight.
  const scaled = Math.min(last, state.p * last);
  const seg = Math.min(last - 1, Math.floor(scaled));
  const t = clamp((scaled - seg - LEAD) / SPAN);
  const lift = Math.pow(t, 1.3);
  const pos = seg + t;

  cards.forEach((card, i) => {
    const side = i % 2 ? 1 : -1;
    const depth = i - pos; // 0 = top of the pile, 1 = one level down, below 0 = leaving
    if (depth >= 0) {
      gsap.set(card, {
        x: side * PILE.x * depth,
        y: PILE.y * depth,
        scale: 1 - PILE.scale * depth,
        rotation: side * PILE.rot * depth,
        rotationX: 0,
        opacity: 1,
        zIndex: cards.length - i,
      });
    } else if (depth > -1) {
      gsap.set(card, {
        x: side * PEEL.x * lift,
        y: PEEL.y * lift,
        scale: 1 + (PEEL.scale - 1) * t,
        rotation: side * PEEL.rot * lift,
        rotationX: PEEL.tilt * lift,
        opacity: 1 - clamp((t - FADE_AT) / (1 - FADE_AT)),
        zIndex: cards.length + 1,
      });
    } else {
      gsap.set(card, { opacity: 0, zIndex: 0 });
    }
  });

  notes.forEach((note, i) => {
    const shown = i === seg ? 1 - clamp(t / 0.5) : i === seg + 1 ? clamp((t - 0.35) / 0.45) : 0;
    gsap.set(note, { autoAlpha: shown, y: (i - pos) * 22 });
  });

  count.textContent = String(seg + (t > 0.5 ? 1 : 0) + 1).padStart(2, '0');
}

// One timeline spans the whole track, so scroll progress and deck progress are the same number.
gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

render();

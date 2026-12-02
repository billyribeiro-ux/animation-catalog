/**
 * Outline grow hover. Each letter of the wordmark is drawn as transparent fill with a hairline
 * -webkit-text-stroke. On pointer enter the stroke thickens from letter to letter, rippling
 * out from the centre of the word; once grown, each stroke keeps breathing a fraction lighter
 * and heavier so a held hover stays alive. Stroke width is painted from a plain tweened
 * object because -webkit-text-stroke-width is not one of the properties GSAP tweens directly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST = 1.5; // px of stroke at rest
const GROWN = 6; // px of stroke when fully grown
const GROW_TIME = 0.9; // seconds each letter takes to grow
const STAGGER = 0.09; // seconds between letters, fanning out from the centre
const IDLE_AMP = 2.5; // px the stroke breathes around its grown weight while held open
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.monolith');
const chars = gsap.utils.toArray('span', headline);
const states = chars.map((el) => ({ el, w: REST }));
const paint = (state) => {
  state.el.style.webkitTextStrokeWidth = state.w.toFixed(2) + 'px';
};
let open = [];

headline.addEventListener('pointerenter', () => {
  open.forEach((tl) => tl.kill());
  open = states.map((state, index) => {
    const delay = Math.abs(index - (states.length - 1) / 2) * STAGGER;
    const tl = gsap.timeline({ delay });
    tl.to(state, { w: GROWN, duration: GROW_TIME, ease: 'power3.out', onUpdate: () => paint(state) }).to(
      state,
      { w: GROWN - IDLE_AMP, duration: 0.8, ease: 'sine.inOut', repeat: -1, yoyo: true, onUpdate: () => paint(state) },
    );
    return tl;
  });
});

headline.addEventListener('pointerleave', () => {
  open.forEach((tl) => tl.kill());
  open = [];
  states.forEach((state) =>
    gsap.to(state, { w: REST, duration: 0.45, ease: 'power2.inOut', overwrite: true, onUpdate: () => paint(state) }),
  );
});

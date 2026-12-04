/**
 * Pricing highlight shift. A single illuminated frame lives above the plan grid; choosing
 * a plan measures that column and glides the frame across to wrap it, lifting the chosen
 * card while the other columns dim. The frame is one persistent element, so the selection
 * reads as one continuous move rather than a restyle of two cards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds the illuminated frame takes to glide between columns
const EASE = 'power3.inOut'; // curve of the glide
const PAD = 5; // pixels the frame overhangs the card on each side
const START = 1; // column selected when the page opens (0-based)
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-plans]');
const halo = document.querySelector('[data-halo]');
const plans = [...document.querySelectorAll('[data-plan]')];
let active = -1;

function frameBox(index) {
  const g = grid.getBoundingClientRect();
  const r = plans[index].getBoundingClientRect();
  return {
    left: r.left - g.left - PAD,
    top: r.top - g.top - PAD,
    width: r.width + PAD * 2,
    height: r.height + PAD * 2,
  };
}

function select(index, animate) {
  if (index === active) return;
  active = index;
  plans.forEach((plan, i) => {
    const on = i === index;
    gsap.to(plan, {
      y: on ? -6 : 0,
      opacity: on ? 1 : 0.68,
      duration: animate ? DURATION * 0.6 : 0,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    plan.querySelector('.choose').classList.toggle('is-active', on);
  });
  gsap.to(halo, { ...frameBox(index), duration: animate ? DURATION : 0, ease: EASE, overwrite: true });
}

plans.forEach((plan, index) => {
  plan.querySelector('.choose').addEventListener('click', () => select(index, true));
});
window.addEventListener('resize', () => {
  if (active >= 0) gsap.set(halo, frameBox(active));
});
select(START, false);

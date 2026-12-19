/**
 * Koken panel swap. On one press three black-clad stagehands do the scene change in full
 * view: one glides in from the left wing and flies the old panel out above the valance while
 * two carry the new panel in from the right wing, set it on its hooks and step off — leaving
 * plaque, copy and stage changed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WALK_IN = 0.55; // seconds a koken takes to glide in from a wing
const FLY_AT = 0.6; // seconds after the press when the old panel lifts off its hooks
const FLY_OUT = 0.8; // seconds the fly-out takes behind the valance
const CARRY_AT = 0.8; // seconds after the press when the new panel starts its glide
const CARRY = 0.95; // seconds the unhurried glide in takes
const EXIT_AT = 1.66; // seconds after the press when the carriers step off
const EXIT = 0.34; // seconds the step-off takes
// ---------------------------------------------------------------------------------------------

const q = (s) => document.querySelector(s);
const panelA = q('[data-panel-a]');
const carrier = q('[data-carrier]');
const k1 = q('[data-k1]');
const k2 = q('[data-k2]');
const k3 = q('[data-k3]');
const plaqueA = q('[data-plaque-a]');
const plaqueB = q('[data-plaque-b]');
const viewA = q('[data-view-a]');
const viewB = q('[data-view-b]');
const allArms = [...document.querySelectorAll('.arm')];

const arms = (figure, up) => {
  gsap.to(figure.querySelector('.arm.l'), { rotation: up ? 150 : 26, duration: 0.3, ease: 'power2.inOut' });
  gsap.to(figure.querySelector('.arm.r'), { rotation: up ? -150 : -26, duration: 0.3, ease: 'power2.inOut' });
};

gsap.set(k1, { x: -150 });

const tl = gsap.timeline({ paused: true });
tl.call(() => arms(k1, true), null, 0.55)
  .to(k1, { x: 0, duration: WALK_IN, ease: 'power1.inOut' }, 0.25)
  .call(() => arms(k2, true), null, CARRY_AT)
  .call(() => arms(k3, true), null, CARRY_AT)
  .to(panelA, { y: -500, rotation: 3, duration: FLY_OUT, ease: 'power1.in' }, FLY_AT)
  .fromTo(carrier, { x: 860 }, { x: 0, duration: CARRY, ease: 'power2.out' }, CARRY_AT)
  .to(carrier, { y: 5, duration: 0.08, ease: 'power2.in' }, 1.7)
  .to(carrier, { y: 0, duration: 0.16, ease: 'power2.out' }, 1.78)
  .call(() => arms(k1, false), null, FLY_AT + FLY_OUT)
  .to(k1, { x: -260, duration: 0.3, ease: 'power1.in' }, FLY_AT + FLY_OUT + 0.02)
  .call(() => arms(k2, false), null, EXIT_AT - 0.04)
  .call(() => arms(k3, false), null, EXIT_AT - 0.04)
  .to([k2, k3], { x: 580, duration: EXIT, ease: 'power2.in' }, EXIT_AT)
  .to(plaqueA, { autoAlpha: 0, y: -8, duration: 0.12, ease: 'power2.in' }, 1.66)
  .fromTo(plaqueB, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 1.8)
  .to(viewA, { autoAlpha: 0, y: -16, duration: 0.14, ease: 'power2.in' }, 1.5)
  .fromTo(viewB, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 1.64);

function resetStage() {
  tl.pause(0);
  gsap.killTweensOf(allArms);
  gsap.set(panelA, { y: 0, rotation: 0 });
  gsap.set(carrier, { x: 860, y: 0 });
  gsap.set([k2, k3], { x: 0 });
  gsap.set(k1, { x: -150 });
  gsap.set(allArms, { rotation: (i, el) => (el.classList.contains('l') ? 26 : -26) });
  gsap.set(plaqueA, { autoAlpha: 1, y: 0 });
  gsap.set(plaqueB, { autoAlpha: 0, y: 10 });
  gsap.set(viewA, { autoAlpha: 1, y: 0 });
  gsap.set(viewB, { autoAlpha: 0, y: 18 });
}

q('.advance').addEventListener('click', () => {
  if (!tl.isActive()) tl.restart();
});
q('.replay').addEventListener('click', resetStage);

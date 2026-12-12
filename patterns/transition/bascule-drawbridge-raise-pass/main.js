/**
 * Bascule drawbridge transition. The deck rotates up on its trunnion while the lift chains
 * pay out from the towers and the counterweight fans swing; a barge crosses the water
 * through the opened gap, then the span lowers carrying the next page on its deck.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = 66; // degrees the deck stands up on its trunnion
const PERSP = 900; // px of perspective behind the deck
const CROSS = 1.25; // seconds the barge takes to cross the opened gap
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const faceB = document.querySelector('[data-fb]');
const barge = document.querySelector('[data-barge]');
const chainL = document.querySelector('[data-cl]');
const chainR = document.querySelector('[data-cr]');
const pose = { deck: 0 };

function applyPose() {
  const angle = (pose.deck * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const deckH = deck.offsetHeight;
  const shrink = PERSP / (PERSP + deckH * sin);
  const tipY = deckH - deckH * cos * shrink;
  const w = window.innerWidth;
  const h = window.innerHeight;
  gsap.set(deck, { rotationX: pose.deck });
  chainL.setAttribute('x1', w * 0.055);
  chainL.setAttribute('y1', h * 0.1);
  chainL.setAttribute('x2', w * 0.012);
  chainL.setAttribute('y2', tipY);
  chainR.setAttribute('x1', w * 0.945);
  chainR.setAttribute('y1', h * 0.1);
  chainR.setAttribute('x2', w * 0.988);
  chainR.setAttribute('y2', tipY);
}

function stage() {
  gsap.set('[data-fa] .swap, [data-fa] figure', { clearProps: 'all' });
  gsap.set(faceB, { autoAlpha: 0, y: 24 });
  gsap.set(barge, { x: -340 });
  pose.deck = 0;
  applyPose();
}
stage();

const tl = gsap.timeline({ paused: true });
tl.to('[data-fa] .swap, [data-fa] figure', { autoAlpha: 0, y: -20, duration: 0.25, ease: 'power1.in' }, 0.5);
tl.to(pose, { deck: LIFT, duration: 0.65, ease: 'power3.inOut', onUpdate: applyPose }, 0.8);
tl.to('.w-l', { rotation: -72, duration: 0.65, ease: 'power3.inOut' }, 0.8);
tl.to('.w-r', { rotation: 72, duration: 0.65, ease: 'power3.inOut' }, 0.8);
tl.fromTo(barge, { x: -340 }, { x: window.innerWidth + 340, duration: CROSS, ease: 'none' }, 1.0);
tl.to(pose, { deck: 0, duration: 0.45, ease: 'power2.inOut', onUpdate: applyPose }, 1.8);
tl.to('.w-l', { rotation: 0, duration: 0.45, ease: 'power2.inOut' }, 1.8);
tl.to('.w-r', { rotation: 0, duration: 0.45, ease: 'power2.inOut' }, 1.8);
tl.fromTo(faceB, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 1.75);

document.querySelector('[data-go]').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.pause(0);
  stage();
});
window.addEventListener('resize', applyPose);

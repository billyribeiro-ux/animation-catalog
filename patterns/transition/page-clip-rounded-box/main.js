/**
 * Rounded-box clip transition. The incoming page sits under a CSS clip-path inset sized to
 * the call-to-action's box; playing the timeline grows and un-rounds that rounded rectangle
 * until it covers the viewport, while the old page recedes and dims behind it. The Close
 * button on the new page reverses the same move back to the first page.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the box to grow into the full page
const EASE = 'power2.out'; // front-loaded, so the box is unmistakably mid-flight early
const START_PAD = 260; // extra pixels around the CTA that the box starts from
const START_RADIUS = 64; // corner radius the box starts with; it un-rounds to 0
const END_CLIP = 'inset(0% 0% 0% 0% round 0px)';
const RECEDE_SCALE = 0.94; // how far the old page shrinks back while being covered
const SCRIM_OPACITY = 0.5; // how dark the old page gets behind the incoming one
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const innerB = document.querySelector('.inner-b');
const scrim = document.querySelector('.scrim');
const enter = document.getElementById('enter');

// The starting inset hugs the CTA button, so the reveal grows out of the control you clicked.
const startClip = () => {
  const box = enter.getBoundingClientRect();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const top = Math.max(0, ((box.top - START_PAD) / h) * 100);
  const left = Math.max(0, ((box.left - START_PAD) / w) * 100);
  const right = Math.max(0, 100 - ((box.right + START_PAD) / w) * 100);
  const bottom = Math.max(0, 100 - ((box.bottom + START_PAD) / h) * 100);
  return `inset(${top.toFixed(2)}% ${right.toFixed(2)}% ${bottom.toFixed(2)}% ${left.toFixed(2)}% round ${START_RADIUS}px)`;
};

gsap.set(viewB, { clipPath: startClip() });
gsap.set(innerB, { scale: 1.1 });
gsap.set('.hero-b', { autoAlpha: 0, y: 28 });

const tl = gsap.timeline({ paused: true });
tl.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
tl.eventCallback('onReverseComplete', () => {
  gsap.set(viewB, { visibility: 'hidden', clipPath: startClip() });
});

tl.fromTo(viewB, { clipPath: () => startClip() }, { clipPath: END_CLIP, duration: DURATION, ease: EASE }, 0)
  .fromTo(innerB, { scale: 1.1 }, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
  .to(viewA, { scale: RECEDE_SCALE, duration: DURATION, ease: EASE }, 0)
  .to(scrim, { opacity: SCRIM_OPACITY, duration: DURATION, ease: 'power2.inOut' }, 0)
  .fromTo('.hero-b', { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' }, DURATION - 0.85);

enter.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.invalidate(); // re-measure the CTA so the box always grows from where the button is now
  tl.play(0);
});
document.getElementById('back').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
window.addEventListener('resize', () => {
  if (!tl.isActive() && tl.progress() === 0) gsap.set(viewB, { clipPath: startClip() });
});

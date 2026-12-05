/**
 * Crumple, toss, replace. Clicking the memo shakes it, crushes it down to a paper ball, and
 * throws the ball off the desk in a parabolic arc while a clean rewritten sheet unfolds in
 * place on a 3D hinge. The two sheets swap roles each round, so the fresh memo can be
 * discarded in turn.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CRUMPLE = 0.7; // seconds of shake and crush before the wad appears
const TOSS = 0.8; // seconds the ball spends in the air
const Toss_ARC = 150; // px the ball rises above its resting point
const UNFOLD = 0.95; // seconds the fresh sheet takes to unfold
const UNFOLD_AT = 0.72; // timeline moment the fresh sheet starts unfolding
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const sheetA = document.querySelector('[data-sheet-a]');
const sheetB = document.querySelector('[data-sheet-b]');
const wad = document.querySelector('[data-wad]');
const countOut = document.querySelector('[data-count]');

let current = sheetA;
let fresh = sheetB;
let busy = false;
let count = 0;

gsap.set(sheetA, { rotation: -0.8 });
gsap.set(sheetB, { autoAlpha: 0 });
gsap.set(wad, { autoAlpha: 0, scale: 0.4 });

scene.addEventListener('click', () => {
  if (!busy) crumple();
});
scene.addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && !busy) crumple();
});

function crumple() {
  busy = true;
  const oldS = current;
  const newS = fresh;

  const tl = gsap.timeline({
    onComplete() {
      count += 1;
      countOut.textContent = count + (count === 1 ? ' sheet wadded' : ' sheets wadded');
      gsap.set(oldS, { clearProps: 'all' });
      oldS.setAttribute('aria-hidden', 'true');
      newS.setAttribute('aria-hidden', 'false');
      current = newS;
      fresh = oldS;
      busy = false;
    },
  });

  // Panic shake, then crush the sheet down to a point.
  tl.to(oldS, { x: 4, y: -3, rotation: '+=1.4', duration: 0.07, ease: 'none' })
    .to(oldS, { x: -5, y: 2, rotation: '-=2.2', duration: 0.07, ease: 'none' })
    .to(oldS, { x: 3, y: -1, rotation: '+=1', duration: 0.06, ease: 'none' })
    .to(oldS, { scale: 0.62, rotation: '+=8', duration: 0.18, ease: 'power2.in' })
    .to(oldS, { scale: 0.08, rotation: '+=38', y: 14, duration: CRUMPLE - 0.2, ease: 'power3.in' })
    .set(oldS, { autoAlpha: 0 })
    // The wad appears where the sheet was and is tossed off the desk.
    .set(wad, { x: 0, y: 0, rotation: 0, autoAlpha: 1, scale: 0.45 })
    .to(wad, { scale: 1, duration: 0.14, ease: 'power2.out' })
    .to(wad, { y: -Toss_ARC, duration: TOSS * 0.42, ease: 'power2.out' })
    .to(wad, { x: 460, rotation: 520, duration: TOSS, ease: 'power1.in' }, '<')
    .to(wad, { y: 240, duration: TOSS * 0.58, ease: 'power2.in' })
    .to(wad, { autoAlpha: 0, duration: 0.16 }, '-=0.18');
  // A clean sheet unfolds in place while the ball flies.
  tl.set(newS, { autoAlpha: 1, rotationX: -78, yPercent: -3, scale: 0.94, rotation: 1.1, transformOrigin: '50% 0%' }, UNFOLD_AT)
    .to(newS, { rotationX: 0, yPercent: 0, scale: 1, rotation: 0.5, duration: UNFOLD, ease: 'back.out(1.2)' }, UNFOLD_AT + 0.02);
}

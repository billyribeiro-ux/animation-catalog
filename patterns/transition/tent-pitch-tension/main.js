/**
 * Tent pitch transition. Two poles bow up and a flysheet stretches over the old page,
 * snapping taut under stress while guy-lines pin the corners one after another; inside the
 * tent the new page waits, revealed when the sheet flies off.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-pitch: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const POLE_TIME = 0.2; // seconds for a pole to rise
const BOW_AT = 0.04; // seconds in, when the poles start to bow
const SHEET_AT = 0.2; // seconds in, when the flysheet stretches over
const SHEET_TIME = 0.34; // seconds for the stretch
const GUY_START = 0.5; // seconds in, when the first guy-line pins
const GUY_STEP = 0.06; // seconds between guy-lines
const FLY_AT = 0.78; // seconds in, when the sheet flies off
const FLY_TIME = 0.38; // seconds for the fly-off
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const wrinkles = document.querySelector('[data-wrinkles]');
const poleL = document.querySelector('[data-pole-l]');
const poleR = document.querySelector('[data-pole-r]');
const guys = [...document.querySelectorAll('.guy')];
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};

// Flat and bowed shapes for each pole (same command structure, so `attr` can tween between).
const POLE_L_FLAT = 'M 232 730 Q 470 470 636 66';
const POLE_L_BOW = 'M 232 730 Q 396 260 636 66';
const POLE_R_FLAT = 'M 1048 730 Q 810 470 644 66';
const POLE_R_BOW = 'M 1048 730 Q 884 260 644 66';

const poleLens = [poleL.getTotalLength(), poleR.getTotalLength()];
const guyLens = guys.map((guy) => guy.getTotalLength());
gsap.set(sheet, { autoAlpha: 0, scaleY: 0.1, scaleX: 0.55, skewX: 0, xPercent: 0, yPercent: 0, rotation: 0 });

let running = false;
let showingB = false;

function run() {
  if (running) return;
  running = true;
  const from = showingB ? views.b : views.a;
  const to = showingB ? views.a : views.b;
  showingB = !showingB;

  gsap.set(sheet, { autoAlpha: 0, scaleY: 0.1, scaleX: 0.55, skewX: 0, xPercent: 0, yPercent: 0, rotation: 0 });
  gsap.set(poleL, { opacity: 1, attr: { d: POLE_L_FLAT }, strokeDasharray: poleLens[0], strokeDashoffset: poleLens[0] });
  gsap.set(poleR, { opacity: 1, attr: { d: POLE_R_FLAT }, strokeDasharray: poleLens[1], strokeDashoffset: poleLens[1] });
  guys.forEach((guy, i) => {
    gsap.set(guy, { opacity: 1, strokeDasharray: guyLens[i], strokeDashoffset: guyLens[i] });
  });

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The poles rise and bow under compression.
  tl.to(poleL, { strokeDashoffset: 0, duration: POLE_TIME, ease: 'power2.out' }, 0);
  tl.to(poleR, { strokeDashoffset: 0, duration: POLE_TIME, ease: 'power2.out' }, 0.04);
  tl.to(poleL, { attr: { d: POLE_L_BOW }, duration: 0.26, ease: 'power2.out' }, BOW_AT);
  tl.to(poleR, { attr: { d: POLE_R_BOW }, duration: 0.26, ease: 'power2.out' }, BOW_AT + 0.04);

  // The flysheet stretches over from the ground and snaps taut.
  tl.fromTo(
    sheet,
    { autoAlpha: 0, scaleY: 0.1, scaleX: 0.55 },
    { autoAlpha: 1, scaleY: 1, scaleX: 1, duration: SHEET_TIME, ease: 'back.out(1.15)', immediateRender: false },
    SHEET_AT
  );
  tl.to(sheet, { keyframes: { skewX: [1.6, -1.1, 0] }, duration: 0.16, ease: 'none' }, SHEET_AT + SHEET_TIME);
  tl.fromTo(wrinkles, { xPercent: 3 }, { xPercent: 0, duration: 0.2, ease: 'power2.out', immediateRender: false }, SHEET_AT + SHEET_TIME);

  // Guy-lines pin the corners in turn, tugging the sheet each time.
  guys.forEach((guy, i) => {
    tl.to(guy, { strokeDashoffset: 0, duration: 0.1, ease: 'power1.out' }, GUY_START + i * GUY_STEP);
    tl.to(sheet, { keyframes: { rotation: [0, i % 2 ? -0.5 : 0.5, 0] }, duration: 0.12, ease: 'none' }, GUY_START + i * GUY_STEP);
  });

  // Swap the pages while the fly is fully stretched over the frame.
  tl.add(() => {
    gsap.set(to, { zIndex: 3 });
    gsap.set(from, { zIndex: 1 });
  }, 0.62);

  // The sheet flies off; the poles spring flat; the camp inside is revealed.
  tl.to(sheet, { yPercent: -135, rotation: -12, xPercent: -5, skewX: 4, duration: FLY_TIME, ease: 'power2.in' }, FLY_AT);
  tl.to([poleL, poleR], { opacity: 0, duration: 0.18, ease: 'power1.in' }, FLY_AT);
  tl.to(poleL, { attr: { d: POLE_L_FLAT }, duration: 0.2, ease: 'power1.in' }, FLY_AT);
  tl.to(poleR, { attr: { d: POLE_R_FLAT }, duration: 0.2, ease: 'power1.in' }, FLY_AT);
  tl.to(guys, { opacity: 0, duration: 0.12, ease: 'power1.in' }, FLY_AT);

  // The new page settles inside the tent.
  tl.fromTo(
    to.querySelectorAll('.rise'),
    { y: 34, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out', stagger: 0.04, immediateRender: false },
    FLY_AT + 0.06
  );
}

document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));

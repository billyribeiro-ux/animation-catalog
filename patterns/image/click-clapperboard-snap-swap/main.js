/**
 * Clapperboard snap swap.
 *
 * A striped clapper arm hangs open over the top of the frame. Clicking slams it shut; the
 * impact shakes the stage and blinks the frame to black, the plate is swapped behind the
 * blackout, the take counter rolls, and the arm lifts open again on the new photograph. A
 * ticking 24 fps timecode runs in the corner the whole time.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  '/assets/abstract-03.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-07.jpg',
];
const OPEN = -24; // degrees the arm rests open
const SNAP_AT = 0.2; // seconds after click when the arm bottoms out and the blink starts
const ARM_OPEN_TIME = 1.55; // seconds for the arm to lift back open
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const flash = document.querySelector('[data-flash]');
const arm = document.querySelector('[data-arm]');
const takeEl = document.querySelector('[data-take]');
const takeBigEl = document.querySelector('[data-takebig]');
const tcEl = document.querySelector('[data-tc]');
const img = document.querySelector('[data-img]');

let cur = 0;
let nxt = 1;
let take = 7;
let busy = false;

PLATES.forEach((src) => {
  const img = new Image();
  img.src = src;
});

gsap.set(arm, { rotation: OPEN });

const start = performance.now();
setInterval(() => {
  const elapsed = (performance.now() - start) / 1000;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  const ff = String(Math.floor((elapsed * 24) % 24)).padStart(2, '0');
  tcEl.textContent = `${mm}:${ss}:${ff}`;
}, 140);

function swap() {
  img.src = PLATES[nxt];
  cur = nxt;
  nxt = (cur + 1) % PLATES.length;
  take += 1;
  const label = String(take).padStart(2, '0');
  takeEl.textContent = label;
  takeBigEl.textContent = label;
}

function advance() {
  if (busy) return;
  busy = true;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });
  tl.to(arm, { rotation: 0, duration: 0.2, ease: 'power4.in' }, 0)
    .fromTo(stage, { x: 0 }, { x: 4, duration: 0.045, repeat: 5, yoyo: true, ease: 'none' }, 0.2)
    .to(flash, { opacity: 1, duration: 0.06, ease: 'power2.in' }, 0.2)
    .add(swap, 0.24)
    .to(flash, { opacity: 0, duration: 0.14, ease: 'power2.out' }, 0.26)
    .to(arm, { rotation: OPEN, duration: ARM_OPEN_TIME, ease: 'power2.inOut' }, 0.3);
}

stage.addEventListener('click', advance);

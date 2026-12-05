/**
 * Clapperboard snap swap.
 *
 * A striped clapper arm hangs open over the top of the frame. Clicking slams it shut; the
 * impact shakes the stage and blinks the frame to black, the plate is swapped behind the
 * blackout, the take counter rolls, and the arm lifts open again on the new photograph. A
 * ticking 24 fps timecode runs in the corner the whole time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  '/assets/abstract-03.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-07.jpg',
];
const OPEN = -24; // degrees the arm rests open
const SNAP_AT = 0.24; // seconds after click when the arm bottoms out
const ARM_OPEN_TIME = 1.15; // seconds for the arm to lift back open
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const flash = document.querySelector('[data-flash]');
const arm = document.querySelector('[data-arm]');
const takeEl = document.querySelector('[data-take]');
const takeBigEl = document.querySelector('[data-takebig]');
const tcEl = document.querySelector('[data-tc]');
const imgA = document.querySelector('[data-img]');
const imgB = document.querySelector('[data-img-b]');

let cur = 0;
let nxt = 1;
let take = 7;
let visible = 0; // which photo layer is on screen
let busy = false;
const imgs = [imgA, imgB];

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
  const incoming = 1 - visible;
  imgs[incoming].src = PLATES[nxt];
  gsap.set(imgs[incoming], { autoAlpha: 1 });
  gsap.set(imgs[visible], { autoAlpha: 0 });
  visible = incoming;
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
  tl.to(arm, { rotation: 0, duration: 0.22, ease: 'power4.in' }, 0)
    .fromTo(stage, { x: 0 }, { x: 4, duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, SNAP_AT)
    .to(flash, { opacity: 1, duration: 0.08, ease: 'power2.in' }, SNAP_AT - 0.01)
    .add(swap, SNAP_AT + 0.07)
    .to(flash, { opacity: 0, duration: 0.22, ease: 'power2.out' }, SNAP_AT + 0.17)
    .to(arm, { rotation: OPEN, duration: ARM_OPEN_TIME, ease: 'power2.inOut' }, SNAP_AT + 0.42);
}

stage.addEventListener('click', advance);

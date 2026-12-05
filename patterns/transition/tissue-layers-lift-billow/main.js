/**
 * Tissue layers lift and billow. On click three translucent organic sheets blanket the old
 * page one after another; the view swaps beneath them; then each sheet lifts off on its own
 * beat with a slow billow, the layer beneath showing through more and more clearly until the
 * last floats off the crisp new page. Translucency tells the whole story.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_STAGGER = 0.07; // seconds between sheets dropping over the old page
const DROP_DUR = 0.34;     // seconds for one sheet to blanket the frame
const SWAP_AT = 0.5;       // seconds, the view swap beneath the sheets
const LIFT_BASE = 0.56;    // seconds, the first sheet starts lifting
const LIFT_STAGGER = 0.115; // seconds between each sheet's lift-off
const LIFT_DUR = 0.38;     // seconds for one sheet to float clear
const PARK = -128;         // yPercent where sheets rest off-screen above
const ENTER_ROT = [-10, 7, -6]; // degrees each sheet carries on the way down
const EXIT_ROT = [8, -9, 10];   // degrees each sheet tilts as it billows away
// ---------------------------------------------------------------------------------------------

const sheets = [...document.querySelectorAll('[data-sheet]')];
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const button = document.querySelector('[data-action]');

gsap.set(sheets, {
  yPercent: PARK,
  autoAlpha: 0,
  rotation: (i) => ENTER_ROT[i],
});

let busy = false;
let forward = true;

function pass() {
  const showEl = forward ? viewB : viewA;
  const hideEl = forward ? viewA : viewB;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Lift the layers' : 'Blanket it back';
    },
  });
  sheets.forEach((sheet, i) => {
    tl.set(sheet, { autoAlpha: 1 }, i * DROP_STAGGER);
    tl.to(sheet, { yPercent: 0, rotation: 0, duration: DROP_DUR, ease: 'power2.out' }, i * DROP_STAGGER);
  });
  tl.set(showEl, { autoAlpha: 1 }, SWAP_AT);
  tl.set(hideEl, { autoAlpha: 0 }, SWAP_AT);
  sheets.forEach((sheet, i) => {
    tl.to(
      sheet,
      {
        yPercent: PARK,
        rotation: EXIT_ROT[i],
        x: i % 2 ? 60 : -60,
        duration: LIFT_DUR,
        ease: 'power2.in',
      },
      LIFT_BASE + i * LIFT_STAGGER,
    );
  });
}

button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  sheets.forEach((sheet, i) => {
    gsap.set(sheet, { x: 0, rotation: ENTER_ROT[i], yPercent: PARK });
  });
  pass();
});

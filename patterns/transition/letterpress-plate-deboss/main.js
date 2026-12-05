/**
 * Letterpress plate deboss. Pulling the lever drops a mirrored plate onto the screen; the
 * impact stamps the next page in as a deep deboss — dark, scaled in and inset-shadowed —
 * and the sheet then slowly rises flush as the impression relaxes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEVER_TIME = 0.3; // seconds the lever takes to swing
const PLATE_DROP = 0.42; // seconds the plate takes to slam down
const IMPACT_AT = 0.76; // timeline seconds of the impact
const PLATE_LIFT_AT = 1.02; // timeline seconds the plate starts lifting
const RISE_AT = 1.15; // timeline seconds the deboss starts relaxing
const RISE_TIME = 1.7; // seconds the deboss takes to rise flush
const DEBOSS_SCALE = 0.968; // how far into the paper the sheet starts
const DEBOSS_Y = 14; // px the pressed sheet sits below its resting position
const DEBOSS_FILTER = 'brightness(0.42) saturate(0.8)'; // the sheet while pressed
// ---------------------------------------------------------------------------------------------

const lever = document.querySelector('.lever');
const arm = document.querySelector('.lever .arm');
const pull = document.querySelector('.pull');
const sheet = document.querySelector('.sheet');
const deboss = document.querySelector('.deboss');
const flash = document.querySelector('.flash');
const plate = document.querySelector('.plate');
const again = document.querySelector('.again');

gsap.set(pull, { autoAlpha: 0 });
gsap.set(arm, { rotation: -26 });
gsap.set(plate, { yPercent: -118 });
gsap.set(sheet, {
  autoAlpha: 0,
  scale: DEBOSS_SCALE,
  y: DEBOSS_Y,
  filter: DEBOSS_FILTER,
});
gsap.set(deboss, { opacity: 0 });
gsap.set(again, { autoAlpha: 0 });

let tl = null;

function pullLever() {
  if (tl) tl.kill();
  tl = gsap.timeline();

  // Reset any state left by a previous pull.
  tl.set(pull, { autoAlpha: 1 }, 0);
  tl.set(again, { autoAlpha: 0 }, 0);
  tl.set(sheet, { autoAlpha: 0, scale: DEBOSS_SCALE, y: DEBOSS_Y, filter: DEBOSS_FILTER }, 0);
  tl.set(deboss, { opacity: 0 }, 0);
  tl.set(plate, { yPercent: -118 }, 0);
  tl.set(arm, { rotation: -26 }, 0);

  // The lever swings down.
  tl.to(arm, { rotation: 9, duration: LEVER_TIME, ease: 'power2.in' }, 0);

  // The plate falls, accelerating like a real platen.
  tl.to(plate, { yPercent: 0, duration: PLATE_DROP, ease: 'power3.in' }, 0.34);

  // Impact: flash, press shake, and the sheet appears pressed deep into the stock.
  tl.set(sheet, { autoAlpha: 1 }, IMPACT_AT - 0.02);
  tl.set(deboss, { opacity: 1 }, IMPACT_AT - 0.02);
  tl.fromTo(flash, { opacity: 0.55 }, { opacity: 0, duration: 0.3, ease: 'power1.out', immediateRender: false }, IMPACT_AT);
  tl.to(pull, { y: 7, duration: 0.055, ease: 'power2.out' }, IMPACT_AT);
  tl.to(pull, { y: 0, duration: 0.24, ease: 'power2.inOut' }, IMPACT_AT + 0.055);

  // The plate lifts away, leaving the debossed sheet.
  tl.to(plate, { yPercent: -118, duration: 0.5, ease: 'power2.inOut' }, PLATE_LIFT_AT);
  tl.to(arm, { rotation: -26, duration: 0.5, ease: 'power3.out' }, PLATE_LIFT_AT);

  // The impression slowly rises flush.
  tl.to(sheet, { scale: 1, y: 0, filter: 'brightness(1) saturate(1)', duration: RISE_TIME, ease: 'power1.inOut' }, RISE_AT);
  tl.to(deboss, { opacity: 0, duration: RISE_TIME, ease: 'power1.inOut' }, RISE_AT);

  tl.to(again, { autoAlpha: 1, duration: 0.3 }, RISE_AT + RISE_TIME - 0.25);
}

lever.addEventListener('click', pullLever);
again.addEventListener('click', pullLever);

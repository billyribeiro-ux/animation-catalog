/**
 * The invoice tray clears itself on a loop: the top invoice slides out of the IN pile onto
 * the blotter, the rubber stamp rises, slams down with a squash and an expanding ink halo,
 * and the stamped sheet arcs into the OUT tray before a blink resets the desk. One repeating
 * GSAP timeline drives the whole choreography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 1.25; // seconds the invoice takes to slide out of the IN pile
const IMPACT_AT = 2.32; // second the stamp lands on the sheet
const FILE_AWAY = 3.8; // second the stamped sheet starts its arc to the OUT tray
const LOOP_CUT = 5.3; // second the desk blink begins, masking the loop reset
// ----------------------------------------------------------------------------------------------

const desk = document.querySelector('[data-desk]');
const sheet = document.querySelector('[data-sheet]');
const stamp = document.querySelector('[data-stamp]');
const imprint = document.querySelector('[data-imprint]');
const halo = document.querySelector('[data-halo]');
const stampShadow = document.querySelector('[data-stamp-shadow]');
const blink = document.querySelector('[data-blink]');

const W = window.innerWidth;
const H = window.innerHeight;
const IN_X = -0.335 * W;
const START_Y = 0.012 * H;
const OUT_X = 0.335 * W;
const LIFT_Y = -0.032 * H; // anticipation rise; the knob stays inside the frame
const REST_Y = 0; // after the slam the stamp waits at its stylesheet height, knob clear of the top edge
const IMPACT_Y = 0.185 * H;
const SOAR_Y = -0.115 * H;

gsap.set(sheet, { x: IN_X, y: START_Y, rotation: -3.5, transformOrigin: '50% 100%' });
gsap.set(stamp, { y: 0, transformOrigin: '50% 92%' });
gsap.set(imprint, { autoAlpha: 0 });
gsap.set(halo, { scale: 0.25, autoAlpha: 0 });
gsap.set(stampShadow, { autoAlpha: 0 });
gsap.set(blink, { autoAlpha: 0 });

const tl = gsap.timeline({
  paused: true,
  repeat: -1,
  repeatDelay: 0.25,
  defaults: { ease: 'power2.inOut' },
});

// The invoice slides forward out of the unpaid pile.
tl.fromTo(
  sheet,
  { x: IN_X, y: START_Y, rotation: -3.5 },
  { x: 0, y: 0, rotation: 1.5, duration: SLIDE },
  0
)
  // The stamp rises in anticipation, then slams.
  .to(stamp, { y: LIFT_Y, duration: 0.55, ease: 'power2.out' }, 1.25)
  .to(stampShadow, { autoAlpha: 0.55, duration: 0.4 }, 1.6)
  .to(stamp, { y: IMPACT_Y, duration: 0.34, ease: 'power3.in' }, IMPACT_AT - 0.34)
  // Impact: squash, the imprint appears, the ink halo expands, the desk bumps.
  .to(stamp, { scaleY: 0.84, scaleX: 1.09, duration: 0.085, yoyo: true, repeat: 1, ease: 'power2.out' }, IMPACT_AT)
  .set(imprint, { autoAlpha: 1 }, IMPACT_AT)
  .fromTo(
    halo,
    { scale: 0.25, autoAlpha: 0.7 },
    { scale: 2.6, autoAlpha: 0, duration: 0.85, ease: 'power2.out', immediateRender: false },
    IMPACT_AT
  )
  .fromTo(
    desk,
    { y: 0 },
    { y: 4, duration: 0.06, yoyo: true, repeat: 1, ease: 'power1.out', immediateRender: false },
    IMPACT_AT
  )
  // The stamp lifts away quickly so the fresh imprint reads clearly.
  .to(stamp, { y: REST_Y, duration: 0.8, ease: 'back.out(1.5)' }, IMPACT_AT + 0.3)
  .to(stampShadow, { autoAlpha: 0, duration: 0.3 }, IMPACT_AT + 0.3)
  // The stamped sheet arcs into the OUT tray and lands with a bounce.
  .to(sheet, { x: OUT_X, rotation: -2, duration: 0.95 }, FILE_AWAY)
  .to(sheet, { y: SOAR_Y, duration: 0.42, ease: 'power2.out' }, FILE_AWAY)
  .to(sheet, { y: 0.005 * H, duration: 0.53, ease: 'power2.in' }, FILE_AWAY + 0.42)
  .to(sheet, { scaleY: 0.965, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.out' }, FILE_AWAY + 0.92)
  // A blink masks the reset back to the waiting stack.
  .to(blink, { autoAlpha: 0.5, duration: 0.24, ease: 'power1.in' }, LOOP_CUT)
  .set(sheet, { x: IN_X, y: START_Y, rotation: -3.5 }, LOOP_CUT + 0.28)
  .to(blink, { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, LOOP_CUT + 0.32);

let started = false;
const start = () => {
  if (started) return;
  started = true;
  tl.play(0);
};
if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
setTimeout(start, 1800);

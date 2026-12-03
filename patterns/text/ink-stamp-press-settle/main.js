/**
 * Ink Stamp Press Settle.
 *
 * A two-line letterpress poster headline and vermilion edition seal drop down from slight
 * enlargement onto grained cotton paper, triggering crisp damped micro-shake on the press
 * bed at each impact before settling solidly and cycling cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_SCALE = 1.38; // enlarged scale before the woodblock strikes the sheet
const STAMP_DURATION = 0.24; // seconds for the decisive downward stamp impact
const SHAKE_PX = 7; // initial micro-shake impulse in pixels on impact
const HOLD_SECONDS = 1.9; // seconds the inked impression rests cleanly before lifting
const RESET_DURATION = 0.72; // seconds to lift the plates back up for the next impression
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const line1 = document.querySelector('[data-line-1]');
const line2 = document.querySelector('[data-line-2]');
const seal = document.querySelector('[data-seal]');
const statusOut = document.querySelector('[data-status]');

// Helper adds a crisp 4-beat damped micro-shake directly into the master timeline.
function addMicroShake(tl, at, amplitude) {
  tl.to(poster, { x: -amplitude, y: amplitude * 0.65, rotation: -0.32, duration: 0.045, ease: 'power2.out' }, at)
    .to(poster, { x: amplitude * 0.7, y: -amplitude * 0.5, rotation: 0.24, duration: 0.05, ease: 'power2.inOut' }, at + 0.045)
    .to(poster, { x: -amplitude * 0.32, y: amplitude * 0.24, rotation: -0.1, duration: 0.05, ease: 'power2.inOut' }, at + 0.095)
    .to(poster, { x: 0, y: 0, rotation: 0, duration: 0.06, ease: 'power2.out' }, at + 0.145);
}

// Initial poised state set explicitly outside the repeating timeline.
gsap.set(line1, { scale: START_SCALE, opacity: 0.26, rotation: -2.6, filter: 'drop-shadow(0 24px 20px rgba(24,22,20,0.22))' });
gsap.set(line2, { scale: START_SCALE, opacity: 0.14, rotation: 2.4, filter: 'drop-shadow(0 24px 20px rgba(198,52,34,0.18))' });
gsap.set(seal, { scale: 1.55, opacity: 0, rotation: -14 });

const stamp1At = 0.72;
const stamp2At = 1.48;
const sealAt = 1.98;
const liftAt = sealAt + HOLD_SECONDS;
const totalDuration = liftAt + RESET_DURATION + 0.25;

const tl = gsap.timeline({ repeat: -1 });

// Plate 1 hovers enlarged, then slams cleanly into place.
tl.fromTo(
  line1,
  { scale: START_SCALE, opacity: 0.26, rotation: -2.6, filter: 'drop-shadow(0 24px 20px rgba(24,22,20,0.22))' },
  { scale: 1.24, opacity: 0.42, rotation: -1.8, duration: stamp1At, ease: 'power1.in', immediateRender: false },
  0
)
  .to(
    line1,
    {
      scale: 1,
      opacity: 1,
      rotation: 0,
      filter: 'drop-shadow(0 1px 0 rgba(24,22,20,0.28))',
      duration: STAMP_DURATION,
      ease: 'power4.in',
    },
    stamp1At
  );
addMicroShake(tl, stamp1At + STAMP_DURATION * 0.9, SHAKE_PX);

// Plate 2 descends from enlarged scale and stamps onto the right baseline.
tl.fromTo(
  line2,
  { scale: START_SCALE, opacity: 0.14, rotation: 2.4, filter: 'drop-shadow(0 24px 20px rgba(198,52,34,0.18))' },
  { scale: 1.26, opacity: 0.44, rotation: 1.6, duration: 0.52, ease: 'power1.in', immediateRender: false },
  stamp1At + 0.24
)
  .to(
    line2,
    {
      scale: 1,
      opacity: 1,
      rotation: 0,
      filter: 'drop-shadow(0 1px 0 rgba(198,52,34,0.26))',
      duration: STAMP_DURATION,
      ease: 'power4.in',
    },
    stamp2At
  );
addMicroShake(tl, stamp2At + STAMP_DURATION * 0.9, SHAKE_PX * 0.85);

// Vermilion approval seal stamps down cleanly onto the upper right margin.
tl.fromTo(
  seal,
  { scale: 1.55, opacity: 0, rotation: -14 },
  { scale: 1, opacity: 0.92, rotation: -6, duration: 0.2, ease: 'power4.in', immediateRender: false },
  sealAt
);
addMicroShake(tl, sealAt + 0.18, SHAKE_PX * 0.45);

// Reset back to enlarged hover for a clean continuous loop.
tl.to(
  line1,
  { scale: START_SCALE, opacity: 0.26, rotation: -2.6, filter: 'drop-shadow(0 24px 20px rgba(24,22,20,0.22))', duration: RESET_DURATION, ease: 'power2.inOut' },
  liftAt
)
  .to(
    line2,
    { scale: START_SCALE, opacity: 0.14, rotation: 2.4, filter: 'drop-shadow(0 24px 20px rgba(198,52,34,0.18))', duration: RESET_DURATION, ease: 'power2.inOut' },
    liftAt
  )
  .to(seal, { scale: 1.55, opacity: 0, rotation: -14, duration: RESET_DURATION * 0.7, ease: 'power2.in' }, liftAt);

const clock = { p: 0 };
tl.fromTo(
  clock,
  { p: 0 },
  {
    p: 1,
    duration: totalDuration,
    ease: 'none',
    onUpdate() {
      const t = tl.time();
      if (t < stamp1At + STAMP_DURATION) statusOut.textContent = 'PRESSING · PLATE 01';
      else if (t < stamp2At + STAMP_DURATION) statusOut.textContent = 'PRESSING · PLATE 02';
      else if (t < liftAt) statusOut.textContent = 'IMPRESSION LOCKED · 300G';
      else statusOut.textContent = 'LIFTING PLATEN · RESET';
    },
  },
  0
);

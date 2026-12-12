/**
 * Reflex-hammer page transition. The hammer taps the knee, the lower leg kicks on its own and
 * its foot sweeps the old intake chart off the exam table, revealing the results sheet behind
 * it while the copy swaps to No. 05. One paused timeline holds every value; .replay rewinds it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TAP_AT = 0.1; // seconds after the click when the hammer dips onto the tendon
const TAP_ANGLE = 5.5; // degrees the hammer pivots for the tap
const SWING_AT = 0.42; // seconds when the leg launches
const SWING_MAX = 100; // degrees of the involuntary kick
const SWING_BACK_AT = 1.55; // seconds when the leg settles back down
const SWEEP_AT = 1.15; // seconds when the chart starts tipping off the table
// -----------------------------------------------------------------------------------------------

const shin = document.querySelector('#shin');
const hammer = document.querySelector('#hammer');
const chart = document.querySelector('#chart04');
const blip = document.querySelector('#blip');
const stamp = document.querySelector('#stamp');
const degOut = document.querySelector('[data-deg]');
const stateOut = document.querySelector('[data-state]');
const copyOld = document.querySelector('.copy.old');
const copyNew = document.querySelector('.copy.new');

const st = { swing: 0 };

function applyLeg() {
  gsap.set(shin, { rotation: st.swing, svgOrigin: '505 292' });
  degOut.textContent = String(Math.round(Math.abs(st.swing))).padStart(3, '0');
  stateOut.textContent = Math.abs(st.swing) > 2 ? 'SWING' : 'AT REST';
}

applyLeg();

const tl = gsap.timeline({ paused: true });
tl.fromTo(hammer, { rotation: 0 }, { rotation: TAP_ANGLE, duration: 0.3, ease: 'power2.in', svgOrigin: '340 292', immediateRender: false }, TAP_AT)
  .fromTo(hammer, { rotation: TAP_ANGLE }, { rotation: 0, duration: 0.36, ease: 'power2.out', svgOrigin: '340 292', immediateRender: false }, 0.44)
  .fromTo(blip, { opacity: 0.9 }, { opacity: 0, duration: 0.3, ease: 'none', immediateRender: false }, 0.42)
  .fromTo(blip, { attr: { r: 5 } }, { attr: { r: 26 }, duration: 0.3, ease: 'none', immediateRender: false }, 0.42)
  .fromTo(st, { swing: 0 }, { swing: -SWING_MAX, duration: 1.13, ease: 'power1.inOut', onUpdate: applyLeg, immediateRender: false }, SWING_AT)
  .fromTo(st, { swing: -SWING_MAX }, { swing: 0, duration: 0.43, ease: 'back.out(1.6)', onUpdate: applyLeg, immediateRender: false }, SWING_BACK_AT)
  .fromTo(chart, { x: 0, rotation: 0 }, { x: 60, rotation: 14, duration: 0.3, ease: 'power2.in', svgOrigin: '700 300', immediateRender: false }, SWEEP_AT)
  .fromTo(chart, { x: 60, rotation: 14 }, { x: 250, y: 130, rotation: 34, duration: 0.42, ease: 'power1.in', svgOrigin: '700 300', immediateRender: false }, 1.45)
  .fromTo(stamp, { autoAlpha: 0, scale: 0.5, rotation: -14, svgOrigin: '598 232' }, { autoAlpha: 1, scale: 1, rotation: -8, duration: 0.23, ease: 'back.out(2)', svgOrigin: '598 232', immediateRender: false }, 1.72)
  .fromTo(copyOld, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -12, duration: 0.32, ease: 'power1.in', immediateRender: false }, 1.35)
  .fromTo(copyNew, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out', immediateRender: false }, 1.55);

document.querySelector('.go').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.restart();
});
document.querySelector('.replay').addEventListener('click', () => {
  tl.pause(0);
  applyLeg();
});

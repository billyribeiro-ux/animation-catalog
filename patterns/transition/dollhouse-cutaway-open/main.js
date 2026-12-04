/**
 * Dollhouse cutaway open. Clicking the roof lifts it off its ridge, then the two halves of the
 * front facade swing outward on their side hinges with a perspective lean, revealing the
 * furnished rooms of the next view inside while the shade lifts and the caption plate rises.
 * Closing the house reverses the swing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROOF = { lift: -30, tilt: -2, dur: 0.5, ease: 'back.out(1.6)' }; // the lid comes off
const SWING = { deg: 106, at: 0.22, dur: 1.3, ease: 'power3.inOut' }; // facade halves on their hinges
const SHADE = { at: 0.3, dur: 1.2 }; // interior light coming up
const PLATE = { at: 0.95, dur: 0.7 }; // caption plate inside
// ---------------------------------------------------------------------------------------------

const roof = document.querySelector('[data-roof]');
const halfL = document.querySelector('[data-half-l]');
const halfR = document.querySelector('[data-half-r]');
const shade = document.querySelector('[data-shade]');
const plate = document.querySelector('[data-plate]');

const tl = gsap.timeline({ paused: true });
tl.to(roof, { y: ROOF.lift, rotation: ROOF.tilt, duration: ROOF.dur, ease: ROOF.ease }, 0);
tl.to(halfL, { rotationY: -SWING.deg, duration: SWING.dur, ease: SWING.ease }, SWING.at);
tl.to(halfR, { rotationY: SWING.deg, duration: SWING.dur, ease: SWING.ease }, SWING.at);
tl.fromTo(shade, { opacity: 0.5 }, { opacity: 0, duration: SHADE.dur, ease: 'power2.out' }, SHADE.at);
tl.fromTo(plate, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: PLATE.dur, ease: 'power3.out' }, PLATE.at);

let busy = false;
function play() {
  if (busy) return;
  busy = true;
  tl.play(0);
}
tl.eventCallback('onComplete', () => {
  busy = false;
});
tl.eventCallback('onReverseComplete', () => {
  busy = false;
});

roof.addEventListener('click', play);
document.querySelector('[data-back]').addEventListener('click', () => {
  if (!busy) {
    busy = true;
    tl.reverse();
  }
});

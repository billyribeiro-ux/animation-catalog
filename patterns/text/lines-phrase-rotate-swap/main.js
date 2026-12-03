/**
 * Lines Phrase Rotate Swap: three ruled slats each hold two phrases stacked in 3D; on a
 * continuous repeating timeline each slat flips 90 degrees around its horizontal axis to
 * reveal the alternate phrase, then flips back in the second half so the cycle loops seamlessly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_SWAP = 0.7; // seconds after load before the first slat flips
const SWAP_GAP = 0.72; // seconds between successive slat swaps
const OUT_DURATION = 0.52; // seconds for the outgoing phrase to tilt away
const IN_DURATION = 0.58; // seconds for the incoming phrase to rotate in
const IN_DELAY = 0.22; // seconds after the outgoing starts that the incoming begins
const HOLD = 0.9; // seconds all slats rest between forward and return passes
// ---------------------------------------------------------------------------------------------

const slats = [...document.querySelectorAll('.slat')];
const readout = document.querySelector('[data-readout]');
const loopFill = document.querySelector('[data-loopfill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const phrases = slats.map((slat) => slat.querySelectorAll('.phrase'));

if (reduced) {
  phrases.forEach(([a, b]) => {
    gsap.set(a, { rotationX: 0, opacity: 1 });
    gsap.set(b, { rotationX: -90, opacity: 0 });
  });
  readout.textContent = 'PASS A · 01';
  gsap.set(loopFill, { scaleX: 1 });
} else {
  phrases.forEach(([a, b]) => {
    gsap.set(a, { rotationX: 0, opacity: 1, transformOrigin: '50% 50% -24px' });
    gsap.set(b, { rotationX: -90, opacity: 0, transformOrigin: '50% 50% -24px' });
  });

  const timeline = gsap.timeline({ repeat: -1 });
  const passSpan = (slats.length - 1) * SWAP_GAP + IN_DELAY + IN_DURATION;
  const returnStart = FIRST_SWAP + passSpan + HOLD;
  const CYCLE = returnStart + passSpan + HOLD;

  // Forward pass: phrase A rotates out upward, phrase B rotates in from below.
  slats.forEach((slat, index) => {
    const [a, b] = phrases[index];
    const at = FIRST_SWAP + index * SWAP_GAP;
    timeline
      .fromTo(
        a,
        { rotationX: 0, opacity: 1 },
        { rotationX: 90, opacity: 0, duration: OUT_DURATION, ease: 'power2.in', immediateRender: false },
        at
      )
      .fromTo(
        b,
        { rotationX: -90, opacity: 0 },
        { rotationX: 0, opacity: 1, duration: IN_DURATION, ease: 'power3.out', immediateRender: false },
        at + IN_DELAY
      )
      .add(() => {
        readout.textContent = `PASS B · 0${index + 1}`;
      }, at);
  });

  // Return pass: phrase B rotates out upward, phrase A rotates back in seamlessly.
  slats.forEach((slat, index) => {
    const [a, b] = phrases[index];
    const at = returnStart + index * SWAP_GAP;
    timeline
      .fromTo(
        b,
        { rotationX: 0, opacity: 1 },
        { rotationX: 90, opacity: 0, duration: OUT_DURATION, ease: 'power2.in', immediateRender: false },
        at
      )
      .fromTo(
        a,
        { rotationX: -90, opacity: 0 },
        { rotationX: 0, opacity: 1, duration: IN_DURATION, ease: 'power3.out', immediateRender: false },
        at + IN_DELAY
      )
      .add(() => {
        readout.textContent = `PASS A · 0${index + 1}`;
      }, at);
  });

  timeline.fromTo(
    loopFill,
    { scaleX: 0 },
    { scaleX: 1, duration: CYCLE, ease: 'none', immediateRender: false },
    0
  );
}

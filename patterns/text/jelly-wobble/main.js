/**
 * Jelly wobble hover. The headline is split into letters after the fonts are ready. When the
 * pointer enters, every letter squashes flat and bulges wide, the squash fanning out from the
 * centre of the line; an elastic settle then lets each letter rebound like jelly. While the
 * pointer stays, a soft idle pulse keeps the letters gently wobbling instead of freezing.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SQUASH = 0.55; // how flat the letters press at the bottom of the initial squash (scaleY)
const WIDEN = 1.28; // how wide the letters bulge while squashed (scaleX)
const REBOUND = 1.6; // seconds of elastic settle after the squash
const STAGGER = 0.03; // seconds between letters as the squash fans out from the centre
const IDLE_AMP = 0.05; // scaleY amplitude of the idle pulse that keeps the jelly moving
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('.jelly');
let chars = [];
let idle = [];
let queued = false; // a hover that arrived before the split waits for the letters

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars' });
  chars = split.chars;
  if (queued) {
    queued = false;
    wobble();
  }
});

function stopIdle() {
  idle.forEach((tween) => tween.kill());
  idle = [];
}

// A repeating, slightly squashed breathing loop per letter so a held hover never freezes.
function startIdle() {
  idle = chars.map((char, index) =>
    gsap.to(char, {
      scaleY: 1 + IDLE_AMP,
      scaleX: 1 - IDLE_AMP * 0.6,
      duration: 0.85,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: index * 0.09,
    }),
  );
}

function wobble() {
  if (!chars.length) return;
  stopIdle();
  const fan = { each: STAGGER, from: 'center' };
  gsap
    .timeline({ onComplete: startIdle })
    .to(chars, { scaleY: SQUASH, scaleX: WIDEN, duration: 0.16, ease: 'power2.out', stagger: fan })
    .to(chars, { scaleY: 1, scaleX: 1, duration: REBOUND, ease: 'elastic.out(1.05, 0.2)', stagger: fan });
}

headline.addEventListener('pointerenter', () => {
  if (!chars.length) {
    queued = true;
    return;
  }
  wobble();
});

headline.addEventListener('pointerleave', () => {
  queued = false;
  stopIdle();
  gsap.to(chars, { scaleY: 1, scaleX: 1, duration: 0.45, ease: 'power3.out', overwrite: true });
});

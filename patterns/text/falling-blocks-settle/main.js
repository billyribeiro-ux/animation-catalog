/**
 * Falling Blocks Settle.
 * Splits display words into characters and drops each glyph from above with staggered gravity
 * and a crisp bounce settle onto a ruled baseline.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DROP_HEIGHT = 270; // px above the baseline each character starts before falling
const DROP_DURATION = 1.08; // seconds for one character to fall and bounce-settle
const STAGGER = 0.22; // seconds between consecutive character releases
const TILT_RANGE = 16; // max initial tilt in degrees while falling
const HOLD_DURATION = 2.0; // seconds the locked headline holds before looping
const WARMUP_TIME = 0.75; // seconds into the sequence at initial load
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('[data-drop]')];
const replayBtn = document.querySelector('[data-replay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let master = null;

document.fonts.ready.then(() => {
  const chars = [];
  words.forEach((word) => {
    const split = SplitText.create(word, { type: 'chars', charsClass: 'char' });
    chars.push(...split.chars);
  });

  if (reduced) return;

  const tilts = chars.map((_, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    const amp = 0.45 + ((idx * 37) % 10) / 16;
    return dir * TILT_RANGE * amp;
  });

  function buildLoop() {
    if (master) master.kill();

    const dropEnd = (chars.length - 1) * STAGGER + DROP_DURATION;
    const exitStart = dropEnd + HOLD_DURATION;

    master = gsap.timeline({ repeat: -1 });

    chars.forEach((char, idx) => {
      const start = idx * STAGGER;
      const tilt = tilts[idx];

      master.fromTo(
        char,
        { y: -DROP_HEIGHT, rotation: tilt, opacity: 0, scaleY: 1.08 },
        {
          y: 0,
          rotation: 0,
          scaleY: 1,
          duration: DROP_DURATION,
          ease: 'bounce.out',
          immediateRender: false,
        },
        start
      );

      master.fromTo(
        char,
        { opacity: 0 },
        { opacity: 1, duration: 0.16, ease: 'power1.out', immediateRender: false },
        start
      );
    });

    // Clear off-screen downward after the hold so the next drop starts clean.
    master.to(
      chars,
      {
        y: 120,
        opacity: 0,
        duration: 0.45,
        stagger: 0.025,
        ease: 'power2.in',
      },
      exitStart
    );

    gsap.set(chars, { y: -DROP_HEIGHT, opacity: 0 });
    master.time(WARMUP_TIME);
  }

  buildLoop();

  replayBtn.addEventListener('click', () => {
    if (!master) return;
    gsap.set(chars, { y: -DROP_HEIGHT, opacity: 0 });
    master.restart();
  });
});

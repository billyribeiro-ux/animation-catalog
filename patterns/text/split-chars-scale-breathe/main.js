/**
 * Breathing character wave. The headline is split into characters and each one pulses in
 * scale on a sine wave whose phase is offset per character, so a swell travels through the
 * line. The pointer sets how deep the breath goes: resting the cursor on the headline eases
 * the amplitude and the tempo up, leaving it eases both back down.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const AMP_IDLE = 0.035; // scale amplitude while the pointer is elsewhere
const AMP_HOVER = 0.14; // scale amplitude while the headline is hovered
const SPEED_IDLE = 1.5; // breaths per second at rest
const SPEED_HOVER = 2.4; // breaths per second while hovered
const PHASE_STEP = 0.42; // radians of phase between neighbouring characters
const FOLLOW = 0.07; // how fast amplitude and tempo chase their target each frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-breathe]');
const lines = [...document.querySelectorAll('[data-wave]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let splits = [];
let chars = [];

function build() {
  splits = lines.map((line) => SplitText.create(line, { type: 'chars' }));
  chars = splits.flatMap((split) => split.chars);
  gsap.set(lines, { autoAlpha: 1 });
}

if (reduced) {
  gsap.set(lines, { autoAlpha: 1 });
} else {
  document.fonts.ready.then(build);

  let amp = AMP_IDLE;
  let speed = SPEED_IDLE;
  let targetAmp = AMP_IDLE;
  let targetSpeed = SPEED_IDLE;

  stage.addEventListener('pointerenter', () => {
    targetAmp = AMP_HOVER;
    targetSpeed = SPEED_HOVER;
  });
  stage.addEventListener('pointerleave', () => {
    targetAmp = AMP_IDLE;
    targetSpeed = SPEED_IDLE;
  });

  // The breath runs on wall-clock seconds, so it survives ticker clock quirks.
  gsap.ticker.add(() => {
    if (!chars.length) return;
    amp += (targetAmp - amp) * FOLLOW;
    speed += (targetSpeed - speed) * FOLLOW;
    const t = (performance.now() / 1000) * speed * Math.PI * 2;
    for (let index = 0; index < chars.length; index++) {
      const scale = 1 + amp * Math.sin(t - index * PHASE_STEP);
      chars[index].style.transform = `scale(${scale.toFixed(4)})`;
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!splits.length) return;
      chars = [];
      splits.forEach((split) => split.revert());
      build();
    }, 250);
  });
}

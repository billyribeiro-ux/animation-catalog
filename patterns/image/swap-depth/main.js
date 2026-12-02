/**
 * Swap depth: three stacked photographic plates trade foreground, middle, and background depth
 * slots as the user scrolls. Each plate arcs laterally during the crossover so layers pass
 * around each other cleanly with updated z-index, scale, tilt, and depth readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the depth swap lags behind scroll
const SWING_X = 165; // lateral swing (px) while a front plate slips behind the stack
const STACK_OFFSET_X = 52; // resting horizontal cascade step per depth layer (px)
const STACK_OFFSET_Y = -36; // resting vertical cascade step per depth layer (px)
const SCALE_STEP = 0.11; // scale reduction per depth step
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('[data-plate]')];
const depths = [...document.querySelectorAll('[data-depth]')];
const items = [...document.querySelectorAll('[data-item]')];
const TOTAL = plates.length;

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Evaluate every plate's transform at continuous stack progress `p` in [0, 2].
// p = 0 -> plate 0 front; p = 1 -> plate 1 front; p = 2 -> plate 2 front.
function applyDepth(progress) {
  const step = Math.floor(progress);
  const local = progress - step;
  const frontIndex = Math.round(progress) % TOTAL;

  plates.forEach((plate, i) => {
    // Current logical slot: 0 = front, 1 = middle, 2 = back
    const slotNow = ((i - step) % TOTAL + TOTAL) % TOTAL;
    const ease = smoothstep(local);

    let x = 0;
    let y = 0;
    let scale = 1;
    let rotY = 0;
    let rotZ = 0;
    let zIndex = 10;
    let opacity = 1;
    let depthVal = 0;

    if (slotNow === 0) {
      // Front plate peels right, swings around, and tucks into the back slot (depth 2).
      const arc = Math.sin(ease * Math.PI);
      const startX = -STACK_OFFSET_X * 0.6;
      const endX = STACK_OFFSET_X * 1.4;
      x = startX + (endX - startX) * ease + arc * SWING_X;
      y = STACK_OFFSET_Y * 0 + (STACK_OFFSET_Y * 2) * ease + arc * 18;
      scale = 1 - SCALE_STEP * 2 * ease;
      rotY = -arc * 16;
      rotZ = arc * 6 - ease * 3;
      zIndex = ease < 0.48 ? 30 : 10;
      opacity = 1 - 0.16 * ease;
      depthVal = -2 * ease;
    } else if (slotNow === 1) {
      // Middle plate steps forward into the front slot (depth 1 -> 0).
      const arc = Math.sin(ease * Math.PI);
      const startX = STACK_OFFSET_X * 0.4;
      const endX = -STACK_OFFSET_X * 0.6;
      x = startX + (endX - startX) * ease - arc * (SWING_X * 0.42);
      y = STACK_OFFSET_Y * (1 - ease);
      scale = 1 - SCALE_STEP * (1 - ease);
      rotY = arc * 9;
      rotZ = -2 * (1 - ease) - arc * 2;
      zIndex = ease < 0.48 ? 20 : 30;
      opacity = 0.92 + 0.08 * ease;
      depthVal = -(1 - ease);
    } else {
      // Back plate glides forward into the middle slot (depth 2 -> 1).
      const startX = STACK_OFFSET_X * 1.4;
      const endX = STACK_OFFSET_X * 0.4;
      x = startX + (endX - startX) * ease;
      y = STACK_OFFSET_Y * (2 - ease);
      scale = 1 - SCALE_STEP * (2 - ease);
      rotY = 0;
      rotZ = -3 + ease;
      zIndex = ease < 0.48 ? 10 : 20;
      opacity = 0.84 + 0.08 * ease;
      depthVal = -(2 - ease);
    }

    gsap.set(plate, {
      x,
      y,
      scale,
      rotationY: rotY,
      rotationZ: rotZ,
      zIndex,
      opacity,
    });
    depths[i].textContent = `Z ${depthVal.toFixed(1)}`;
  });

  items.forEach((el, i) => {
    el.classList.toggle('is-front', i === frontIndex);
    const rank = ((i - frontIndex) % TOTAL + TOTAL) % TOTAL;
    const rankName = rank === 0 ? 'Front' : rank === 1 ? 'Mid' : 'Back';
    el.firstElementChild.textContent = `0${i + 1} · ${rankName}`;
  });
}

applyDepth(0);

const state = { progress: 0 };

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: TOTAL - 1,
  onUpdate() {
    applyDepth(state.progress);
  },
}, 0);

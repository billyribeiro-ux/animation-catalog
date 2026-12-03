/**
 * Crosshair callout brackets: four L-shaped viewfinder corners measure key words inside a
 * paragraph and snap sequentially from one target word to the next.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_DURATION = 0.42; // seconds for brackets to travel to the next word
const HOLD_DURATION = 0.68; // seconds brackets stay locked on each word
const PAD_X = 10; // horizontal padding around the target word in px
const PAD_Y = 6; // vertical padding around the target word in px
const EASE = 'back.out(1.35)'; // snappy mechanical arrival
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const words = [...document.querySelectorAll('[data-word]')];
const finder = document.querySelector('[data-finder]');
const tag = document.querySelector('[data-tag]');
const readout = document.querySelector('[data-readout]');

let index = 0;
let timer = null;

function measure(el) {
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: r.left - s.left - PAD_X,
    y: r.top - s.top - PAD_Y,
    width: r.width + PAD_X * 2,
    height: r.height + PAD_Y * 2,
  };
}

function focusWord(nextIndex, immediate = false) {
  index = nextIndex % words.length;
  const target = words[index];
  const box = measure(target);

  words.forEach((w, i) => w.classList.toggle('is-active', i === index));
  tag.textContent = target.dataset.label;
  readout.textContent = `0${index + 1} / 0${words.length}`;

  if (immediate) {
    gsap.set(finder, box);
  } else {
    gsap.to(finder, {
      ...box,
      duration: SNAP_DURATION,
      ease: EASE,
      overwrite: true,
    });
  }
}

function step() {
  focusWord(index + 1, false);
  timer = gsap.delayedCall(SNAP_DURATION + HOLD_DURATION, step);
}

document.fonts.ready.then(() => {
  focusWord(0, true);
  timer = gsap.delayedCall(HOLD_DURATION, step);
});

window.addEventListener('resize', () => {
  focusWord(index, true);
});

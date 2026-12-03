/**
 * Elastic character drop. Each character of the poster starts above the page, slightly
 * rotated, and falls into its baseline on an elastic ease — overshooting the baseline and
 * oscillating to rest — one after another from left to right. A slowly turning asterisk and a
 * live clock keep the poster moving after the letters have landed.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds of fall, overshoot and settle per character
const STAGGER_EACH = 0.07; // seconds between two characters starting to fall
const DROP_FROM = -170; // percent of the character's height it starts above
const MAX_SPIN = 14; // degrees of random rotation it falls with
const ELASTIC = 'elastic.out(1, 0.42)'; // how hard the letters overshoot the baseline
// ---------------------------------------------------------------------------------------------

const groups = [...document.querySelectorAll('[data-drop]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tick = () => {
  document.querySelector('[data-clock]').textContent = new Date().toTimeString().slice(0, 8);
};
tick();
setInterval(tick, 1000);

let splits = [];
let drop = null;

function build() {
  splits = groups.map((group) => SplitText.create(group, { type: 'chars' }));
  const chars = splits.flatMap((split) => split.chars);
  gsap.set(groups, { autoAlpha: 1 });
  gsap.set(chars, {
    autoAlpha: 0,
    yPercent: DROP_FROM,
    rotation: () => (Math.random() * 2 - 1) * MAX_SPIN,
  });
  drop = gsap.timeline({ delay: 0.35 });
  drop
    .to(chars, {
      yPercent: 0,
      rotation: 0,
      duration: DURATION,
      ease: ELASTIC,
      stagger: STAGGER_EACH,
    }, 0)
    // A quick separate fade: opacity must not ride the elastic overshoot.
    .to(chars, {
      autoAlpha: 1,
      duration: 0.3,
      ease: 'power1.in',
      stagger: STAGGER_EACH,
    }, 0);
}

if (reduced) {
  gsap.set(groups, { autoAlpha: 1 });
} else {
  gsap.to('.asterisk', { rotation: 360, duration: 16, repeat: -1, ease: 'none' });
  document.fonts.ready.then(build);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!splits.length) return;
    if (drop) drop.kill();
    splits.forEach((split) => split.revert());
    build();
  }, 250);
});

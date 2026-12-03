/**
 * Random-order 3D character flip. The headline is split into characters after the fonts are
 * ready; each character starts turned roughly a quarter turn around a randomly chosen x or y
 * axis and invisible, then all of them swing into the plane of the page in random order, each
 * carrying its own perspective while the headline block contributes a shared vanishing point.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const CHAR_DURATION = 1.25; // seconds for one character to swing into place
const STAGGER_EACH = 0.1; // seconds between two random character starts
const MAX_TILT = 130; // largest starting angle in degrees around the chosen axis
const PERSPECTIVE = 900; // px of perspective carried by each character
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-flip]')];
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const letterCount = () =>
  lines.reduce((total, line) => total + line.textContent.replace(/\s+/g, '').length, 0);

let splits = [];
let entrance = null;

const tilt = () => (Math.random() < 0.5 ? -1 : 1) * (MAX_TILT * 0.65 + Math.random() * MAX_TILT * 0.35);

function build() {
  splits = lines.map((line) => SplitText.create(line, { type: 'chars' }));
  const chars = splits.flatMap((split) => split.chars);
  gsap.set(lines, { autoAlpha: 1 });
  chars.forEach((char) => {
    const aroundX = Math.random() < 0.5;
    gsap.set(char, {
      autoAlpha: 0,
      transformPerspective: PERSPECTIVE,
      rotationX: aroundX ? tilt() : 0,
      rotationY: aroundX ? 0 : tilt(),
    });
  });
  entrance = gsap.to(chars, {
    autoAlpha: 1,
    rotationX: 0,
    rotationY: 0,
    duration: CHAR_DURATION,
    ease: 'power3.out',
    stagger: { each: STAGGER_EACH, from: 'random' },
    delay: 0.15,
  });
  if (count) count.textContent = `${chars.length} glyphs`;
}

if (reduced) {
  gsap.set(lines, { autoAlpha: 1 });
  if (count) count.textContent = `${letterCount()} glyphs`;
} else {
  document.fonts.ready.then(build);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!splits.length) return;
    if (entrance) entrance.kill();
    splits.forEach((split) => split.revert());
    build();
  }, 200);
});

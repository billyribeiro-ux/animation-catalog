/**
 * Expanding pill word swap: a glowing pill container smoothly resizes its width to
 * hug each incoming word in a rotating feature phrase.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['instant', 'unforgettable', 'tactile', 'effortless'];
const SWAP_DURATION = 0.58; // seconds for the pill resize and word swap
const HOLD_DURATION = 0.55; // seconds each word rests before the next swap
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('[data-pill]');
const measure = document.querySelector('[data-measure]');

const nodes = WORDS.map((word) => {
  const span = document.createElement('span');
  span.className = 'pill-word';
  span.textContent = word;
  pill.appendChild(span);
  return span;
});

function measureWidth(word) {
  measure.textContent = word;
  return Math.ceil(measure.getBoundingClientRect().width);
}

let active = 0;

function init() {
  nodes.forEach((node, i) => {
    gsap.set(node, { yPercent: i === 0 ? 0 : 120, opacity: i === 0 ? 1 : 0 });
  });
  gsap.set(pill, { width: measureWidth(WORDS[0]) });
}

function nextWord() {
  const prev = active;
  active = (active + 1) % WORDS.length;
  const targetWidth = measureWidth(WORDS[active]);

  gsap.set(nodes[active], { yPercent: 120, opacity: 0 });

  const tl = gsap.timeline({
    onComplete: () => gsap.delayedCall(HOLD_DURATION, nextWord),
  });

  tl.to(pill, { width: targetWidth, duration: SWAP_DURATION, ease: EASE }, 0);
  tl.to(nodes[prev], { yPercent: -120, opacity: 0, duration: SWAP_DURATION * 0.85, ease: 'power2.in' }, 0);
  tl.to(nodes[active], { yPercent: 0, opacity: 1, duration: SWAP_DURATION * 0.9, ease: 'power3.out' }, SWAP_DURATION * 0.12);
}

document.fonts.ready.then(() => {
  init();
  gsap.delayedCall(0.35, nextWord);
});

window.addEventListener('resize', () => {
  gsap.set(pill, { width: measureWidth(WORDS[active]) });
});

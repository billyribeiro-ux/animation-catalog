/**
 * Strike-and-replace edit. Clicking the marked word draws a red editor's pen line through it,
 * dims the original, and raises its replacement up out of a masked slot in the same breath.
 * Clicking again reverses the whole edit, draft-style.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE = 0.55; // seconds for the pen line to draw
const SWAP_AT = 0.6; // timeline position where the replacement begins to rise
const SWAP = 0.95; // seconds for the swap itself
// ---------------------------------------------------------------------------------------------

const swap = document.querySelector('[data-swap]');
const pen = swap.querySelector('.pen');
const oldWord = swap.querySelector('.old');
const newWord = swap.querySelector('.new');

gsap.set(newWord, { autoAlpha: 0, yPercent: 115 });

const timeline = gsap.timeline({ paused: true });
timeline
  .to(pen, { scaleX: 1, duration: STRIKE, ease: 'power3.inOut' }, 0)
  .to(oldWord, { color: '#a89f8f', duration: 0.4, ease: 'power1.inOut' }, 0.3)
  .to(oldWord, { yPercent: -120, autoAlpha: 0.2, duration: SWAP, ease: 'power3.inOut' }, SWAP_AT)
  .to(newWord, { autoAlpha: 1, yPercent: 0, duration: SWAP, ease: 'power3.out' }, SWAP_AT);

let accepted = false;
const toggle = () => {
  accepted = !accepted;
  if (accepted) timeline.play();
  else timeline.reverse();
};

swap.addEventListener('click', toggle);
swap.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggle();
  }
});

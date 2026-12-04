/**
 * Five-star rating row with a hover wave. Moving across the stars lights them left to right
 * in a crisp staggered wave — each star pops past its resting scale with a back ease while
 * its fill turns amber — and the lit stars keep a slow phase-shifted breath while the pointer
 * stays on the row. Leaving the row returns to the committed rating; clicking commits one.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GOLD = '#E8A13A'; // fill of lit stars
const IDLE = '#DBD3C0'; // fill of unlit stars
const LIT = 1.16; // resting scale of a lit star
const STAGGER = 0.09; // seconds between stars in the wave
// ---------------------------------------------------------------------------------------------

const WORDS = ['Too rough', 'Could be cosier', 'Good', 'Very good', 'Perfect'];

const row = document.querySelector('[data-stars]');
const buttons = gsap.utils.toArray('.star');
const stars = buttons.map((button) => ({
  svg: button.querySelector('svg'),
  path: button.querySelector('path'),
}));
const verdictEl = document.querySelector('[data-verdict]');
const countEl = document.querySelector('[data-count]');

let committed = 0;
let shown = -1;
let wave = null;

function setVerdict(rating) {
  if (rating === shown) return;
  shown = rating;
  verdictEl.textContent = rating ? WORDS[rating - 1] : 'Tap to rate';
  countEl.textContent = rating ? rating + ' / 5' : '– / 5';
  gsap.fromTo(verdictEl, { yPercent: 90, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out' });
}

function apply(rating) {
  if (wave) wave.kill();
  wave = gsap.timeline();
  stars.forEach((star, i) => {
    const on = i < rating;
    gsap.to(star.path, {
      fill: on ? GOLD : IDLE,
      duration: 0.35,
      ease: 'power2.out',
      delay: on ? i * STAGGER : 0.06,
      overwrite: 'auto',
    });
    wave.to(
      star.svg,
      {
        scale: on ? LIT : 1,
        duration: on ? 0.55 : 0.4,
        ease: on ? 'back.out(2.6)' : 'power2.out',
      },
      on ? i * STAGGER : 0
    );
  });
  if (rating > 0) {
    const lit = stars.slice(0, rating).map((star) => star.svg);
    wave.to(
      lit,
      { scale: LIT + 0.05, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.14 },
      '>-0.05'
    );
  }
}

buttons.forEach((button, i) => {
  button.addEventListener('pointerenter', () => {
    apply(i + 1);
    setVerdict(i + 1);
  });
  button.addEventListener('click', () => {
    committed = i + 1;
  });
});
row.addEventListener('pointerleave', () => {
  apply(committed);
  setVerdict(committed);
});

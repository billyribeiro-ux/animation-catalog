/**
 * Scale punch: each word snaps up from a quarter of its size, overshoots, and settles at
 * full size — one word after another across the poster, while the lamp row below keeps
 * the beat. After a hold the poster clears and the sequence runs again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUNCH_STAGGER = 0.44; // seconds between word punches
const PUNCH_IN = 0.28; // seconds of the snap up
const SETTLE = 0.52; // seconds of the settle back
const OVERSHOOT = 1.2; // peak scale of the punch
const FROM_SCALE = 0.28; // scale a word starts from
const HOLD = 1.55; // seconds the full poster holds before clearing
const CLEAR = 0.34; // seconds the clear takes
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('.word')];
const lamps = [...document.querySelectorAll('.meter i')];
const label = document.querySelector('[data-beat]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

gsap.set(words, { autoAlpha: 0, scale: FROM_SCALE });

if (!reduced) {
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.4 });
  words.forEach((word, i) => {
    const at = i * PUNCH_STAGGER;
    tl.fromTo(
      word,
      { autoAlpha: 0, scale: FROM_SCALE },
      { autoAlpha: 1, scale: OVERSHOOT, duration: PUNCH_IN, ease: 'power3.out' },
      at
    ).to(word, { scale: 1, duration: SETTLE, ease: 'power2.out' }, at + PUNCH_IN);
    tl.fromTo(
      lamps[i],
      { backgroundColor: '#26262b' },
      { backgroundColor: '#ff4d1c', duration: 0.16 },
      at + PUNCH_IN * 0.6
    );
    tl.call(
      () => {
        label.textContent = `beat 0${i + 1} / 05`;
      },
      null,
      at
    );
  });

  const clearAt = (words.length - 1) * PUNCH_STAGGER + PUNCH_IN + SETTLE + HOLD;
  tl.to(words, { autoAlpha: 0, scale: 0.9, duration: CLEAR, ease: 'power2.in', stagger: 0.04 }, clearAt);
  tl.to(lamps, { backgroundColor: '#26262b', duration: 0.2 }, clearAt + CLEAR);
}

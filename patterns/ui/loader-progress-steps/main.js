/**
 * Stepped loader. A stack of loading messages sits behind a one-line window; every step, the stack
 * slides up so the next message replaces the last. Beneath it a segmented bar fills one segment per
 * step. The last message holds, the status fades, and the run starts over.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.7; // seconds each loading message stays on screen
const MOVE = 0.5; // seconds a message takes to slide up and give way to the next
const MOVE_EASE = 'power3.inOut'; // slide curve of the message stack
const HOLD = 1.3; // seconds the last message stays before the loader starts over
const RESET = 0.35; // seconds the status takes to fade out, and back in, between runs
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = document.querySelector('[data-scene]');
const track = document.querySelector('[data-track]');
const segments = gsap.utils.toArray('[data-segments] i b');
const messages = gsap.utils.toArray('[data-track] p');
const live = document.querySelector('[data-live]');
const LINE = 100 / messages.length; // percent of the stack that is one message

const say = (index) => {
  live.textContent = messages[index].textContent;
};

const loop = gsap.timeline({ repeat: -1, onRepeat: () => say(0) });
messages.forEach((_, index) => {
  // Segment `index` fills across its own step; the stack moves on when the next step begins.
  loop.fromTo(segments[index], { scaleX: 0 }, { scaleX: 1, duration: STEP, ease: 'none' }, index * STEP);
  if (index === 0) return;
  loop
    .to(track, { yPercent: -LINE * index, duration: reduced ? 0 : MOVE, ease: MOVE_EASE }, index * STEP)
    .call(() => say(index), null, index * STEP);
});

const end = messages.length * STEP + HOLD;
loop
  .to(scene, { autoAlpha: 0, duration: RESET, ease: 'power1.in' }, end)
  .set(track, { yPercent: 0 })
  .set(segments, { scaleX: 0 })
  .to(scene, { autoAlpha: 1, duration: RESET });

say(0);

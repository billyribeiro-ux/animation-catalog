/**
 * Equalizing bars loader. Every bar is its own repeating tween: it grows and shrinks from its
 * centre, and on each full cycle it picks a new height and a new tempo, so the group never falls
 * into a pattern. The tiny set in the list row runs the same tweens at icon size.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOW = 0.18; // shortest a bar gets, as a share of its full height
const HIGH = 1; // tallest a bar gets
const SLOWEST = 0.3; // seconds for a bar to go from one height to the other, at its slowest
const FASTEST = 0.62; // the same, at its quickest
const EASE = 'sine.inOut'; // each bar eases in and out of its heights
const OFFSET = 0.04; // seconds between the starts of neighbouring bars
const CALM = 0.35; // timeScale used when the reader prefers less motion
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-eq]').forEach((group) => {
  group.querySelectorAll('i').forEach((bar, index) => {
    const tween = gsap.fromTo(
      bar,
      { scaleY: `random(${LOW}, ${HIGH})` },
      {
        scaleY: `random(${LOW}, ${HIGH})`,
        duration: `random(${SLOWEST}, ${FASTEST})`,
        delay: index * OFFSET,
        ease: EASE,
        yoyo: true,
        repeat: -1,
        repeatRefresh: true, // re-roll the height and tempo on every full cycle
      },
    );
    if (reduced) tween.timeScale(CALM);
  });
});

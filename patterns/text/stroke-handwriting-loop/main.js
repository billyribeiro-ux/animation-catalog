/**
 * Handwriting loop. The SVG <text> carries the word; script dashes its stroke with a single
 * dash as long as the whole string, so sweeping stroke-dashoffset from the full length to
 * zero traces the outline like a nib, a soft fill settles in behind it, and continuing the
 * sweep past zero unwrites the word from its first stroke before the loop restarts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1.8; // seconds to trace the whole word
const INK = 0.9; // seconds for the fill to settle after the trace
const HOLD = 1.3; // seconds the signed word rests
const ERASE = 1.4; // seconds to unwrite from the first stroke
const GAP = 0.6; // seconds of rest before the next pass
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-script]');

document.fonts.ready.then(() => {
  const len = word.getComputedTextLength();
  word.setAttribute('stroke-dasharray', `${len} ${len}`);

  // Explicit absolute times instead of spacer tweens; total duration = DRAW + INK + HOLD + ERASE.
  gsap
    .timeline({ repeat: -1, defaults: { ease: 'none' }, delay: 0.15 })
    .fromTo(
      word,
      { attr: { 'stroke-dashoffset': len }, fillOpacity: 0 },
      { attr: { 'stroke-dashoffset': 0 }, duration: DRAW, ease: 'power1.inOut' },
      0
    )
    .to(word, { fillOpacity: 1, duration: INK, ease: 'power2.out' }, DRAW)
    .to(word, { fillOpacity: 0, duration: 0.5, ease: 'power2.in' }, DRAW + INK + HOLD)
    .fromTo(
      word,
      { attr: { 'stroke-dashoffset': 0 } },
      { attr: { 'stroke-dashoffset': -len }, duration: ERASE, immediateRender: false },
      DRAW + INK + HOLD
    );
});

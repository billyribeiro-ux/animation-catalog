/**
 * Curtain block pass. Hovering the specimen sends a colored accent block across
 * each line: the block sweeps in from the left to cover the line, flips the
 * fill from a hollow outline stroke to solid ink while it is hidden underneath,
 * then slides off to the right to expose the line. When the pointer leaves, the
 * ink fades quietly back to the outline and the blocks retract.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IN_DURATION = 0.45; // seconds for a block to sweep in and cover its line
const OUT_DURATION = 0.6; // seconds for a block to slide off and expose the line
const STAGGER = 0.22; // seconds between successive lines
const EASE_IN = 'power2.in';
const EASE_OUT = 'power3.out';
const SOLID = '#f2efe7'; // inked fill
const HOLLOW_FILL = 'rgba(242, 239, 231, 0)'; // resting fill
const HOLLOW_STROKE = 'rgba(242, 239, 231, 0.55)'; // resting outline stroke
// ---------------------------------------------------------------------------------------------

const specimen = document.querySelector('[data-specimen]');
const lines = gsap.utils.toArray('.line', specimen);
const texts = lines.map((line) => line.querySelector('.text'));
const curtains = lines.map((line) => line.querySelector('.curtain'));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// One timeline for the whole pass; replaying it re-runs the sweep over solid ink.
const pass = gsap.timeline({ paused: true });
lines.forEach((line, index) => {
  const text = texts[index];
  const curtain = curtains[index];
  const at = index * STAGGER;
  pass
    .fromTo(
      curtain,
      { scaleX: 0, transformOrigin: '0% 50%' },
      { scaleX: 1, duration: IN_DURATION, ease: EASE_IN },
      at
    )
    .set(
      text,
      { color: SOLID, webkitTextStrokeColor: 'rgba(242, 239, 231, 0)' },
      at + IN_DURATION * 0.75
    )
    .to(
      curtain,
      { scaleX: 0, transformOrigin: '100% 50%', duration: OUT_DURATION, ease: EASE_OUT },
      at + IN_DURATION
    );
});

if (reduced) {
  specimen.addEventListener('mouseenter', () =>
    gsap.set(texts, { color: SOLID, webkitTextStrokeColor: 'rgba(242, 239, 231, 0)' })
  );
  specimen.addEventListener('mouseleave', () =>
    gsap.set(texts, { color: HOLLOW_FILL, webkitTextStrokeColor: HOLLOW_STROKE })
  );
} else {
  specimen.addEventListener('mouseenter', () => pass.play(0));
  specimen.addEventListener('mouseleave', () => {
    pass.pause();
    gsap.to(texts, {
      color: HOLLOW_FILL,
      webkitTextStrokeColor: HOLLOW_STROKE,
      duration: 0.55,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    gsap.to(curtains, { scaleX: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
  });
}

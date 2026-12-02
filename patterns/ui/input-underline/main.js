/**
 * Underline fields. Each field is a serif line over a faint rule. Focusing one draws a saffron
 * rule across it from the left, tints its label and index, and lifts the placeholder away.
 * Leaving an empty field wipes the rule out toward the right and brings the placeholder back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 0.8; // seconds for the rule to draw across a focused field
const DRAW_EASE = 'power3.inOut';
const UNDRAW = 0.5; // seconds for the rule to leave a field that lost focus
const UNDRAW_EASE = 'power3.inOut';
const TINT = 0.3; // seconds for the label, index and placeholder
const ACCENT = '#f2b544';
const MUTED = 'rgba(242, 236, 220, 0.56)';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration = (value) => (reduced ? 0 : value);

gsap.utils.toArray('.line').forEach((line) => {
  const input = line.querySelector('input');
  const bar = line.querySelector('[data-bar]');
  const ph = line.querySelector('[data-ph]');
  const tint = line.querySelectorAll('[data-tint]');

  // The rule draws in from the left and leaves toward the right, so it keeps travelling one way.
  const wipe = (scaleX, time, ease, from) => {
    gsap.set(bar, { transformOrigin: from });
    gsap.to(bar, { scaleX, duration: duration(time), ease, overwrite: true });
  };
  const placeholder = (visible) =>
    gsap.to(ph, { opacity: visible ? 1 : 0, y: visible ? 0 : -10, duration: duration(TINT), ease: 'power2.out', overwrite: true });

  input.addEventListener('focus', () => {
    wipe(1, DRAW, DRAW_EASE, '0% 50%');
    gsap.to(tint, { color: ACCENT, duration: duration(TINT), overwrite: true });
    placeholder(false);
  });

  input.addEventListener('blur', () => {
    wipe(0, UNDRAW, UNDRAW_EASE, '100% 50%');
    gsap.to(tint, { color: MUTED, duration: duration(TINT), overwrite: true });
    if (!input.value) placeholder(true);
  });

  // Typing clears the placeholder; emptying the field brings it back while it is still focused.
  input.addEventListener('input', () => placeholder(!input.value));
});

document.querySelector('form').addEventListener('submit', (event) => event.preventDefault());

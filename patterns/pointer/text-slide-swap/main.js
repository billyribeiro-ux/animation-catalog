/**
 * Text slide swap. On hover (and keyboard focus) every character of a button's label slides up
 * out of a clip of its own while a duplicate slides in from below, each character a beat after
 * the one before, so the label ripples rather than rolls. The glyphs lean into their travel.
 * On leave the wave runs back. The original text becomes the button's accessible name.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = { duration: 0.6, ease: 'power3.out' }; // one character's travel
const SPREAD = 0.7; // seconds between the first character starting and the last
const TRAVEL = 140; // percent of its own height a glyph travels; well past 100, nothing peeks
const LEAN = -8; // degrees of skew the glyphs carry while moving
const RETURN = 1.4; // speed of the wave when it runs back on leave
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-swap]').forEach((label) => {
  const button = label.closest('a, button');
  const text = label.textContent;
  button.setAttribute('aria-label', text.trim());
  label.textContent = '';

  // Two lines share one grid cell: the original glyphs, and an inert duplicate below them.
  const lines = ['', '--in'].map((modifier) => {
    const line = document.createElement('span');
    line.className = `swap__line${modifier}`;
    line.setAttribute('aria-hidden', 'true');
    for (const char of text) {
      const clip = document.createElement('span');
      clip.className = 'swap__ch';
      const glyph = document.createElement('span');
      glyph.className = 'swap__glyph';
      glyph.textContent = char === ' ' ? '\u00a0' : char;
      clip.append(glyph);
      line.append(clip);
    }
    label.append(line);
    return [...line.querySelectorAll('.swap__glyph')];
  });
  const [out, into] = lines;

  const wave = gsap
    .timeline({ paused: true })
    .to(out, { yPercent: -TRAVEL, skewX: LEAN, stagger: SPREAD / Math.max(1, text.length - 1), ...SLIDE }, 0)
    .fromTo(into, { yPercent: TRAVEL, skewX: LEAN }, { yPercent: 0, skewX: 0, stagger: SPREAD / Math.max(1, text.length - 1), ...SLIDE }, 0);

  const play = () => wave.timeScale(reduced ? 40 : 1).play();
  const back = () => wave.timeScale(reduced ? 40 : RETURN).reverse();
  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && play());
  button.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && back());
  button.addEventListener('focus', () => button.matches(':focus-visible') && play());
  button.addEventListener('blur', back);
});

/**
 * Hover scramble decode link.
 *
 * Hovering a link runs GSAP's ScrambleTextPlugin across a technical glyph alphabet before
 * resolving left-to-right into a completely different destination label; leaving scrambles
 * briskly back to the resting title.
 */
import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DECODE_DURATION = 1.15; // seconds to scramble and resolve into the alternate label
const REVERT_DURATION = 0.6; // seconds to scramble back to the resting label on leave
const REVEAL_DELAY = 0.36; // seconds of pure scramble before characters begin locking in
const SCRAMBLE_SPEED = 0.45; // rate at which unrevealed glyphs cycle
const GLYPH_SET = '01#/$%&*+<>_[]'; // character pool cycled during the scramble phase
// ---------------------------------------------------------------------------------------------

const links = [...document.querySelectorAll('[data-link]')];

links.forEach((link) => {
  const label = link.querySelector('[data-label]');
  const pill = link.querySelector('[data-pill]');
  const bar = link.querySelector('[data-bar]');
  const defaultText = link.dataset.default || label.textContent;
  const altText = link.dataset.alt || defaultText;
  let activeTween = null;

  link.addEventListener('click', (event) => event.preventDefault());

  link.addEventListener('pointerenter', () => {
    if (activeTween) activeTween.kill();
    link.classList.add('is-active', 'is-decoding');
    link.classList.remove('is-decoded-done');
    pill.textContent = 'DECODING';

    activeTween = gsap.to(label, {
      duration: DECODE_DURATION,
      ease: 'none',
      scrambleText: {
        text: altText,
        chars: GLYPH_SET,
        revealDelay: REVEAL_DELAY,
        speed: SCRAMBLE_SPEED,
        newClass: 'is-decoded',
        oldClass: 'is-scramble',
      },
      onUpdate() {
        gsap.set(bar, { scaleX: this.progress() });
      },
      onComplete() {
        link.classList.remove('is-decoding');
        link.classList.add('is-decoded-done');
        pill.textContent = 'DECODED';
        gsap.set(bar, { scaleX: 1 });
      },
    });
  });

  link.addEventListener('pointerleave', () => {
    if (activeTween) activeTween.kill();
    link.classList.remove('is-active', 'is-decoding', 'is-decoded-done');
    pill.textContent = 'STANDBY';

    activeTween = gsap.to(label, {
      duration: REVERT_DURATION,
      ease: 'none',
      scrambleText: {
        text: defaultText,
        chars: GLYPH_SET,
        revealDelay: 0.08,
        speed: 0.6,
      },
      onUpdate() {
        gsap.set(bar, { scaleX: 1 - this.progress() });
      },
      onComplete() {
        gsap.set(bar, { scaleX: 0 });
      },
    });
  });
});

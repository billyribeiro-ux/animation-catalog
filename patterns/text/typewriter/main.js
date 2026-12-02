/**
 * Typewriter. A headline is typed one character at a time behind a caret, held, deleted
 * from its end, and the next line of the list is typed in its place. TextPlugin does both:
 * a normal tween types left to right, and the same tween with rtl: true into an empty
 * string removes characters from the end, like a backspace.
 */
import gsap from 'gsap';
import { TextPlugin } from 'gsap/TextPlugin';

gsap.registerPlugin(TextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  'Write the first draft in seconds.',
  'Rewrite it in your own voice.',
  'Cut every needless word.',
  'Finish what you keep postponing.',
];
const SPEED = 16; // characters per second while typing
const DELETE_SPEED = 40; // characters per second while deleting
const HOLD = 1.5; // seconds a finished line stays before it is deleted
const LOOP = true; // start again from the first line after the last one
// ---------------------------------------------------------------------------------------------

const line = document.querySelector('[data-typed]');
const count = document.querySelector('[data-count]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = (value) => String(value).padStart(2, '0');

// Without motion the first line simply stays on screen, fully written.
if (!reduced) {
  document.fonts.ready.then(() => {
    line.textContent = '';
    const timeline = gsap.timeline({ repeat: LOOP ? -1 : 0 });

    PHRASES.forEach((phrase, index) => {
      timeline
        .call(() => {
          document.body.dataset.typing = ''; // the caret stops blinking while it moves
          count.textContent = `${pad(index + 1)} / ${pad(PHRASES.length)}`;
        })
        .to(line, { duration: phrase.length / SPEED, ease: 'none', text: phrase })
        .call(() => delete document.body.dataset.typing)
        .to({}, { duration: HOLD });

      if (LOOP || index < PHRASES.length - 1) {
        timeline
          .call(() => {
            document.body.dataset.typing = '';
          })
          .to(line, { duration: phrase.length / DELETE_SPEED, ease: 'none', text: { value: '', rtl: true } });
      }
    });
  });
}

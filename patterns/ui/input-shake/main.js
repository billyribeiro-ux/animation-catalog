/**
 * Input shake. Submitting an invalid address jolts the field sideways with a decaying swing
 * and washes it red. The wash fades, but the border, label and message hold the error until
 * the value is corrected.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHAKE = [0, -9, 8, -6, 4, -2, 0]; // horizontal offsets in px, decaying to rest
const SHAKE_TIME = 0.5; // seconds the swing lasts
const STEP_EASE = 'sine.inOut'; // curve of each leg of the swing
const FLASH = '#fdecea'; // the wash of red the field starts at
const FLASH_TIME = 0.9; // seconds the wash takes to fade back to white
const FADE_EASE = 'power2.out';
const NOTE_TIME = 0.35; // seconds the message takes to drop into place
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/; // what counts as a complete address
// ---------------------------------------------------------------------------------------------

const form = document.querySelector('[data-form]');
const field = form.querySelector('[data-field]');
const control = form.querySelector('[data-control]');
const input = form.querySelector('input');
const note = form.querySelector('[data-note]');
const button = form.querySelector('[type="submit"]');
const HINT = note.textContent;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = (time) => (calm ? 0 : time);

function setNote(text, state) {
  field.classList.toggle('is-invalid', state === 'invalid');
  field.classList.toggle('is-ok', state === 'ok');
  note.textContent = text;
  gsap.fromTo(note, { y: -6, opacity: 0 }, { y: 0, opacity: 1, duration: motion(NOTE_TIME), ease: FADE_EASE });
}

function reject() {
  setNote('Enter a full email address, like name@company.com.', 'invalid');
  input.setAttribute('aria-invalid', 'true');
  input.focus({ preventScroll: true });
  // The swing is a list of keyframes: each leg eases in and out, and the offsets shrink.
  if (!calm) {
    gsap.fromTo(
      control,
      { x: 0 },
      { keyframes: { x: SHAKE }, duration: SHAKE_TIME, ease: 'none', easeEach: STEP_EASE },
    );
  }
  gsap.fromTo(input, { backgroundColor: FLASH }, { backgroundColor: '#ffffff', duration: motion(FLASH_TIME), ease: FADE_EASE });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = input.value.trim();
  if (!EMAIL.test(value)) return reject();
  input.removeAttribute('aria-invalid');
  setNote(`Invite sent to ${value}.`, 'ok');
  input.value = '';
  button.textContent = 'Sent';
  gsap.delayedCall(1.6, () => {
    button.textContent = 'Send invite';
  });
});

input.addEventListener('input', () => {
  if (!field.classList.contains('is-invalid')) return;
  field.classList.remove('is-invalid');
  input.removeAttribute('aria-invalid');
  note.textContent = HINT;
});

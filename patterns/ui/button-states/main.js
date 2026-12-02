/**
 * A button that shows its work. Pressed, its label lifts away and the pill collapses into a
 * circle with a spinner. When the request settles, the circle springs back out into a pill in
 * the colour of the result while the icon draws itself; a failure also shakes its head. After a
 * hold the idle label returns. Both buttons here answer the same press, so the success and the
 * failure variant play side by side.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOADING = 0.7; // seconds the buttons stay busy before the result
const MORPH = 0.35; // seconds for the pill to collapse into a circle or expand back
const CIRCLE = 52; // px diameter of the loading circle, which is the button's own height
const HOLD = 1.7; // seconds the result stays before the idle label returns
const TURN = 0.8; // seconds per spinner turn
const SHAKE = [0, -7, 7, -6, 6, -3, 3, 0]; // x offsets of the error shake, narrowing to rest
const SPRING = 'back.out(1.6)'; // overshoot as the result pill expands
// ---------------------------------------------------------------------------------------------

const DRAW = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const RESULT = {
  success: {
    label: 'Paid',
    color: '#1d8a5a',
    note: 'Payment received. A receipt is on its way.',
    icon: `<svg viewBox="0 0 24 24" width="18" height="18" ${DRAW}><polyline data-draw points="4.5 12.5 10 18 19.5 7" /></svg>`,
  },
  error: {
    label: 'Email failed',
    color: '#d64534',
    note: 'The receipt email could not be sent. Try again.',
    icon: `<svg viewBox="0 0 24 24" width="18" height="18" ${DRAW}><path data-draw d="M6.5 6.5l11 11" /><path data-draw d="M17.5 6.5l-11 11" /></svg>`,
  },
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = (seconds) => (reduced ? 0 : seconds);

function run(button) {
  if (button.dataset.busy) return;
  button.dataset.busy = '';
  button.setAttribute('aria-busy', 'true');

  const result = RESULT[button.dataset.outcome];
  const face = button.querySelector('[data-face]');
  const spinner = button.querySelector('[data-spinner]');
  const note = button.closest('.pay').querySelector(`[data-note]:nth-child(${[...button.parentNode.children].indexOf(button) + 1})`);
  const idleLabel = button.dataset.idle;
  const idleColor = getComputedStyle(button).backgroundColor;
  const back = LOADING + HOLD; // when the result gives way to the idle label

  const timeline = gsap.timeline({
    onComplete: () => {
      delete button.dataset.busy;
      button.removeAttribute('aria-busy');
      button.classList.remove('is-result');
      gsap.set(button, { clearProps: 'width,backgroundColor,x' });
      gsap.set(face, { clearProps: 'all' });
      face.textContent = idleLabel;
      note.textContent = note.dataset.idleNote;
    },
  });

  // Busy: label out, pill collapses to a circle, spinner in.
  timeline
    .to(face, { autoAlpha: 0, y: -8, duration: time(0.2), ease: 'power2.in' }, 0)
    .to(button, { width: CIRCLE, duration: time(MORPH), ease: 'power3.inOut' }, time(0.05))
    .fromTo(spinner, { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 1, scale: 1, duration: time(0.2), ease: 'power2.out' }, time(0.2));
  let turn = null;
  timeline.add(() => {
    if (!reduced) turn = gsap.fromTo(spinner, { rotation: 0 }, { rotation: 360, duration: TURN, ease: 'none', repeat: -1 });
  });

  // Result: spinner out, circle springs back into a pill in the result colour, icon draws.
  timeline.add(() => {
    turn?.kill();
    button.classList.add('is-result');
    face.innerHTML = `${result.icon}<span>${result.label}</span>`;
    note.textContent = result.note;
  }, LOADING);
  timeline
    .to(spinner, { autoAlpha: 0, scale: 0.5, duration: time(0.15), ease: 'power2.in' }, LOADING)
    .to(button, { width: 'auto', backgroundColor: result.color, duration: time(MORPH + 0.05), ease: SPRING }, LOADING + time(0.05))
    .fromTo(face, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: time(0.3), ease: 'power2.out' }, LOADING + time(0.12));

  face.querySelectorAll('[data-draw]').forEach((stroke, index) => {
    const length = stroke.getTotalLength();
    stroke.style.strokeDasharray = length;
    timeline.fromTo(
      stroke,
      { strokeDashoffset: length },
      { strokeDashoffset: 0, duration: time(0.25), ease: 'power2.out' },
      LOADING + time(0.2 + index * 0.08),
    );
  });
  if (result === RESULT.error) {
    timeline.to(button, { keyframes: { x: SHAKE }, duration: time(0.32), ease: 'power1.inOut' }, LOADING + time(0.12));
  }

  // Rest: the idle label comes back and the button takes its own colour again.
  timeline.add(() => {
    face.textContent = idleLabel;
    button.classList.remove('is-result');
  }, back);
  timeline
    .to(face, { autoAlpha: 0, y: -8, duration: time(0.18), ease: 'power2.in' }, back - time(0.18))
    .to(button, { width: 'auto', backgroundColor: idleColor, duration: time(MORPH), ease: 'power3.inOut' }, back)
    .fromTo(face, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: time(0.25), ease: 'power2.out' }, back + time(0.1));
}

document.querySelectorAll('[data-state-button]').forEach((button) => {
  button.addEventListener('click', () => run(button));
});

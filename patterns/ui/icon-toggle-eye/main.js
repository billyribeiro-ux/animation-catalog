/**
 * Eye open/close toggle: clicking the visibility button retracts the diagonal slash,
 * opens the eye aperture with an organic overshoot, reveals the iris/pupil, and
 * progressively unmasks the signing secret.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for the open/close transition
const SECRET_VALUE = 'sk_live_84k2_m9x7_9f4a';
const MASKED_VALUE = '•••• •••• •••• 9f4a';
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-eye-btn]');
const badge = document.querySelector('[data-badge]');
const secret = document.querySelector('[data-secret]');
const eyeShape = document.querySelector('[data-eye-shape]');
const iris = document.querySelector('[data-iris]');
const pupil = document.querySelector('[data-pupil]');
const slash = document.querySelector('[data-slash]');

const slashLen = Math.hypot(30, 30);
slash.setAttribute('stroke-dasharray', String(slashLen));
slash.setAttribute('stroke-dashoffset', '0');

// Initial closed state
gsap.set(eyeShape, { transformOrigin: '24px 24px', scaleY: 0.22, opacity: 0.65 });
gsap.set([iris, pupil], { transformOrigin: '24px 24px', scale: 0.2, opacity: 0 });

let isOpen = false;
let activeTl = null;

function setSecretProgress(t) {
  const revealed = Math.round(t * SECRET_VALUE.length);
  if (revealed <= 0) {
    secret.textContent = MASKED_VALUE;
  } else if (revealed >= SECRET_VALUE.length) {
    secret.textContent = SECRET_VALUE;
  } else {
    secret.textContent = SECRET_VALUE.slice(0, revealed) + '•'.repeat(SECRET_VALUE.length - revealed);
  }
}

function toggleEye() {
  if (activeTl) activeTl.kill();
  isOpen = !isOpen;
  btn.dataset.open = String(isOpen);
  badge.dataset.open = String(isOpen);
  badge.textContent = isOpen ? 'Visible' : 'Masked';

  const state = { slash: isOpen ? 0 : slashLen, reveal: isOpen ? 0 : 1 };

  activeTl = gsap.timeline();

  if (isOpen) {
    activeTl
      .to(
        state,
        {
          slash: slashLen,
          duration: DURATION * 0.45,
          ease: 'power2.inOut',
          onUpdate() {
            slash.setAttribute('stroke-dashoffset', String(state.slash));
          },
        },
        0,
      )
      .to(eyeShape, { scaleY: 1, opacity: 1, duration: DURATION * 0.65, ease: 'back.out(1.7)' }, DURATION * 0.18)
      .to([iris, pupil], { scale: 1, opacity: 1, duration: DURATION * 0.55, ease: 'back.out(2)' }, DURATION * 0.35)
      .to(
        state,
        {
          reveal: 1,
          duration: DURATION * 0.85,
          ease: 'none',
          onUpdate() {
            setSecretProgress(state.reveal);
          },
        },
        DURATION * 0.12,
      );
  } else {
    activeTl
      .to([iris, pupil], { scale: 0.2, opacity: 0, duration: DURATION * 0.4, ease: 'power2.in' }, 0)
      .to(eyeShape, { scaleY: 0.22, opacity: 0.65, duration: DURATION * 0.55, ease: 'power2.inOut' }, DURATION * 0.15)
      .to(
        state,
        {
          slash: 0,
          duration: DURATION * 0.45,
          ease: 'power2.out',
          onUpdate() {
            slash.setAttribute('stroke-dashoffset', String(state.slash));
          },
        },
        DURATION * 0.4,
      )
      .to(
        state,
        {
          reveal: 0,
          duration: DURATION * 0.75,
          ease: 'none',
          onUpdate() {
            setSecretProgress(state.reveal);
          },
        },
        0,
      );
  }
}

btn.addEventListener('click', toggleEye);

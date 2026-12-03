/**
 * Six-digit OTP code input with per-box spring pops and green validation wave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CODE_LENGTH = 6; // number of verification boxes
const POP_SCALE = 1.1; // peak scale when a digit lands in a box
const POP_DURATION = 0.34; // seconds for the box spring pop
const VALIDATE_STAGGER = 0.045; // stagger across boxes during green confirmation wave
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('#otp-field');
const slots = [...document.querySelectorAll('[data-slot]')];
const bar = document.querySelector('[data-bar]');
const countLabel = document.querySelector('[data-count]');
const statusBanner = document.querySelector('[data-status]');
const statusTitle = document.querySelector('[data-status-title]');
const statusMeta = document.querySelector('[data-status-meta]');
const checkPath = document.querySelector('[data-check]');
const resetBtn = document.querySelector('[data-reset]');

const checkLength = checkPath.getTotalLength();
gsap.set(checkPath, { strokeDasharray: checkLength, strokeDashoffset: checkLength });

let prevValue = '';
let validated = false;

function animateSlotPop(index) {
  const slot = slots[index];
  const char = slot.querySelector('.otp-char');
  gsap.killTweensOf([slot, char]);
  gsap.fromTo(
    slot,
    { scale: 0.9 },
    { scale: 1, duration: POP_DURATION, ease: 'back.out(2.8)' }
  );
  gsap.fromTo(
    char,
    { y: 12, opacity: 0, scale: POP_SCALE },
    { y: 0, opacity: 1, scale: 1, duration: POP_DURATION * 0.85, ease: 'back.out(2.2)' }
  );
}

function triggerValidation() {
  if (validated) return;
  validated = true;
  slots.forEach((slot) => {
    slot.classList.remove('is-active');
    slot.classList.add('is-valid');
  });
  statusBanner.classList.add('is-valid');
  statusTitle.textContent = 'Identity verified · Session unlocked';
  statusMeta.textContent = 'Hardware-backed token confirmed in 120ms';

  gsap.to(bar, { backgroundColor: '#16a34a', scaleX: 1, duration: 0.35, ease: 'power2.out' });
  gsap.fromTo(
    slots,
    { y: 0, scale: 1 },
    {
      y: -5,
      scale: 1.05,
      duration: 0.22,
      stagger: VALIDATE_STAGGER,
      yoyo: true,
      repeat: 1,
      ease: 'power2.out',
    }
  );
  gsap.to(checkPath, { strokeDashoffset: 0, duration: 0.42, delay: 0.1, ease: 'power2.out' });
}

function clearValidation() {
  if (!validated) return;
  validated = false;
  slots.forEach((slot) => slot.classList.remove('is-valid'));
  statusBanner.classList.remove('is-valid');
  gsap.set(checkPath, { strokeDashoffset: checkLength });
  gsap.to(bar, { backgroundColor: '#4f46e5', duration: 0.2 });
}

function syncUI(rawValue) {
  const value = rawValue.replace(/\D/g, '').slice(0, CODE_LENGTH);
  if (input.value !== value) input.value = value;

  if (value.length < CODE_LENGTH) clearValidation();

  slots.forEach((slot, index) => {
    const charEl = slot.querySelector('.otp-char');
    const digit = value[index] || '';
    const wasEmpty = !prevValue[index];
    charEl.textContent = digit;

    slot.classList.toggle('is-filled', Boolean(digit));
    slot.classList.toggle('is-active', index === Math.min(value.length, CODE_LENGTH - 1) && value.length < CODE_LENGTH);

    if (digit && (wasEmpty || prevValue[index] !== digit)) {
      animateSlotPop(index);
    }
  });

  countLabel.textContent = `${value.length} / ${CODE_LENGTH} digits`;
  gsap.to(bar, { scaleX: value.length / CODE_LENGTH, duration: 0.28, ease: 'power2.out' });

  if (value.length === CODE_LENGTH) {
    triggerValidation();
  } else if (value.length > 0) {
    statusTitle.textContent = `Entering verification code (${CODE_LENGTH - value.length} remaining)`;
    statusMeta.textContent = 'Boxes highlight and verify automatically on the sixth digit';
  } else {
    statusTitle.textContent = 'Awaiting 6-digit verification code';
    statusMeta.textContent = 'Each digit highlights and validates automatically on completion';
  }

  prevValue = value;
}

input.addEventListener('input', (event) => syncUI(event.target.value));
input.addEventListener('focus', () => syncUI(input.value));
resetBtn.addEventListener('click', () => {
  prevValue = '';
  input.value = '';
  syncUI('');
  input.focus();
});

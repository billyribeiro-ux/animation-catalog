/**
 * OTP slots fill and advance: six passcode slots accept typed digits or an auto-fill
 * sequence, popping each digit into place with a spring ease while advancing the active
 * focus ring across the row.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_DURATION = 0.38; // seconds for each digit to pop into its slot
const STEP_MS = 230; // milliseconds between auto-filled digits
const SAMPLE_CODE = '482916';
// ---------------------------------------------------------------------------------------------

const slots = [...document.querySelectorAll('[data-slot]')];
const digits = [...document.querySelectorAll('[data-digit]')];
const statusPill = document.querySelector('[data-status]');
const pasteBtn = document.querySelector('[data-paste-btn]');

let activeIndex = 0;
let fillTimer = null;

function setActive(index) {
  activeIndex = Math.max(0, Math.min(slots.length, index));
  slots.forEach((slot, i) => {
    slot.classList.toggle('is-active', i === activeIndex);
  });
}

function fillSlot(index, char) {
  const slot = slots[index];
  const digit = digits[index];
  if (!slot || !digit) return;

  digit.textContent = char;
  slot.classList.add('is-filled');

  gsap.fromTo(
    digit,
    { opacity: 0, y: 14, scale: 0.72 },
    { opacity: 1, y: 0, scale: 1, duration: POP_DURATION, ease: 'back.out(1.8)' },
  );
  gsap.fromTo(
    slot,
    { scale: 0.94 },
    { scale: 1, duration: POP_DURATION, ease: 'power2.out' },
  );

  setActive(index + 1);

  if (index === slots.length - 1) {
    statusPill.textContent = 'Code verified';
    statusPill.classList.add('is-verified');
  }
}

function resetSlots() {
  if (fillTimer) {
    clearInterval(fillTimer);
    fillTimer = null;
  }
  slots.forEach((slot, i) => {
    slot.classList.remove('is-filled');
    digits[i].textContent = '';
    gsap.set(digits[i], { opacity: 0, y: 14, scale: 0.72 });
  });
  statusPill.textContent = 'Awaiting code';
  statusPill.classList.remove('is-verified');
  setActive(0);
}

function autoFill() {
  resetSlots();
  let step = 0;
  fillSlot(0, SAMPLE_CODE[0]);
  step = 1;

  fillTimer = setInterval(() => {
    if (step >= SAMPLE_CODE.length) {
      clearInterval(fillTimer);
      fillTimer = null;
      return;
    }
    fillSlot(step, SAMPLE_CODE[step]);
    step += 1;
  }, STEP_MS);
}

pasteBtn.addEventListener('click', autoFill);

window.addEventListener('keydown', (event) => {
  if (/^\d$/.test(event.key) && activeIndex < slots.length) {
    fillSlot(activeIndex, event.key);
  } else if (event.key === 'Backspace' && activeIndex > 0) {
    const prev = activeIndex - 1;
    slots[prev].classList.remove('is-filled');
    digits[prev].textContent = '';
    gsap.set(digits[prev], { opacity: 0, y: 14, scale: 0.72 });
    statusPill.textContent = 'Awaiting code';
    statusPill.classList.remove('is-verified');
    setActive(prev);
  }
});

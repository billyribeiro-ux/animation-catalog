/**
 * Password strength meter with color shifts: evaluates password criteria live and animates
 * a four-segment meter, status badge and input border through red, amber, blue and emerald.
 * Clicking the generator button streams a strong password character by character.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_DURATION = 0.45; // seconds for the meter bars and colors to shift
const TYPE_INTERVAL = 110; // ms between streamed characters when generating a password
const SAMPLE_STRONG = 'v7K!m2P#9qL@4xR';
const LEVELS = [
  { label: 'Weak', color: '#ef4444' },
  { label: 'Fair', color: '#f59e0b' },
  { label: 'Good', color: '#3b82f6' },
  { label: 'Strong', color: '#10b981' },
];
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-pw-input]');
const genBtn = document.querySelector('[data-gen-btn]');
const dot = document.querySelector('[data-meter-dot]');
const label = document.querySelector('[data-meter-label]');
const scoreEl = document.querySelector('[data-meter-score]');
const bars = [...document.querySelectorAll('[data-bar]')];
const rules = {
  length: document.querySelector('[data-rule="length"]'),
  upper: document.querySelector('[data-rule="upper"]'),
  number: document.querySelector('[data-rule="number"]'),
  symbol: document.querySelector('[data-rule="symbol"]'),
};

let timerId = null;

function evaluate(value) {
  const checks = {
    length: value.length >= 12,
    upper: /[A-Z]/.test(value),
    number: /\d/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const levelIndex = Math.max(0, Math.min(3, value.length === 0 ? 0 : Math.max(0, passed - 1)));
  const activeCount = value.length === 0 ? 0 : Math.max(1, passed);
  const { label: text, color } = LEVELS[levelIndex];

  Object.entries(checks).forEach(([key, met]) => {
    rules[key].classList.toggle('is-met', met);
  });

  label.textContent = text;
  scoreEl.textContent = `${activeCount * 25}%`;

  gsap.to(dot, { backgroundColor: color, duration: SHIFT_DURATION, ease: 'power2.out' });
  gsap.to(label, { color, duration: SHIFT_DURATION, ease: 'power2.out' });
  gsap.to(input, { borderColor: color, duration: SHIFT_DURATION, ease: 'power2.out' });

  bars.forEach((bar, index) => {
    gsap.to(bar, {
      scaleX: index < activeCount ? 1 : 0,
      backgroundColor: color,
      duration: SHIFT_DURATION,
      ease: 'power3.out',
    });
  });
}

function streamStrongPassword() {
  if (timerId) clearInterval(timerId);
  let index = 0;
  input.value = '';
  evaluate('');

  timerId = setInterval(() => {
    index += 1;
    input.value = SAMPLE_STRONG.slice(0, index);
    evaluate(input.value);
    if (index >= SAMPLE_STRONG.length) {
      clearInterval(timerId);
      timerId = null;
    }
  }, TYPE_INTERVAL);
}

input.addEventListener('input', () => {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
  evaluate(input.value);
});

genBtn.addEventListener('click', streamStrongPassword);

evaluate(input.value);

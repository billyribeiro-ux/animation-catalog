/**
 * Live card preview. The number field is masked into groups of four as the visitor types and
 * every keystroke re-renders the embossed mini card: typed digits appear in bright emboss,
 * the remaining slots stay as dim bullets, and the brand slot swaps as soon as the first
 * digit reveals the network. Expiry, CVC and name mirror the same way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROUPS = 4; // digits per group on the card
const DIGITS = 16; // digits a full card number holds
const SHEEN_TIME = 1.2; // seconds for the completion sheen sweep
// ---------------------------------------------------------------------------------------------

const numberField = document.querySelector('[data-number]');
const expiryField = document.querySelector('[data-expiry]');
const cvcField = document.querySelector('[data-cvc-input]');
const holderField = document.querySelector('[data-holder]');
const numView = document.querySelector('[data-num-view]');
const brandView = document.querySelector('[data-brand]');
const nameView = document.querySelector('[data-name-view]');
const expView = document.querySelector('[data-exp-view]');
const cvcView = document.querySelector('[data-cvc-view]');
const sheen = document.querySelector('[data-sheen]');
const payBtn = document.querySelector('[data-pay]');
const form = document.querySelector('[data-form]');

const BRANDS = [
  { test: /^4/, label: 'VISA' },
  { test: /^(5[1-5]|2[2-7])/, label: 'MASTERCARD' },
  { test: /^3[47]/, label: 'AMEX' },
  { test: /^6/, label: 'DISCOVER' },
];

form.addEventListener('submit', (event) => event.preventDefault());

function brandFor(digits) {
  const found = BRANDS.find((b) => b.test.test(digits));
  return found ? found.label : 'CARD';
}

function renderNumber(digits) {
  const slots = [];
  for (let i = 0; i < DIGITS; i += GROUPS) {
    for (let j = 0; j < GROUPS; j++) {
      const ch = digits[i + j];
      slots.push(ch ? `<span class="d">${ch}</span>` : '<span class="p">•</span>');
    }
    if (i + GROUPS < DIGITS) slots.push('<span class="gap"> </span>');
  }
  numView.innerHTML = slots.join('');

  const label = brandFor(digits);
  if (brandView.textContent !== label) {
    brandView.textContent = label;
    gsap.fromTo(brandView, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  }

  const complete = digits.length === DIGITS;
  payBtn.classList.toggle('ready', complete);
  if (complete && !numView.dataset.sheened) {
    numView.dataset.sheened = '1';
    gsap.fromTo(sheen, { xPercent: -130 }, { xPercent: 250, duration: SHEEN_TIME, ease: 'power2.inOut' });
  }
  if (!complete) delete numView.dataset.sheened;
}

numberField.addEventListener('input', () => {
  const digits = numberField.value.replace(/\D/g, '').slice(0, DIGITS);
  numberField.value = digits.replace(new RegExp(`(\\d{${GROUPS}})(?=\\d)`, 'g'), '$1 ');
  renderNumber(digits);
});

expiryField.addEventListener('input', () => {
  const d = expiryField.value.replace(/\D/g, '').slice(0, 4);
  expiryField.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  const shown = d ? `${d.slice(0, 2)}${d.length > 2 ? '/' : ''}${d.slice(2)}` : '';
  expView.textContent = shown ? shown.padEnd(5, '•') : 'MM/YY';
  expView.classList.toggle('empty', !shown);
});

cvcField.addEventListener('input', () => {
  const d = cvcField.value.replace(/\D/g, '').slice(0, 4);
  cvcField.value = d;
  cvcView.textContent = d ? d.padEnd(3, '•') : '•••';
  cvcView.classList.toggle('empty', !d);
});

holderField.addEventListener('input', () => {
  const shown = holderField.value.trim().toUpperCase();
  nameView.textContent = shown || 'YOUR NAME';
  nameView.classList.toggle('empty', !shown);
});

renderNumber('');

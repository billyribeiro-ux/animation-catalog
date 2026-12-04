/**
 * Card-number input mask.
 *
 * A real input sits invisibly over a grid of slot cells. Every digit typed slides into its
 * own cell with a settle and a flash, the slots are grouped in blocks of four, a caret walks
 * the empty slots, and the card preview mirrors the number while the brand chip and the
 * validity chip follow along.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIGITS = 16; // digits a full card number holds
const GROUP = 4; // digits per block
const POP_DURATION = 0.34; // seconds for one digit to settle into its slot
const POP_EASE = 'power3.out';
const FLASH = 0.5; // seconds a cell glows when its digit lands
const BRANDS = {
  4: ['Visa', '#4269ff'],
  5: ['Mastercard', '#eb5b26'],
  3: ['Amex', '#0f7f74'],
  6: ['Discover', '#e8722d'],
};
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const groupsBox = document.querySelector('[data-groups]');
const caret = document.querySelector('[data-caret]');
const ghost = document.querySelector('#card-input');
const countEl = document.querySelector('[data-count]');
const cardnumBox = document.querySelector('[data-cardnum]');
const brandName = document.querySelector('[data-brand]');
const brandDot = document.querySelector('[data-brand-dot]');
const validChip = document.querySelector('[data-valid]');
const pay = document.querySelector('[data-pay]');

// Build the main slot grid: four groups of four cells.
const cells = [];
for (let g = 0; g < DIGITS / GROUP; g++) {
  const groupEl = document.createElement('span');
  groupEl.className = 'group';
  for (let i = 0; i < GROUP; i++) {
    const cell = document.createElement('span');
    cell.className = 'cell';
    const d = document.createElement('span');
    d.className = 'd';
    cell.appendChild(d);
    groupEl.appendChild(cell);
    cells.push(cell);
  }
  groupsBox.appendChild(groupEl);
}

// Build the mirrored preview digits.
const previewDigits = [];
for (let g = 0; g < DIGITS / GROUP; g++) {
  const groupEl = document.createElement('span');
  groupEl.className = 'pgroup';
  for (let i = 0; i < GROUP; i++) {
    const pd = document.createElement('span');
    pd.className = 'pd';
    groupEl.appendChild(pd);
    previewDigits.push(pd);
  }
  cardnumBox.appendChild(groupEl);
}

let isDone = false;

const showCaret = (on) => {
  gsap.set(caret, { visibility: on ? 'visible' : 'hidden' });
};

const moveCaret = (n) => {
  if (n >= DIGITS) {
    showCaret(false);
    return;
  }
  const cell = cells[n];
  caret.style.left = cell.offsetLeft + 'px';
  caret.style.top = cell.offsetTop + 'px';
  caret.style.width = cell.offsetWidth + 'px';
  caret.style.height = cell.offsetHeight + 'px';
  showCaret(true);
};

const setCell = (cell, ch) => {
  const span = cell.firstElementChild;
  if (ch && span.textContent !== ch) {
    span.textContent = ch;
    gsap.fromTo(span, { yPercent: 65, opacity: 0 }, { yPercent: 0, opacity: 1, duration: POP_DURATION, ease: POP_EASE });
    gsap.fromTo(
      cell,
      { backgroundColor: 'rgba(44, 90, 219, 0.18)' },
      { backgroundColor: 'rgb(246, 242, 234)', duration: FLASH, ease: 'power1.out' }
    );
  } else if (!ch && span.textContent) {
    span.textContent = '';
  }
};

const setPreview = (span, ch) => {
  if (ch && span.textContent !== ch) {
    span.textContent = ch;
    gsap.fromTo(span, { yPercent: 90, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4, ease: POP_EASE });
  } else if (!ch && span.textContent) {
    span.textContent = '';
  }
};

const updateBrand = (digits) => {
  const brand = BRANDS[digits[0]];
  const label = brand ? brand[0] : 'Card';
  const color = brand ? brand[1] : '#8d95a8';
  if (brandName.textContent !== label) {
    brandName.textContent = label;
    brandDot.style.background = color;
    gsap.fromTo(brandDot, { scale: 0.4 }, { scale: 1, duration: 0.45, ease: 'back.out(2.4)' });
    gsap.fromTo(brandName, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' });
  }
};

const updateComplete = (done) => {
  if (done === isDone) return;
  isDone = done;
  if (done) {
    gsap.fromTo(
      validChip,
      { autoAlpha: 0, scale: 0.7, y: 8 },
      { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(2.2)' }
    );
    gsap.to(pay, { backgroundColor: '#2c5adb', color: '#ffffff', duration: 0.45, ease: 'power2.out' });
  } else {
    gsap.to(validChip, { autoAlpha: 0, scale: 0.85, duration: 0.25, ease: 'power2.in' });
    gsap.to(pay, { backgroundColor: '#d8d2c4', color: '#7d7666', duration: 0.35, ease: 'power2.out' });
  }
};

const render = (digits) => {
  cells.forEach((cell, i) => setCell(cell, digits[i]));
  previewDigits.forEach((span, i) => setPreview(span, digits[i]));
  moveCaret(digits.length);
  countEl.textContent = String(digits.length);
  updateBrand(digits);
  updateComplete(digits.length === DIGITS);
};

ghost.addEventListener('input', () => {
  const digits = ghost.value.replace(/\D/g, '').slice(0, DIGITS);
  ghost.value = digits;
  render(digits);
});

render('');

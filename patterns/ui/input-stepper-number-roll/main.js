/**
 * Quantity stepper with a rolling digit. The digit column sits in a clipped window; a step
 * rolls it past the next number by a fraction of a cell and settles back, which reads as a
 * subtle bounce, while the window squashes and the line total re-prices itself with a nudge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 58; // px height of one digit row, matches the CSS
const MIN_QTY = 1;
const MAX_QTY = 9;
const PRICE = 349; // unit price used for the line total
const ROLL_OUT = 1.5; // seconds to roll toward the next digit
const ROLL_BACK = 0.9; // seconds to settle onto it
const OVERSHOOT = 0.3; // fraction of a cell the roll passes the target by
const SQUASH = 0.55; // seconds for the window's squash-and-release
const WINDOW_FLASH = 2.2; // seconds the digit window's tint flash takes to fade
const WINDOW_TINT = '#c9dfba'; // sage tint the window flashes on a change
const TOTAL_PULSE = 1.6; // seconds the total's colour pulse takes to fade
// ---------------------------------------------------------------------------------------------

const col = document.querySelector('[data-col]');
const windowEl = document.querySelector('[data-window]');
const minus = document.querySelector('[data-minus]');
const plus = document.querySelector('[data-plus]');
const total = document.querySelector('[data-total]');

for (let digit = MIN_QTY; digit <= MAX_QTY; digit++) {
  const cell = document.createElement('span');
  cell.textContent = String(digit);
  col.appendChild(cell);
}

let qty = MIN_QTY;
let rolling = false;

const price = (value) => `$${(value * PRICE).toLocaleString('en-US')}`;

function syncButtons() {
  minus.disabled = qty <= MIN_QTY;
  plus.disabled = qty >= MAX_QTY;
}

function syncTotal() {
  total.textContent = price(qty);
  gsap.fromTo(total, { y: -7, opacity: 0.25 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
  gsap.fromTo(total, { color: '#3f6d4e' }, { color: '#1e211b', duration: TOTAL_PULSE, ease: 'power2.out', overwrite: 'auto' });
}

function step(delta) {
  const next = qty + delta;
  if (rolling || next < MIN_QTY || next > MAX_QTY) return;
  rolling = true;
  qty = next;
  const target = -(qty - MIN_QTY) * CELL;
  gsap
    .timeline({ onComplete: () => { rolling = false; } })
    .to(col, { y: target - delta * CELL * OVERSHOOT, duration: ROLL_OUT, ease: 'power2.inOut' })
    .to(col, { y: target, duration: ROLL_BACK, ease: 'power2.inOut' });
  gsap.fromTo(windowEl, { scaleY: 0.9 }, { scaleY: 1, duration: SQUASH, ease: 'back.out(2.6)', overwrite: 'auto' });
  gsap.fromTo(windowEl, { backgroundColor: WINDOW_TINT }, { backgroundColor: '#fbfcf8', duration: WINDOW_FLASH, ease: 'power2.out', overwrite: 'auto' });
  syncTotal();
  syncButtons();
}

minus.addEventListener('click', () => step(-1));
plus.addEventListener('click', () => step(1));

gsap.set(col, { y: 0 });
syncButtons();
total.textContent = price(qty);

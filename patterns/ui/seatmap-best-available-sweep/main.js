/**
 * Seat picker "best available" sweep. A scan line travels row by row across the house,
 * lighting every seat it passes; once it has swept the map the best contiguous block springs
 * in with staggered elastic pops, the rest of the house dims, and the order chip rolls up
 * with an odometer row letter and a counting price.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 10;
const COLS = 16;
const PICK_ROW = 5; // zero-indexed row of the chosen block
const PICK_COLS = [7, 8, 9]; // seats in the chosen block
const SCAN_DELAY = 0.2; // seconds after the press before the scan starts
const SCAN_DUR = 1.15; // seconds for the scan to cross the map
const POP_AT = 1.45; // seconds when the picked block springs in
const CHIP_AT = 1.7; // seconds when the order chip rolls up
const PRICE = 186; // dollars for the block
const TAKEN_SHARE = 0.3; // share of seats already sold
// ---------------------------------------------------------------------------------------------

const LETTERS = 'ABCDEFGHIJ';
const grid = document.querySelector('[data-grid]');
const rowsCol = document.querySelector('[data-rows]');
const scanEl = document.querySelector('[data-scan]');
const chip = document.querySelector('[data-chip]');
const rollCol = document.querySelector('[data-roll]');
const priceEl = document.querySelector('[data-price]');
const bestBtn = document.querySelector('[data-best]');

let seed = 5;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const seatEls = [];
for (let r = 0; r < ROWS; r++) {
  const label = document.createElement('span');
  label.textContent = LETTERS[r];
  rowsCol.appendChild(label);
  for (let c = 0; c < COLS; c++) {
    const taken = rand() < TAKEN_SHARE && !(r === PICK_ROW && c >= PICK_COLS[0] - 1 && c <= PICK_COLS[2] + 1);
    const seat = document.createElement('span');
    seat.className = taken ? 'seat taken' : 'seat';
    seat.dataset.r = r;
    seat.dataset.c = c;
    grid.appendChild(seat);
    seatEls.push(seat);
  }
}
const seatsByRow = [];
for (let r = 0; r < ROWS; r++) seatsByRow.push(seatEls.filter((s) => +s.dataset.r === r));
const picks = seatEls.filter((s) => +s.dataset.r === PICK_ROW && PICK_COLS.includes(+s.dataset.c));

for (const letter of LETTERS) {
  const s = document.createElement('span');
  s.textContent = letter;
  rollCol.appendChild(s);
}

const gridH = grid.offsetHeight;
let lit;
let running = false;
let price = { v: 0 };

gsap.set(scanEl, { opacity: 1, y: 0 });
gsap.set(chip, { autoAlpha: 0, y: 30 });

function lightRow(r) {
  for (const seat of seatsByRow[r]) {
    if (seat.classList.contains('taken')) continue;
    seat.classList.add('scanned');
    gsap.delayedCall(0.5, () => seat.classList.remove('scanned'));
  }
}

function popPicks() {
  for (const seat of picks) seat.classList.add('pick');
  grid.classList.add('resolved');
  gsap.fromTo(
    picks,
    { scale: 0.25, autoAlpha: 0.4 },
    { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(2.3)', stagger: 0.08, transformOrigin: '50% 50%' }
  );
}

function showChip() {
  gsap.fromTo(chip, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(1.8)' });
  gsap.to(rollCol, { y: -PICK_ROW * 17, duration: 0.55, ease: 'power3.inOut' });
  gsap.to(price, { v: PRICE, duration: 0.6, ease: 'power2.out', onUpdate: () => (priceEl.textContent = `$${Math.round(price.v)}`) });
}

function run() {
  if (running) return;
  running = true;
  lit = new Array(ROWS).fill(false);
  grid.classList.remove('resolved');
  for (const seat of picks) seat.classList.remove('pick');
  price.v = 0;
  priceEl.textContent = '$0';
  gsap.set(chip, { autoAlpha: 0, y: 30 });
  gsap.set(rollCol, { y: 0 });

  const proxy = { y: 0 };
  gsap.to(proxy, {
    y: gridH,
    duration: SCAN_DUR,
    delay: SCAN_DELAY,
    ease: 'power1.inOut',
    onUpdate() {
      scanEl.style.transform = `translateY(${proxy.y}px)`;
      for (let r = 0; r < ROWS; r++) {
        if (!lit[r] && proxy.y >= r * 30 - 4) {
          lit[r] = true;
          lightRow(r);
        }
      }
    },
  });
  gsap.delayedCall(POP_AT, popPicks);
  gsap.delayedCall(CHIP_AT, showChip);
  gsap.delayedCall(POP_AT + 1.2, () => (running = false));
}

bestBtn.addEventListener('click', run);

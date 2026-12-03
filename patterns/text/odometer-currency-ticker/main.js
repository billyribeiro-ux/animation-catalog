/**
 * Odometer currency ticker: individual digit columns roll upward through clipped vertical reels
 * with staggered mechanical overshoot as financial figures update.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const VALUES = ['1,428.50', '2,894.15', '4,106.80', '6,742.35'];
const DELTAS = ['+12.4% QTD', '+18.9% QTD', '+24.1% QTD', '+31.6% QTD'];
const ROLL_DURATION = 0.85; // seconds for a single digit column to roll
const STAGGER = 0.055; // seconds between adjacent digit columns
const HOLD_DURATION = 0.75; // seconds each value rests before rolling to the next
const EASE = 'back.out(1.25)'; // mechanical overshoot curve
// ---------------------------------------------------------------------------------------------

const container = document.querySelector('[data-odometer]');
const deltaEl = document.querySelector('[data-delta]');

const reels = [];

function build(template) {
  container.innerHTML = '';
  reels.length = 0;

  const sym = document.createElement('span');
  sym.className = 'symbol';
  sym.textContent = '$';
  container.appendChild(sym);

  for (const ch of template) {
    if (ch >= '0' && ch <= '9') {
      const col = document.createElement('span');
      col.className = 'col';
      const reel = document.createElement('span');
      reel.className = 'reel';
      for (let d = 0; d <= 9; d++) {
        const cell = document.createElement('span');
        cell.textContent = String(d);
        reel.appendChild(cell);
      }
      col.appendChild(reel);
      container.appendChild(col);
      reels.push(reel);
    } else {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = ch;
      container.appendChild(sep);
    }
  }
}

let index = 0;

function showValue(nextIndex, immediate = false) {
  index = nextIndex % VALUES.length;
  const digits = VALUES[index].replace(/[^0-9]/g, '').split('').map(Number);
  deltaEl.textContent = DELTAS[index];

  reels.forEach((reel, i) => {
    const targetYPercent = -(digits[i] * 10);
    if (immediate) {
      gsap.set(reel, { yPercent: targetYPercent });
    } else {
      gsap.to(reel, {
        yPercent: targetYPercent,
        duration: ROLL_DURATION,
        delay: i * STAGGER,
        ease: EASE,
        overwrite: true,
      });
    }
  });
}

function tick() {
  showValue(index + 1, false);
  gsap.delayedCall(ROLL_DURATION + reels.length * STAGGER + HOLD_DURATION, tick);
}

build(VALUES[0]);
showValue(0, true);
gsap.delayedCall(0.35, tick);

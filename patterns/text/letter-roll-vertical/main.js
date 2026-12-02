/**
 * Vertical letter roll. Each character of the word sits in its own clipped window, and a
 * stacked strip of letters rolls up through it slot-machine style, moving the word on to the
 * next one. The strip carries one extra row that duplicates the first word, so after the last
 * roll it snaps back to the identical first row with nothing visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['QUICK', 'SLEEK', 'AGILE', 'LIGHT'];
const ROLL = 0.7; // seconds one word takes to roll in
const STAGGER = 0.07; // seconds between slots
const EVERY = 1.5; // seconds between rolls
const FIRST_DELAY = 0.55; // seconds the first word holds before the first roll
// ---------------------------------------------------------------------------------------------

const rollEl = document.querySelector('[data-roll]');
const readout = document.querySelector('[data-readout]');
const indexEl = document.querySelector('[data-index]');

const strips = [];
for (let i = 0; i < WORDS[0].length; i++) {
  const slot = document.createElement('span');
  slot.className = 'slot';
  const strip = document.createElement('span');
  strip.className = 'strip';
  [...WORDS, WORDS[0]].forEach((word) => {
    const row = document.createElement('span');
    row.textContent = word[i];
    strip.appendChild(row);
  });
  slot.appendChild(strip);
  rollEl.appendChild(slot);
  strips.push(strip);
}

const rows = WORDS.map((word, i) => {
  const row = document.createElement('div');
  row.className = 'row' + (i === 0 ? ' active' : '');
  const num = document.createElement('b');
  num.textContent = '0' + (i + 1);
  row.append(num, word);
  indexEl.appendChild(row);
  return row;
});

let idx = 0;

function setActive() {
  rows.forEach((row, i) => row.classList.toggle('active', i === idx));
  readout.textContent = '0' + (idx + 1) + ' / 0' + WORDS.length;
}

function roll() {
  const next = idx + 1;
  strips.forEach((strip, i) => {
    gsap.to(strip, {
      y: `-${next}em`,
      duration: ROLL,
      delay: i * STAGGER,
      ease: 'power3.in',
      ...(i === 0
        ? {
            onComplete() {
              if (next === WORDS.length) {
                gsap.set(strips, { y: '0em' });
                idx = 0;
              } else {
                idx = next;
              }
              setActive();
            },
          }
        : {}),
    });
  });
  gsap.delayedCall(EVERY, roll);
}

gsap.delayedCall(FIRST_DELAY, roll);

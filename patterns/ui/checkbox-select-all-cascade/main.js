/**
 * Select-all cascade.
 *
 * Clicking the header checkbox sweeps through the rows one beat apart: each box fills, its
 * checkmark draws itself and the row flashes a mint tint while the selected counter rolls
 * like a drum in the header. Clicking again unchecks the list from the bottom up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.2; // seconds between rows in the cascade
const DRAW = 0.42; // seconds for one check to draw
const FLASH = 0.7; // seconds a row stays tinted after its check
const ROLL = { duration: 2.0, ease: 'power1.inOut' }; // counter drum roll across the cascade
const BOX_ON = '#5ee0a0';
const BOX_OFF = 'rgba(255, 255, 255, 0)';
const BORDER_ON = '#5ee0a0';
const BORDER_OFF = 'rgba(255, 255, 255, 0.22)';
// ---------------------------------------------------------------------------------------------

const allBtn = document.querySelector('[data-all]');
const allBox = document.querySelector('[data-allbox]');
const allPath = document.querySelector('[data-allpath]');
const allLabel = document.querySelector('[data-alllabel]');
const col = document.querySelector('[data-col]');
const rows = [...document.querySelectorAll('[data-list] .row')];
const boxes = rows.map((row) => row.querySelector('.box'));
const paths = rows.map((row) => row.querySelector('path'));

const prepare = (path) => {
  const len = path.getTotalLength();
  path.style.strokeDasharray = String(len);
  path.style.strokeDashoffset = String(len);
  return len;
};
const lens = paths.map(prepare);
const allLen = prepare(allPath);

const checked = rows.map(() => false);
const counter = { v: 0 };
let all = false;
let busy = false;

const renderCounter = () => {
  col.style.transform = 'translateY(' + (-counter.v * 1.15).toFixed(3) + 'em)';
};

const setRow = (index, on) => {
  checked[index] = on;
  const box = boxes[index];
  const path = paths[index];
  const row = rows[index];
  const tl = gsap.timeline();
  if (on) {
    tl.to(box, { backgroundColor: BOX_ON, borderColor: BORDER_ON, duration: 0.22, ease: 'power2.out' }, 0)
      .to(path, { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, 0.05)
      .fromTo(row, { backgroundColor: 'rgba(94, 224, 160, 0.14)' }, { backgroundColor: 'rgba(94, 224, 160, 0)', duration: FLASH, ease: 'power1.out' }, 0)
      .to(row.querySelector('b'), { color: '#f1f4f9', duration: 0.3, ease: 'power2.out' }, 0);
  } else {
    tl.to(box, { backgroundColor: BOX_OFF, borderColor: BORDER_OFF, duration: 0.22, ease: 'power2.out' }, 0)
      .to(path, { strokeDashoffset: lens[index], duration: 0.3, ease: 'power2.in' }, 0)
      .to(row.querySelector('b'), { color: '#aeb5c2', duration: 0.3, ease: 'power2.out' }, 0);
  }
  return tl;
};

const setAll = (on) => {
  const tl = gsap.timeline();
  tl.fromTo(allBox, { scale: 0.88 }, { scale: 1, duration: 0.45, ease: 'back.out(2.6)' }, 0);
  if (on) {
    tl.to(allBox, { backgroundColor: BOX_ON, borderColor: BORDER_ON, duration: 0.24, ease: 'power2.out' }, 0)
      .to(allPath, { strokeDashoffset: 0, duration: 0.38, ease: 'power2.out' }, 0.06);
  } else {
    tl.to(allBox, { backgroundColor: BOX_OFF, borderColor: BORDER_OFF, duration: 0.24, ease: 'power2.out' }, 0)
      .to(allPath, { strokeDashoffset: allLen, duration: 0.32, ease: 'power2.in' }, 0);
  }
  gsap.fromTo(
    allLabel,
    { yPercent: 60, opacity: 0 },
    { yPercent: 0, opacity: 1, duration: 0.4, ease: 'power3.out' }
  );
  allLabel.textContent = on ? 'Deselect all' : 'Select all';
};

allBtn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  all = !all;
  setAll(all);
  const n = rows.length;
  gsap.to(counter, {
    v: all ? n : 0,
    duration: ROLL.duration,
    ease: ROLL.ease,
    onUpdate: renderCounter,
    onComplete: () => {
      busy = false;
    },
  });
  rows.forEach((row, i) => {
    const index = all ? i : n - 1 - i;
    gsap.delayedCall(0.12 + i * STAGGER, () => setRow(index, all));
  });
});

renderCounter();

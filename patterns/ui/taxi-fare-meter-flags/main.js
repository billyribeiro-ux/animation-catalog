/**
 * Taxi fare meter flags. Clicking HIRE drops the flag arm into its slot, flips the VACANT
 * pane to a backlit HIRED, throws amber glow over the dash and starts the mechanical drums.
 * Fare and distance wheels roll forward only, at different cadences; each wheel is a long
 * repeating strip, so positions normalize invisibly while the drums keep rolling forward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FARE_FEE = 250; // flag-drop fee, cents, applied on hire
const FARE_STEP = 25; // cents added at every fare tick
const FARE_EVERY = 0.4; // seconds between fare ticks
const DIST_EVERY = 0.65; // seconds between distance ticks
const ARM_DROP_AT = 0.05; // second the flag arm starts dropping
const HIRE_AT = 0.62; // second the hire state flips on
const ARM_RAISED = -24; // degrees the flag arm rests at while vacant
const ARM_DROPPED = 96; // degrees it swings to, down behind the meter
const ROLL_MS = 0.14; // seconds one drum step takes
const STRIP_ROWS = 40; // rows on a drum strip (four 0-9 cycles)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const arm = document.querySelector('[data-arm]');
const key = document.querySelector('[data-hire]');

const ROW = { big: 84, small: 52 };
const state = { cents: 0, tenths: 0 };
const wheels = new Map();
let hired = false;
let fareTimer = null;
let distTimer = null;

function makeWheel(el, rowH) {
  for (let n = 0; n < STRIP_ROWS; n++) {
    const b = document.createElement('b');
    b.textContent = String(n % 10);
    b.style.height = rowH + 'px';
    el.appendChild(b);
  }
  const w = { el, rowH, idx: 0 };
  wheels.set(el, w);
  return w;
}

function roll(w, steps) {
  if (!steps) return;
  if (w.idx >= 10) {
    // The strip repeats every 10 rows, so dropping one cycle invisibly keeps it in bounds.
    w.idx -= 10;
    gsap.set(w.el, { y: -w.idx * w.rowH });
  }
  w.idx += steps;
  w.el.style.filter = 'blur(1.4px)';
  gsap.to(w.el, {
    y: -w.idx * w.rowH,
    duration: ROLL_MS,
    ease: 'power2.out',
    onComplete() {
      if (w.idx >= 10) {
        w.idx -= 10;
        gsap.set(w.el, { y: -w.idx * w.rowH });
      }
      w.el.style.filter = 'none';
    },
  });
}

const fareWheels = ['f0', 'f1', 'f2', 'f3'].map((n) => makeWheel(document.querySelector('[data-w="' + n + '"]'), ROW.big));
const distWheels = ['d0', 'd1'].map((n) => makeWheel(document.querySelector('[data-w="' + n + '"]'), ROW.small));

const fareDigits = (c) => [Math.floor(c / 1000) % 10, Math.floor(c / 100) % 10, Math.floor(c / 10) % 10, c % 10];

function addFare(cents) {
  const before = fareDigits(state.cents);
  state.cents += cents;
  fareDigits(state.cents).forEach((d, i) => roll(fareWheels[i], (d - before[i] + 10) % 10));
}

function addDist() {
  const before = [Math.floor(state.tenths / 10) % 10, state.tenths % 10];
  state.tenths += 1;
  const after = [Math.floor(state.tenths / 10) % 10, state.tenths % 10];
  after.forEach((d, i) => roll(distWheels[i], (d - before[i] + 10) % 10));
}

key.addEventListener('click', () => {
  if (hired) return;
  hired = true;
  const tl = gsap.timeline();
  tl.to(arm, { rotation: ARM_DROPPED, duration: 0.55, ease: 'power3.in' }, ARM_DROP_AT)
    .to(arm, { opacity: 0, duration: 0.15, ease: 'power1.in' }, 0.62)
    .call(
    () => {
      stage.classList.add('hired');
      addFare(FARE_FEE);
      fareTimer = setInterval(() => addFare(FARE_STEP), FARE_EVERY * 1000);
      distTimer = setInterval(addDist, DIST_EVERY * 1000);
    },
    null,
    HIRE_AT
  );
});

gsap.set(arm, { rotation: ARM_RAISED });

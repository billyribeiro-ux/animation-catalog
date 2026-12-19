/**
 * Elevator floor indicator, art-deco brass. One repeating GSAP timeline drives the whole
 * lobby call: the black pointer rises floor by floor over the building tape, each button
 * lamp dies at the moment the pointer reaches its floor (the readout follows the drawing),
 * the bell chimes with expanding rings on arrival at the seventh, then the round resets.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RISE_AT = 1.2;     // seconds into the round when the car leaves the first floor
const FLOOR_MOVE = 0.32; // seconds to travel one floor
const FLOOR_STEP = 0.38; // seconds from one departure to the next (move + short dwell)
const HOLD_END = 5.9;    // the arrival at seven holds until
const RESET_DUR = 0.55;  // seconds the pointer takes to return to one for the next round
const LOOP = 6.9;        // total round length
// ----------------------------------------------------------------------------------------------

import gsap from 'gsap';

const pointer = document.querySelector('[data-pointer]');
const floorReadout = document.querySelector('[data-floor]');
const bell = document.querySelector('[data-bell]');
const crestLabel = document.querySelector('[data-crestlabel]');
const body = document.querySelector('[data-body]');
const cells = {};
document.querySelectorAll('.cell').forEach((cell) => {
  cells[cell.dataset.f] = cell;
});
const lamps = {};
document.querySelectorAll('[data-lamp]').forEach((lamp) => {
  lamps[lamp.dataset.lamp] = lamp;
});
const rings = [...document.querySelectorAll('[data-ring]')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pointerH = pointer.offsetHeight || 30;

// The pointer's vertical position for a floor, measured inside the body grid.
function yFor(floor) {
  const cell = cells[floor];
  return cell.offsetTop + cell.offsetHeight / 2 - pointerH / 2;
}

function setLamp(floor, lit) {
  lamps[floor].classList.toggle('lit', lit);
}

function setFloorPlate(floor) {
  floorReadout.textContent = String(floor);
}

function chime() {
  bell.classList.add('lit');
  crestLabel.classList.add('lit');
  gsap.fromTo(
    rings,
    { scale: 0.35, autoAlpha: 0.9 },
    { scale: 2.5, autoAlpha: 0, duration: 1.05, ease: 'power1.out', stagger: 0.34, repeat: 1 },
  );
}

function settle(floorsLit) {
  for (let f = 1; f <= 7; f++) setLamp(f, floorsLit.has(f));
}

// Initial state: car at one, calls waiting at two through seven.
gsap.set(pointer, { top: yFor(1) });
settle(new Set([2, 3, 4, 5, 6, 7]));
setFloorPlate(1);

let current = 1;
window.addEventListener('resize', () => {
  gsap.set(pointer, { top: yFor(current) });
});

function build() {
  const tl = gsap.timeline({ repeat: -1 });
  for (let f = 2; f <= 7; f++) {
    const depart = RISE_AT + (f - 2) * FLOOR_STEP;
    tl.to(pointer, { top: yFor(f), duration: FLOOR_MOVE, ease: 'power2.inOut' }, depart);
    tl.call(
      () => {
        setLamp(f, false);
        setFloorPlate(f);
        current = f;
      },
      null,
      depart + FLOOR_MOVE,
    );
  }
  tl.add(chime, RISE_AT + 5 * FLOOR_STEP + FLOOR_MOVE);
  tl.call(
    () => {
      bell.classList.remove('lit');
      crestLabel.classList.remove('lit');
    },
    null,
    HOLD_END,
  );
  tl.to(pointer, { top: yFor(1), duration: RESET_DUR, ease: 'power3.inOut' }, HOLD_END);
  tl.call(
    () => {
      setFloorPlate(1);
      current = 1;
    },
    null,
    HOLD_END + RESET_DUR,
  );
  for (let f = 2; f <= 7; f++) {
    tl.call(() => setLamp(f, true), null, HOLD_END + 0.62 + (f - 2) * 0.05);
  }
  // Hold the round open until LOOP so the repeat lands where the tunables promise.
  tl.to(pointer, { top: yFor(1), duration: 0.05, ease: 'none' }, LOOP - 0.05);
}

if (reduced) {
  // A quiet static arrival for readers who ask for less motion.
  gsap.set(pointer, { top: yFor(7) });
  settle(new Set([1]));
  setFloorPlate(7);
  bell.classList.add('lit');
  crestLabel.classList.add('lit');
} else {
  document.fonts.ready.then(build);
}

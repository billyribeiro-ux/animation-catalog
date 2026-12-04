/**
 * Mechanical odometer. Every digit is a vertical reel of eleven glyphs (0-9 and a
 * spare 0) inside a clipped wheel. The tenths wheel turns continuously like a real
 * drum; on each tick the integer wheels advance by the carry distance, rippling
 * right to left, so the reading only ever rolls forward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_KM = 84214.3; // first reading the wheels spin up to
const INITIAL_TRIP = 218.4;
const TICK = 1.4; // seconds between distance updates
const ROLL = 0.9; // seconds a wheel takes to land on its new digit
const RIPPLE = 0.085; // extra delay per wheel, right to left, for the carry
const TENTHS_TURN = 2.4; // seconds per full turn of the main tenths drum
const KM_MIN = 0.7; // smallest distance added per tick
const KM_MAX = 3.4; // largest distance added per tick
const MAIN_WHEEL_H = 78;
const TRIP_WHEEL_H = 54;
// ---------------------------------------------------------------------------------------------

function buildOdo(el, digits, tenths) {
  const reels = [];
  const total = digits + (tenths ? 1 : 0);
  for (let i = 0; i < total; i++) {
    if (tenths && i === digits) {
      const gap = document.createElement('span');
      gap.className = 'gap';
      el.appendChild(gap);
    }
    const wheel = document.createElement('span');
    wheel.className = 'wheel' + (tenths && i === digits ? ' light' : '');
    const reel = document.createElement('span');
    reel.className = 'reel';
    for (let d = 0; d <= 10; d++) {
      const cell = document.createElement('span');
      cell.className = 'd';
      cell.textContent = String(d % 10);
      reel.appendChild(cell);
    }
    wheel.appendChild(reel);
    el.appendChild(wheel);
    reels.push(reel);
  }
  return reels;
}

function setReel(reel, pos, wheelH) {
  const p = ((pos % 10) + 10) % 10;
  reel.style.transform = `translateY(${(-p * wheelH).toFixed(2)}px)`;
}

// Steps each wheel must roll forward so the reading moves from oldV to newV.
function stepsFor(oldV, newV, count) {
  const steps = [];
  for (let i = 0; i < count; i++) {
    const div = 10 ** (count - 1 - i);
    const a = Math.floor(oldV / div) % 10;
    const b = Math.floor(newV / div) % 10;
    steps.push((b - a + 10) % 10);
  }
  return steps;
}

function advance(reels, pos, steps, wheelH) {
  steps.forEach((step, i) => {
    if (!step) return;
    const proxy = { v: pos[i] };
    gsap.to(proxy, {
      v: pos[i] + step,
      duration: ROLL,
      delay: (steps.length - 1 - i) * RIPPLE,
      ease: 'power2.out',
      onUpdate() {
        pos[i] = proxy.v;
        setReel(reels[i], proxy.v, wheelH);
      },
    });
  });
}

const mainReels = buildOdo(document.querySelector('[data-odo]'), 6, true);
const tripReels = buildOdo(document.querySelector('[data-trip]'), 4, true);
const mainPos = mainReels.map((_, i) => Math.floor(INITIAL_KM / 10 ** (5 - i)) % 10);
const tripPos = tripReels.map((_, i) => Math.floor(INITIAL_TRIP / 10 ** (3 - i)) % 10);
mainReels.forEach((reel, i) => setReel(reel, mainPos[i], MAIN_WHEEL_H));
tripReels.forEach((reel, i) => setReel(reel, tripPos[i], TRIP_WHEEL_H));

let km = INITIAL_KM;
let trip = INITIAL_TRIP;
let first = true;

function tick() {
  const inc = KM_MIN + Math.random() * (KM_MAX - KM_MIN);
  const oldKm = km;
  const oldTrip = trip;
  km += inc;
  trip += inc * 0.45;
  const mainSteps = stepsFor(oldKm, km, 6);
  const tripSteps = stepsFor(oldTrip, trip, 4);
  if (first) {
    // Power-on flourish: every wheel makes one extra full turn before settling.
    for (let i = 0; i < mainSteps.length; i++) mainSteps[i] += 10;
    for (let i = 0; i < tripSteps.length; i++) tripSteps[i] += 10;
    first = false;
  }
  advance(mainReels, mainPos, mainSteps, MAIN_WHEEL_H);
  advance(tripReels, tripPos, tripSteps, TRIP_WHEEL_H);
}

// The tenths drums never stop: they are driven straight off the clock.
gsap.ticker.add((time) => {
  setReel(mainReels[6], time / TENTHS_TURN, MAIN_WHEEL_H);
  setReel(tripReels[4], time / (TENTHS_TURN * 1.6), TRIP_WHEEL_H);
});

setTimeout(tick, 600);
setInterval(tick, TICK * 1000);

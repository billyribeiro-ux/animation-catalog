/**
 * Airlock hatch cycle. Clicking the cycle button unlatches the spoked wheel, flies the four
 * outer hatch petals apart, slides the hazard-ringed inner door aside, and reveals the next
 * station module through the circular portal while the pressure readout equalizes and the
 * module panel swaps. Clicking again seals the doors, rotates the module behind them, and
 * opens onto the other module.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOOR_T = 0.55; // seconds the inner door takes to slide
const PETAL_T = 0.55; // seconds the petals take to part or close
const PETAL_FLY = 250; // px the petals fly outward
const WHEEL_TURN = 200; // degrees the spoked wheel turns per action
const EQUALIZE_T = 0.7; // seconds the pressure take to swing between 101 and 0 kPa
// ---------------------------------------------------------------------------------------------

const hatch = document.querySelector('[data-hatch]');
const wheel = document.querySelector('[data-wheel]');
const door = document.querySelector('[data-door]');
const petals = [...document.querySelectorAll('.petal')];
const peeks = [
  document.querySelector('[data-peek="0"]'),
  document.querySelector('[data-peek="1"]'),
];
const peekImgs = [
  document.querySelector('[data-peekimg="0"]'),
  document.querySelector('[data-peekimg="1"]'),
];
const mods = [document.querySelector('[data-mod="0"]'), document.querySelector('[data-mod="1"]')];
const routeItems = [
  document.querySelector('[data-route="0"]'),
  document.querySelector('[data-route="1"]'),
];
const pressureNum = document.querySelector('[data-pressure]');
const sealEl = document.querySelector('[data-seal]');
const cycleBtn = document.querySelector('[data-cycle]');

const PETAL_VEC = [
  [-PETAL_FLY, -PETAL_FLY],
  [PETAL_FLY, -PETAL_FLY],
  [-PETAL_FLY, PETAL_FLY],
  [PETAL_FLY, PETAL_FLY],
];
const PETAL_ROT = [-35, 35, 35, -35];

const pressure = { v: 101 };
const writePressure = () => {
  pressureNum.textContent = String(Math.round(pressure.v));
};

gsap.set(mods[1], { autoAlpha: 0 });
gsap.set(peeks[0], { autoAlpha: 0 });

let openState = false; // are the doors currently open
let current = 0; // which module the station is showing
let busy = false;

function swapModule(next) {
  current = next;
  gsap.set(mods[0], { autoAlpha: next === 0 ? 1 : 0 });
  gsap.set(mods[1], { autoAlpha: next === 1 ? 1 : 0 });
  routeItems.forEach((item, i) => item.classList.toggle('active', i === next));
}

function swapPeek(next) {
  gsap.to(peeks[0], { autoAlpha: next === 0 ? 1 : 0, duration: 0.35 });
  gsap.to(peeks[1], { autoAlpha: next === 1 ? 1 : 0, duration: 0.35 });
}

function openDoors(tl, at) {
  tl.to(wheel, { rotation: '+=' + WHEEL_TURN, duration: 0.45, ease: 'power2.inOut' }, at);
  tl.to(hatch, { x: 3, duration: 0.05, ease: 'none' }, at + 0.42)
    .to(hatch, { x: -2, duration: 0.05, ease: 'none' }, at + 0.47)
    .to(hatch, { x: 0, duration: 0.06, ease: 'none' }, at + 0.52);
  petals.forEach((petal, i) => {
    tl.to(
      petal,
      {
        x: PETAL_VEC[i][0],
        y: PETAL_VEC[i][1],
        rotation: PETAL_ROT[i],
        opacity: 0,
        duration: PETAL_T,
        ease: 'power2.in',
      },
      at + 0.55 + i * 0.04
    );
  });
  tl.to(pressure, { v: 0, duration: EQUALIZE_T, ease: 'power1.inOut', onUpdate: writePressure }, at + 0.5);
  tl.to(door, { xPercent: 106, duration: DOOR_T, ease: 'power3.inOut' }, at + 1.25);
  tl.call(() => swapModule(nextRef), null, at + 1.35);
  tl.fromTo(peekImgs[nextRef], { scale: 1 }, { scale: 1.07, duration: 2.6, ease: 'sine.out' }, at + 1.4);
  tl.call(() => {
    sealEl.textContent = 'Open';
  }, null, at + 1.82);
}

function closeDoors(tl, at) {
  tl.to(door, { xPercent: 0, duration: 0.4, ease: 'power3.inOut' }, at);
  petals.forEach((petal, i) => {
    tl.to(
      petal,
      { x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.5, ease: 'power2.out' },
      at + 0.25 + i * 0.04
    );
  });
  tl.to(pressure, { v: 101, duration: EQUALIZE_T, ease: 'power1.inOut', onUpdate: writePressure }, at + 0.05);
  tl.call(() => {
    sealEl.textContent = 'Sealed';
  }, null, at + 0.8);
  tl.to(wheel, { rotation: '+=' + WHEEL_TURN, duration: 0.45, ease: 'power2.inOut' }, at + 0.85);
}

let nextRef = 1; // module the open phase will reveal

function cycle() {
  if (busy) return;
  busy = true;
  nextRef = 1 - current;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  let at = 0;
  if (openState) {
    tl.call(() => {
      sealEl.textContent = 'Cycling';
    }, null, 0);
    closeDoors(tl, at);
    at += 1.3;
    tl.call(() => {
      swapPeek(nextRef);
      sealEl.textContent = 'Cycling';
    }, null, at - 0.15);
  } else {
    tl.call(() => {
      sealEl.textContent = 'Cycling';
    }, null, 0);
  }
  openDoors(tl, at);
  openState = !openState;
}

cycleBtn.addEventListener('click', cycle);

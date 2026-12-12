/**
 * Till drawer kick. The tray waits under the cabinet; the NO SALE key fires one timeline that
 * kicks the tray out with an overshoot, rocks the cabinet back, pops the coin cups in stagger,
 * fans the note compartments, hops three coins across the flock and prints a receipt. The kick
 * itself is stretched so the ejecting tray is on screen for a full second before it seats.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAY_TRAVEL = 224; // px the tray sits inside the cabinet before the kick
const OVERSHOOT = 10; // px the tray flies past its seat before the rails catch it
const CUP_POP = 2.4; // back.out strength of the cup pop
const FAN = [-9, 6, -7]; // degrees each note compartment fans over
const HOPS = [
  [-96, 62],
  [-58, 44],
  [-26, 70],
]; // dx, dy of each coin's hop from its cup to the tray floor
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const cabinet = document.querySelector('[data-cabinet]');
const paper = document.querySelector('[data-papersheet]');
const cups = [...document.querySelectorAll('[data-cup]')];
const notes = [...document.querySelectorAll('[data-note]')];
const coins = [...document.querySelectorAll('[data-coin]')];
const nosale = document.querySelector('.key-nosale');
const chipText = document.querySelector('[data-chip]');
const chipDot = document.querySelector('[data-dot]');

gsap.set(drawer, { y: -TRAY_TRAVEL });
cups.forEach((cup) => {
  const b = cup.getBBox();
  gsap.set(cup, { svgOrigin: `${b.x + b.width / 2} ${b.y + b.height / 2}`, scale: 0.72, y: -12 });
});
notes.forEach((note) => {
  const b = note.getBBox();
  gsap.set(note, { svgOrigin: `${b.x + b.width / 2} ${b.y + b.height / 2}` });
});

const tl = gsap.timeline({ paused: true });
tl.to(cabinet, { rotation: -1.7, y: -5, svgOrigin: '400 400', duration: 0.28, ease: 'power2.out' }, 0);
tl.to(cabinet, { rotation: 0, y: 0, duration: 0.62, ease: 'elastic.out(1, 0.5)' }, 0.28);
tl.to(drawer, { y: OVERSHOOT, duration: 1.1, ease: 'power2.inOut' }, 0.35);
tl.to(drawer, { y: 0, duration: 0.25, ease: 'power2.out' }, 1.45);
cups.forEach((cup, i) => {
  tl.to(cup, { scale: 1, y: 0, duration: 0.55, ease: `back.out(${CUP_POP})` }, 0.95 + i * 0.12);
});
notes.forEach((note, i) => {
  tl.to(note, { rotation: FAN[i], duration: 0.5, ease: 'power2.out' }, 1.15 + i * 0.12);
});
coins.forEach((coin, i) => {
  const t = 1.0 + i * 0.18;
  const [dx, dy] = HOPS[i];
  tl.to(coin, { x: dx * 0.45, y: dy * 0.45 - 34, duration: 0.2, ease: 'power2.out' }, t);
  tl.to(coin, { x: dx, y: dy, duration: 0.3, ease: 'power2.in' }, t + 0.2);
  tl.to(coin, { y: dy - 4, duration: 0.07, ease: 'power1.out' }, t + 0.5);
  tl.to(coin, { y: dy, duration: 0.06, ease: 'power1.in' }, t + 0.57);
});
tl.fromTo(paper, { y: 0 }, { y: -92, duration: 0.7, ease: 'power2.out' }, 1.05);
tl.to(nosale, { opacity: 1, duration: 0.01 }, 2.0);

const STATES = [
  [0.2, 'Drawer closed', '#c0392b'],
  [1.45, 'Kicking…', '#d98f2b'],
  [Number.POSITIVE_INFINITY, 'Open — no sale', '#1f9d55'],
];
const sync = () => {
  const state = STATES.find(([limit]) => tl.time() < limit);
  chipText.textContent = state[1];
  chipDot.style.background = state[2];
};
tl.eventCallback('onUpdate', sync);
sync();

let open = false;
nosale.addEventListener('click', () => {
  open = !open;
  if (open) tl.play();
  else tl.reverse();
});

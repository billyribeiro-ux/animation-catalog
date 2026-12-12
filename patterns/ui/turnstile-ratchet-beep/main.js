/**
 * Tripod fare gate in top view. The card waits on the reader; one tap plays a timeline that
 * flashes the green arc, releases the ratchet and sweeps the tripod through three clicks while
 * a commuter crosses the lane, then relocks and ticks the fare counter.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 105; // degrees the tripod turns for one passenger
const RATCHET_STEPS = 3; // clicks on the way round
const WALK_START = 92; // where the commuter waits at the entrance
const WALK_END = 655; // where they leave the lane, past the hub on the exit side
const SEQ = 1.85; // seconds from tap to relocked
// ---------------------------------------------------------------------------------------------

const arms = document.querySelector('[data-arms]');
const com = document.querySelector('[data-com]');
const led = document.querySelector('[data-led]');
const ledGlow = document.querySelector('[data-ledglow]');
const arc = document.querySelector('[data-arc]');
const ticks = [...document.querySelectorAll('[data-tick]')];
const fares = document.querySelector('[data-fares]');
const reader = document.querySelector('.reader');
const chipText = document.querySelector('[data-chip]');
const chipDot = document.querySelector('[data-dot]');

gsap.set(com, { x: WALK_START, y: 320 });
gsap.set(arc, { svgOrigin: '205 522' });

const tl = gsap.timeline({ paused: true });
tl.to(led, { fill: '#3ddc84', duration: 0.12 }, 0.15);
tl.to(ledGlow, { fill: 'rgba(61,220,132,0.22)', duration: 0.12 }, 0.15);
// the green arc pulses twice while the gate reads the card
tl.to(arc, { rotation: 160, duration: 1.15, ease: 'none' }, 0.2);
tl.fromTo(arc, { opacity: 0 }, { opacity: 0.9, duration: 0.16 }, 0.2);
tl.to(arc, { opacity: 0, duration: 0.18 }, 0.52);
tl.to(arc, { opacity: 0.9, duration: 0.14 }, 0.76);
tl.to(arc, { opacity: 0, duration: 0.34 }, 1.0);
// the ratchet releases and sweeps in three stepped clicks with a small settle-back each
const step = SWEEP / RATCHET_STEPS;
for (let i = 0; i < RATCHET_STEPS; i++) {
  const t = 0.4 + i * 0.38;
  tl.to(arms, { rotation: step * (i + 1) + 2.2, svgOrigin: '450 320', duration: 0.17, ease: 'power2.out' }, t);
  tl.to(arms, { rotation: step * (i + 1), duration: 0.11, ease: 'power1.out' }, t + 0.17);
  tl.fromTo(ticks[i], { opacity: 0 }, { opacity: 1, duration: 0.06, yoyo: true, repeat: 1 }, t);
}
tl.fromTo(ticks[0], { opacity: 0 }, { opacity: 1, duration: 0.06, yoyo: true, repeat: 1 }, 1.5);
// the commuter crosses along the lane, lifting just above the hub to slip between the sweeping
// arms, then back onto the lane axis and out the exit side while the gate relocks behind them
tl.to(com, { x: WALK_END, duration: 1.6, ease: 'power1.out' }, 0.45);
tl.to(com, { y: 283, duration: 0.18, ease: 'power1.inOut' }, 0.85);
tl.to(com, { y: 320, duration: 0.32, ease: 'power1.inOut' }, 1.3);
tl.to(com, { opacity: 0, duration: 0.25, ease: 'power1.out' }, 2.35);
tl.to(reader, { opacity: 1, duration: 0.01 }, SEQ - 0.01);

const STATES = [
  [0.4, 'Locked — tap card', '#e04b3a'],
  [1.5, 'Unlocked — passing', '#3ddc84'],
  [Number.POSITIVE_INFINITY, 'Relocked — fare paid', '#3ddc84'],
];
const sync = () => {
  const state = STATES.find(([limit]) => tl.time() < limit);
  chipText.textContent = state[1];
  chipDot.style.background = state[2];
  fares.textContent = tl.time() < 1.55 ? 'FARES TODAY — 0412' : 'FARES TODAY — 0413';
};
tl.eventCallback('onUpdate', sync);
sync();

let open = false;
reader.addEventListener('click', () => {
  open = !open;
  if (open) tl.play();
  else tl.reverse();
});

/**
 * Kinetic skew bounce lines: three stacked headline lines slide in from alternating sides with
 * bold directional skew, rebound past zero with a crisp counter-skew snap, settle briefly on
 * the editorial grid, and whip out into the next statement.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SETS = [
  ['BUILT FOR', 'CRISP MOTION', 'AT FULL PACE'],
  ['SHARP TYPE', 'SNAPS BACK', 'ON THE BEAT'],
  ['FAST LINES', 'FIND BALANCE', 'IN THE SNAP'],
];
const CYCLE_SECONDS = 2.45; // seconds per three-line entrance, snap, hold and exit
const LINE_STAGGER = 0.22; // seconds each stacked line trails the one above
const TRAVEL_PX = 340; // horizontal slide distance on enter and exit
const ENTRY_SKEW = 24; // degrees of directional slant during entry slide
const COUNTER_SKEW = 10; // degrees of opposite-direction counter-skew snap
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const indexLabel = document.querySelector('[data-index]');
const skewLabel = document.querySelector('[data-skew]');
const phaseLabel = document.querySelector('[data-phase]');

const easeOut = gsap.parseEase('power3.out');
const easeIn = gsap.parseEase('power3.in');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function evalLine(localSec, dir) {
  // 0.00 - 0.68: slide in with bold directional skew + horizontal overshoot
  // 0.68 - 1.18: counter-skew rebound snap to upright
  // 1.18 - 1.56: brief crisp settled hold
  // 1.56 - 2.02: directional skew exit whip
  if (localSec < 0) {
    return { x: -dir * TRAVEL_PX, skew: dir * ENTRY_SKEW, opacity: 0, phase: 'QUEUE' };
  }
  if (localSec < 0.68) {
    const t = localSec / 0.68;
    const p = easeOut(t);
    const overshoot = Math.sin(t * Math.PI) * 26 * dir;
    const x = -dir * TRAVEL_PX * (1 - p) + overshoot;
    const skew = dir * (ENTRY_SKEW * (1 - p) - COUNTER_SKEW * Math.sin(t * Math.PI * 0.92));
    return { x, skew, opacity: Math.min(1, t * 2.2), phase: 'SLIDE' };
  }
  if (localSec < 1.18) {
    const t = (localSec - 0.68) / 0.5;
    const damp = Math.exp(-t * 3.4) * Math.cos(t * Math.PI * 1.5);
    const x = dir * 18 * damp;
    const skew = -dir * COUNTER_SKEW * damp;
    return { x, skew, opacity: 1, phase: 'SNAP' };
  }
  if (localSec < 1.56) {
    return { x: 0, skew: 0, opacity: 1, phase: 'HOLD' };
  }
  if (localSec < 2.02) {
    const t = (localSec - 1.56) / 0.46;
    const p = easeIn(t);
    return {
      x: dir * TRAVEL_PX * 1.15 * p,
      skew: -dir * ENTRY_SKEW * 0.95 * p,
      opacity: Math.max(0, 1 - t * 1.1),
      phase: 'EXIT',
    };
  }
  return { x: dir * TRAVEL_PX * 1.15, skew: -dir * ENTRY_SKEW, opacity: 0, phase: 'QUEUE' };
}

function render(now) {
  const elapsed = reduced ? 1.35 : (now - startTime) / 1000;
  const setIdx = Math.floor(elapsed / CYCLE_SECONDS) % SETS.length;
  const cycleSec = elapsed % CYCLE_SECONDS;
  const words = SETS[setIdx];

  indexLabel.textContent = `SET ${String(setIdx + 1).padStart(2, '0')} / ${String(SETS.length).padStart(2, '0')}`;

  let leadSkew = 0;
  let leadPhase = 'HOLD';

  lines.forEach((line, idx) => {
    if (line.textContent !== words[idx]) line.textContent = words[idx];
    const dir = idx % 2 === 0 ? 1 : -1;
    const state = evalLine(cycleSec - idx * LINE_STAGGER, dir);
    line.style.transform = `translate3d(${state.x.toFixed(2)}px, 0, 0) skewX(${state.skew.toFixed(2)}deg)`;
    line.style.opacity = state.opacity.toFixed(3);
    if (idx === 1) {
      leadSkew = state.skew;
      leadPhase = state.phase;
    }
  });

  const sign = leadSkew >= 0 ? '+' : '-';
  skewLabel.textContent = `${sign}${Math.abs(leadSkew).toFixed(1).padStart(4, '0')}°`;
  phaseLabel.textContent = leadPhase;
}

render(performance.now());
gsap.ticker.add(() => render(performance.now()));

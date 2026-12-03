/**
 * Pendulum Scale Balance.
 *
 * A geometric balance beam pivots smoothly from left bias through equilibrium to right bias
 * as the page scrolls. Both hanging pans remain vertically plumb using direct trigonometry
 * off the beam endpoints while the mass blocks and comparative metrics counter-shift.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the balance lags behind scroll
const MAX_TILT_DEG = 15; // maximum beam angle in degrees (-left to +right)
const MIN_SHARE = 14; // minimum percentage share on either side
const MAX_SHARE = 86; // maximum percentage share on either side
const PIVOT_X = 320;
const PIVOT_Y = 152;
const BEAM_HALF = 205; // half-span of the balance beam in SVG units
const NEEDLE_LEN = 96; // length of the top equilibrium indicator needle
// ---------------------------------------------------------------------------------------------

const beamBar = document.querySelector('[data-beam-bar]');
const pinLeft = document.querySelector('[data-pin-left]');
const pinRight = document.querySelector('[data-pin-right]');
const trayLeft = document.querySelector('[data-tray-left]');
const trayRight = document.querySelector('[data-tray-right]');
const weightLeft = document.querySelector('[data-weight-left]');
const weightRight = document.querySelector('[data-weight-right]');
const needle = document.querySelector('[data-needle]');
const angleEl = document.querySelector('[data-angle]');
const stateEl = document.querySelector('[data-state]');
const leftValEl = document.querySelector('[data-left-val]');
const rightValEl = document.querySelector('[data-right-val]');
const leftBarEl = document.querySelector('[data-left-bar]');
const rightBarEl = document.querySelector('[data-right-bar]');
const knobEl = document.querySelector('[data-knob]');

function applyBalance(t) {
  // t in [0, 1]: 0 = left low (-MAX_TILT_DEG), 0.5 = level (0 deg), 1 = right low (+MAX_TILT_DEG)
  const tiltDeg = -MAX_TILT_DEG + t * (MAX_TILT_DEG * 2);
  // Negative tilt means left end drops (+y in SVG), right end rises (-y in SVG).
  const rad = (-tiltDeg * Math.PI) / 180;
  const dx = Math.cos(rad) * BEAM_HALF;
  const dy = Math.sin(rad) * BEAM_HALF;

  const lx = PIVOT_X - dx;
  const ly = PIVOT_Y + dy;
  const rx = PIVOT_X + dx;
  const ry = PIVOT_Y - dy;

  beamBar.setAttribute('x1', lx.toFixed(2));
  beamBar.setAttribute('y1', ly.toFixed(2));
  beamBar.setAttribute('x2', rx.toFixed(2));
  beamBar.setAttribute('y2', ry.toFixed(2));
  pinLeft.setAttribute('cx', lx.toFixed(2));
  pinLeft.setAttribute('cy', ly.toFixed(2));
  pinRight.setAttribute('cx', rx.toFixed(2));
  pinRight.setAttribute('cy', ry.toFixed(2));

  trayLeft.setAttribute('transform', `translate(${lx.toFixed(2)} ${ly.toFixed(2)})`);
  trayRight.setAttribute('transform', `translate(${rx.toFixed(2)} ${ry.toFixed(2)})`);

  // Needle perpendicular to beam pointing up
  const nx = PIVOT_X + Math.sin(rad) * NEEDLE_LEN;
  const ny = PIVOT_Y - Math.cos(rad) * NEEDLE_LEN;
  needle.setAttribute('x2', nx.toFixed(2));
  needle.setAttribute('y2', ny.toFixed(2));

  // Contrasting metrics and physical weight block heights
  const leftShare = Math.round(MAX_SHARE - t * (MAX_SHARE - MIN_SHARE));
  const rightShare = 100 - leftShare;
  const leftH = 16 + (leftShare / 100) * 58;
  const rightH = 16 + (rightShare / 100) * 58;

  weightLeft.setAttribute('y', (96 - leftH).toFixed(1));
  weightLeft.setAttribute('height', leftH.toFixed(1));
  weightRight.setAttribute('y', (96 - rightH).toFixed(1));
  weightRight.setAttribute('height', rightH.toFixed(1));

  leftValEl.textContent = `${leftShare}%`;
  rightValEl.textContent = `${rightShare}%`;
  gsap.set(leftBarEl, { scaleX: leftShare / 100 });
  gsap.set(rightBarEl, { scaleX: rightShare / 100 });
  gsap.set(knobEl, { left: `${t * 100}%` });

  const sign = tiltDeg > 0.05 ? '+' : '';
  angleEl.textContent = `${sign}${tiltDeg.toFixed(1)}°`;
  if (Math.abs(tiltDeg) < 2.2) {
    stateEl.textContent = 'Equilibrium';
    needle.setAttribute('stroke', '#16171a');
  } else if (tiltDeg < 0) {
    stateEl.textContent = 'Depth Heavy';
    needle.setAttribute('stroke', '#c44d2b');
  } else {
    stateEl.textContent = 'Velocity Heavy';
    needle.setAttribute('stroke', '#24527a');
  }
}

const state = { progress: 0 };
applyBalance(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyBalance(state.progress),
});

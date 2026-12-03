/**
 * Elastic Skew Marquee Strip.
 * Two opposing horizontal ribbons cruise steadily, then periodically surge forward with an
 * italic skewX shear proportional to acceleration before rebounding elastically back upright.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.6; // seconds per cruise -> surge -> elastic settle loop
const BASE_SPEED = 115; // px/s during steady upright cruise
const SURGE_SPEED = 640; // additional px/s at the peak of each acceleration burst
const MAX_SKEW = 21; // degrees of forward italic skewX during peak acceleration
const DAMPING = 6.2; // decay rate of the elastic upright rebound
const REBOUND_FREQ = 2.4; // oscillations during the upright settle phase
const WARMUP = 0.22; // seconds offset at load so motion is active immediately
// ---------------------------------------------------------------------------------------------

const primaryTrack = document.querySelector('[data-track="primary"]');
const secondaryTrack = document.querySelector('[data-track="secondary"]');
const speedEl = document.querySelector('[data-speed]');
const skewEl = document.querySelector('[data-skew]');
const stateEl = document.querySelector('[data-state]');
const meterEl = document.querySelector('[data-meter]');
const dotEl = document.querySelector('[data-dot]');

const setPrimaryX = gsap.quickSetter(primaryTrack, 'x', 'px');
const setPrimarySkew = gsap.quickSetter(primaryTrack, 'skewX', 'deg');
const setSecondaryX = gsap.quickSetter(secondaryTrack, 'x', 'px');
const setSecondarySkew = gsap.quickSetter(secondaryTrack, 'skewX', 'deg');

let primaryWidth = 1;
let secondaryWidth = 1;

function measure() {
  primaryWidth = Math.max(1, primaryTrack.firstElementChild.getBoundingClientRect().width);
  secondaryWidth = Math.max(1, secondaryTrack.firstElementChild.getBoundingClientRect().width);
}

// Analytical speed pulse and its exact integral so displacement stays accurate at any framerate.
// Pulse p(theta) = ((1 - cos(theta)) / 2)^2 = 3/8 - 1/2 cos(theta) + 1/8 cos(2*theta)
function travelAt(time) {
  const omega = (Math.PI * 2) / CYCLE;
  const theta = omega * time;
  const pulseIntegral = (0.375 * theta - 0.5 * Math.sin(theta) + 0.0625 * Math.sin(2 * theta)) / omega;
  return BASE_SPEED * time + SURGE_SPEED * pulseIntegral;
}

function pulseAt(time) {
  const theta = ((Math.PI * 2) / CYCLE) * time;
  const half = 0.5 * (1 - Math.cos(theta));
  return half * half;
}

// Forward shear rises with the surge, then snaps back upright with damped elastic overshoot.
function skewAt(time) {
  const phase = ((time % CYCLE) + CYCLE) % CYCLE / CYCLE;
  if (phase < 0.22) {
    return 0;
  }
  if (phase < 0.56) {
    const u = (phase - 0.22) / 0.34;
    const smooth = u * u * (3 - 2 * u);
    return -MAX_SKEW * smooth;
  }
  const r = (phase - 0.56) / 0.44;
  return -MAX_SKEW * Math.exp(-DAMPING * r) * Math.cos(r * Math.PI * 2 * REBOUND_FREQ);
}

function render(now) {
  const t = now + WARMUP;
  const dist = travelAt(t);
  const pulse = pulseAt(t);
  const skew = skewAt(t);

  const px = -(dist % primaryWidth);
  const sx = -secondaryWidth + ((dist * 0.58) % secondaryWidth);

  setPrimaryX(px);
  setPrimarySkew(skew);
  setSecondaryX(sx);
  setSecondarySkew(-skew * 0.55);

  const speedFactor = (BASE_SPEED + SURGE_SPEED * pulse) / BASE_SPEED;
  speedEl.textContent = `${speedFactor.toFixed(1)}x`;
  skewEl.textContent = `${skew >= 0 ? '+' : ''}${skew.toFixed(1)}°`;
  stateEl.textContent = pulse > 0.45 ? 'Surging' : Math.abs(skew) > 1.2 ? 'Rebounding' : 'Cruising';
  meterEl.style.transform = `scaleX(${Math.min(1, 0.14 + pulse * 0.86)})`;
  dotEl.style.opacity = String(0.45 + pulse * 0.55);
}

document.fonts.ready.then(() => {
  measure();
  render(0);
  gsap.ticker.add((time) => render(time));
});

window.addEventListener('resize', measure);

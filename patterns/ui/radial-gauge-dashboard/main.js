/**
 * Radial Gauge Dashboard.
 * Three 270-degree SVG arcs animate stroke-dashoffset in lockstep with interpolated numeric
 * readouts and status metadata across repeating telemetry load profiles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 80; // SVG circle radius in viewBox units
const ARC_SWEEP = 0.75; // 270-degree dial span (fraction of full circle)
const STEP_DURATION = 1.45; // seconds per profile transition
const HOLD_DURATION = 0.25; // seconds each profile holds before sweeping onward
const PROFILES = [
  {
    label: 'Baseline',
    values: [28, 134, 38.4],
    subs: ['46 °C · nominal', '98.6% L2', '0.74 ms p99'],
  },
  {
    label: 'Peak Traffic',
    values: [89, 442, 312.5],
    subs: ['71 °C · active', '96.1% L2', '1.42 ms p99'],
  },
  {
    label: 'Burst Sync',
    values: [61, 296, 184.2],
    subs: ['59 °C · steady', '97.5% L2', '1.08 ms p99'],
  },
];
const MAXIMA = [100, 512, 400]; // full-scale ceiling for each gauge
// ---------------------------------------------------------------------------------------------

const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARC_LENGTH = CIRCUMFERENCE * ARC_SWEEP;

const cards = [...document.querySelectorAll('[data-gauge]')];
const buttons = [...document.querySelectorAll('[data-profile]')];
const phaseLabel = document.querySelector('[data-phase-label]');

const gauges = cards.map((card, index) => {
  const track = card.querySelector('[data-track]');
  const arc = card.querySelector('[data-arc]');
  const glow = card.querySelector('[data-glow]');
  const valueEl = card.querySelector('[data-value]');
  const subEl = card.querySelector('[data-sub]');
  const max = MAXIMA[index];
  const decimals = index === 2 ? 1 : 0;

  track.setAttribute('stroke-dasharray', `${ARC_LENGTH.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`);
  arc.setAttribute('stroke-dasharray', `${ARC_LENGTH.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`);
  glow.setAttribute('stroke-dasharray', `${ARC_LENGTH.toFixed(2)} ${CIRCUMFERENCE.toFixed(2)}`);

  const state = { value: PROFILES[0].values[index] };

  function render() {
    const ratio = Math.max(0.02, Math.min(1, state.value / max));
    const offset = ARC_LENGTH * (1 - ratio);
    arc.setAttribute('stroke-dashoffset', offset.toFixed(2));
    glow.setAttribute('stroke-dashoffset', offset.toFixed(2));
    valueEl.textContent = decimals > 0 ? state.value.toFixed(decimals) : String(Math.round(state.value));
  }

  render();
  return { state, render, subEl };
});

function setActiveProfile(index) {
  buttons.forEach((btn, idx) => btn.classList.toggle('is-active', idx === index));
  phaseLabel.textContent = `Profile · ${PROFILES[index].label}`;
  gauges.forEach((gauge, idx) => {
    gauge.subEl.textContent = PROFILES[index].subs[idx];
  });
}

let autoLoop = null;

function buildLoop(startIndex = 0) {
  if (autoLoop) autoLoop.kill();
  const tl = gsap.timeline({ repeat: -1 });
  let cursor = 0;

  for (let step = 0; step < PROFILES.length; step++) {
    const nextIndex = (startIndex + step + 1) % PROFILES.length;
    const profile = PROFILES[nextIndex];

    tl.call(() => setActiveProfile(nextIndex), null, cursor + STEP_DURATION * 0.25);

    gauges.forEach((gauge, idx) => {
      tl.to(
        gauge.state,
        {
          value: profile.values[idx],
          duration: STEP_DURATION,
          ease: 'power2.inOut',
          onUpdate: gauge.render,
        },
        cursor
      );
    });

    cursor += STEP_DURATION + HOLD_DURATION;
  }

  autoLoop = tl;
}

buttons.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    if (autoLoop) autoLoop.kill();
    setActiveProfile(idx);
    gauges.forEach((gauge, gIdx) => {
      gsap.to(gauge.state, {
        value: PROFILES[idx].values[gIdx],
        duration: 0.9,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: gauge.render,
      });
    });
  });
});

setActiveProfile(0);
buildLoop(0);

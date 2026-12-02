/**
 * Hero live badge with a pulsing radar dot, dual staggered sonar rings, and a traveling sheen.
 *
 * Dual offset rings ensure a pulse wave is always visibly expanding at any moment, paired with
 * a subtle core breath, a pill-border light sweep, and a live request-rate readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 2.1; // seconds for one sonar ring to expand and fade out
const RING_SCALE = 3.2; // maximum scale multiplier of each expanding pulse ring
const SHEEN_DURATION = 2.6; // seconds for the sheen highlight to glide across the badge pill
const CORE_BREATH = 1.24; // peak scale of the glowing center dot
const TICK_INTERVAL = 0.45; // seconds between live telemetry counter updates
// ---------------------------------------------------------------------------------------------

const rings = gsap.utils.toArray('[data-ring]');
const core = document.querySelector('[data-core]');
const sheen = document.querySelector('[data-sheen]');
const badge = document.querySelector('[data-badge]');
const rateEl = document.querySelector('[data-rate]');
const ingestEl = document.querySelector('[data-ingest]');
const latencyEl = document.querySelector('[data-latency]');
const streamsEl = document.querySelector('[data-streams]');

// Stagger the two expanding sonar rings by half a cycle so one is always mid-expansion.
rings.forEach((ring, index) => {
  const tl = gsap.timeline({ repeat: -1 });
  tl.fromTo(
    ring,
    { scale: 1, opacity: 0.9 },
    { scale: RING_SCALE, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out' },
    0,
  );
  tl.progress(index * 0.5);
});

gsap.to(core, {
  scale: CORE_BREATH,
  duration: PULSE_DURATION * 0.5,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
});

gsap.fromTo(
  badge,
  { boxShadow: '0 0 24px rgba(34, 197, 94, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.06)' },
  {
    boxShadow: '0 0 56px rgba(34, 197, 94, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
    duration: PULSE_DURATION * 0.5,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
  },
);

gsap.fromTo(
  sheen,
  { xPercent: -170 },
  { xPercent: 420, duration: SHEEN_DURATION, ease: 'power1.inOut', repeat: -1 },
);

// Subtle deterministic telemetry drift that reinforces the "live" status without noise.
const samples = [
  [14820, 18.4, 1284],
  [15190, 17.9, 1291],
  [15410, 18.1, 1304],
  [14965, 18.6, 1289],
  [15680, 17.6, 1318],
];
let step = 0;

function tickTelemetry() {
  step = (step + 1) % samples.length;
  const [req, lat, streams] = samples[step];
  const formatted = req.toLocaleString('en-US');
  rateEl.textContent = `42 edge clusters · ${formatted} req/s`;
  ingestEl.textContent = `${formatted} /s`;
  latencyEl.textContent = `${lat.toFixed(1)} ms`;
  streamsEl.textContent = streams.toLocaleString('en-US');
}

window.setInterval(tickTelemetry, TICK_INTERVAL * 1000);

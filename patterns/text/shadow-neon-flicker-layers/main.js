/**
 * Neon flicker. Each sign is two stacked copies of the same text with static shadow stacks:
 * a glow layer (hot white core, tube colour, inner halo) and a flare layer (the big outer
 * halos). The flicker drives opacity only, so the browser blends cached layers instead of
 * re-rasterising blurred type every frame. The glow rides a slow mains wobble, buzzes with
 * jitter, and trips now and then into a strobing burst that nearly kills the tube; the flare
 * runs its own schedule and flashes while its burst is on.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUZZ = 0.3; // size of the constant brightness jitter while a layer is healthy
const BURST_MIN = 1.2; // shortest stutter burst, seconds
const BURST_MAX = 1.8; // longest stutter burst, seconds
const REST_MIN = 0.9; // quiet time before a layer can trip again, seconds
const REST_MAX = 2.0; // longest quiet stretch before a layer trips, seconds
const STROBE = 160; // ms per on/off half-cycle inside a burst
const DIM = 0.22; // what the glow drops to on the off-phase of a burst
const POWER_LO = 0.68; // trough of the whole-sign mains wobble
const POWER_HI = 1.0; // peak of the whole-sign mains wobble
const POWER_PERIOD = 2.9; // seconds for one wobble of the whole sign's brightness
// ---------------------------------------------------------------------------------------------

const state = (nextBurst) => ({ lit: 1, bursting: false, burstUntil: 0, nextBurst });

const groups = [
  {
    glow: document.querySelector('[data-sign-glow]'),
    flare: document.querySelector('[data-sign-flare]'),
    tube: state(400),
    halo: state(1600),
  },
  {
    glow: document.querySelector('[data-sub-glow]'),
    flare: document.querySelector('[data-sub-flare]'),
    tube: state(1100),
    halo: state(2300),
  },
];

function step(layer, now) {
  if (!layer.bursting && now >= layer.nextBurst) {
    layer.bursting = true;
    layer.burstUntil = now + (BURST_MIN + Math.random() * (BURST_MAX - BURST_MIN)) * 1000;
  }
  if (layer.bursting) {
    if (now >= layer.burstUntil) {
      layer.bursting = false;
      layer.lit = 1;
      layer.nextBurst = now + (REST_MIN + Math.random() * (REST_MAX - REST_MIN)) * 1000;
    } else {
      // Hard strobe on a fixed-duty square wave: the tube is either fully on or nearly out.
      layer.lit = Math.floor(now / STROBE) % 2 === 0 ? 1 : DIM;
    }
  } else {
    // Healthy: a slow wobble plus a jitter, so no two moments ever match exactly.
    const wobble = 0.9 + 0.1 * Math.sin(now * 0.031);
    layer.lit = Math.max(0.4, Math.min(1, Math.min(1, layer.lit + 0.18) * wobble + (Math.random() - 0.5) * BUZZ));
  }
}

function frame(now) {
  // Mains wobble: the whole wall's brightness rides one slow wave, so no two moments match
  // even when no layer is mid-burst.
  const power =
    POWER_LO + (POWER_HI - POWER_LO) * 0.5 * (1 + Math.sin((now / 1000) * ((Math.PI * 2) / POWER_PERIOD) + 1.2));
  groups.forEach((group) => {
    step(group.tube, now);
    step(group.halo, now);
    group.glow.style.opacity = (power * group.tube.lit).toFixed(3);
    group.flare.style.opacity = (
      group.halo.bursting ? (Math.floor(now / STROBE) % 2 === 0 ? 0.95 : 0) : 0.05 + Math.random() * 0.07
    ).toFixed(3);
  });
  requestAnimationFrame(frame);
}
groups.forEach((group) => {
  group.glow.style.opacity = '0.98';
  group.flare.style.opacity = '0.06';
});
requestAnimationFrame(frame);

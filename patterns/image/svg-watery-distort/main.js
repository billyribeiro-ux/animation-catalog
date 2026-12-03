/**
 * SVG Watery Distort.
 * Smoothly modulates the baseFrequency and displacement scale of an SVG feTurbulence +
 * feDisplacementMap filter to create fluid underwater caustics. Hovering the frame gently
 * amplifies the swell without abrupt jumps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FREQ_X_BASE = 0.011; // baseline horizontal wave frequency
const FREQ_X_SWING = 0.0055; // sinusoidal modulation on horizontal wave frequency
const FREQ_Y_BASE = 0.022; // baseline vertical ripple frequency
const FREQ_Y_SWING = 0.009; // sinusoidal modulation on vertical ripple frequency
const SCALE_BASE = 34; // baseline liquid displacement in pixels
const SCALE_SWING = 14; // breathing amplitude of the displacement swell
const FLOW_SPEED = 1.35; // angular velocity of the continuous water oscillation
const HOVER_BOOST = 18; // extra displacement amplitude when the pointer stirs the water
// ---------------------------------------------------------------------------------------------

const turb = document.querySelector('#water-turb');
const disp = document.querySelector('#water-disp');
const ampOut = document.querySelector('[data-amp]');
const waveOut = document.querySelector('[data-wave]');
const pool = document.querySelector('[data-pool]');

let hoverTarget = 0;
let hoverLevel = 0;
let lastNow = performance.now();

pool.addEventListener('pointerenter', () => {
  hoverTarget = 1;
});
pool.addEventListener('pointerleave', () => {
  hoverTarget = 0;
});

function frame(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  hoverLevel += (hoverTarget - hoverLevel) * (1 - Math.exp(-4.5 * dt));

  const t = (now / 1000) * FLOW_SPEED;
  const fx = FREQ_X_BASE + Math.sin(t) * FREQ_X_SWING;
  const fy = FREQ_Y_BASE + Math.cos(t * 0.82 + 0.6) * FREQ_Y_SWING;
  const scale = SCALE_BASE + Math.sin(t * 1.15) * SCALE_SWING + hoverLevel * HOVER_BOOST;

  turb.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
  disp.setAttribute('scale', scale.toFixed(1));

  ampOut.textContent = `${scale.toFixed(1)} px`;
  waveOut.textContent = `${fx.toFixed(3)} / ${fy.toFixed(3)}`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

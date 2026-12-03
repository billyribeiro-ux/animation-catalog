/**
 * Radial-mask iris.
 *
 * The colour print sits under a radial-gradient mask whose solid centre collapses to
 * nothing, so it is invisible while closed. Clicking the shutter tweens a progress
 * value from 0 to 1; on every update the mask radius, a blade ring and a ring of iris
 * ticks are recomputed from that value, and clicking again closes the iris back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for the iris to open or close
const EASE = 'power2.inOut';
const SOLID_STOP = 62; // percent of the radius that is fully open before the feather
const FEATHER = 100; // percent where the mask fades to nothing
const TICKS = 12; // iris tick marks around the ring
// ---------------------------------------------------------------------------------------------

const enlarger = document.querySelector('[data-enlarger]');
const print = document.querySelector('[data-print]');
const ring = document.querySelector('[data-ring]');
const ticksHost = document.querySelector('[data-ticks]');
const shutter = document.querySelector('[data-shutter]');
const label = document.querySelector('[data-label]');
const aperture = document.querySelector('[data-aperture]');
const exposure = document.querySelector('[data-exposure]');

// Radial-gradient circle radii are lengths, not percentages: measure the stage and cover it.
let coverR = 1;
function measure() {
  const { width, height } = enlarger.getBoundingClientRect();
  coverR = Math.hypot(width, height) / 2 + 2;
}
measure();
window.addEventListener('resize', measure);

const ticks = [];
for (let i = 0; i < TICKS; i++) {
  const tick = document.createElement('i');
  tick.className = 'tick';
  tick.style.transform = `rotate(${(i / TICKS) * 360}deg) translateY(-3px)`;
  ticksHost.appendChild(tick);
  ticks.push(tick);
}

const state = { p: 0 };

function apply() {
  const p = state.p;
  const r = p * coverR;
  const gradient = `radial-gradient(circle ${r.toFixed(1)}px at 50% 50%, #000 0% ${SOLID_STOP}%, transparent ${FEATHER}%)`;
  print.style.webkitMaskImage = gradient;
  print.style.maskImage = gradient;
  const ringR = r * (SOLID_STOP / 100);
  ring.style.width = ring.style.height = `${(ringR * 2).toFixed(1)}px`;
  ring.style.opacity = Math.min(1, p * 2.4).toFixed(2);
  ticksHost.style.opacity = Math.min(1, p * 2.4).toFixed(2);
  ticksHost.style.transform = `rotate(${p * 16}deg)`;
  ticksHost.style.transformOrigin = 'center';
  aperture.textContent = p < 0.01 ? 'f/16 · closed' : `f/${(16 - 13.2 * p).toFixed(1)}`;
  exposure.textContent = `${(p * 4.5).toFixed(1)}s`;
}

let open = false;
shutter.addEventListener('click', () => {
  open = !open;
  label.textContent = open ? 'Close the shutter' : 'Open the shutter';
  enlarger.classList.toggle('open', open);
  gsap.to(state, { p: open ? 1 : 0, duration: DURATION, ease: EASE, overwrite: true, onUpdate: apply });
});

apply();

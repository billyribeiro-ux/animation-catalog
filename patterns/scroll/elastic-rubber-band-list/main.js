/**
 * Elastic Rubber-Band List: list rows stretch vertical spacing and skew in proportion to
 * scroll velocity, then oscillate back to rest via a damped harmonic spring once scroll stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 9.5; // spring restoring force (higher snaps back faster)
const DAMPING = 5.2; // viscous damping (lower gives more elastic overshoot)
const MAX_SKEW = 8.5; // peak skewY in degrees at full scroll velocity
const MAX_STRETCH = 58; // peak extra px offset per row from viewport center
const MAX_SCALE_Y = 0.12; // peak vertical rubber-band elongation factor
const VELOCITY_GAIN = 0.025; // sensitivity converting scroll delta px into spring impulse
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('[data-item]')];
const meterBar = document.querySelector('[data-meter]');
const velReadout = document.querySelector('[data-vel]');

let lastScrollY = window.scrollY;
let displacement = 0; // normalized elastic state in [-1, 1]
let springVel = 0;
let lastTime = performance.now();

window.addEventListener(
  'scroll',
  () => {
    const nowY = window.scrollY;
    const delta = nowY - lastScrollY;
    lastScrollY = nowY;
    if (delta === 0) return;
    // Inject clamped impulse on scroll so both continuous wheel and programmatic jumps stretch cleanly
    const impulse = gsap.utils.clamp(-1, 1, delta * VELOCITY_GAIN);
    displacement = gsap.utils.clamp(-1, 1, displacement * 0.4 + impulse);
    springVel = gsap.utils.clamp(-3.5, 3.5, impulse * 1.8);
  },
  { passive: true },
);

function tick(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));

  // Damped harmonic spring back toward 0
  const accel = -STIFFNESS * displacement - DAMPING * springVel;
  springVel += accel * dt;
  displacement += springVel * dt;

  if (Math.abs(displacement) < 0.0008 && Math.abs(springVel) < 0.0008) {
    displacement = 0;
    springVel = 0;
  }

  const vh = window.innerHeight || 720;
  const midY = vh * 0.5;
  const skew = displacement * MAX_SKEW;
  const stretchAbs = Math.abs(displacement);

  for (let i = 0; i < items.length; i++) {
    const el = items[i];
    const rect = el.getBoundingClientRect();
    const itemCenter = rect.top + rect.height * 0.5;
    const rel = gsap.utils.clamp(-1.4, 1.4, (itemCenter - midY) / midY);
    const yOffset = rel * displacement * MAX_STRETCH;
    const scaleY = 1 + stretchAbs * MAX_SCALE_Y;
    el.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0) skewY(${skew.toFixed(2)}deg) scaleY(${scaleY.toFixed(4)})`;
  }

  meterBar.style.transform = `scaleX(${displacement.toFixed(3)})`;
  const stateLabel = stretchAbs > 0.06 ? 'STRETCH' : 'REST';
  velReadout.textContent = `${skew >= 0 ? '+' : ''}${skew.toFixed(1)}° · ${stateLabel}`;

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

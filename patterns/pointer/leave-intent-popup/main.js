/**
 * Leave-intent popup.
 *
 * Monitors upward pointer trajectory toward the top browser edge as well as `document`
 * `mouseleave` through the top edge. As the pointer climbs into the warning band (WARN_BAND_PX),
 * a subtle top-edge proximity glow ramps up; crossing EDGE_THRESHOLD while moving upward opens
 * the modal smoothly with GSAP. Dismissing the modal resets the sensor after a brief cooldown.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_THRESHOLD = 72; // px from top edge that triggers exit intent when moving upward
const WARN_BAND_PX = 250; // px from top edge where upward proximity warning appears
const MIN_UPWARD_DELTA = 14; // cumulative upward travel in px required to confirm intent
const OPEN_DURATION = 0.52; // seconds for the popup entrance animation
const COOLDOWN_MS = 1200; // milliseconds after closing before exit intent can re-trigger
// ---------------------------------------------------------------------------------------------

const backdrop = document.querySelector('[data-backdrop]');
const modal = document.querySelector('[data-modal]');
const edgeGlow = document.querySelector('[data-edge-glow]');
const edgeBanner = document.querySelector('[data-edge-banner]');
const sensorText = document.querySelector('[data-sensor]');
const sensorDot = document.querySelector('[data-dot]');
const closeBtn = document.querySelector('[data-close]');
const form = document.querySelector('[data-form]');

let isOpen = false;
let cooldownUntil = 0;
let lastY = null;
let upwardTravel = 0;

gsap.set(backdrop, { autoAlpha: 0 });
gsap.set(modal, { y: 34, scale: 0.94, opacity: 0 });

function setEdgeProximity(amount) {
  const clamped = Math.max(0, Math.min(1, amount));
  gsap.to(edgeGlow, {
    opacity: clamped,
    scaleY: 0.5 + clamped * 1.4,
    duration: 0.2,
    overwrite: 'auto',
  });
  gsap.to(edgeBanner, {
    opacity: clamped > 0.25 && !isOpen ? 1 : 0,
    y: clamped > 0.25 && !isOpen ? 0 : -18,
    duration: 0.22,
    overwrite: 'auto',
  });
}

function openPopup() {
  if (isOpen || performance.now() < cooldownUntil) return;
  isOpen = true;
  setEdgeProximity(0);
  sensorText.textContent = 'EXIT INTENT TRIGGERED';
  sensorDot.style.background = '#c44926';
  backdrop.style.pointerEvents = 'auto';

  gsap.killTweensOf([backdrop, modal]);
  gsap.to(backdrop, { autoAlpha: 1, duration: OPEN_DURATION * 0.75, ease: 'power2.out' });
  gsap.fromTo(
    modal,
    { y: 34, scale: 0.94, opacity: 0 },
    { y: 0, scale: 1, opacity: 1, duration: OPEN_DURATION, ease: 'power3.out' }
  );
}

function closePopup() {
  if (!isOpen) return;
  isOpen = false;
  cooldownUntil = performance.now() + COOLDOWN_MS;
  upwardTravel = 0;
  sensorText.textContent = 'TOP EDGE SENSOR ARMED';
  sensorDot.style.background = '#2f7d4c';
  backdrop.style.pointerEvents = 'none';

  gsap.killTweensOf([backdrop, modal]);
  gsap.to(modal, { y: 18, scale: 0.96, opacity: 0, duration: 0.28, ease: 'power2.in' });
  gsap.to(backdrop, { autoAlpha: 0, duration: 0.32, ease: 'power2.in' });
}

window.addEventListener('pointermove', (event) => {
  if (isOpen || performance.now() < cooldownUntil) return;
  const y = event.clientY;

  if (lastY !== null) {
    const dy = y - lastY;
    if (dy < 0) {
      upwardTravel += -dy;
    } else if (dy > 4) {
      upwardTravel = Math.max(0, upwardTravel - dy * 1.5);
    }
  }
  lastY = y;

  const movingUp = upwardTravel >= MIN_UPWARD_DELTA;
  if (movingUp && y <= WARN_BAND_PX) {
    const proximity = 1 - Math.max(0, (y - EDGE_THRESHOLD) / (WARN_BAND_PX - EDGE_THRESHOLD));
    setEdgeProximity(proximity);
    sensorText.textContent = 'TRAJECTORY ↑ TOP EDGE';
    sensorDot.style.background = '#d97706';
  } else {
    setEdgeProximity(0);
    sensorText.textContent = 'TOP EDGE SENSOR ARMED';
    sensorDot.style.background = '#2f7d4c';
  }

  if (movingUp && y <= EDGE_THRESHOLD) {
    openPopup();
  }
});

document.addEventListener('mouseleave', (event) => {
  if (event.clientY <= EDGE_THRESHOLD) {
    openPopup();
  }
});

closeBtn.addEventListener('click', closePopup);
backdrop.addEventListener('click', (event) => {
  if (event.target === backdrop) closePopup();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closePopup();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  closePopup();
});

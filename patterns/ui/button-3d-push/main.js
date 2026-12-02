/**
 * 3D push button with an extruded physical plinth, compressed drop shadow and latching detent.
 * Clicking drives a weighted press straight down into the housing and rebounds to an engaged
 * latched depth with an illuminated hardware indicator.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH_DEPTH = 14; // px the keycap travels down to bottom out against its plinth
const LATCH_DEPTH = 6; // px seated depth when the switch latches into its engaged state
const PRESS_DURATION = 0.68; // seconds for the weighted downward travel
const HOLD_DURATION = 0.28; // seconds the key holds at full bottom depth before latching
const REBOUND_DURATION = 0.62; // seconds to spring back to the latched detent
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-push-btn]');
const cap = document.querySelector('[data-cap]');
const shadow = document.querySelector('[data-shadow]');
const led = document.querySelector('[data-led]');
const statusEl = document.querySelector('[data-status]');
const labelEl = document.querySelector('[data-label]');
const tagEl = document.querySelector('[data-tag]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

let engaged = false;
let activeTl = null;
const travel = { value: 0 };

function updateTravel() {
  const ratio = travel.value / PUSH_DEPTH;
  gsap.set(cap, { y: travel.value });
  gsap.set(shadow, {
    y: -travel.value * 0.45,
    scaleX: 1 - ratio * 0.06,
    scaleY: 1 - ratio * 0.52,
    opacity: 1 - ratio * 0.68,
  });
  gsap.set(fill, { scaleX: ratio });
  readout.textContent = `${(ratio * 4.2).toFixed(1).padStart(4, '0')} mm`;
}

function setRestingStyle(isEngaged) {
  gsap.to(cap, {
    backgroundImage: isEngaged
      ? 'linear-gradient(180deg, #1f8a5b 0%, #156d46 100%)'
      : 'linear-gradient(180deg, #ec5f36 0%, #d84a22 100%)',
    duration: 0.35,
    ease: 'power2.out',
  });
  gsap.to('[data-plinth]', {
    backgroundImage: isEngaged
      ? 'linear-gradient(180deg, #0e4a2f 0%, #093320 100%)'
      : 'linear-gradient(180deg, #8b280e 0%, #681c08 100%)',
    duration: 0.35,
    ease: 'power2.out',
  });
  gsap.to(led, {
    backgroundColor: isEngaged ? '#24c274' : '#a49c8d',
    boxShadow: isEngaged
      ? '0 0 12px rgba(36, 194, 116, 0.8), inset 0 1px 1px rgba(255, 255, 255, 0.6)'
      : 'inset 0 1px 2px rgba(0, 0, 0, 0.35)',
    duration: 0.3,
  });
  gsap.to(fill, {
    backgroundColor: isEngaged ? '#1f8a5b' : '#d84a22',
    duration: 0.3,
  });
}

function toggleSwitch() {
  if (activeTl) activeTl.kill();
  const next = !engaged;
  engaged = next;
  btn.setAttribute('aria-pressed', String(engaged));

  activeTl = gsap.timeline({ onUpdate: updateTravel });

  if (engaged) {
    statusEl.textContent = 'Actuating';
    tagEl.textContent = 'Bottomed';
    activeTl
      .to(travel, { value: PUSH_DEPTH, duration: PRESS_DURATION, ease: 'power2.inOut' }, 0)
      .to(
        led,
        {
          backgroundColor: '#ff9f1c',
          boxShadow: '0 0 12px rgba(255, 159, 28, 0.85)',
          duration: 0.25,
        },
        0.2
      )
      .call(
        () => {
          statusEl.textContent = 'Unit #0412 Reserved';
          labelEl.textContent = 'Unit #0412 Latched';
          tagEl.textContent = 'Engaged';
          setRestingStyle(true);
        },
        null,
        PRESS_DURATION + HOLD_DURATION
      )
      .to(
        travel,
        { value: LATCH_DEPTH, duration: REBOUND_DURATION, ease: 'back.out(2.1)' },
        PRESS_DURATION + HOLD_DURATION
      );
  } else {
    statusEl.textContent = 'Releasing';
    activeTl
      .to(travel, { value: PUSH_DEPTH, duration: 0.22, ease: 'power2.in' }, 0)
      .call(() => {
        statusEl.textContent = 'Standby';
        labelEl.textContent = 'Reserve Unit M-04';
        tagEl.textContent = 'Press';
        setRestingStyle(false);
      })
      .to(travel, { value: 0, duration: 0.45, ease: 'back.out(1.8)' });
  }
}

btn.addEventListener('click', toggleSwitch);

// Subtle physical pre-depress on pointer down for direct mouse manipulation
btn.addEventListener('pointerdown', () => {
  if (activeTl && activeTl.isActive()) return;
  gsap.to(travel, {
    value: Math.min(PUSH_DEPTH, travel.value + 4),
    duration: 0.12,
    ease: 'power2.out',
    onUpdate: updateTravel,
  });
});

updateTravel();

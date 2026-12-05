/**
 * Tap-to-focus. Clicking the viewfinder snaps the four corner brackets inward onto the
 * subject, flashes a green confirmation ring, ticks the AF distance readout down to the
 * locked distance, holds, then eases the brackets back out to the wide framing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_TIME = 0.55; // seconds for the brackets to snap inward
const LOCK_SCALE = 0.56; // locked region size relative to the wide framing
const HOLD_TIME = 1.35; // seconds the lock holds before recomposing
const RELEASE_TIME = 0.75; // seconds to ease back out to the wide framing
const AF_DISTANCE = 1.24; // metres the distance readout ticks down to
const IDLE_COLOR = 'rgba(236, 243, 238, 0.66)';
const LOCK_COLOR = '#46e98d';
const HINT_COLOR = 'rgba(233, 240, 236, 0.82)';
// ---------------------------------------------------------------------------------------------

const region = document.querySelector('[data-region]');
const ring = document.querySelector('[data-ring]');
const chip = document.querySelector('[data-chip]');
const distance = document.querySelector('[data-distance]');
const hint = document.querySelector('[data-hint]');
const brackets = gsap.utils.toArray('.bracket');

const idleWidth = () => Math.min(window.innerWidth * 0.64, 900);
const idleHeight = () => Math.min(window.innerHeight * 0.6, 540);

const DIM_SHADOW = '0 0 0 9999px rgba(3, 5, 7, 0.58)';
const CLEAR_SHADOW = '0 0 0 9999px rgba(3, 5, 7, 0)';

function setWide() {
  gsap.set(region, { width: idleWidth(), height: idleHeight(), boxShadow: CLEAR_SHADOW });
}
setWide();

let cycle = null;

function focusLock() {
  if (cycle) cycle.kill();
  const wideW = idleWidth();
  const wideH = idleHeight();
  const meter = { d: 9.97 };
  const release = SNAP_TIME + HOLD_TIME;

  hint.textContent = 'LOCKING';
  distance.textContent = '9.97 m';

  cycle = gsap.timeline({
    onComplete() {
      hint.textContent = 'TAP TO FOCUS';
      cycle = null;
    },
  });

  // Snap inward and go green; spot-metering dims everything outside the region.
  cycle
    .to(region, { width: wideW * LOCK_SCALE, height: wideH * LOCK_SCALE, duration: SNAP_TIME, ease: 'power4.out' }, 0)
    .to(region, { boxShadow: DIM_SHADOW, duration: 0.4, ease: 'power2.out' }, 0)
    .to(brackets, { borderColor: LOCK_COLOR, duration: 0.26, ease: 'power2.out' }, 0)
    .to(chip, { borderColor: 'rgba(70, 233, 141, 0.55)', color: LOCK_COLOR, duration: 0.26 }, 0)
    .to(hint, { color: LOCK_COLOR, duration: 0.26 }, 0)
    .fromTo(ring, { scale: 0.32, opacity: 0.85 }, { scale: 1.55, opacity: 0, duration: 1.05, ease: 'power2.out' }, 0.16);

  // Tick the distance readout down to the locked subject.
  cycle.to(meter, {
    d: AF_DISTANCE,
    duration: 0.72,
    ease: 'power3.out',
    onUpdate() {
      distance.textContent = `${meter.d.toFixed(2)} m`;
    },
  }, 0.2);

  // Hold the lock: a second, quieter confirmation pulse and a blinking chip.
  cycle.fromTo(ring, { scale: 0.5, opacity: 0.4 }, { scale: 1.3, opacity: 0, duration: 0.85, ease: 'power2.out' }, 0.95);
  cycle.to(chip, { opacity: 0.45, duration: 0.16, yoyo: true, repeat: 5, ease: 'none' }, 0.62);

  // Recompose: brackets ease back out to the wide framing, exposure returns.
  cycle
    .to(region, { width: wideW, height: wideH, duration: RELEASE_TIME, ease: 'power3.inOut' }, release)
    .to(region, { boxShadow: CLEAR_SHADOW, duration: RELEASE_TIME * 0.8, ease: 'power2.inOut' }, release)
    .to(brackets, { borderColor: IDLE_COLOR, duration: 0.6, ease: 'power2.inOut' }, release)
    .to(chip, { borderColor: 'rgba(236, 243, 238, 0.42)', color: HINT_COLOR, opacity: 1, duration: 0.5 }, release)
    .to(hint, { color: HINT_COLOR, duration: 0.45 }, release);
}

document.querySelector('[data-viewfinder]').addEventListener('click', focusLock);

window.addEventListener('resize', () => {
  if (cycle) cycle.kill();
  cycle = null;
  gsap.set(brackets, { borderColor: IDLE_COLOR });
  gsap.set(chip, { borderColor: 'rgba(236, 243, 238, 0.42)', color: HINT_COLOR, opacity: 1 });
  gsap.set(hint, { color: HINT_COLOR });
  hint.textContent = 'TAP TO FOCUS';
  setWide();
});

/**
 * Counter-clockwise 360-degree conic clock wipe transition. Animates a hard-edged CSS
 * conic-gradient mask from 0° to 360° counter-clockwise around the viewport center while a
 * synchronized radial brass needle tracks the sweeping edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the full 360° counter-clockwise clock wipe
const START_ANGLE = 0; // starting clock angle in degrees (0 = 12 o'clock)
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('[data-panel]')];
const dial = document.querySelector('[data-dial]');
const hand = document.querySelector('[data-hand]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');

const LABELS = ['Sweep to Solar Transit', 'Return to Sidereal Cycle'];

let current = 0;
let busy = false;

function applyConicMask(el, sweptDeg) {
  const cut = Math.max(0, Math.min(360, 360 - sweptDeg));
  const value = `conic-gradient(from ${START_ANGLE}deg at 50% 50%, transparent 0deg ${cut.toFixed(2)}deg, #000 ${cut.toFixed(2)}deg 360deg)`;
  el.style.maskImage = value;
  el.style.webkitMaskImage = value;
}

function clearMask(el) {
  el.style.maskImage = 'none';
  el.style.webkitMaskImage = 'none';
}

function setResting(activeIndex) {
  const other = (activeIndex + 1) % panels.length;
  panels[activeIndex].style.zIndex = '2';
  clearMask(panels[activeIndex]);
  panels[other].style.zIndex = '1';
  applyConicMask(panels[other], 0);
  labelEl.textContent = LABELS[activeIndex];
}

function sweepClock() {
  if (busy) return;
  busy = true;

  const next = (current + 1) % panels.length;
  const outgoing = panels[current];
  const incoming = panels[next];

  outgoing.style.zIndex = '1';
  clearMask(outgoing);
  incoming.style.zIndex = '3';
  applyConicMask(incoming, 0);

  const state = { deg: 0 };
  gsap.set(hand, { rotation: START_ANGLE });

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      setResting(current);
      gsap.set(dial, { opacity: 0 });
      busy = false;
    },
  });

  tl.to(dial, { opacity: 1, duration: 0.2, ease: 'power1.out' }, 0);
  tl.to(
    state,
    {
      deg: 360,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        applyConicMask(incoming, state.deg);
        gsap.set(hand, { rotation: START_ANGLE - state.deg });
      },
    },
    0,
  );
  tl.to(dial, { opacity: 0, duration: 0.25, ease: 'power1.in' }, DURATION - 0.25);
}

setResting(current);
trigger.addEventListener('click', sweepClock);

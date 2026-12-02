/**
 * Diagonal shutter wipe.
 *
 * A 45-degree rotated rig holds parallel shutter blades that sweep closed with staggered timing,
 * swap the active full-screen view beneath the blades, then flip their transform origin to sweep
 * open in the same diagonal direction.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLADE_COUNT = 7; // number of parallel 45-degree shutter blades
const ANGLE_DEG = -45; // diagonal sweep angle in degrees
const COVER_DURATION = 0.56; // seconds for each blade to close
const REVEAL_DURATION = 0.56; // seconds for each blade to open
const BLADE_STAGGER = 0.068; // seconds between successive blades
const HOLD_OFFSET = 0.04; // brief beat between cover and reveal starts
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const rig = document.querySelector('[data-rig]');
const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const counter = document.querySelector('[data-counter]');

const LABELS = [
  { counter: '01 / 02 · Monolith', button: 'Next Monograph' },
  { counter: '02 / 02 · Pavilion', button: 'Previous Monograph' },
];

rig.style.transform = `translate(-50%, -50%) rotate(${ANGLE_DEG}deg)`;

const blades = [];
for (let i = 0; i < BLADE_COUNT; i++) {
  const blade = document.createElement('div');
  blade.className = 'blade';
  rig.appendChild(blade);
  blades.push(blade);
}

let activeIndex = 0;
let busy = false;

function activateScene(index) {
  scenes.forEach((scene, i) => {
    scene.classList.toggle('is-active', i === index);
  });
  counter.textContent = LABELS[index].counter;
  label.textContent = LABELS[index].button;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;
  const outgoing = scenes[activeIndex];
  const incoming = scenes[nextIndex];

  const coverEnd = COVER_DURATION + BLADE_STAGGER * (BLADE_COUNT - 1);
  const swapAt = coverEnd * 0.86;
  const revealAt = coverEnd + HOLD_OFFSET;

  gsap.set(blades, { scaleY: 0, transformOrigin: '50% 0%' });

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      busy = false;
    },
  });

  // Subtle outgoing drift as the shutter sweeps across
  tl.to(outgoing, { scale: 0.96, duration: coverEnd, ease: 'power2.in' }, 0);

  // Blades close in a 45-degree cascading wave
  tl.to(
    blades,
    {
      scaleY: 1.04,
      duration: COVER_DURATION,
      stagger: BLADE_STAGGER,
      ease: EASE_IN,
    },
    0,
  );

  // Swap the active scene once the blades seal the viewport
  tl.call(
    () => {
      gsap.set(outgoing, { scale: 1 });
      activateScene(nextIndex);
      gsap.set(incoming, { scale: 1.05 });
    },
    [],
    swapAt,
  );

  // Flip transform origin to bottom edge so blades continue forward along the diagonal
  tl.set(blades, { transformOrigin: '50% 100%' }, revealAt);

  // Blades open in the same staggered diagonal wave
  tl.to(
    blades,
    {
      scaleY: 0,
      duration: REVEAL_DURATION,
      stagger: BLADE_STAGGER,
      ease: EASE_OUT,
    },
    revealAt,
  );

  // Incoming scene settles smoothly into place as blades clear
  tl.to(
    incoming,
    {
      scale: 1,
      duration: REVEAL_DURATION + BLADE_STAGGER * (BLADE_COUNT - 1),
      ease: 'power3.out',
    },
    revealAt,
  );
}

trigger.addEventListener('click', runTransition);

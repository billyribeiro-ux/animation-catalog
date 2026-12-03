/**
 * Film leader flash cut transition.
 * A warm analog 35mm light-leak flash with sprocket rails, frame line and leader mark
 * blooms across the screen, swaps the active reel under peak halation, and burns away cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLASH_IN = 0.42; // seconds for the warm film burn to swell to peak
const FLASH_HOLD = 0.96; // seconds the illuminated leader frame flickers across the cut
const FLASH_OUT = 0.54; // seconds for the halation to decay onto the incoming reel
const SPROCKET_COUNT = 8; // perforations along each film edge
const JITTER_PX = 14; // subtle analog vertical gate slip during the flash
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const flash = document.querySelector('[data-flash]');
const band = document.querySelector('[data-band]');
const codeEl = document.querySelector('[data-code]');
const leftRail = document.querySelector('[data-rail-left]');
const rightRail = document.querySelector('[data-rail-right]');

for (let i = 0; i < SPROCKET_COUNT; i++) {
  const leftHole = document.createElement('div');
  leftHole.className = 'sprocket-hole';
  leftRail.appendChild(leftHole);
  const rightHole = document.createElement('div');
  rightHole.className = 'sprocket-hole';
  rightRail.appendChild(rightHole);
}

let activeIndex = 0;
let busy = false;

function swapScene(nextIndex) {
  scenes.forEach((scene, index) => {
    scene.classList.toggle('is-active', index === nextIndex);
  });
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;

  codeEl.textContent = nextIndex === 1 ? '05' : '04';
  gsap.set(flash, { autoAlpha: 0, y: 0 });
  gsap.set(band, { y: -220, opacity: 0.8 });

  const swapAt = FLASH_IN + FLASH_HOLD * 0.5;
  const decayAt = FLASH_IN + FLASH_HOLD;

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(flash, { autoAlpha: 0, y: 0 });
      busy = false;
    },
  });

  // Warm analog film-flash blooms in and flickers across the cut
  tl.to(flash, { autoAlpha: 0.96, duration: FLASH_IN, ease: 'power2.out' }, 0)
    .to(band, { y: 220, duration: FLASH_IN + FLASH_HOLD, ease: 'none' }, 0)
    .to(flash, { y: -JITTER_PX, duration: 0.14, ease: 'steps(1)' }, FLASH_IN + 0.16)
    .to(flash, { y: JITTER_PX * 0.6, duration: 0.14, ease: 'steps(1)' }, FLASH_IN + 0.42)
    .to(flash, { y: 0, duration: 0.14, ease: 'steps(1)' }, FLASH_IN + 0.7)
    .call(() => swapScene(nextIndex), null, swapAt)
    .to(flash, { autoAlpha: 0, duration: FLASH_OUT, ease: 'power2.out' }, decayAt);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});

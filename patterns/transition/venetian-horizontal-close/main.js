/**
 * Venetian horizontal close transition.
 * Ten horizontal slats rotate shut in 3D perspective from top to bottom, swap the active
 * scene while closed, and rotate open to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of horizontal Venetian blinds
const CLOSE_DURATION = 0.56; // seconds for one slat to rotate from open to shut
const OPEN_DURATION = 0.56; // seconds for one slat to rotate from shut to open
const STAGGER = 0.056; // seconds between consecutive slats top-to-bottom
const HOLD_BEAT = 0.05; // brief pause before the slats begin opening
const PERSPECTIVE = 1100; // px CSS 3D perspective depth
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const blinds = document.querySelector('[data-blinds]');

blinds.style.perspective = `${PERSPECTIVE}px`;

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  blinds.appendChild(slat);
  slats.push(slat);
}

gsap.set(slats, { rotationX: -92, autoAlpha: 0, transformOrigin: '50% 50%' });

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
  const waveSpan = (SLAT_COUNT - 1) * STAGGER;
  const closedAt = CLOSE_DURATION + waveSpan;
  const openStart = closedAt * 0.94 + HOLD_BEAT;

  gsap.set(slats, { rotationX: -92, autoAlpha: 0 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(slats, { rotationX: -92, autoAlpha: 0 });
      busy = false;
    },
  });

  tl.to(
    slats,
    {
      rotationX: 0,
      autoAlpha: 1,
      duration: CLOSE_DURATION,
      stagger: STAGGER,
      ease: 'power2.inOut',
    },
    0,
  )
    .call(() => swapScene(nextIndex), null, closedAt * 0.92)
    .to(
      slats,
      {
        rotationX: 92,
        duration: OPEN_DURATION,
        stagger: STAGGER,
        ease: 'power2.inOut',
      },
      openStart,
    )
    .to(
      slats,
      {
        autoAlpha: 0,
        duration: 0.12,
        stagger: STAGGER,
        ease: 'none',
      },
      openStart + OPEN_DURATION - 0.12,
    );
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});

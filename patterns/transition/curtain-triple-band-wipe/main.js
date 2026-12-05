/**
 * Curtain triple band wipe: three full-viewport accent bands sweep left-to-right in tight
 * staggered succession, swapping scenes while the viewport is covered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER_DURATION = 0.22; // seconds for each band to sweep across and cover the viewport
const CLEAR_DURATION = 0.24; // seconds for each band to sweep off the right edge
const STAGGER = 0.04; // seconds between the three editorial accent bands
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const bands = [...document.querySelectorAll('[data-band]')];
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let current = 0;
let busy = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0 });
gsap.set(bands, { xPercent: -100 });

function wipe() {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  trigger.textContent = next === 1 ? 'Return to Edition 01' : 'Wipe to Feature';
  status.textContent = next === 1 ? '02 / 02' : '01 / 02';

  const tl = gsap.timeline({
    onComplete: () => {
      current = next;
      busy = false;
    },
  });

  tl.set(bands, { xPercent: -100 })
    .to(bands, {
      xPercent: 0,
      duration: COVER_DURATION,
      stagger: STAGGER,
      ease: EASE,
    })
    .add(() => {
      gsap.set(scenes[current], { zIndex: 1, autoAlpha: 0 });
      gsap.set(scenes[next], { zIndex: 2, autoAlpha: 1 });
    })
    .to(bands, {
      xPercent: 100,
      duration: CLEAR_DURATION,
      stagger: STAGGER,
      ease: EASE,
    }, '+=0.02');
}

trigger.addEventListener('click', wipe);

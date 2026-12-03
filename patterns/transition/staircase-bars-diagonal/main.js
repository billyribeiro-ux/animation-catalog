/**
 * Staircase bars diagonal: seven staggered angled bars sweep diagonally across the viewport to
 * cover the outgoing view, swap scenes at full coverage, and sweep out to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_IN = 0.78; // seconds for each bar to sweep across to full cover
const SWEEP_OUT = 0.85; // seconds for each bar to clear the viewport
const STAGGER = 0.075; // seconds between adjacent bars
const EASE_IN = 'power2.inOut';
const EASE_OUT = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const bars = [...document.querySelectorAll('[data-bar]')];
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let current = 0;
let busy = false;

gsap.set(scenes[0], { zIndex: 2, autoAlpha: 1 });
gsap.set(scenes[1], { zIndex: 1, autoAlpha: 0 });
gsap.set(bars, { xPercent: -110 });

function transition() {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  trigger.textContent = next === 1 ? 'Morning Press' : 'Switch Edition';
  status.textContent = next === 1 ? '02 / 02' : '01 / 02';

  const tl = gsap.timeline({
    onComplete: () => {
      current = next;
      busy = false;
    },
  });

  tl.set(bars, { xPercent: -110 })
    .to(bars, {
      xPercent: 0,
      duration: SWEEP_IN,
      stagger: STAGGER,
      ease: EASE_IN,
    })
    .add(() => {
      gsap.set(scenes[current], { zIndex: 1, autoAlpha: 0 });
      gsap.set(scenes[next], { zIndex: 2, autoAlpha: 1 });
    })
    .to(bars, {
      xPercent: 110,
      duration: SWEEP_OUT,
      stagger: STAGGER,
      ease: EASE_OUT,
    }, '+=0.05');
}

trigger.addEventListener('click', transition);

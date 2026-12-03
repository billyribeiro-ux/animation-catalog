/**
 * Radial ring band expand: three concentric circular clip-path layers expand sequentially from
 * viewport center, forming two colored ring bands ahead of the incoming editorial view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for each ring band to expand to full viewport coverage
const STAGGER = 0.24; // seconds between the three concentric bands
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('[data-band]')];
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

let revealed = false;
let busy = false;

const maxRadius = () => Math.ceil(Math.hypot(window.innerWidth / 2, window.innerHeight / 2)) + 16;

function setClosed() {
  bands.forEach((band) => gsap.set(band, { clipPath: 'circle(0px at 50% 50%)' }));
}

setClosed();

function toggle() {
  if (busy) return;
  busy = true;
  revealed = !revealed;
  trigger.textContent = revealed ? 'Return to Issue 09' : 'Unveil Issue 10';
  status.textContent = revealed ? 'ISSUE 10' : 'ISSUE 09';

  const r = maxRadius();
  const ordered = revealed ? bands : [...bands].reverse();
  const targetClip = revealed ? `circle(${r}px at 50% 50%)` : 'circle(0px at 50% 50%)';

  gsap.to(ordered, {
    clipPath: targetClip,
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    onComplete: () => {
      busy = false;
    },
  });
}

trigger.addEventListener('click', toggle);

window.addEventListener('resize', () => {
  if (revealed && !busy) {
    const r = maxRadius();
    bands.forEach((band) => gsap.set(band, { clipPath: `circle(${r}px at 50% 50%)` }));
  }
});

/**
 * Folder tab slide-over: the incoming dossier sheet (complete with a protruding physical
 * folder tab and soft top shadow) slides upward from the bottom edge while the outgoing
 * sheet subtly recedes behind it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the dossier sheet to slide up into position
const EASE = 'power2.inOut'; // smooth physical slide curve
const RECEDE_SCALE = 0.962; // slight depth scale applied to the sheet slipping behind
const RECEDE_Y = -20; // upward drift in pixels on the outgoing sheet
const SCRIM_OPACITY = 0.22; // shadow cast onto the lower dossier as the new sheet rises
// ---------------------------------------------------------------------------------------------

const dossiers = [...document.querySelectorAll('[data-dossier]')];
const scrims = [...document.querySelectorAll('[data-scrim]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

let activeIndex = 0;
let timeline = null;

// Park the second dossier cleanly below the viewport on initial load.
gsap.set(dossiers[0], { yPercent: 0, scale: 1, zIndex: 2 });
gsap.set(dossiers[1], { yPercent: 108, scale: 1, zIndex: 1 });

function slideTo(nextIndex) {
  if (timeline) timeline.kill();

  const outgoing = dossiers[activeIndex];
  const incoming = dossiers[nextIndex];
  const outScrim = scrims[activeIndex];
  const inScrim = scrims[nextIndex];

  gsap.set(outgoing, { zIndex: 2, yPercent: 0, scale: 1, y: 0 });
  gsap.set(incoming, { zIndex: 5, yPercent: 108, scale: 1, y: 0 });
  gsap.set(outScrim, { opacity: 0 });
  gsap.set(inScrim, { opacity: 0 });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      gsap.set(incoming, { zIndex: 2, yPercent: 0, scale: 1, y: 0 });
      gsap.set(outgoing, { zIndex: 1, yPercent: 108, scale: 1, y: 0 });
      gsap.set(outScrim, { opacity: 0 });
      label.textContent = activeIndex === 0 ? 'Pull File 02 Sheet' : 'Pull File 01 Sheet';
      timeline = null;
    },
  });

  timeline
    .to(incoming, {
      yPercent: 0,
      duration: DURATION,
      ease: EASE,
    }, 0)
    .to(outgoing, {
      scale: RECEDE_SCALE,
      y: RECEDE_Y,
      duration: DURATION,
      ease: EASE,
    }, 0)
    .to(outScrim, {
      opacity: SCRIM_OPACITY,
      duration: DURATION,
      ease: EASE,
    }, 0);
}

trigger.addEventListener('click', () => {
  slideTo(1 - activeIndex);
});

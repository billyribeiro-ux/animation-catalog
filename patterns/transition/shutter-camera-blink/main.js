/**
 * Shutter camera blink transition.
 *
 * Dual-layered matte mechanical shutter blades snap vertically from the top and bottom
 * viewport edges into a crisp center blink, swap the exposed photography plates during
 * closure, and retract cleanly onto the next frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.64; // seconds for the shutter blades to snap shut
const OPEN_DURATION = 0.72; // seconds for the shutter blades to reopen
const SUB_LEAD = 0.07; // seconds the inner guide curtain leads the outer blade
const BLINK_HOLD = 0.14; // brief mechanical detent at center closure
const EASE_CLOSE = 'power3.inOut';
const EASE_OPEN = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const bladeTop = document.querySelector('[data-blade="top"]');
const bladeBottom = document.querySelector('[data-blade="bottom"]');
const subTop = document.querySelector('[data-sub="top"]');
const subBottom = document.querySelector('[data-sub="bottom"]');
const frameNum = document.querySelector('[data-frame-num]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

gsap.set([bladeTop, subTop], { yPercent: -104 });
gsap.set([bladeBottom, subBottom], { yPercent: 104 });

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];
  frameNum.textContent = nextIndex === 1 ? 'Next Frame · 02' : 'Next Frame · 01';

  const closeEnd = CLOSE_DURATION + SUB_LEAD;
  const openAt = closeEnd + BLINK_HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Fire Shutter' : 'Rewind Frame';
      busy = false;
    },
  });

  // Inner guide curtains lead the heavy matte blades to snap shut at the vertical center.
  tl.to(subTop, { yPercent: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, 0);
  tl.to(subBottom, { yPercent: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, 0);
  tl.to(bladeTop, { yPercent: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, SUB_LEAD);
  tl.to(bladeBottom, { yPercent: 0, duration: CLOSE_DURATION, ease: EASE_CLOSE }, SUB_LEAD);

  // Swap plates during the mechanical blink detent.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, closeEnd + BLINK_HOLD * 0.5);

  // Reopen the shutter blades vertically to expose the next view.
  tl.to(bladeTop, { yPercent: -104, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
  tl.to(bladeBottom, { yPercent: 104, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt);
  tl.to(subTop, { yPercent: -104, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt + SUB_LEAD);
  tl.to(subBottom, { yPercent: 104, duration: OPEN_DURATION, ease: EASE_OPEN }, openAt + SUB_LEAD);
}

trigger.addEventListener('click', runTransition);

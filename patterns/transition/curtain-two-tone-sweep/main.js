/**
 * Two-tone staggered curtain sweep transition.
 *
 * Two full-height color curtains sweep left-to-right across the viewport on a staggered
 * offset. At full coverage the underlying editorial view swaps while subtle horizontal
 * parallax carries the outgoing and incoming compositions across the threshold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER_DURATION = 0.62; // seconds for a curtain to sweep in from the left
const UNCOVER_DURATION = 0.68; // seconds for a curtain to sweep off to the right
const CURTAIN_STAGGER = 0.16; // delay between the lead and secondary color curtain
const HOLD = 0.04; // brief beat at full cover while views swap
const EASE_IN = 'power2.inOut';
const EASE_OUT = 'power2.inOut';
const PARALLAX_SHIFT = 44; // px horizontal drift on outgoing and incoming content
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const lead = document.querySelector('[data-curtain="lead"]');
const follow = document.querySelector('[data-curtain="follow"]');
const curtains = [lead, follow];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const curtainIndex = document.querySelector('[data-curtain-index]');

let activeIndex = 0;
let busy = false;

gsap.set(curtains, { xPercent: -102 });

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];
  const currentCopy = currentView.querySelector('[data-copy]');
  const currentFrame = currentView.querySelector('[data-frame]');
  const nextCopy = nextView.querySelector('[data-copy]');
  const nextFrame = nextView.querySelector('[data-frame]');

  curtainIndex.textContent = nextIndex === 1 ? 'Chapter 02' : 'Chapter 01';
  gsap.set(curtains, { xPercent: -102 });

  const swapTime = COVER_DURATION + CURTAIN_STAGGER;
  const uncoverTime = swapTime + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Next Chapter' : 'Return Chapter';
      busy = false;
    },
  });

  // Lead and follow curtains sweep across from left to cover the screen.
  tl.to(lead, { xPercent: 0, duration: COVER_DURATION, ease: EASE_IN }, 0);
  tl.to(follow, { xPercent: 0, duration: COVER_DURATION, ease: EASE_IN }, CURTAIN_STAGGER);

  // Subtle outgoing drift as the curtains advance.
  tl.to([currentCopy, currentFrame], { x: -PARALLAX_SHIFT, duration: COVER_DURATION, ease: 'power2.in' }, 0);

  // Swap views cleanly underneath the covered viewport.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
    gsap.set([currentCopy, currentFrame], { x: 0 });
    gsap.set([nextCopy, nextFrame], { x: PARALLAX_SHIFT });
  }, swapTime);

  // Both curtains continue sweeping out to the right, revealing the incoming view.
  tl.to(follow, { xPercent: 102, duration: UNCOVER_DURATION, ease: EASE_OUT }, uncoverTime);
  tl.to(lead, { xPercent: 102, duration: UNCOVER_DURATION, ease: EASE_OUT }, uncoverTime + CURTAIN_STAGGER);
  tl.to([nextCopy, nextFrame], { x: 0, duration: UNCOVER_DURATION, ease: 'power3.out' }, uncoverTime + 0.06);
}

trigger.addEventListener('click', runTransition);

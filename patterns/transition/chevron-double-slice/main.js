/**
 * Chevron double slice: two opposing angled chevron blades sweep inward from the left and
 * right viewport edges until their tips interlock at center, swap the active editorial view
 * behind the closed seam, and retract cleanly back out.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.95; // seconds for opposing chevrons to sweep inward and meet
const HOLD_DURATION = 0.14; // brief locked-seam beat while the view swaps underneath
const OPEN_DURATION = 1.05; // seconds for the chevrons to pull back out
const CLOSE_EASE = 'power3.inOut'; // inward slice curve
const OPEN_EASE = 'power3.inOut'; // outward retract curve
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const leftBlade = document.querySelector('[data-blade="left"]');
const rightBlade = document.querySelector('[data-blade="right"]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const labels = ['Slice to Cobalt Wing', 'Slice to Mach Vector'];
let current = 0;
let activeTimeline = null;

// Park blades outside the viewport before any interaction.
gsap.set(leftBlade, { xPercent: -102 });
gsap.set(rightBlade, { xPercent: 102 });

function setActive(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = labels[index];
}

function runSlice() {
  if (activeTimeline) activeTimeline.kill();

  const next = current === 0 ? 1 : 0;
  gsap.set(leftBlade, { xPercent: -102 });
  gsap.set(rightBlade, { xPercent: 102 });

  const openAt = CLOSE_DURATION + HOLD_DURATION;

  activeTimeline = gsap.timeline({
    onComplete() {
      activeTimeline = null;
    },
  });

  // Sweep opposing chevrons inward to interlock at center.
  activeTimeline.to(leftBlade, { xPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0);
  activeTimeline.to(rightBlade, { xPercent: 0, duration: CLOSE_DURATION, ease: CLOSE_EASE }, 0);

  // Swap the underlying view at full lock.
  activeTimeline.call(
    () => {
      current = next;
      setActive(current);
    },
    null,
    CLOSE_DURATION + HOLD_DURATION * 0.5,
  );

  // Retract chevrons back to the viewport edges.
  activeTimeline.to(leftBlade, { xPercent: -102, duration: OPEN_DURATION, ease: OPEN_EASE }, openAt);
  activeTimeline.to(rightBlade, { xPercent: 102, duration: OPEN_DURATION, ease: OPEN_EASE }, openAt);
}

trigger.addEventListener('click', runSlice);

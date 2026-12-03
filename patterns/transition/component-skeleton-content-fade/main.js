/**
 * Skeleton-to-content staggered crossfade.
 *
 * Each card stacks its skeleton placeholder and its real content in the same CSS Grid cell so
 * resolving from shimmer to loaded state produces zero layout shift while cards stagger into
 * sharp focus across the viewport.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE_DURATION = 1.05; // seconds for each card crossfade
const STAGGER = 0.42; // seconds between successive cards resolving
const SLIDE_Y = 14; // px upward settle on loaded content
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const slots = [...document.querySelectorAll('[data-slot]')];
const toggleBtn = document.querySelector('[data-toggle-load]');
const statusPill = document.querySelector('[data-status-pill]');
const statusText = document.querySelector('[data-status-text]');

let loaded = false;
let activeTimeline = null;

// Ensure initial content layers are parked cleanly before interaction.
slots.forEach((slot) => {
  const content = slot.querySelector('[data-content]');
  const skeleton = slot.querySelector('[data-skeleton]');
  gsap.set(content, { opacity: 0, y: SLIDE_Y, scale: 0.985 });
  gsap.set(skeleton, { opacity: 1, scale: 1 });
});

function transitionState(toLoaded) {
  if (activeTimeline) activeTimeline.kill();
  loaded = toLoaded;

  toggleBtn.textContent = loaded ? 'Replay Skeleton' : 'Load Report';
  statusPill.classList.toggle('is-live', loaded);
  statusText.textContent = loaded ? 'Snapshot live' : 'Awaiting snapshot';

  const tl = gsap.timeline({ defaults: { ease: EASE } });

  slots.forEach((slot, index) => {
    const skeleton = slot.querySelector('[data-skeleton]');
    const content = slot.querySelector('[data-content]');
    const at = index * STAGGER;

    if (loaded) {
      content.style.pointerEvents = 'auto';
      skeleton.style.pointerEvents = 'none';
      tl.to(
        skeleton,
        {
          opacity: 0,
          scale: 0.985,
          duration: FADE_DURATION * 0.85,
        },
        at
      ).to(
        content,
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: FADE_DURATION,
        },
        at + 0.08
      );
    } else {
      content.style.pointerEvents = 'none';
      skeleton.style.pointerEvents = 'auto';
      tl.to(
        content,
        {
          opacity: 0,
          y: SLIDE_Y,
          scale: 0.985,
          duration: FADE_DURATION * 0.65,
        },
        at * 0.45
      ).to(
        skeleton,
        {
          opacity: 1,
          scale: 1,
          duration: FADE_DURATION * 0.75,
        },
        at * 0.45 + 0.06
      );
    }
  });

  activeTimeline = tl;
}

toggleBtn.addEventListener('click', () => {
  transitionState(!loaded);
});

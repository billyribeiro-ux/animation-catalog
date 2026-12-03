/**
 * Blur zoom-through hero: the outgoing hero zooms forward toward the camera while dissolving
 * into soft optical blur, overlapping with the incoming hero scaling forward from a smaller
 * defocussed plane into crisp 1:1 focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 2.6; // seconds for the outgoing view to push forward into blur
const IN_START = 1.05; // seconds after click when the incoming view begins emerging
const IN_DURATION = 2.0; // seconds for the incoming view to rack into crisp focus
const OUT_SCALE = 1.34; // zoom-forward scale reached by the outgoing view
const IN_SCALE = 0.82; // starting scale of the incoming view before settling to 1
const MAX_BLUR = 14; // px peak optical blur on the outgoing view
const IN_BLUR = 10; // px starting defocus blur on the incoming view
// ---------------------------------------------------------------------------------------------

const heroes = [...document.querySelectorAll('[data-hero]')];
const ring = document.querySelector('[data-ring]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const labels = ['Push Through to Reel 02', 'Push Through to Reel 01'];
let current = 0;
let activeTimeline = null;

// Set resting state explicitly before any interaction.
gsap.set(heroes[0], { autoAlpha: 1, scale: 1, filter: 'blur(0px)', zIndex: 2 });
gsap.set(heroes[1], { autoAlpha: 0, scale: IN_SCALE, filter: `blur(${IN_BLUR}px)`, zIndex: 1 });
gsap.set(ring, { opacity: 0, scale: 0.72 });

function runFocusPush() {
  if (activeTimeline) activeTimeline.kill();

  const outgoing = heroes[current];
  const next = current === 0 ? 1 : 0;
  const incoming = heroes[next];
  current = next;
  label.textContent = labels[current];

  gsap.set(outgoing, { zIndex: 3, autoAlpha: 1, scale: 1, filter: 'blur(0px)' });
  gsap.set(incoming, { zIndex: 2, autoAlpha: 0, scale: IN_SCALE, filter: `blur(${IN_BLUR}px)` });
  gsap.set(ring, { opacity: 0, scale: 0.72 });

  activeTimeline = gsap.timeline({
    onComplete() {
      gsap.set(outgoing, { zIndex: 1, autoAlpha: 0, scale: 1, filter: 'blur(0px)' });
      gsap.set(incoming, { zIndex: 2, autoAlpha: 1, scale: 1, filter: 'blur(0px)' });
      activeTimeline = null;
    },
  });

  // Outgoing view zooms forward past the lens into soft optical blur.
  activeTimeline.to(
    outgoing,
    {
      scale: OUT_SCALE,
      filter: `blur(${MAX_BLUR}px)`,
      autoAlpha: 0,
      duration: OUT_DURATION,
      ease: 'power2.inOut',
    },
    0,
  );

  // Incoming view emerges from slightly smaller and racks cleanly into sharp focus.
  activeTimeline.to(
    incoming,
    {
      scale: 1,
      filter: 'blur(0px)',
      autoAlpha: 1,
      duration: IN_DURATION,
      ease: 'power3.out',
    },
    IN_START,
  );

  // Subtle optical focus-ring pulse across the mid-flight handoff.
  activeTimeline
    .to(ring, { opacity: 0.6, scale: 1.08, duration: 0.8, ease: 'power2.out' }, 0.15)
    .to(ring, { opacity: 0, scale: 1.38, duration: 0.9, ease: 'power2.inOut' }, 0.95);
}

trigger.addEventListener('click', runFocusPush);

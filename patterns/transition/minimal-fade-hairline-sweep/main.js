/**
 * Minimal fade hairline sweep.
 *
 * A crisp 1px glowing vertical hairline sweeps from left to right across the viewport while a
 * soft-edged linear gradient mask crossfades the incoming scene smoothly right across the beam.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the 1px hairline to sweep across the viewport
const FEATHER_PCT = 5.5; // half-width in viewport-width percent of the crossfade feather band
const COPY_SHIFT_PX = 18; // subtle horizontal settle distance on the incoming typography
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const hairline = document.querySelector('[data-hairline]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

const LABELS = ['Sweep Hairline', 'Sweep to Daylight'];
let activeIndex = 0;
let timeline = null;

function applyMask(el, xPct) {
  const solid = (xPct - FEATHER_PCT).toFixed(2);
  const clear = (xPct + FEATHER_PCT).toFixed(2);
  const grad = `linear-gradient(90deg, #000 0%, #000 ${solid}%, transparent ${clear}%, transparent 100%)`;
  el.style.maskImage = grad;
  el.style.webkitMaskImage = grad;
}

function clearMask(el) {
  el.style.maskImage = 'none';
  el.style.webkitMaskImage = 'none';
}

function setResting(index) {
  const other = 1 - index;
  clearMask(views[index]);
  clearMask(views[other]);
  gsap.set(views[index], { zIndex: 2, autoAlpha: 1 });
  gsap.set(views[other], { zIndex: 1, autoAlpha: 0 });
  gsap.set(views[index].querySelector('[data-copy]'), { x: 0 });
  gsap.set(hairline, { opacity: 0, left: '0%' });
  triggerLabel.textContent = LABELS[index];
  trigger.classList.toggle('is-dark', index === 1);
}

function sweepHairline() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];
  const incomingCopy = incoming.querySelector('[data-copy]');

  gsap.set(outgoing, { zIndex: 2, autoAlpha: 1 });
  gsap.set(incoming, { zIndex: 4, autoAlpha: 1 });
  gsap.set(incomingCopy, { x: COPY_SHIFT_PX });

  const state = { pos: -FEATHER_PCT };
  applyMask(incoming, state.pos);
  hairline.style.left = '0%';

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setResting(activeIndex);
    },
  });

  timeline.to(
    state,
    {
      pos: 100 + FEATHER_PCT,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        const clamped = Math.max(0, Math.min(100, state.pos));
        applyMask(incoming, state.pos);
        hairline.style.left = `${clamped.toFixed(2)}%`;
      },
    },
    0
  );

  // Fade the glowing 1px hairline cleanly in at the left edge and out at the right edge.
  timeline.to(hairline, { opacity: 1, duration: DURATION * 0.14, ease: 'power2.out' }, 0);
  timeline.to(
    hairline,
    { opacity: 0, duration: DURATION * 0.16, ease: 'power2.in' },
    DURATION * 0.84
  );

  // Restrained editorial settle on the incoming copy block.
  timeline.to(
    incomingCopy,
    { x: 0, duration: DURATION * 0.72, ease: 'power3.out' },
    DURATION * 0.12
  );

  triggerLabel.textContent = LABELS[nextIndex];
  trigger.classList.toggle('is-dark', nextIndex === 1);
}

setResting(activeIndex);
trigger.addEventListener('click', sweepHairline);

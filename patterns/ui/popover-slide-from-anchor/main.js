/**
 * Popover Slide From Anchor.
 * Locks the popover to the clicked trigger's bounding box and slides it outward from behind
 * the anchor edge using a synchronized clip-path wipe, vertical offset and inner-row stagger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DISTANCE = 32; // px the popover travels out from the anchor edge
const ANCHOR_GAP = 10; // resting gap in px below the anchor button
const OPEN_DURATION = 1.65; // seconds to slide the popover fully out from the anchor
const CLOSE_DURATION = 0.45; // seconds to tuck the popover back into the anchor
const ROW_STAGGER = 0.08; // seconds between staggered content rows on open
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const COPY = {
  share: { title: 'Share Q4 Brand Architecture', sub: 'Link active' },
  export: { title: 'Export Print & Web Bundle', sub: 'PDF · Tokens' },
  history: { title: 'Version Checkpoints', sub: '14 revisions' },
};

const slot = document.querySelector('[data-popover-slot]');
const card = document.querySelector('[data-popover-card]');
const rows = [...card.querySelectorAll('[data-stagger]')];
const popTitle = document.querySelector('[data-pop-title]');
const popSub = document.querySelector('[data-pop-sub]');
const triggers = [...document.querySelectorAll('[data-trigger]')];

let activeTrigger = null;
let timeline = null;

function alignToAnchor(trigger) {
  const rect = trigger.getBoundingClientRect();
  const slotW = slot.offsetWidth;
  const x = Math.max(16, Math.min(window.innerWidth - slotW - 16, rect.right - slotW));
  const y = rect.bottom + ANCHOR_GAP;
  gsap.set(slot, { x, y });
}

function openFromAnchor(trigger) {
  if (timeline) timeline.kill();
  activeTrigger = trigger;
  triggers.forEach((btn) => {
    const on = btn === trigger;
    btn.classList.toggle('is-open', on);
    btn.setAttribute('aria-expanded', String(on));
  });

  const info = COPY[trigger.dataset.trigger] || COPY.share;
  popTitle.textContent = info.title;
  popSub.textContent = info.sub;

  alignToAnchor(trigger);
  slot.classList.add('is-open');

  timeline = gsap.timeline();
  timeline.set(slot, { autoAlpha: 1 });
  timeline.fromTo(
    card,
    {
      y: -SLIDE_DISTANCE,
      scale: 0.96,
      opacity: 0.4,
      clipPath: 'inset(0% 0% 100% 0% round 14px)',
    },
    {
      y: 0,
      scale: 1,
      opacity: 1,
      clipPath: 'inset(0% 0% 0% 0% round 14px)',
      duration: OPEN_DURATION,
      ease: EASE,
    },
    0,
  );
  timeline.fromTo(
    rows,
    { y: -14, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: OPEN_DURATION * 0.55,
      stagger: ROW_STAGGER,
      ease: 'power2.out',
    },
    OPEN_DURATION * 0.18,
  );
}

function closeToAnchor() {
  if (!activeTrigger) return;
  if (timeline) timeline.kill();
  triggers.forEach((btn) => {
    btn.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
  });
  activeTrigger = null;
  slot.classList.remove('is-open');

  timeline = gsap.timeline({
    onComplete: () => gsap.set(slot, { autoAlpha: 0 }),
  });
  timeline.to(card, {
    y: -SLIDE_DISTANCE,
    scale: 0.96,
    opacity: 0,
    clipPath: 'inset(0% 0% 100% 0% round 14px)',
    duration: CLOSE_DURATION,
    ease: 'power2.in',
  });
}

triggers.forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    if (activeTrigger === trigger) {
      closeToAnchor();
    } else {
      openFromAnchor(trigger);
    }
  });
});

document.addEventListener('click', (event) => {
  if (activeTrigger && !slot.contains(event.target)) closeToAnchor();
});
window.addEventListener('resize', () => {
  if (activeTrigger) alignToAnchor(activeTrigger);
});

/**
 * Zoom card recede swap.
 *
 * On trigger, the outgoing view scales back into a rounded centered card, glides right across
 * the dark backdrop while the incoming card slides in from the left at card scale, and then
 * expands cleanly to full-bleed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // total seconds for recede, slide swap and full-bleed expand
const CARD_SCALE = 0.56; // scale of the recessed cards during the horizontal swap
const CARD_RADIUS = 24; // border radius in px while recessed
const SLIDE_OFFSET = 96; // percent horizontal travel off-center for entering/leaving cards
const EASE_SCALE = 'power3.inOut';
const EASE_SLIDE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const deckStatus = document.querySelector('[data-deck-status]');

const LABELS = ['Next Monograph', 'Previous Monograph'];
let activeIndex = 0;
let timeline = null;

function setRestingState(index) {
  const other = 1 - index;
  gsap.set(views[index], {
    zIndex: 3,
    scale: 1,
    xPercent: 0,
    borderRadius: 0,
    autoAlpha: 1,
  });
  gsap.set(views[other], {
    zIndex: 2,
    scale: CARD_SCALE,
    xPercent: -SLIDE_OFFSET,
    borderRadius: CARD_RADIUS,
    autoAlpha: 0,
  });
  triggerLabel.textContent = LABELS[index];
  deckStatus.textContent = `0${index + 1} / 02`;
}

function swapView() {
  if (timeline && timeline.isActive()) return;

  const outgoing = views[activeIndex];
  const nextIndex = 1 - activeIndex;
  const incoming = views[nextIndex];

  const tRecede = DURATION * 0.3;
  const tSlide = DURATION * 0.44;
  const tExpand = DURATION * 0.34;
  const slideStart = DURATION * 0.24;
  const expandStart = DURATION * 0.66;

  gsap.set(outgoing, { zIndex: 3, transformOrigin: '50% 50%' });
  gsap.set(incoming, {
    zIndex: 4,
    transformOrigin: '50% 50%',
    scale: CARD_SCALE,
    xPercent: -SLIDE_OFFSET,
    borderRadius: CARD_RADIUS,
    autoAlpha: 1,
  });

  timeline = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      setRestingState(activeIndex);
    },
  });

  // 1. Outgoing view recedes into a centered card.
  timeline.to(
    outgoing,
    { scale: CARD_SCALE, borderRadius: CARD_RADIUS, duration: tRecede, ease: EASE_SCALE },
    0
  );

  // 2. Outgoing card slides right while incoming card glides into center.
  timeline.to(
    outgoing,
    { xPercent: SLIDE_OFFSET, autoAlpha: 0.65, duration: tSlide, ease: EASE_SLIDE },
    slideStart
  );
  timeline.to(
    incoming,
    { xPercent: 0, duration: tSlide, ease: EASE_SLIDE },
    slideStart
  );

  // 3. Incoming card expands to full-bleed.
  timeline.to(
    incoming,
    { scale: 1, borderRadius: 0, duration: tExpand, ease: EASE_SCALE },
    expandStart
  );

  triggerLabel.textContent = LABELS[nextIndex];
  deckStatus.textContent = `0${nextIndex + 1} / 02`;
}

setRestingState(activeIndex);
trigger.addEventListener('click', swapView);

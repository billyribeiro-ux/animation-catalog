/**
 * Image trail scroll: a pinned stage where scrolling sends a trail of image plates climbing
 * a diagonal. Each new plate slides up into place a beat after the previous one, and the
 * plates behind it recede in brightness and scale, so the scroll leaves a visible wake.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the trail lags behind the scroll
const SLOT_X = 8; // vw where the first plate sits
const SLOT_Y = 60; // vh where the first plate sits
const STEP_X = 8.6; // vw between plates along the trail
const STEP_Y = -5; // vh between plates (negative: the trail climbs)
const CARD_W = 17.5; // plate width in vw
const CARD_H = 21; // plate height in vh
const ENTER = 0.16; // timeline seconds one plate takes to arrive
const STEP_T = 0.105; // timeline seconds between plate arrivals
const TRAVEL = 34; // vh a plate rises while arriving
const REST_OPACITY = 0.42; // plates settle to this once the next one lands
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

cards.forEach((card, index) => {
  card.style.left = `${SLOT_X + index * STEP_X}vw`;
  card.style.top = `${SLOT_Y + index * STEP_Y}vh`;
  card.style.width = `${CARD_W}vw`;
  card.style.height = `${CARD_H}vh`;
});

const timeline = gsap.timeline({
  defaults: { ease: 'power3.out' },
  scrollTrigger: {
    trigger: '[data-stage]',
    start: 'top top',
    end: '+=300%',
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      count.textContent = `${String(Math.min(cards.length, Math.floor(self.progress * cards.length) + 1)).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    },
  },
});

cards.forEach((card, index) => {
  const at = index * STEP_T;
  const rest = index % 2 === 0 ? -2.2 : 1.8; // resting tilt, alternating
  if (index === 0) {
    gsap.set(card, { rotation: rest });
  } else {
    timeline.fromTo(
      card,
      { y: `${TRAVEL}vh`, opacity: 0, scale: 0.92, rotation: rest * 2 },
      { y: '0vh', opacity: 1, scale: 1, rotation: rest, duration: ENTER },
      at
    );
  }
  if (index < cards.length - 1) {
    timeline.to(card, { opacity: REST_OPACITY, scale: 0.97, duration: 0.3, ease: 'power2.inOut' }, at + ENTER * 0.7);
  }
});

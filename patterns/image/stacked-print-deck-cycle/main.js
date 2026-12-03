/**
 * Stacked print deck cycle: four slightly angled studio prints rest in a layered stack and
 * cycle cleanly from front to back with a smooth lateral deal-out sweep and rear tuck.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEAL_OUT_DURATION = 1.0; // seconds for the front print to sweep laterally clear of the deck
const TUCK_BACK_DURATION = 0.95; // seconds for the dealt print to glide behind the stack
const DEAL_OFFSET_X = 275; // lateral deal-out distance in px
const DEAL_ROTATION = 13; // outward tilt angle in degrees during the lateral sweep
const SLOT_POSES = [
  { x: 0, y: 0, rotation: -2.2, scale: 1.0, zIndex: 4 },
  { x: 16, y: 12, rotation: 2.8, scale: 0.96, zIndex: 3 },
  { x: -18, y: 22, rotation: -5.4, scale: 0.92, zIndex: 2 },
  { x: 24, y: 32, rotation: 5.8, scale: 0.88, zIndex: 1 },
];
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const deck = document.querySelector('[data-deck]');
const trigger = document.querySelector('[data-trigger]');
const countEl = document.querySelector('[data-count]');
const titleEl = document.querySelector('[data-title]');
const noteEl = document.querySelector('[data-note]');

// order[0] is always the frontmost card
const order = cards.slice();
let activeIndex = 0;
let cycling = false;

function placeImmediate() {
  order.forEach((card, slot) => {
    const pose = SLOT_POSES[slot];
    gsap.set(card, {
      x: pose.x,
      y: pose.y,
      rotation: pose.rotation,
      scale: pose.scale,
      zIndex: pose.zIndex,
    });
  });
}

function updateMeta(card, index) {
  countEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  titleEl.textContent = card.dataset.name;
  noteEl.textContent = card.dataset.desc;
}

function cycleNext() {
  if (cycling) return;
  cycling = true;

  const front = order.shift();
  order.push(front);
  activeIndex = (activeIndex + 1) % cards.length;
  const nextFront = order[0];
  const backPose = SLOT_POSES[order.length - 1];

  updateMeta(nextFront, activeIndex);

  const tl = gsap.timeline({
    onComplete: () => {
      cycling = false;
    },
  });

  // Phase 1: front print deals smoothly out laterally while remaining cards step forward
  tl.to(
    front,
    {
      x: DEAL_OFFSET_X,
      y: -16,
      rotation: DEAL_ROTATION,
      scale: 0.97,
      duration: DEAL_OUT_DURATION,
      ease: 'power2.out',
    },
    0
  );

  order.slice(0, -1).forEach((card, slot) => {
    const pose = SLOT_POSES[slot];
    tl.to(
      card,
      {
        x: pose.x,
        y: pose.y,
        rotation: pose.rotation,
        scale: pose.scale,
        duration: DEAL_OUT_DURATION + 0.25,
        ease: 'power2.inOut',
      },
      0.12 + slot * 0.06
    );
  });

  // Swap z-order once the front print has cleared the stack edge
  tl.call(
    () => {
      order.forEach((card, slot) => {
        gsap.set(card, { zIndex: SLOT_POSES[slot].zIndex });
      });
    },
    null,
    DEAL_OUT_DURATION
  );

  // Phase 2: dealt print glides cleanly back into the rear slot
  tl.to(
    front,
    {
      x: backPose.x,
      y: backPose.y,
      rotation: backPose.rotation,
      scale: backPose.scale,
      duration: TUCK_BACK_DURATION,
      ease: 'power2.inOut',
    },
    DEAL_OUT_DURATION
  );
}

placeImmediate();
updateMeta(order[0], activeIndex);

deck.addEventListener('click', cycleNext);
trigger.addEventListener('click', (event) => {
  event.stopPropagation();
  cycleNext();
});

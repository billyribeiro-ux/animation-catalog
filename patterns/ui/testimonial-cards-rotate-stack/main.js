/**
 * Testimonial cards rotating through a layered physical stack.
 *
 * Clicking Next swings the front card out along a left arc, swaps its z-index at the
 * midpoint so it tucks cleanly behind the deck, and promotes every remaining card one slot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OUT_DURATION = 1.18; // seconds for the front card to swing clear of the stack
const BACK_DURATION = 0.92; // seconds for the outgoing card to tuck behind the deck
const SWING_X = 215; // px horizontal arc distance while rotating out of the stack
const SWING_Y = -46; // px upward lift at the apex of the swing
const SWING_ANGLE = 16; // degrees the outgoing card tilts mid-flight
const SLOT_STEP = { x: 24, y: 18, rot: 4.5, scale: 0.048 }; // visual offset per stack depth
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const nextBtn = document.querySelector('[data-next]');
const prevBtn = document.querySelector('[data-prev]');
const counter = document.querySelector('[data-counter]');
const dots = [...document.querySelectorAll('[data-dots] span')];

// Order holds card indices from front (0) to back (length - 1).
let order = cards.map((_, i) => i);
let busy = false;

function slotPose(depth) {
  return {
    x: depth * SLOT_STEP.x,
    y: depth * SLOT_STEP.y,
    rotation: depth * SLOT_STEP.rot,
    scale: 1 - depth * SLOT_STEP.scale,
    opacity: Math.max(0.58, 1 - depth * 0.13),
    zIndex: (cards.length - depth) * 10,
  };
}

function layoutInstant() {
  order.forEach((cardIndex, depth) => {
    gsap.set(cards[cardIndex], slotPose(depth));
  });
  syncIndicators();
}

function syncIndicators() {
  const frontIndex = order[0];
  counter.textContent = `${String(frontIndex + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
  dots.forEach((dot, i) => dot.classList.toggle('active', i === frontIndex));
}

function rotateNext() {
  if (busy) return;
  busy = true;

  const outgoingIndex = order.shift();
  order.push(outgoingIndex);
  const outgoing = cards[outgoingIndex];
  const backPose = slotPose(cards.length - 1);

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // Phase 1: front card peels out along a tilted arc while cards behind step up smoothly.
  tl.to(
    outgoing,
    {
      x: SWING_X,
      y: SWING_Y,
      rotation: SWING_ANGLE,
      scale: 0.95,
      duration: OUT_DURATION,
      ease: 'sine.inOut',
    },
    0
  );

  order.slice(0, -1).forEach((cardIndex, depth) => {
    const pose = slotPose(depth);
    tl.to(
      cards[cardIndex],
      {
        x: pose.x,
        y: pose.y,
        rotation: pose.rotation,
        scale: pose.scale,
        opacity: pose.opacity,
        duration: OUT_DURATION * 0.95,
        ease: 'power2.out',
      },
      0.22 + depth * 0.06
    );
  });

  // Midpoint: swap z-indices cleanly so the returning card slides behind the new front card.
  tl.call(
    () => {
      order.slice(0, -1).forEach((cardIndex, depth) => {
        gsap.set(cards[cardIndex], { zIndex: (cards.length - depth) * 10 });
      });
      gsap.set(outgoing, { zIndex: 5 });
      syncIndicators();
    },
    null,
    OUT_DURATION
  );

  // Phase 2: outgoing card settles into the back slot of the deck.
  tl.to(
    outgoing,
    {
      x: backPose.x,
      y: backPose.y,
      rotation: backPose.rotation,
      scale: backPose.scale,
      opacity: backPose.opacity,
      duration: BACK_DURATION,
      ease: 'power2.inOut',
    },
    OUT_DURATION
  );
}

function rotatePrev() {
  if (busy) return;
  busy = true;

  const incomingIndex = order.pop();
  order.unshift(incomingIndex);
  const incoming = cards[incomingIndex];
  const frontPose = slotPose(0);

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tl.to(
    incoming,
    {
      x: SWING_X * 0.9,
      y: SWING_Y * 0.8,
      rotation: SWING_ANGLE * 0.85,
      scale: 0.95,
      opacity: 1,
      duration: OUT_DURATION * 0.7,
      ease: 'power2.inOut',
    },
    0
  )
    .call(() => {
      order.forEach((cardIndex, depth) => {
        gsap.set(cards[cardIndex], { zIndex: (cards.length - depth) * 10 });
      });
      syncIndicators();
    })
    .to(incoming, { ...frontPose, duration: BACK_DURATION * 0.75, ease: 'power3.out' });

  order.slice(1).forEach((cardIndex, idx) => {
    const pose = slotPose(idx + 1);
    tl.to(cards[cardIndex], { ...pose, duration: 0.7, ease: 'power2.out' }, 0.25);
  });
}

layoutInstant();

nextBtn.addEventListener('click', rotateNext);
prevBtn.addEventListener('click', rotatePrev);
cards.forEach((card) => {
  card.addEventListener('click', () => {
    if (cards[order[0]] === card) rotateNext();
  });
});

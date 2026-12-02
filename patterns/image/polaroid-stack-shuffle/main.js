/**
 * Polaroid stack shuffle: deals the top framed instant print out to the side, flips its resting
 * tilt angle at the apex, swaps its z-index behind the pile, and tucks it cleanly to the back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEAL_OUT_SEC = 0.72; // seconds to slide the top print out to the side
const TUCK_BACK_SEC = 0.72; // seconds to arc the dealt print behind the stack
const HOLD_SEC = 0.14; // brief beat between consecutive shuffles
const DEAL_X = 248; // horizontal deal-out distance in px
const DEAL_Y = -24; // slight upward lift at the apex in px
const REST_TILTS = [-4.2, 3.6, -2.4, 4.8, -1.6]; // alternating resting angles per slot
const PRINTS = [
  { src: '/assets/abstract-05.jpg', title: 'Dunes at Last Light', sub: 'SX-70 Film · Exposure 01' },
  { src: '/assets/abstract-01.jpg', title: 'Chromatic Horizon', sub: '600 Color · Exposure 02' },
  { src: '/assets/depth-color.jpg', title: 'Ridge Over Mist', sub: 'Instant Matte · Exposure 03' },
  { src: '/assets/abstract-02.jpg', title: 'Arcs in Daylight', sub: 'SX-70 Film · Exposure 04' },
  { src: '/assets/abstract-08.jpg', title: 'Tile Courtyard', sub: '600 Color · Exposure 05' },
];
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const stackEl = document.querySelector('[data-stack]');
const titleEl = document.querySelector('[data-title]');
const subEl = document.querySelector('[data-sub]');
const counterEl = document.querySelector('[data-counter]');
const dealBtn = document.querySelector('[data-deal]');

const cards = PRINTS.map((item, i) => {
  const card = document.createElement('article');
  card.className = 'polaroid';
  card.innerHTML = `
    <div class="polaroid-photo"><img src="${item.src}" alt="${item.title}" /></div>
    <div class="polaroid-chin">
      <span class="polaroid-caption">${item.title}</span>
      <span class="polaroid-num">NO.${String(i + 1).padStart(2, '0')}</span>
    </div>
  `;
  stackEl.appendChild(card);
  return { el: card, ...item, index: i };
});

// Order array holds card indices from front (0) to back (length - 1).
let order = cards.map((_, i) => i);
let dealing = false;
let timer = null;

function slotProps(rank) {
  return {
    x: rank * -6,
    y: rank * 7,
    scale: 1 - rank * 0.028,
    rotation: REST_TILTS[rank % REST_TILTS.length],
    zIndex: cards.length - rank,
  };
}

function updateMeta(frontCard) {
  titleEl.textContent = frontCard.title;
  subEl.textContent = frontCard.sub;
  counterEl.textContent = `${String(frontCard.index + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
}

function layoutInstant() {
  order.forEach((cardIdx, rank) => {
    gsap.set(cards[cardIdx].el, slotProps(rank));
  });
  updateMeta(cards[order[0]]);
}

function dealNext() {
  if (dealing) return;
  dealing = true;
  if (timer) timer.kill();

  const topIdx = order[0];
  const topCard = cards[topIdx];
  const currentTilt = REST_TILTS[0];
  const flippedTilt = currentTilt < 0 ? 11.5 : -11.5;

  // Promote remaining cards one slot forward as soon as the top print clears out.
  const nextOrder = [...order.slice(1), topIdx];
  const backSlot = slotProps(cards.length - 1);

  const tl = gsap.timeline({
    onComplete() {
      order = nextOrder;
      dealing = false;
      timer = gsap.delayedCall(HOLD_SEC, dealNext);
    },
  });

  // 1. Deal top print smoothly out to the side while flipping its tilt.
  tl.to(
    topCard.el,
    {
      x: DEAL_X,
      y: DEAL_Y,
      rotation: flippedTilt,
      scale: 1.03,
      duration: DEAL_OUT_SEC,
      ease: 'power2.inOut',
    },
    0,
  );

  // 2. Lift the upcoming cards smoothly into their promoted stack slots.
  nextOrder.slice(0, -1).forEach((cardIdx, newRank) => {
    const props = slotProps(newRank);
    tl.to(
      cards[cardIdx].el,
      {
        x: props.x,
        y: props.y,
        scale: props.scale,
        rotation: props.rotation,
        zIndex: props.zIndex,
        duration: 0.62,
        ease: 'power3.out',
      },
      DEAL_OUT_SEC * 0.42 + newRank * 0.04,
    );
  });

  // Update metadata as the next print surfaces.
  tl.call(() => updateMeta(cards[nextOrder[0]]), null, DEAL_OUT_SEC * 0.55);

  // 3. Drop dealt print behind the stack at the apex, then tuck it smoothly to the back.
  tl.set(topCard.el, { zIndex: 0 }, DEAL_OUT_SEC);
  tl.to(
    topCard.el,
    {
      x: backSlot.x,
      y: backSlot.y,
      scale: backSlot.scale,
      rotation: backSlot.rotation,
      duration: TUCK_BACK_SEC,
      ease: 'power3.inOut',
    },
    DEAL_OUT_SEC,
  );
  tl.set(topCard.el, { zIndex: backSlot.zIndex }, DEAL_OUT_SEC + TUCK_BACK_SEC);
}

layoutInstant();
// Start the first shuffle shortly after load so capture frames catch both deal-out and tuck-back.
timer = gsap.delayedCall(0.32, dealNext);

stackEl.addEventListener('click', dealNext);
dealBtn.addEventListener('click', dealNext);

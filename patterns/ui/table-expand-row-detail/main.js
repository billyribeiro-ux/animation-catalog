/**
 * Table expand row detail: each summary <tr> pairs with a full-width colspan detail <tr>
 * containing an overflow-clipped wrapper. Clicking a row opens the wrapper smoothly to its
 * measured scrollHeight, rotates the chevron 90 degrees, staggers three nested detail cards
 * and sweeps the shipment's corridor progress bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.45; // seconds to expand the colspan detail wrapper
const COLLAPSE_DURATION = 0.6; // seconds to collapse an open detail row
const CARD_DURATION = 0.72; // seconds for each detail column card to rise in
const CARD_STAGGER = 0.14; // seconds between the three detail cards
const CARD_OFFSET = 0.58; // seconds after click when detail cards begin entering
const PROGRESS_DURATION = 0.9; // seconds for the corridor route meter to fill
const EASE = 'power2.inOut'; // curve for wrapper height and chevron rotation
// ---------------------------------------------------------------------------------------------

const heads = [...document.querySelectorAll('[data-row-head]')];
const timelines = new WeakMap();
let openHead = null;

function getParts(head) {
  const detailRow = document.querySelector(`[data-detail-row="${head.dataset.pair}"]`);
  return {
    detailRow,
    clip: detailRow.querySelector('[data-clip]'),
    chev: head.querySelector('[data-chev]'),
    cards: detailRow.querySelectorAll('[data-col-item]'),
    fill: detailRow.querySelector('[data-fill]'),
  };
}

heads.forEach((head) => {
  const { clip, chev, cards, fill } = getParts(head);
  gsap.set(clip, { height: 0 });
  gsap.set(chev, { rotation: 0 });
  gsap.set(cards, { autoAlpha: 0, y: 14 });
  gsap.set(fill, { scaleX: 0 });
});

function collapse(head) {
  const prev = timelines.get(head);
  if (prev) prev.kill();

  const { detailRow, clip, chev, cards, fill } = getParts(head);
  head.classList.remove('is-open');
  head.setAttribute('aria-expanded', 'false');

  const tl = gsap.timeline({
    onComplete: () => detailRow.classList.add('is-collapsed'),
  });
  tl.to(cards, { autoAlpha: 0, y: 8, duration: COLLAPSE_DURATION * 0.4, ease: 'power2.in' }, 0)
    .to(fill, { scaleX: 0, duration: COLLAPSE_DURATION * 0.4, ease: 'power2.in' }, 0)
    .to(clip, { height: 0, duration: COLLAPSE_DURATION, ease: EASE }, 0.08)
    .to(chev, { rotation: 0, duration: COLLAPSE_DURATION * 0.85, ease: EASE }, 0);
  timelines.set(head, tl);
}

function expand(head) {
  const prev = timelines.get(head);
  if (prev) prev.kill();

  const { detailRow, clip, chev, cards, fill } = getParts(head);
  const targetHeight = clip.scrollHeight;
  const routeProgress = Number(fill.dataset.progress || 0.5);

  head.classList.add('is-open');
  head.setAttribute('aria-expanded', 'true');
  detailRow.classList.remove('is-collapsed');

  const tl = gsap.timeline();
  tl.to(
    clip,
    {
      height: targetHeight,
      duration: EXPAND_DURATION,
      ease: EASE,
      onComplete: () => gsap.set(clip, { height: 'auto' }),
    },
    0,
  )
    .to(chev, { rotation: 90, duration: EXPAND_DURATION * 0.78, ease: EASE }, 0)
    .fromTo(
      cards,
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: CARD_DURATION, stagger: CARD_STAGGER, ease: 'power3.out' },
      CARD_OFFSET,
    )
    .fromTo(
      fill,
      { scaleX: 0 },
      { scaleX: routeProgress, duration: PROGRESS_DURATION, ease: 'power2.out' },
      CARD_OFFSET + 0.35,
    );
  timelines.set(head, tl);
}

function toggle(head) {
  if (openHead === head) {
    collapse(head);
    openHead = null;
    return;
  }
  if (openHead) collapse(openHead);
  expand(head);
  openHead = head;
}

heads.forEach((head) => {
  head.addEventListener('click', () => toggle(head));
  head.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle(head);
    }
  });
});

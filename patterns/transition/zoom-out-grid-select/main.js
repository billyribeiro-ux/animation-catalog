/**
 * Zoom-out grid select transition.
 *
 * Zooms the full-viewport view out into a 2x2 spatial overview grid, shifts the focus highlight
 * to the neighboring room tile, and zooms smoothly into the newly selected view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_OUT_DURATION = 0.72; // seconds to pull back to 2x2 overview
const SELECT_HOLD = 0.62; // seconds spent shifting focus inside the 2x2 grid
const ZOOM_IN_DURATION = 0.82; // seconds to dive into the target tile
const OVERVIEW_SCALE = 0.43; // scale of the 200vw x 200vh world in overview mode
const CARD_PULLBACK = 0.93; // inner card scale during overview to create gutters
// ---------------------------------------------------------------------------------------------

const world = document.querySelector('[data-world]');
const cards = [...document.querySelectorAll('[data-card]')];
const dots = [...document.querySelectorAll('.dot')];
const overviewHeader = document.querySelector('[data-overview-header]');
const overviewTarget = document.querySelector('[data-overview-target]');
const roomLabel = document.querySelector('[data-room-label]');
const btnLabel = document.querySelector('[data-btn-label]');
const trigger = document.querySelector('[data-trigger]');

const ROOMS = [
  { col: 0, row: 0, code: '01', name: 'Meridian' },
  { col: 1, row: 0, code: '02', name: 'Solstice' },
  { col: 0, row: 1, code: '03', name: 'Equinox' },
  { col: 1, row: 1, code: '04', name: 'Zenith' },
];

let active = 0;
let busy = false;

function tileOffset(index) {
  const { col, row } = ROOMS[index];
  return {
    x: -col * window.innerWidth,
    y: -row * window.innerHeight,
  };
}

function overviewOffset() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return {
    x: (w - w * 2 * OVERVIEW_SCALE) / 2,
    y: (h - h * 2 * OVERVIEW_SCALE) / 2 + h * 0.015,
  };
}

function updateHud(index) {
  const cur = ROOMS[index];
  const next = ROOMS[(index + 1) % ROOMS.length];
  roomLabel.textContent = `${cur.code} / ${cur.name}`;
  btnLabel.textContent = `Zoom to ${next.code} · ${next.name}`;
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
}

function snapTo(index) {
  const pos = tileOffset(index);
  gsap.set(world, { x: pos.x, y: pos.y, scale: 1 });
  gsap.set(cards, { scale: 1, opacity: 1, borderRadius: 0 });
  cards.forEach((c) => c.classList.remove('is-focused'));
  updateHud(index);
}

snapTo(0);

function navigateNext() {
  if (busy) return;
  busy = true;

  const from = active;
  const to = (active + 1) % ROOMS.length;
  const overview = overviewOffset();
  const dest = tileOffset(to);

  overviewTarget.textContent = `Selecting ${ROOMS[to].code} / ${ROOMS[to].name}`;
  cards.forEach((c, i) => c.classList.toggle('is-focused', i === from));

  const tl = gsap.timeline({
    onComplete() {
      active = to;
      cards.forEach((c) => c.classList.remove('is-focused'));
      updateHud(to);
      busy = false;
    },
  });

  // Phase 1: zoom out into the 2x2 overview grid.
  tl.to(
    world,
    { x: overview.x, y: overview.y, scale: OVERVIEW_SCALE, duration: ZOOM_OUT_DURATION, ease: 'power3.inOut' },
    0
  )
    .to(
      cards,
      { scale: CARD_PULLBACK, borderRadius: 22, duration: ZOOM_OUT_DURATION, ease: 'power3.inOut' },
      0
    )
    .to(
      cards.filter((_, i) => i !== from),
      { opacity: 0.62, duration: ZOOM_OUT_DURATION * 0.8 },
      0.1
    )
    .to(overviewHeader, { opacity: 1, duration: 0.32, ease: 'power2.out' }, ZOOM_OUT_DURATION * 0.55);

  // Phase 2: shift focus ring and elevation to the neighboring tile.
  const shiftAt = ZOOM_OUT_DURATION + 0.08;
  tl.call(() => {
    cards[from].classList.remove('is-focused');
    cards[to].classList.add('is-focused');
    updateHud(to);
  }, null, shiftAt)
    .to(cards[from], { opacity: 0.55, scale: CARD_PULLBACK - 0.015, duration: SELECT_HOLD * 0.7, ease: 'power2.out' }, shiftAt)
    .to(cards[to], { opacity: 1, scale: CARD_PULLBACK + 0.03, duration: SELECT_HOLD * 0.75, ease: 'power2.out' }, shiftAt);

  // Phase 3: zoom back into the newly selected tile.
  const zoomInAt = ZOOM_OUT_DURATION + SELECT_HOLD;
  tl.to(overviewHeader, { opacity: 0, duration: 0.25 }, zoomInAt)
    .to(
      world,
      { x: dest.x, y: dest.y, scale: 1, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' },
      zoomInAt
    )
    .to(
      cards,
      { scale: 1, opacity: 1, borderRadius: 0, duration: ZOOM_IN_DURATION, ease: 'power3.inOut' },
      zoomInAt
    );
}

trigger.addEventListener('click', navigateNext);

window.addEventListener('resize', () => {
  if (!busy) snapTo(active);
});

/**
 * Swipe-to-actions with a slot takeover. Sliding a row left fans the action tiles out from the
 * right edge in lockstep with the row's edge; past a threshold the row snaps open. Tapping a
 * tile floods the whole slot in its colour, then Flip refolds the remaining rows over the gap.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const TILE_W = 74; // width of one action tile
const TILE_GAP = 8; // gap between tiles
const OPEN_AT = 132; // travel past which the row snaps open
const SNAP_TIME = 0.3; // seconds the snap-open tween takes
const FLOOD_TIME = 0.34; // seconds the tapped tile takes to flood the slot
const REFOLD_TIME = 0.55; // seconds the remaining rows take to refold
// ---------------------------------------------------------------------------------------------

const MAX_OPEN = TILE_W * 3 + TILE_GAP * 2;
const inbox = document.querySelector('[data-inbox]');
const slots = [...inbox.querySelectorAll('.slot')];
const counterEl = document.querySelector('[data-count]');
let remaining = slots.length;

gsap.set(inbox.querySelectorAll('.tiles'), { x: MAX_OPEN });

const setOpen = (slot, open) => {
  slot.classList.toggle('open', open);
  gsap.to(slot.querySelector('.msg'), { x: open ? -MAX_OPEN : 0, duration: SNAP_TIME, ease: 'power3.out', overwrite: 'auto' });
  gsap.to(slot.querySelector('.tiles'), { x: 0, duration: SNAP_TIME, ease: 'power3.out', overwrite: 'auto' });
};

const take = (slot, tile) => {
  if (slot.dataset.gone) return;
  slot.dataset.gone = '1';
  const card = slot.querySelector('.msg');
  const marks = tile.querySelectorAll('svg, span');
  gsap.timeline()
    .to(card, { x: -MAX_OPEN - 26, autoAlpha: 0, duration: 0.16, ease: 'power2.in' }, 0)
    .to(marks, { autoAlpha: 0, duration: 0.14 }, 0)
    .to(tile, { scaleX: slot.clientWidth / TILE_W, transformOrigin: 'right center', duration: FLOOD_TIME, ease: 'power3.in' })
    .add(() => {
      const state = Flip.getState('.slot');
      gsap.set(slot, { height: 0, marginBottom: 0 });
      Flip.from(state, { duration: REFOLD_TIME, ease: 'power3.inOut', onComplete: () => slot.remove() });
      remaining -= 1;
      counterEl.textContent = remaining;
    });
};

slots.forEach((slot) => {
  const card = slot.querySelector('.msg');
  const tiles = slot.querySelector('.tiles');
  let drag = null;

  card.addEventListener('pointerdown', (event) => {
    if (slot.dataset.gone || drag) return;
    event.preventDefault();
    drag = { startX: event.clientX, base: gsap.getProperty(card, 'x'), moved: false };
    card.setPointerCapture(event.pointerId);
    card.classList.add('dragging');
  });

  card.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 4) drag.moved = true;
    let x = drag.base + dx;
    if (x > 0) x *= 0.28;
    const over = x + MAX_OPEN;
    if (over < 0) x = -MAX_OPEN + over * 0.28;
    const p = gsap.utils.clamp(0, 1, -x / MAX_OPEN);
    // The tiles ride the row's edge exactly, so the reveal reads as one surface opening.
    gsap.set(card, { x });
    gsap.set(tiles, { x: (1 - p) * MAX_OPEN });
    drag.x = x;
  });

  const release = () => {
    if (!drag) return;
    card.classList.remove('dragging');
    const open = -drag.x >= OPEN_AT;
    setOpen(slot, open);
    drag = null;
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);

  slot.querySelectorAll('.tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      if (slot.classList.contains('open')) take(slot, tile);
    });
  });
});

inbox.addEventListener('dragstart', (event) => event.preventDefault());

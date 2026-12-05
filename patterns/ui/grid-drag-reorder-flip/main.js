/**
 * Grid drag-reorder with FLIP. The pressed tile follows the pointer while every tile it
 * slides across is displaced live: Flip records the others before each DOM move and animates
 * the difference. On release the dragged tile FLIPs from under the pointer into its slot.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_TIME = 0.36; // seconds a displaced neighbour takes to its new cell
const SWAP_EASE = 'power2.out';
const SETTLE_TIME = 0.55; // seconds the released tile takes to dock
const SETTLE_EASE = 'power3.inOut';
const LIFT_SCALE = 1.05; // scale of the tile while it is dragged
const GAP_PAD = 14; // px of forgiveness around each tile when testing a swap
const MAX_TILT = 9; // degrees of velocity tilt while dragging
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('.grid');
const tiles = [...grid.querySelectorAll('.tile')];
let drag = null;

function others(except) {
  return tiles.filter((tile) => tile !== except);
}

function startDrag(event, tile) {
  if (drag) return;
  event.preventDefault();
  tile.setPointerCapture(event.pointerId);
  const rect = tile.getBoundingClientRect();
  drag = {
    tile,
    ox: event.clientX - rect.left,
    oy: event.clientY - rect.top,
    slotLeft: rect.left,
    slotTop: rect.top,
    lastX: event.clientX,
    vx: 0,
    over: null,
  };
  tile.classList.add('dragging');
  gsap.killTweensOf(tile);
  gsap.set(tile, { zIndex: 30 });
  gsap.to(tile, { scale: LIFT_SCALE, duration: 0.25, ease: 'power2.out' });
}

function onMove(event) {
  if (!drag) return;
  const { tile } = drag;
  const dx = event.clientX - drag.lastX;
  drag.lastX = event.clientX;
  drag.vx = drag.vx * 0.82 + dx * 14;
  const x = event.clientX - drag.ox - drag.slotLeft;
  const y = event.clientY - drag.oy - drag.slotTop;
  const tilt = gsap.utils.clamp(-MAX_TILT, MAX_TILT, drag.vx * 0.02);
  gsap.set(tile, { x, y, rotation: tilt });

  // Which cell is the dragged tile's centre over? Displace that neighbour live.
  const rect = tile.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const target = others(tile).find((other) => {
    const box = other.getBoundingClientRect();
    return (
      cx > box.left - GAP_PAD && cx < box.right + GAP_PAD && cy > box.top - GAP_PAD && cy < box.bottom + GAP_PAD
    );
  });
  if (!target || target === drag.over) return;
  drag.over = target;

  const box = target.getBoundingClientRect();
  const state = Flip.getState(others(tile));
  if (cx + cy < box.left + box.width / 2 + (box.top + box.height / 2)) grid.insertBefore(tile, target);
  else grid.insertBefore(tile, target.nextSibling);

  // The DOM move re-slots the dragged tile too; re-anchor its transform so it stays put.
  const px = gsap.getProperty(tile, 'x');
  const py = gsap.getProperty(tile, 'y');
  const moved = tile.getBoundingClientRect();
  drag.slotLeft = moved.left - px;
  drag.slotTop = moved.top - py;
  gsap.set(tile, {
    x: event.clientX - drag.ox - drag.slotLeft,
    y: event.clientY - drag.oy - drag.slotTop,
  });

  Flip.from(state, { duration: SWAP_TIME, ease: SWAP_EASE });
}

function onUp() {
  if (!drag) return;
  const { tile } = drag;
  drag = null;
  tile.classList.remove('dragging');
  tile.style.zIndex = '';
  const state = Flip.getState(tile);
  gsap.set(tile, { x: 0, y: 0, rotation: 0, scale: 1 });
  Flip.from(state, { duration: SETTLE_TIME, ease: SETTLE_EASE });
}

tiles.forEach((tile) => {
  tile.addEventListener('pointerdown', (event) => startDrag(event, tile));
});
window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);

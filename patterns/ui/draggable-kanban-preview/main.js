/**
 * Draggable Kanban Preview.
 * Pressing a task card lifts it with shadow and directional tilt, opens a dashed drop slot
 * inside the target column as the pointer glides across, and settles cleanly into the slot
 * upon release.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_SCALE = 1.045; // scale factor while a card is lifted
const LIFT_Y = -8; // upward float offset in px on pickup
const MAX_TILT = 4.2; // maximum drag rotation in degrees
const SETTLE_DURATION = 0.34; // seconds to glide into the destination slot on drop
// ---------------------------------------------------------------------------------------------

const columns = [...document.querySelectorAll('[data-column]')];
let activeDrag = null;

function updateCounts() {
  columns.forEach((col) => {
    const count = col.querySelectorAll('[data-card]').length;
    col.querySelector('[data-count]').textContent = String(count);
  });
}

function setTargetColumn(targetCol, slotHeight) {
  columns.forEach((col) => {
    const isTarget = col === targetCol;
    col.classList.toggle('is-target', isTarget);
    const slot = col.querySelector('[data-drop-slot]');
    gsap.to(slot, {
      height: isTarget ? slotHeight : 0,
      opacity: isTarget ? 1 : 0,
      marginBottom: isTarget ? 4 : 0,
      duration: 0.24,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

function columnUnderPoint(clientX) {
  let closest = columns[0];
  let bestDist = Infinity;
  for (const col of columns) {
    const rect = col.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const dist = Math.abs(clientX - center);
    if (dist < bestDist) {
      bestDist = dist;
      closest = col;
    }
  }
  return closest;
}

function beginDrag(card, event) {
  if (activeDrag) return;
  const rect = card.getBoundingClientRect();
  const originCol = card.closest('[data-column]');

  const ghost = document.createElement('div');
  ghost.className = 'ghost-slot';
  ghost.style.height = `${rect.height}px`;
  card.after(ghost);

  card.classList.add('is-dragging');
  card.style.position = 'fixed';
  card.style.left = `${rect.left}px`;
  card.style.top = `${rect.top}px`;
  card.style.width = `${rect.width}px`;
  card.style.margin = '0';

  gsap.to(card, {
    scale: LIFT_SCALE,
    y: LIFT_Y,
    rotation: 1.6,
    duration: 0.2,
    ease: 'power2.out',
  });

  activeDrag = {
    card,
    ghost,
    originCol,
    targetCol: originCol,
    startX: event.clientX,
    startY: event.clientY,
    lastX: event.clientX,
    slotHeight: rect.height,
  };
}

function moveDrag(event) {
  if (!activeDrag) return;
  const { card, originCol, startX, startY, slotHeight } = activeDrag;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;
  const vx = event.clientX - activeDrag.lastX;
  activeDrag.lastX = event.clientX;

  const tilt = gsap.utils.clamp(-MAX_TILT, MAX_TILT, vx * 0.45 + Math.sign(dx || 1) * 1.8);
  gsap.set(card, { x: dx, y: LIFT_Y + dy });
  gsap.to(card, { rotation: tilt, duration: 0.18, ease: 'power2.out', overwrite: 'auto' });

  const hoveredCol = columnUnderPoint(event.clientX);
  const nextTarget = hoveredCol !== originCol ? hoveredCol : null;
  if (nextTarget !== activeDrag.targetCol) {
    activeDrag.targetCol = nextTarget;
    setTargetColumn(nextTarget, slotHeight);
  }
}

function endDrag() {
  if (!activeDrag) return;
  const { card, ghost, originCol, targetCol } = activeDrag;
  activeDrag = null;

  const destinationCol = targetCol || originCol;
  const destList = destinationCol.querySelector('[data-list]');
  const destSlot = destinationCol.querySelector('[data-drop-slot]');

  const targetRect = targetCol ? destSlot.getBoundingClientRect() : ghost.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();

  gsap.to(card, {
    x: `+=${targetRect.left - cardRect.left}`,
    y: `+=${targetRect.top - cardRect.top}`,
    scale: 1,
    rotation: 0,
    duration: SETTLE_DURATION,
    ease: 'power3.out',
    onComplete() {
      card.classList.remove('is-dragging');
      card.style.position = '';
      card.style.left = '';
      card.style.top = '';
      card.style.width = '';
      card.style.margin = '';
      gsap.set(card, { clearProps: 'transform' });

      if (targetCol) {
        destSlot.after(card);
      } else {
        ghost.replaceWith(card);
      }
      ghost.remove();
      setTargetColumn(null, 0);
      updateCounts();
    },
  });
}

document.querySelectorAll('[data-card]').forEach((card) => {
  card.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    beginDrag(card, event);
  });
});

window.addEventListener('pointermove', moveDrag);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

/**
 * Kanban card drag between columns with ambient float drift.
 *
 * Grabbing any card lifts it into a fixed floating layer with velocity-coupled tilt and a
 * continuous gentle ambient float drift while held. As the pointer crosses into another
 * column, a dashed placeholder moves to the insertion slot and sibling cards shift smoothly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_SCALE = 1.04; // scale of the lifted card while held
const TILT_FACTOR = 0.22; // degrees of rotation per pixel of horizontal velocity
const MAX_TILT = 8; // max velocity tilt angle in degrees
const DRIFT_AMP_Y = 4; // vertical ambient float amplitude (px) while dragging
const DRIFT_AMP_ROT = 1.4; // rotational ambient sway (deg) while dragging
const DRIFT_FREQ = 3.2; // ambient drift frequency (rad/s)
const SETTLE_DURATION = 0.34; // seconds for a card to settle into its destination slot
// ---------------------------------------------------------------------------------------------

const columns = [...document.querySelectorAll('.column')];
const statusEl = document.querySelector('[data-status]');

let drag = null;

function updateCounts() {
  columns.forEach((col) => {
    const count = col.querySelectorAll('.kanban-card').length;
    col.querySelector('[data-count]').textContent = String(count);
  });
}

function getColumnAt(clientX, clientY) {
  for (const col of columns) {
    const rect = col.getBoundingClientRect();
    if (clientX >= rect.left - 12 && clientX <= rect.right + 12 && clientY >= rect.top - 40 && clientY <= rect.bottom + 40) {
      return col;
    }
  }
  return drag ? drag.activeCol : columns[0];
}

function positionGhostInColumn(col, clientY) {
  const list = col.querySelector('.card-list');
  const cards = [...list.querySelectorAll('.kanban-card')];
  let insertBefore = null;
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    if (clientY < rect.top + rect.height * 0.5) {
      insertBefore = card;
      break;
    }
  }
  const prevTops = new Map(cards.map((c) => [c, c.getBoundingClientRect().top]));
  if (insertBefore) {
    list.insertBefore(drag.ghost, insertBefore);
  } else {
    list.appendChild(drag.ghost);
  }
  cards.forEach((c) => {
    const delta = prevTops.get(c) - c.getBoundingClientRect().top;
    if (Math.abs(delta) > 0.5) {
      gsap.fromTo(c, { y: delta }, { y: 0, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
    }
  });
}

function startDrag(card, event) {
  if (drag) return;
  const rect = card.getBoundingClientRect();
  const originCol = card.closest('.column');

  const ghost = document.createElement('div');
  ghost.className = 'ghost-slot';
  ghost.style.height = `${rect.height}px`;
  card.parentElement.insertBefore(ghost, card);

  document.body.appendChild(card);
  card.classList.add('is-dragging');
  Object.assign(card.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    margin: '0',
  });

  drag = {
    card,
    ghost,
    activeCol: originCol,
    startX: event.clientX,
    startY: event.clientY,
    targetX: 0,
    targetY: 0,
    curX: 0,
    curY: 0,
    velX: 0,
    startedAt: performance.now(),
  };

  originCol.classList.add('is-target');
  statusEl.textContent = `Moving ${card.querySelector('.card-id').textContent}`;
  gsap.to(card, { scale: LIFT_SCALE, duration: 0.22, ease: 'power2.out' });
}

function moveDrag(event) {
  if (!drag) return;
  const nextX = event.clientX - drag.startX;
  const nextY = event.clientY - drag.startY;
  drag.velX = nextX - drag.targetX;
  drag.targetX = nextX;
  drag.targetY = nextY;

  const col = getColumnAt(event.clientX, event.clientY);
  if (col !== drag.activeCol) {
    drag.activeCol.classList.remove('is-target');
    drag.activeCol = col;
    col.classList.add('is-target');
    statusEl.textContent = `Drop into ${col.querySelector('.col-title').textContent.trim()}`;
  }
  positionGhostInColumn(col, event.clientY);
}

function endDrag() {
  if (!drag) return;
  const { card, ghost, activeCol } = drag;
  const targetRect = ghost.getBoundingClientRect();
  const currentRect = card.getBoundingClientRect();
  const colName = activeCol.querySelector('.col-title').textContent.trim();

  activeCol.classList.remove('is-target');
  drag = null;

  gsap.to(card, {
    x: `+=${targetRect.left - currentRect.left}`,
    y: `+=${targetRect.top - currentRect.top}`,
    rotation: 0,
    scale: 1,
    duration: SETTLE_DURATION,
    ease: 'power3.out',
    onComplete() {
      card.classList.remove('is-dragging');
      card.style.cssText = '';
      gsap.set(card, { clearProps: 'transform' });
      ghost.replaceWith(card);
      updateCounts();
      statusEl.textContent = `Placed in ${colName}`;
    },
  });
}

document.querySelectorAll('.kanban-card').forEach((card) => {
  card.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startDrag(card, e);
  });
});

window.addEventListener('pointermove', moveDrag);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

// Smooth follow plus ambient drift while held so the card feels weightless in mid-air.
gsap.ticker.add((time) => {
  if (!drag) return;
  drag.curX += (drag.targetX - drag.curX) * 0.28;
  drag.curY += (drag.targetY - drag.curY) * 0.28;
  drag.velX *= 0.84;

  const elapsed = time;
  const driftY = Math.sin(elapsed * DRIFT_FREQ) * DRIFT_AMP_Y;
  const driftRot = Math.cos(elapsed * DRIFT_FREQ * 0.85) * DRIFT_AMP_ROT;
  const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, drag.velX * TILT_FACTOR));

  gsap.set(drag.card, {
    x: drag.curX,
    y: drag.curY + driftY,
    rotation: tilt + driftRot,
  });
});

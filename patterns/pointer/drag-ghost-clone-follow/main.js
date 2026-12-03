/**
 * Drag ghost clone follow: dragging any tile locks the original item crisply to the nearest
 * magnetic grid slot while a translucent ghost clone follows the pointer on a wall-clock
 * elastic spring, connected by a live dashed tether showing the separation vector.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5;
const ROWS = 2;
const TILE_SIZE = 184; // px width and height of each square grid tile
const TILE_GAP = 16; // px gutter between grid slots
const SPRING_STIFFNESS = 26; // elastic spring pull toward the pointer (higher = snappier)
const SPRING_DAMPING = 5.8; // viscous spring damping (lower = more elastic bounce)
const SNAP_DURATION = 0.28; // seconds for the original tile to snap into its new slot
// ---------------------------------------------------------------------------------------------

const STRIDE = TILE_SIZE + TILE_GAP;
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E'];

const board = document.querySelector('[data-board]');
const tiles = [...document.querySelectorAll('[data-tile]')];
const ghost = document.querySelector('[data-ghost]');
const slotHighlight = document.querySelector('[data-slot-highlight]');
const tetherLine = document.querySelector('[data-tether-line]');
const tetherOrig = document.querySelector('[data-tether-orig]');
const tetherGhost = document.querySelector('[data-tether-ghost]');
const telemetry = document.querySelector('[data-telemetry]');

const slotName = (col, row) => `${COL_LETTERS[col]}${row + 1}`;

// Initial grid layout for all tiles
tiles.forEach((tile) => {
  const col = Number(tile.dataset.col);
  const row = Number(tile.dataset.row);
  gsap.set(tile, { x: col * STRIDE, y: row * STRIDE });
});

const drag = {
  active: false,
  releasing: false,
  tile: null,
  grabX: 0,
  grabY: 0,
  targetX: 0,
  targetY: 0,
  ghostX: 0,
  ghostY: 0,
  velX: 0,
  velY: 0,
};

function findTileAt(col, row, exclude) {
  return tiles.find(
    (item) => item !== exclude && Number(item.dataset.col) === col && Number(item.dataset.row) === row,
  );
}

function updateSlotBadge(tile, col, row) {
  const badge = tile.querySelector('[data-slot-badge]');
  if (badge) badge.textContent = slotName(col, row);
}

function snapOriginalTo(tile, col, row) {
  const prevCol = Number(tile.dataset.col);
  const prevRow = Number(tile.dataset.row);
  if (prevCol === col && prevRow === row) return;

  // Swap cleanly if another tile already occupies the destination slot
  const occupant = findTileAt(col, row, tile);
  if (occupant) {
    occupant.dataset.col = String(prevCol);
    occupant.dataset.row = String(prevRow);
    updateSlotBadge(occupant, prevCol, prevRow);
    gsap.to(occupant, {
      x: prevCol * STRIDE,
      y: prevRow * STRIDE,
      duration: SNAP_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  tile.dataset.col = String(col);
  tile.dataset.row = String(row);
  updateSlotBadge(tile, col, row);

  gsap.to(tile, {
    x: col * STRIDE,
    y: row * STRIDE,
    duration: SNAP_DURATION,
    ease: 'back.out(1.6)',
    overwrite: 'auto',
  });
  gsap.to(slotHighlight, {
    x: col * STRIDE,
    y: row * STRIDE,
    duration: 0.2,
    ease: 'power2.out',
    overwrite: 'auto',
  });
}

function populateGhost(tile) {
  ghost.innerHTML = tile.innerHTML;
  const tint = document.createElement('div');
  tint.className = 'ghost-tint';
  ghost.appendChild(tint);
  ghost.className = `ghost-clone${tile.classList.contains('tile-type') ? ' tile-type' : ''}`;
}

function startDrag(tile, event) {
  event.preventDefault();
  const rect = board.getBoundingClientRect();
  const col = Number(tile.dataset.col);
  const row = Number(tile.dataset.row);
  const originX = col * STRIDE;
  const originY = row * STRIDE;

  drag.active = true;
  drag.releasing = false;
  drag.tile = tile;
  drag.grabX = event.clientX - (rect.left + originX);
  drag.grabY = event.clientY - (rect.top + originY);
  drag.targetX = originX;
  drag.targetY = originY;
  drag.ghostX = originX;
  drag.ghostY = originY;
  drag.velX = 0;
  drag.velY = 0;

  tile.classList.add('is-snapped');
  populateGhost(tile);
  gsap.killTweensOf(ghost);
  gsap.set(ghost, { x: originX, y: originY - 12, opacity: 0.84, scale: 1.04, rotation: 0 });
  gsap.set(slotHighlight, { x: originX, y: originY, opacity: 1 });
  tetherLine.setAttribute('opacity', '0.9');
  tetherOrig.setAttribute('opacity', '1');
  tetherGhost.setAttribute('opacity', '1');
}

function moveDrag(event) {
  if (!drag.active || !drag.tile) return;
  const rect = board.getBoundingClientRect();
  const rawX = event.clientX - rect.left - drag.grabX;
  const rawY = event.clientY - rect.top - drag.grabY;

  drag.targetX = Math.max(-60, Math.min((COLS - 1) * STRIDE + 60, rawX));
  drag.targetY = Math.max(-50, Math.min((ROWS - 1) * STRIDE + 50, rawY));

  const snapCol = Math.max(0, Math.min(COLS - 1, Math.round(drag.targetX / STRIDE)));
  const snapRow = Math.max(0, Math.min(ROWS - 1, Math.round(drag.targetY / STRIDE)));
  snapOriginalTo(drag.tile, snapCol, snapRow);
}

function endDrag() {
  if (!drag.active || !drag.tile) return;
  const tile = drag.tile;
  const destX = Number(tile.dataset.col) * STRIDE;
  const destY = Number(tile.dataset.row) * STRIDE;

  drag.active = false;
  drag.releasing = true;
  drag.targetX = destX;
  drag.targetY = destY;

  tile.classList.remove('is-snapped');
  gsap.to(slotHighlight, { opacity: 0, duration: 0.24, ease: 'power2.out' });
  gsap.to(ghost, {
    opacity: 0,
    scale: 0.98,
    duration: 0.34,
    ease: 'power2.out',
    onComplete() {
      drag.releasing = false;
      tetherLine.setAttribute('opacity', '0');
      tetherOrig.setAttribute('opacity', '0');
      tetherGhost.setAttribute('opacity', '0');
    },
  });
  telemetry.innerHTML = `ORIGINAL SNAPPED TO <strong>${slotName(Number(tile.dataset.col), Number(tile.dataset.row))}</strong> · READY TO DRAG`;
}

tiles.forEach((tile) => {
  tile.addEventListener('pointerdown', (event) => startDrag(tile, event));
});
window.addEventListener('pointermove', moveDrag);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

// Fixed-substep spring integrator so elastic ghost lag behaves identically at any framerate
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (drag.active || drag.releasing) {
    const subSteps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      const ax = (drag.targetX - drag.ghostX) * SPRING_STIFFNESS - drag.velX * SPRING_DAMPING;
      const ay = (drag.targetY - drag.ghostY) * SPRING_STIFFNESS - drag.velY * SPRING_DAMPING;
      drag.velX += ax * h;
      drag.velY += ay * h;
      drag.ghostX += drag.velX * h;
      drag.ghostY += drag.velY * h;
    }

    const tilt = Math.max(-13, Math.min(13, drag.velX * 0.015));
    const lift = drag.active ? -14 : 0;
    gsap.set(ghost, {
      x: drag.ghostX,
      y: drag.ghostY + lift,
      rotation: tilt,
    });

    if (drag.tile) {
      const col = Number(drag.tile.dataset.col);
      const row = Number(drag.tile.dataset.row);
      const ox = col * STRIDE + TILE_SIZE * 0.5;
      const oy = row * STRIDE + TILE_SIZE * 0.5;
      const gx = drag.ghostX + TILE_SIZE * 0.5;
      const gy = drag.ghostY + lift + TILE_SIZE * 0.5;
      const midX = (ox + gx) * 0.5;
      const midY = (oy + gy) * 0.5 - 24;

      tetherLine.setAttribute('d', `M ${gx.toFixed(1)} ${gy.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${ox.toFixed(1)} ${oy.toFixed(1)}`);
      tetherOrig.setAttribute('cx', ox.toFixed(1));
      tetherOrig.setAttribute('cy', oy.toFixed(1));
      tetherGhost.setAttribute('cx', gx.toFixed(1));
      tetherGhost.setAttribute('cy', gy.toFixed(1));

      if (drag.active) {
        const lag = Math.round(Math.hypot(ox - gx, oy - gy));
        telemetry.innerHTML = `ORIGINAL SNAPPED → <strong>${slotName(col, row)}</strong> · GHOST LAG <strong>${lag}PX</strong>`;
      }
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

/**
 * Drag-to-snap alignment guides.
 *
 * While the card is dragged, each of its edges (left / centre / right, top / middle / bottom) is
 * tested against every guide harvested from the neighbouring blocks and the artboard frame.
 * Within SNAP_DIST of a guide the card locks to it; the lock survives until the pointer travels
 * BREAK_DIST further, which is what makes the snap feel sticky like a real design tool. A locked
 * axis flashes its dashed guide line, tints the card's border and lights the status chip.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_DIST = 16; // px: how close an edge must be to lock onto a guide
const BREAK_DIST = 40; // px of pointer travel that breaks a locked snap
// ---------------------------------------------------------------------------------------------

const artboard = document.querySelector('[data-artboard]');
const widget = document.querySelector('[data-widget]');
const vGuide = document.querySelector('[data-guide-v]');
const hGuide = document.querySelector('[data-guide-h]');
const coords = document.querySelector('[data-coords]');
const snapChip = document.querySelector('[data-snap]');

const W = widget.offsetWidth;
const H = widget.offsetHeight;
const SHARES = [0, 0.5, 1]; // left edge, centre, right edge

// Harvest vertical and horizontal guides from every block plus the artboard itself.
const vx = [];
const hy = [];
const addGuide = (list, value) => {
  if (!list.some((v) => Math.abs(v - value) < 3)) list.push(value);
};
document.querySelectorAll('.block').forEach((block) => {
  addGuide(vx, block.offsetLeft);
  addGuide(vx, block.offsetLeft + block.offsetWidth / 2);
  addGuide(vx, block.offsetLeft + block.offsetWidth);
  addGuide(hy, block.offsetTop);
  addGuide(hy, block.offsetTop + block.offsetHeight / 2);
  addGuide(hy, block.offsetTop + block.offsetHeight);
});
addGuide(vx, 0);
addGuide(vx, artboard.clientWidth / 2);
addGuide(vx, artboard.clientWidth);
addGuide(hy, 0);
addGuide(hy, artboard.clientHeight / 2);
addGuide(hy, artboard.clientHeight);

const pos = { x: 620, y: 390 };
const apply = () => {
  widget.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
};
const report = () => {
  coords.textContent = `x ${Math.round(pos.x)} · y ${Math.round(pos.y)}`;
};
apply();
report();

// Closest (guide, edge) pair within SNAP_DIST of the proposed position on one axis.
const nearest = (proposed, size, guides) => {
  let best = null;
  guides.forEach((g) => {
    SHARES.forEach((share) => {
      const d = g - (proposed + share * size);
      if (Math.abs(d) <= SNAP_DIST && (!best || Math.abs(d) < Math.abs(best.d))) best = { g, d };
    });
  });
  return best;
};

let drag = null;

widget.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  widget.setPointerCapture(event.pointerId);
  drag = { grabX: event.clientX - pos.x, grabY: event.clientY - pos.y, anchorX: 0, anchorY: 0, snapX: null, snapY: null };
  widget.classList.add('dragging');
});

widget.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const px = event.clientX - drag.grabX;
  const py = event.clientY - drag.grabY;

  if (drag.snapX && Math.abs(px - drag.anchorX) > BREAK_DIST) drag.snapX = null;
  if (!drag.snapX) {
    const hit = nearest(px, W, vx);
    if (hit) {
      drag.snapX = hit;
      drag.anchorX = px;
    }
  }
  if (drag.snapY && Math.abs(py - drag.anchorY) > BREAK_DIST) drag.snapY = null;
  if (!drag.snapY) {
    const hit = nearest(py, H, hy);
    if (hit) {
      drag.snapY = hit;
      drag.anchorY = py;
    }
  }

  pos.x = drag.snapX ? px + drag.snapX.d : px;
  pos.y = drag.snapY ? py + drag.snapY.d : py;
  apply();
  report();

  if (drag.snapX) {
    vGuide.classList.add('on');
    vGuide.style.transform = `translateX(${drag.snapX.g}px)`;
  } else {
    vGuide.classList.remove('on');
  }
  if (drag.snapY) {
    hGuide.classList.add('on');
    hGuide.style.transform = `translateY(${drag.snapY.g}px)`;
  } else {
    hGuide.classList.remove('on');
  }
  const locked = Boolean(drag.snapX || drag.snapY);
  widget.classList.toggle('snapped', locked);
  snapChip.classList.toggle('on', locked);
  snapChip.textContent = locked ? 'SNAPPED' : 'SNAP';
});

const release = () => {
  drag = null;
  widget.classList.remove('dragging', 'snapped');
  vGuide.classList.remove('on');
  hGuide.classList.remove('on');
  snapChip.classList.remove('on');
  snapChip.textContent = 'SNAP';
};
widget.addEventListener('pointerup', release);
widget.addEventListener('pointercancel', release);

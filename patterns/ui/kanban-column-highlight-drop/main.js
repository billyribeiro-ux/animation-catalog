/**
 * Kanban column drop-target highlight.
 *
 * Dragging a card over any lane lights up that column with a sweeping top accent bar,
 * luminous border, pointer-tracked radial spotlight and an expanding dashed drop zone,
 * while dimming sibling lanes to make the destination unmistakable.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HIGHLIGHT_DURATION = 0.28; // seconds for column highlight transitions
const DIM_OPACITY = 0.56; // opacity of non-targeted columns during a drag
const ACTIVE_SCALE = 1.018; // subtle scale boost on the highlighted drop column
const BANNER_HEIGHT = 56; // px height of the expanding drop zone banner
const CARD_TILT = 3.5; // degrees of lift tilt while carrying a card
// ---------------------------------------------------------------------------------------------

const columns = [...document.querySelectorAll('.drop-col')];
const laneLabelEl = document.querySelector('[data-lane-label]');

let drag = null;
let highlightedCol = null;

function setColumnHighlight(activeCol) {
  if (highlightedCol === activeCol) return;
  highlightedCol = activeCol;

  laneLabelEl.textContent = activeCol ? activeCol.dataset.label : 'None';

  columns.forEach((col) => {
    const isHit = col === activeCol;
    const bar = col.querySelector('.col-accent-bar');
    const glow = col.querySelector('.col-glow');
    const banner = col.querySelector('.drop-banner');
    const rgb = getComputedStyle(col).getPropertyValue('--col-rgb').trim();

    gsap.to(col, {
      opacity: activeCol ? (isHit ? 1 : DIM_OPACITY) : 1,
      scale: isHit ? ACTIVE_SCALE : 1,
      borderColor: isHit ? `rgba(${rgb}, 0.85)` : 'rgba(255, 255, 255, 0.08)',
      boxShadow: isHit ? `0 0 0 1px rgba(${rgb}, 0.35), 0 24px 60px -22px rgba(${rgb}, 0.42)` : '0 0 0 0 rgba(0, 0, 0, 0)',
      duration: HIGHLIGHT_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });

    gsap.to(bar, {
      scaleX: isHit ? 1 : 0,
      duration: HIGHLIGHT_DURATION,
      ease: 'power3.out',
      overwrite: 'auto',
    });

    gsap.to(glow, {
      opacity: isHit ? 1 : 0,
      duration: HIGHLIGHT_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });

    gsap.to(banner, {
      height: isHit ? BANNER_HEIGHT : 0,
      opacity: isHit ? 1 : 0,
      marginBottom: isHit ? 14 : 0,
      duration: HIGHLIGHT_DURATION,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
}

function updateCounts() {
  columns.forEach((col) => {
    col.querySelector('[data-count]').textContent = String(col.querySelectorAll('.pipeline-card').length);
  });
}

function findColumn(clientX) {
  let closest = columns[0];
  let bestDist = Infinity;
  for (const col of columns) {
    const rect = col.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right) return col;
    const cx = rect.left + rect.width * 0.5;
    const dist = Math.abs(clientX - cx);
    if (dist < bestDist) {
      bestDist = dist;
      closest = col;
    }
  }
  return closest;
}

function beginDrag(card, event) {
  if (drag) return;
  const rect = card.getBoundingClientRect();
  const originCol = card.closest('.drop-col');

  const placeholder = document.createElement('div');
  placeholder.className = 'origin-placeholder';
  placeholder.style.height = `${rect.height}px`;
  card.parentElement.insertBefore(placeholder, card);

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
    placeholder,
    originCol,
    startX: event.clientX,
    startY: event.clientY,
  };

  gsap.to(card, { scale: 1.03, rotation: CARD_TILT, duration: 0.2, ease: 'power2.out' });
  setColumnHighlight(originCol);
}

function onMove(event) {
  if (!drag) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  gsap.set(drag.card, { x: dx, y: dy });

  const col = findColumn(event.clientX);
  const rect = col.getBoundingClientRect();
  const relY = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
  col.style.setProperty('--glow-y', `${Math.round(relY)}px`);
  setColumnHighlight(col);
}

function onEnd() {
  if (!drag) return;
  const { card, placeholder } = drag;
  const targetCol = highlightedCol || drag.originCol;
  const stack = targetCol.querySelector('.card-stack');

  drag = null;
  setColumnHighlight(null);

  card.classList.remove('is-dragging');
  card.style.cssText = '';
  gsap.set(card, { clearProps: 'transform' });
  placeholder.remove();
  stack.prepend(card);
  updateCounts();

  gsap.fromTo(card, { scale: 0.96, y: -12 }, { scale: 1, y: 0, duration: 0.34, ease: 'back.out(1.6)' });
}

document.querySelectorAll('.pipeline-card').forEach((card) => {
  card.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    beginDrag(card, e);
  });
});

window.addEventListener('pointermove', onMove);
window.addEventListener('pointerup', onEnd);
window.addEventListener('pointercancel', onEnd);

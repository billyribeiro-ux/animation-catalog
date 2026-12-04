/**
 * Kanban lift & drop. A card picked up with the pointer lifts off the board: it scales up,
 * tilts with the sideways drag velocity and throws a deep shadow, a dashed placeholder opens
 * the slot it came from, the column under the pointer highlights, and on release the card
 * glides into the nearest slot of the nearest column.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_SCALE = 1.05;     // how much the card grows while lifted
const MAX_TILT = 9;          // degrees of tilt at full sideways speed
const TILT_GAIN = 0.16;      // tilt per px the card trails behind the pointer
const FOLLOW = 0.22;         // how quickly the card chases the pointer (0..1)
const FLIGHT = 0.45;         // seconds for the drop glide into its slot
// ---------------------------------------------------------------------------------------------

const columns = [...document.querySelectorAll('.col')];
const stacks = columns.map((col) => col.querySelector('.stack'));
let drag = null;

function columnUnder(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const col of columns) {
    const r = col.getBoundingClientRect();
    const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) + (inside ? -1000 : 0);
    if (d < bestD) {
      bestD = d;
      best = col;
    }
  }
  return best;
}

function slotUnder(col, x, y) {
  const cards = [...col.querySelectorAll('.card')];
  let index = cards.length;
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i].getBoundingClientRect();
    if (y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  return { ref: cards[index] || null };
}

function tick() {
  if (!drag) return;
  const trailX = drag.tx - drag.x;
  const trailY = drag.ty - drag.y;
  drag.x += trailX * FOLLOW;
  drag.y += trailY * FOLLOW;
  const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, trailX * TILT_GAIN));
  drag.tilt += (tilt - drag.tilt) * 0.2;
  gsap.set(drag.card, { x: drag.x, y: drag.y, rotation: drag.tilt });
  drag.raf = requestAnimationFrame(tick);
}

function onDown(event) {
  if (event.button !== undefined && event.button !== 0) return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const ph = document.createElement('div');
  ph.className = 'placeholder';
  ph.style.height = rect.height + 'px';
  card.parentNode.insertBefore(ph, card);
  document.body.appendChild(card);
  Object.assign(card.style, {
    position: 'fixed', left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', margin: '0', zIndex: 60,
  });
  card.classList.add('lifted');
  gsap.fromTo(ph, { height: 0 }, { height: rect.height, duration: 0.3, ease: 'power2.out' });
  gsap.to(card, { scale: LIFT_SCALE, duration: 0.35, ease: 'power2.out' });

  drag = { card, ph, rect, px: event.clientX, py: event.clientY, x: 0, y: 0, tx: 0, ty: 0, tilt: 0, raf: 0 };
  card.setPointerCapture(event.pointerId);
  card.addEventListener('pointermove', onMove);
  card.addEventListener('pointerup', onUp);
  card.addEventListener('pointercancel', onUp);
  drag.raf = requestAnimationFrame(tick);
}

function onMove(event) {
  if (!drag) return;
  drag.tx = event.clientX - drag.px;
  drag.ty = event.clientY - drag.py;
  const col = columnUnder(event.clientX, event.clientY);
  columns.forEach((c) => c.classList.toggle('is-target', c === col));
}

function onUp(event) {
  const d = drag;
  if (!d) return;
  drag = null;
  cancelAnimationFrame(d.raf);
  d.card.removeEventListener('pointermove', onMove);
  d.card.removeEventListener('pointerup', onUp);
  d.card.removeEventListener('pointercancel', onUp);
  columns.forEach((c) => c.classList.remove('is-target'));

  const x = Number.isFinite(event.clientX) ? event.clientX : d.px + d.tx;
  const y = Number.isFinite(event.clientY) ? event.clientY : d.py + d.ty;
  const col = columnUnder(x, y);
  const stack = stacks[columns.indexOf(col)];
  const { ref } = slotUnder(col, x, y);
  stack.insertBefore(d.ph, ref);
  const target = d.ph.getBoundingClientRect();

  d.card.classList.remove('lifted');
  gsap.to(d.card, {
    x: target.left - d.rect.left,
    y: target.top - d.rect.top,
    rotation: 0,
    scale: 1,
    duration: FLIGHT,
    ease: 'power3.inOut',
    onComplete() {
      d.ph.parentNode.insertBefore(d.card, d.ph);
      d.ph.remove();
      Object.assign(d.card.style, { position: '', left: '', top: '', width: '', margin: '', zIndex: '' });
      gsap.set(d.card, { clearProps: 'transform' });
      gsap.from(d.card, { scale: 1.03, duration: 0.5, ease: 'power2.out' });
      columns.forEach((c) => {
        c.querySelector('[data-count]').textContent = c.querySelectorAll('.card').length;
      });
    },
  });
}

document.querySelectorAll('.card').forEach((card) => card.addEventListener('pointerdown', onDown));

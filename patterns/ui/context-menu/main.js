/**
 * Context menu. Right-clicking a row (or pressing its more button, for touch and keyboards)
 * places one fixed menu at that point and scales it up from there: the transform origin is the
 * click position, so the panel unfolds from under the pointer. The items arrive top to bottom
 * in a quick stagger. An outside press or Escape dismisses it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MENU = 0.24; // seconds for the panel to unfold
const ITEM = 0.26; // seconds for one item to arrive
const STAGGER = 0.034; // seconds between items
const EXIT = 0.15; // seconds to disappear
const FROM_SCALE = 0.9; // scale the panel starts at
const EDGE = 12; // pixels kept from the viewport edges
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const menu = document.querySelector('[data-menu]');
const items = gsap.utils.toArray(menu.children);
const rows = gsap.utils.toArray('[data-row]');
let current = null;
let open = false;
let tween = null;

function show(left, top, originX, originY, row) {
  current = row;
  open = true;
  rows.forEach((other) => other.classList.toggle('is-target', other === row));

  // Keep the menu inside the viewport; the origin travels with it.
  const x = gsap.utils.clamp(EDGE, window.innerWidth - menu.offsetWidth - EDGE, left);
  const y = gsap.utils.clamp(EDGE, window.innerHeight - menu.offsetHeight - EDGE, top);

  tween?.kill();
  tween = gsap
    .timeline()
    .set(menu, { x, y, transformOrigin: `${originX + left - x}px ${originY + top - y}px` })
    .fromTo(menu, { autoAlpha: 0, scale: FROM_SCALE }, { autoAlpha: 1, scale: 1, duration: MENU, ease: EASE }, 0)
    .fromTo(items, { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: ITEM, ease: 'power2.out', stagger: STAGGER }, 0.03);
}

function hide() {
  if (!open) return;
  open = false;
  current = null;
  rows.forEach((row) => row.classList.remove('is-target'));
  tween?.kill();
  tween = gsap.to(menu, { autoAlpha: 0, scale: 0.97, duration: EXIT, ease: 'power2.in' });
}

rows.forEach((row) => {
  // The pointer: the menu unfolds from exactly where the button was pressed.
  row.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    show(event.clientX, event.clientY, 0, 0, row);
  });
  // The more button: the menu hangs below it, aligned to its right edge.
  row.querySelector('[data-more]').addEventListener('click', (event) => {
    if (open && current === row) return hide();
    const rect = event.currentTarget.getBoundingClientRect();
    show(rect.right - menu.offsetWidth, rect.bottom + 6, menu.offsetWidth, 0, row);
  });
});

items.forEach((item) => item.addEventListener('click', hide));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hide();
});
window.addEventListener('resize', hide);
document.addEventListener('pointerdown', (event) => {
  if (open && !menu.contains(event.target) && !event.target.closest('[data-more]')) hide();
});

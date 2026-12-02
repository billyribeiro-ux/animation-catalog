/**
 * Custom context menu: a menu of file actions opens at the pointer. Left-clicking a row's
 * "more" button opens it aligned to that button; right-clicking any row opens it at the
 * pointer in place of the native menu. It grows out of the click point with its items
 * staggering in, and closes on an outside press, Escape or a choice.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = { duration: 0.26, ease: 'power3.out' }; // how the menu grows out of the click point
const STAGGER = 0.022; // seconds between items
const CLOSE = { duration: 0.16, ease: 'power2.in' };
const MARGIN = 8; // px kept from the viewport edges
// ---------------------------------------------------------------------------------------------

const menu = document.querySelector('[data-menu]');
const veil = document.querySelector('[data-veil]');
const toast = document.querySelector('.toast');
const items = [...menu.querySelectorAll('[data-item]')];
let timeline = null;
let toastTimer = null;
let row = null;
let cursor = -1;

// Anchor to the button that was clicked, or to the pointer for a right-click; flip inside
// the viewport when there is no room.
const place = (x, y, align) => {
  const left = align === 'button' ? x + 16 - menu.offsetWidth : x + 4;
  const top = align === 'button' ? y + 20 : y + 4;
  const px = Math.min(Math.max(MARGIN, left), window.innerWidth - menu.offsetWidth - MARGIN);
  const py = Math.min(Math.max(MARGIN, top), window.innerHeight - menu.offsetHeight - MARGIN);
  menu.style.left = `${px}px`;
  menu.style.top = `${py}px`;
  gsap.set(menu, { transformOrigin: `${x - px}px ${y - py}px` });
};

const open = (x, y, align, target) => {
  timeline?.kill();
  row?.classList.remove('is-active');
  row = target;
  row.classList.add('is-active');
  place(x, y, align);
  veil.hidden = false;
  menu.setAttribute('aria-hidden', 'false');
  timeline = gsap.timeline();
  timeline.set(menu, { visibility: 'visible' }, 0);
  timeline.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0);
  timeline.fromTo(menu, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, ...OPEN }, 0);
  timeline.fromTo(items, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out', stagger: STAGGER }, 0);
};

const close = () => {
  if (!timeline) return;
  timeline.kill();
  timeline = null;
  row?.classList.remove('is-active');
  row = null;
  items[cursor]?.classList.remove('is-cursor');
  cursor = -1;
  menu.setAttribute('aria-hidden', 'true');
  gsap.to(menu, { opacity: 0, scale: 0.96, ...CLOSE, onComplete: () => gsap.set(menu, { visibility: 'hidden' }) });
  gsap.to(veil, { opacity: 0, ...CLOSE, onComplete: () => (veil.hidden = true) });
};

const notify = (message) => {
  toast.textContent = message;
  toastTimer?.kill();
  gsap.fromTo(toast, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out' });
  toastTimer = gsap.delayedCall(2.2, () => gsap.to(toast, { y: 8, opacity: 0, duration: 0.3, ease: 'power2.in' }));
};

// Arrow keys walk the items while the menu is open.
const moveCursor = (step) => {
  items[cursor]?.classList.remove('is-cursor');
  cursor = (cursor + step + items.length) % items.length;
  items[cursor].classList.add('is-cursor');
  items[cursor].focus({ preventScroll: true });
};

document.querySelectorAll('[data-menu-trigger]').forEach((button) =>
  button.addEventListener('click', (event) => open(event.clientX, event.clientY, 'button', button.closest('.row'))),
);

document.querySelectorAll('.row').forEach((item) => {
  item.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    open(event.clientX, event.clientY, 'pointer', item);
  });
  item.addEventListener('click', () => {
    row?.classList.remove('is-active');
    row = item;
    item.classList.add('is-active');
  });
});

items.forEach((item) =>
  item.addEventListener('click', () => {
    const name = row?.querySelector('.name').textContent;
    close();
    notify(`${item.dataset.toast} “${name}”`);
  }),
);

veil.addEventListener('pointerdown', close);
window.addEventListener('keydown', (event) => {
  if (!timeline) return;
  if (event.key === 'Escape') return close();
  if (event.key === 'ArrowDown') return moveCursor(1);
  if (event.key === 'ArrowUp') return moveCursor(-1);
});

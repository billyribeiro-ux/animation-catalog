/**
 * Context menu scale. Right-clicking (or clicking) a board card opens a custom menu anchored
 * at the pointer: the menu scales up briskly from the corner nearest the click point — the
 * transform origin is chosen from where the pointer sits relative to the menu bounds — while
 * its items cascade in a beat later. The clicked card takes a breathing selection ring and
 * the header thumbnail zooms slowly, so the open menu keeps a quiet pulse. Outside clicks
 * and Escape dismiss it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_TIME = 0.5; // seconds for the menu to scale in
const OPEN_EASE = 'back.out(1.9)'; // the scale's overshoot
const ITEM_TIME = 0.32; // seconds for each item to arrive
const ITEM_STAGGER = 0.05; // seconds between items
const ITEM_DELAY = 0.2; // seconds after the scale starts when items begin
const OFFSET = 10; // px between the click point and the menu corner
const EDGE = 14; // px the menu keeps from the viewport edge
const THUMB_ZOOM_TIME = 2.8; // seconds for one slow zoom of the header thumbnail
// ---------------------------------------------------------------------------------------------

const menu = document.querySelector('[data-menu]');
const thumb = menu.querySelector('[data-thumb]');
const mName = menu.querySelector('[data-mname]');
const mSize = menu.querySelector('[data-msize]');
const items = [...menu.querySelectorAll('.mi')];
const cards = [...document.querySelectorAll('.asset')];

let zoomTl = null;
let selected = null;

function open(card, x, y) {
  if (selected && selected !== card) selected.classList.remove('selected');
  selected = card;
  card.classList.add('selected');
  mName.textContent = card.dataset.name;
  mSize.textContent = `${card.dataset.size} · edited 2h ago`;
  thumb.src = card.querySelector('img').src;

  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const left = Math.min(x + OFFSET, window.innerWidth - width - EDGE);
  const top = Math.min(y + OFFSET, window.innerHeight - height - EDGE);
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;

  // The menu grows out of the corner nearest the pointer.
  const originX = x < left + width / 2 ? '0%' : '100%';
  const originY = y < top + height / 2 ? '0%' : '100%';

  gsap.set(menu, { visibility: 'visible' });
  gsap
    .timeline()
    .fromTo(
      menu,
      { autoAlpha: 0, scale: 0.45, transformOrigin: `${originX} ${originY}` },
      { autoAlpha: 1, scale: 1, duration: OPEN_TIME, ease: OPEN_EASE },
      0
    );
  gsap.fromTo(
    items,
    { autoAlpha: 0, x: -7 },
    { autoAlpha: 1, x: 0, duration: ITEM_TIME, ease: 'power2.out', stagger: ITEM_STAGGER, delay: ITEM_DELAY }
  );

  if (zoomTl) zoomTl.kill();
  zoomTl = gsap.fromTo(
    thumb,
    { scale: 1.02 },
    { scale: 1.16, duration: THUMB_ZOOM_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 50%' }
  );
}

function close() {
  gsap.killTweensOf([menu, items]);
  gsap.to(menu, {
    autoAlpha: 0,
    scale: 0.92,
    duration: 0.16,
    ease: 'power2.in',
    onComplete: () => gsap.set(menu, { visibility: 'hidden' }),
  });
  if (zoomTl) zoomTl.kill();
}

cards.forEach((card) => {
  card.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    open(card, event.clientX, event.clientY);
  });
  card.addEventListener('click', (event) => open(card, event.clientX, event.clientY));
});

menu.addEventListener('click', (event) => event.stopPropagation());
document.addEventListener('pointerdown', (event) => {
  if (menu.style.visibility === 'visible' && !menu.contains(event.target)) close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});

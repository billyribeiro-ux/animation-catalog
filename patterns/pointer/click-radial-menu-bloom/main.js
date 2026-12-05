/**
 * Radial menu bloom. Clicking the compose button blooms six attachment actions out around
 * it: each item travels from the button's centre to its polar slot with a back-eased
 * overshoot, staggered a beat apart, while a scrim dims the document and the labels fade in
 * last. Clicking the scrim, an item, or the button again collapses the menu by reversing
 * the same timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 122; // px from the button centre to each item's disc centre
const STAGGER = 0.09; // seconds between items starting their bloom
const BLOOM_DURATION = 0.72; // seconds for one item to reach its slot
const OVERSHOOT = 1.9; // back.out strength — how far items overshoot their slot
const LABEL_DELAY = 0.5; // seconds before the labels start fading in
const ARC = [185, 210, 235, 260, 285, 310]; // degrees, screen space (180 = left, 270 = up)
// ---------------------------------------------------------------------------------------------

const ICONS = {
  photo: '<circle cx="12" cy="13" r="3.2"/><path d="M4 8V6a2 2 0 012-2h1.6L9 2.8h6L16.4 4H18a2 2 0 012 2v2"/><rect x="4" y="7" width="16" height="13" rx="2.4"/><path d="M5.5 17.5l4-4 3 2.6 2.5-2.4 3.5 3.4"/>',
  audio: '<rect x="9.2" y="3.4" width="5.6" height="10.4" rx="2.8"/><path d="M5.8 11.6a6.2 6.2 0 0012.4 0M12 17.8V21M9 21h6"/>',
  task: '<rect x="4.4" y="4.4" width="15.2" height="15.2" rx="4"/><path d="M8.6 12.4l2.4 2.4 4.6-5"/>',
  event: '<rect x="4" y="5.6" width="16" height="14" rx="2.6"/><path d="M4 10h16M8.4 3.4v3.6M15.6 3.4v3.6"/>',
  tag: '<path d="M12.6 3.4H20v7.4l-8.8 8.8a1.8 1.8 0 01-2.6 0l-4.8-4.8a1.8 1.8 0 010-2.6z"/><circle cx="15.9" cy="7.5" r="1.3"/>',
  poll: '<path d="M5 19V10M12 19V4.6M19 19v-6"/>',
};

const ACTIONS = [
  { icon: 'photo', label: 'Photo' },
  { icon: 'audio', label: 'Voice note' },
  { icon: 'task', label: 'Task' },
  { icon: 'event', label: 'Event' },
  { icon: 'tag', label: 'Tag' },
  { icon: 'poll', label: 'Poll' },
];

const fab = document.querySelector('[data-fab]');
const fabIcon = fab.querySelector('[data-fab-icon]');
const scrim = document.querySelector('[data-scrim]');
const menu = document.querySelector('[data-menu]');
const pulse = document.querySelector('[data-pulse]');
const items = [];
const labels = [];

for (let i = 0; i < ACTIONS.length; i++) {
  const action = ACTIONS[i];
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'item';
  item.setAttribute('aria-label', `Attach ${action.label}`);
  item.innerHTML = `<span class="disc"><svg viewBox="0 0 24 24">${ICONS[action.icon]}</svg></span><span class="tag">${action.label}</span>`;
  menu.appendChild(item);
  items.push(item);
  labels.push(item.querySelector('.tag'));
}

// The items live at the viewport origin, so every x/y below is anchored on the FAB centre;
// DISC_HALF keeps the disc (not the item box) centred on the anchor and each slot.
const fabRect = fab.getBoundingClientRect();
const ANCHOR_X = fabRect.left + fabRect.width / 2;
const ANCHOR_Y = fabRect.top + fabRect.height / 2;
const DISC_HALF = 28;

// Build the bloom timeline paused; play() opens, reverse() collapses.
const open = gsap.timeline({ paused: true, onReverseComplete: close });
open
  .set(items, { visibility: 'visible' }, 0)
  .to(scrim, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, 0)
  .to(fabIcon, { rotation: 137, duration: 0.55, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
  .fromTo(
    pulse,
    { scale: 0.5, autoAlpha: 0.85 },
    { scale: 2.6, autoAlpha: 0, duration: 0.85, ease: 'power2.out' },
    0
  )
  .fromTo(
    items,
    { x: ANCHOR_X - DISC_HALF, y: ANCHOR_Y - DISC_HALF, scale: 0.2, autoAlpha: 0 },
    {
      x: (i) => ANCHOR_X - DISC_HALF + Math.cos((ARC[i] * Math.PI) / 180) * RADIUS,
      y: (i) => ANCHOR_Y - DISC_HALF + Math.sin((ARC[i] * Math.PI) / 180) * RADIUS,
      scale: 1,
      autoAlpha: 1,
      duration: BLOOM_DURATION,
      ease: `back.out(${OVERSHOOT})`,
      stagger: STAGGER,
    },
    0.05
  )
  .fromTo(
    labels,
    { autoAlpha: 0, y: 7 },
    { autoAlpha: 1, y: 0, duration: 0.42, ease: 'power2.out', stagger: 0.06 },
    LABEL_DELAY
  );

let isOpen = false;

function close() {
  isOpen = false;
  fab.setAttribute('aria-expanded', 'false');
  gsap.set(items, { visibility: 'hidden' });
  gsap.set(labels, { autoAlpha: 0 });
}

function setOpen(next) {
  if (next === isOpen) return;
  isOpen = next;
  fab.setAttribute('aria-expanded', String(next));
  if (next) open.play();
  else open.reverse();
}

fab.addEventListener('click', () => setOpen(!isOpen));
scrim.addEventListener('click', () => setOpen(false));
items.forEach((item) => item.addEventListener('click', () => setOpen(false)));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
});

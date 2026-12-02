/**
 * Context Menu Cascade.
 * Clicking or right-clicking the selected canvas layer unfurls a floating command menu via
 * clip-path and scale, cascades command rows and shortcut badges in with stagger, and glides
 * an active highlight pill down onto the primary action.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const UNFURL_DURATION = 0.52; // seconds for the floating menu shell to clip-unfurl
const ITEM_STAGGER = 0.1; // seconds between cascading menu rows
const FOCUS_INDEX = 1; // default highlighted command after unfurl ("Duplicate Component")
// ---------------------------------------------------------------------------------------------

const target = document.querySelector('[data-context-target]');
const menu = document.querySelector('[data-menu]');
const items = [...document.querySelectorAll('[data-item]')];
const highlight = document.querySelector('[data-highlight]');
const statusEl = document.querySelector('[data-status]');

let isOpen = false;
let activeIndex = -1;
let openTl = null;

gsap.set(menu, { autoAlpha: 0, scale: 0.92, clipPath: 'inset(0% 0% 88% 0% round 15px)' });
gsap.set(items, { y: 12, opacity: 0 });
gsap.set(highlight, { opacity: 0, y: 0 });

function moveHighlight(index, duration = 0.28) {
  if (index < 0 || index >= items.length) return;
  activeIndex = index;
  items.forEach((el, idx) => el.classList.toggle('is-active', idx === index));
  const item = items[index];
  gsap.to(highlight, {
    y: item.offsetTop,
    height: item.offsetHeight,
    opacity: 1,
    duration,
    ease: 'power3.out',
    overwrite: 'auto',
  });
}

function openMenu() {
  isOpen = true;
  if (openTl) openTl.kill();
  statusEl.textContent = 'Menu open · 6 commands';

  items.forEach((el) => el.classList.remove('is-active'));
  gsap.set(highlight, { opacity: 0, y: 0 });
  gsap.set(items, { y: 12, opacity: 0 });

  const tl = gsap.timeline();

  tl.fromTo(
    menu,
    { autoAlpha: 0, scale: 0.9, clipPath: 'inset(0% 0% 88% 0% round 15px)' },
    {
      autoAlpha: 1,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0% round 15px)',
      duration: UNFURL_DURATION,
      ease: 'power3.out',
    },
    0
  )
    .to(
      items,
      {
        y: 0,
        opacity: 1,
        duration: 0.45,
        stagger: ITEM_STAGGER,
        ease: 'power3.out',
      },
      0.14
    )
    .call(() => moveHighlight(0, 0.28), null, 0.78)
    .call(() => moveHighlight(FOCUS_INDEX, 0.42), null, 1.18);

  openTl = tl;
}

function closeMenu() {
  if (!isOpen) return;
  isOpen = false;
  if (openTl) openTl.kill();
  statusEl.textContent = 'Click or right-click layer';
  gsap.to(menu, {
    autoAlpha: 0,
    scale: 0.94,
    clipPath: 'inset(0% 0% 88% 0% round 15px)',
    duration: 0.25,
    ease: 'power2.in',
  });
}

target.addEventListener('click', (event) => {
  event.stopPropagation();
  if (isOpen) closeMenu();
  else openMenu();
});

target.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  event.stopPropagation();
  openMenu();
});

items.forEach((item, idx) => {
  item.addEventListener('pointerenter', () => moveHighlight(idx, 0.22));
  item.addEventListener('click', (event) => {
    event.stopPropagation();
    const label = item.querySelector('.item-left span').textContent;
    statusEl.textContent = `Ran · ${label}`;
    closeMenu();
  });
});

window.addEventListener('click', (event) => {
  if (isOpen && !menu.contains(event.target) && !target.contains(event.target)) {
    closeMenu();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});

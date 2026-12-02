/**
 * Long-press contextual menu.
 *
 * Pressing and holding on any card fills a radial charge ring around the pointer. Once
 * HOLD_MS elapses, the card lifts slightly and a floating action menu blooms beside the press
 * point; continuing to slide downward highlights the hovered menu item for press-hold-slide
 * selection, or releasing lets the user click an item directly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_MS = 380; // milliseconds of press required to open the menu
const CANCEL_SLOP = 160; // pointer drift allowed before hold completes (for hold-then-slide)
const MENU_OPEN_DURATION = 0.55; // seconds for the menu bloom animation
const ITEM_STAGGER = 0.055; // seconds between staggered menu options
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const scrim = document.querySelector('[data-scrim]');
const ring = document.querySelector('[data-ring]');
const ringArc = document.querySelector('[data-ring-arc]');
const menu = document.querySelector('[data-menu]');
const menuTitle = document.querySelector('[data-menu-title]');
const items = [...document.querySelectorAll('[data-action]')];
const statusEl = document.querySelector('[data-status]');

const RADIUS = 28;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
ringArc.setAttribute('stroke-dasharray', String(CIRCUMFERENCE));
ringArc.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE));

let pressTimer = null;
let ringTween = null;
let activeCard = null;
let menuOpen = false;
let pressOrigin = { x: 0, y: 0 };
let hoveredItem = null;

function clearHover() {
  items.forEach((item) => item.classList.remove('is-hovered'));
  hoveredItem = null;
}

function closeMenu(message) {
  if (pressTimer) {
    clearTimeout(pressTimer);
    pressTimer = null;
  }
  if (ringTween) ringTween.kill();
  gsap.to(ring, { opacity: 0, scale: 0.7, duration: 0.18 });
  gsap.to(scrim, { opacity: 0, duration: 0.25 });
  gsap.to(menu, { opacity: 0, scale: 0.92, y: -8, duration: 0.22, ease: 'power2.in' });
  menu.classList.remove('is-open');
  cards.forEach((card) => {
    card.classList.remove('is-dimmed', 'is-active');
    gsap.to(card, { scale: 1, duration: 0.25, ease: 'power2.out' });
  });
  clearHover();
  menuOpen = false;
  activeCard = null;
  if (message) statusEl.textContent = message;
}

function openMenu(card, x, y) {
  menuOpen = true;
  activeCard = card;
  menuTitle.textContent = card.dataset.name;
  statusEl.textContent = `Menu open · ${card.dataset.name}`;

  cards.forEach((c) => {
    if (c === card) {
      c.classList.add('is-active');
      c.classList.remove('is-dimmed');
      gsap.to(c, { scale: 1.025, duration: 0.35, ease: 'back.out(1.6)' });
    } else {
      c.classList.add('is-dimmed');
    }
  });

  const menuW = 244;
  const menuH = 228;
  const left = Math.max(18, Math.min(window.innerWidth - menuW - 18, x - menuW * 0.5));
  const top = Math.max(18, Math.min(window.innerHeight - menuH - 18, y + 18));

  menu.classList.add('is-open');
  gsap.to(ring, { scale: 1.35, opacity: 0, duration: 0.28, ease: 'power2.out' });
  gsap.to(scrim, { opacity: 1, duration: 0.35 });
  gsap.fromTo(
    menu,
    { left, top, opacity: 0, scale: 0.88, y: -12 },
    { left, top, opacity: 1, scale: 1, y: 0, duration: MENU_OPEN_DURATION, ease: 'power3.out' },
  );
  gsap.fromTo(
    items,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.38, stagger: ITEM_STAGGER, ease: 'power2.out', delay: 0.06 },
  );
}

function updateSlideHighlight(clientX, clientY) {
  if (!menuOpen) return;
  let found = null;
  for (const item of items) {
    const r = item.getBoundingClientRect();
    if (clientX >= r.left - 24 && clientX <= r.right + 24 && clientY >= r.top && clientY <= r.bottom) {
      found = item;
      break;
    }
  }
  if (found !== hoveredItem) {
    clearHover();
    if (found) {
      found.classList.add('is-hovered');
      hoveredItem = found;
      statusEl.textContent = `Slide release → ${found.dataset.action}`;
    }
  }
}

cards.forEach((card) => {
  card.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (menuOpen) closeMenu();

    activeCard = card;
    pressOrigin = { x: event.clientX, y: event.clientY };
    statusEl.textContent = `Holding ${card.dataset.name}…`;

    gsap.to(card, { scale: 0.975, duration: 0.22, ease: 'power2.out' });
    gsap.set(ring, { left: event.clientX, top: event.clientY, scale: 0.85, opacity: 1 });
    gsap.to(ring, { scale: 1, duration: 0.25, ease: 'power2.out' });

    const arcProgress = { offset: CIRCUMFERENCE };
    if (ringTween) ringTween.kill();
    ringTween = gsap.to(arcProgress, {
      offset: 0,
      duration: HOLD_MS / 1000,
      ease: 'none',
      onUpdate() {
        ringArc.setAttribute('stroke-dashoffset', arcProgress.offset.toFixed(2));
      },
    });

    pressTimer = setTimeout(() => {
      pressTimer = null;
      openMenu(card, pressOrigin.x, pressOrigin.y);
    }, HOLD_MS);
  });
});

window.addEventListener('pointermove', (event) => {
  if (pressTimer) {
    const moved = Math.hypot(event.clientX - pressOrigin.x, event.clientY - pressOrigin.y);
    if (moved > CANCEL_SLOP) {
      closeMenu('Press cancelled — pointer moved away');
    } else {
      gsap.set(ring, { left: event.clientX, top: event.clientY });
    }
    return;
  }
  if (menuOpen) {
    updateSlideHighlight(event.clientX, event.clientY);
  }
});

window.addEventListener('pointerup', () => {
  if (pressTimer) {
    closeMenu('Hold longer to open actions');
    return;
  }
  if (menuOpen && hoveredItem) {
    const label = hoveredItem.dataset.action;
    closeMenu(`Applied "${label}"`);
  }
});

items.forEach((item) => {
  item.addEventListener('click', () => {
    closeMenu(`Applied "${item.dataset.action}"`);
  });
});

scrim.addEventListener('pointerdown', () => closeMenu('Press and hold a card (380 ms)'));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuOpen) closeMenu('Menu dismissed');
});

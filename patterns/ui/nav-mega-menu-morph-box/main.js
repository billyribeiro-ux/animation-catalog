/**
 * Mega menu with a morphing container. There is one dropdown box; every panel lives inside
 * it at its own fixed size. Hovering a nav item animates the box's width, height and x to
 * the hovered panel's measurements while the old panel fades out and the new one fades in,
 * so the container visibly reshapes itself between sections instead of popping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 1.1; // seconds the box takes to reshape between panels
const EASE = 'power3.inOut'; // curve of the reshape
const FADE_OUT = 0.25; // seconds the outgoing panel takes to leave
const FADE_IN = 0.4; // seconds the incoming panel takes to arrive
const CARAT_OFFSET = 64; // px from the hovered item's centre to the box's left edge
// ---------------------------------------------------------------------------------------------

const header = document.querySelector('[data-head]');
const mega = document.querySelector('[data-mega]');
const items = [...document.querySelectorAll('.nav-item[data-panel]')];
const panels = Object.fromEntries(
  [...mega.querySelectorAll('.panel')].map((panel) => [panel.dataset.id, panel]),
);

let open = false;
let activePanel = null;

function openFor(item) {
  const panel = panels[item.dataset.panel];
  if (open && panel === activePanel) return;
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const headRect = header.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const centre = itemRect.left - headRect.left + itemRect.width / 2;
  const x = Math.min(Math.max(16, centre - CARAT_OFFSET), window.innerWidth - width - 16);

  const firstOpen = !open;
  const previous = activePanel;
  open = true;
  activePanel = panel;

  if (firstOpen) {
    gsap.set(mega, { width, height, x, autoAlpha: 0 });
    gsap.to(mega, { autoAlpha: 1, duration: FADE_IN, ease: 'power2.out' });
  } else {
    gsap.to(mega, { width, height, x, duration: MORPH, ease: EASE, overwrite: 'auto' });
    if (previous) {
      gsap.to(previous, { autoAlpha: 0, duration: FADE_OUT, ease: 'power2.in', overwrite: 'auto' });
    }
  }
  gsap.to(panel, { autoAlpha: 1, duration: FADE_IN, ease: 'power2.out', delay: firstOpen ? 0.05 : 0.15, overwrite: 'auto' });

  items.forEach((entry) => {
    gsap.to(entry.querySelector('.chev'), {
      rotate: entry === item ? 180 : 0,
      duration: 0.5,
      ease: EASE,
    });
  });
}

function close() {
  if (!open) return;
  open = false;
  gsap.to(mega, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' });
  items.forEach((entry) => {
    gsap.to(entry.querySelector('.chev'), { rotate: 0, duration: 0.5, ease: EASE });
  });
}

items.forEach((item) => {
  item.addEventListener('pointerenter', () => openFor(item));
});
header.addEventListener('mouseleave', close);

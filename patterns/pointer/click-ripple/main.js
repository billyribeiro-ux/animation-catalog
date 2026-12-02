/**
 * Click ripple: every press sends a soft ring out from the exact point of contact, clipped by
 * the tile it landed on, while the tile toggles. Ripples spawn on pointerdown so a
 * press-and-hold shows them too, and they repeat from a resting pointer while a tile is
 * hovered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFE = 1.2; // seconds for a ripple to cross its tile
const EASE = 'power2.out';
const PULSE = 0.6; // seconds between ripples from a resting pointer
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tiles = [...document.querySelectorAll('[data-tile]')];
const onCount = document.querySelector('[data-on-count]');

const ripple = (tile, x, y) => {
  if (reducedMotion) return;
  const box = tile.getBoundingClientRect();
  const localX = x - box.left;
  const localY = y - box.top;
  // Big enough to reach the farthest corner from the point of contact.
  const radius = Math.hypot(Math.max(localX, box.width - localX), Math.max(localY, box.height - localY));
  const wave = document.createElement('span');
  wave.className = 'wave';
  wave.style.cssText = `left:${localX - radius}px;top:${localY - radius}px;width:${radius * 2}px;height:${radius * 2}px`;
  tile.append(wave);
  gsap.fromTo(
    wave,
    { scale: 0, opacity: 0.9 },
    { scale: 1, opacity: 0, duration: LIFE, ease: EASE, onComplete: () => wave.remove() },
  );
};

// A keyboard "click" carries no coordinates, so it ripples from the middle of the tile.
const contact = (tile, event) => {
  if (event.detail) return { x: event.clientX, y: event.clientY };
  const box = tile.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

tiles.forEach((tile) => {
  const state = tile.querySelector('[data-state]');
  let resting = null;
  let pulse = null;

  tile.addEventListener('pointerdown', (event) => {
    const { x, y } = contact(tile, event);
    ripple(tile, x, y);
  });

  tile.addEventListener('click', (event) => {
    if (!event.detail) {
      const { x, y } = contact(tile, event);
      ripple(tile, x, y);
    }
    const on = tile.getAttribute('aria-pressed') !== 'true';
    tile.setAttribute('aria-pressed', String(on));
    state.textContent = on ? tile.dataset.on : tile.dataset.off;
    onCount.textContent = tiles.filter((item) => item.getAttribute('aria-pressed') === 'true').length;
  });

  // Resting pointer: keep the surface alive with a ripple from wherever it sits.
  const tick = () => {
    if (resting) ripple(tile, resting.x, resting.y);
    pulse = gsap.delayedCall(PULSE, tick);
  };
  tile.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    resting = { x: event.clientX, y: event.clientY };
    pulse = gsap.delayedCall(PULSE, tick);
  });
  tile.addEventListener('pointermove', (event) => {
    resting = { x: event.clientX, y: event.clientY };
  });
  tile.addEventListener('pointerleave', () => {
    pulse?.kill();
    pulse = null;
    resting = null;
  });
});

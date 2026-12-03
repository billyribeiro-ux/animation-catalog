/**
 * Hover clip-circle expand nav.
 *
 * Each pill holds a duplicate high-contrast layer clipped to a small anchor circle at rest.
 * Hovering animates the clip-path circle's radius outward to cover the full pill while its
 * center and subtle highlight track the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST_RADIUS = 8; // px radius of the resting circle dot inside the pill
const REST_X = 30; // px from the pill's left edge where the resting circle sits
const EXPAND_DURATION = 1.62; // seconds for the circle clip to expand into the full pill
const COLLAPSE_DURATION = 0.55; // seconds to contract back to the resting dot
const MAGNETIC_PULL = 7; // subtle px pull toward the pointer while hovered
// ---------------------------------------------------------------------------------------------

const pills = [...document.querySelectorAll('[data-pill]')];
const statusEl = document.querySelector('[data-status]');

pills.forEach((pill) => {
  const fill = pill.querySelector('[data-fill]');
  const label = pill.querySelector('.pill-label')?.textContent ?? '';
  const state = { r: REST_RADIUS, x: REST_X, y: pill.offsetHeight / 2 || 43 };
  let radiusTween = null;

  const paint = () => {
    fill.style.clipPath = `circle(${state.r.toFixed(1)}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px)`;
    fill.style.setProperty('--sx', `${state.x.toFixed(1)}px`);
    fill.style.setProperty('--sy', `${state.y.toFixed(1)}px`);
  };

  paint();

  pill.addEventListener('click', (event) => event.preventDefault());

  pill.addEventListener('pointerenter', (event) => {
    const rect = pill.getBoundingClientRect();
    const localX = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const localY = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    const maxR = Math.hypot(rect.width, rect.height) * 0.86;

    if (radiusTween) radiusTween.kill();
    radiusTween = gsap.to(state, {
      r: maxR,
      x: localX,
      y: localY,
      duration: EXPAND_DURATION,
      ease: 'power3.inOut',
      onUpdate: () => {
        paint();
        statusEl.textContent = `EXPANDING · ${label.toUpperCase()} · R ${Math.round(state.r)}PX`;
      },
    });
  });

  pill.addEventListener('pointermove', (event) => {
    const rect = pill.getBoundingClientRect();
    const localX = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const localY = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    const nx = (localX / Math.max(1, rect.width) - 0.5) * 2;
    const ny = (localY / Math.max(1, rect.height) - 0.5) * 2;

    gsap.to(state, {
      x: localX,
      y: localY,
      duration: 0.35,
      ease: 'power3.out',
      overwrite: 'auto',
      onUpdate: paint,
    });

    gsap.to(pill, {
      x: nx * MAGNETIC_PULL,
      y: ny * (MAGNETIC_PULL * 0.55),
      duration: 0.4,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });

  pill.addEventListener('pointerleave', () => {
    const rect = pill.getBoundingClientRect();
    if (radiusTween) radiusTween.kill();
    radiusTween = gsap.to(state, {
      r: REST_RADIUS,
      x: REST_X,
      y: rect.height / 2,
      duration: COLLAPSE_DURATION,
      ease: 'power3.inOut',
      onUpdate: paint,
      onComplete: () => {
        statusEl.textContent = `CLIP MASK · RESTING RADIUS ${String(REST_RADIUS).padStart(2, '0')}PX`;
      },
    });

    gsap.to(pill, {
      x: 0,
      y: 0,
      duration: 0.5,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
});

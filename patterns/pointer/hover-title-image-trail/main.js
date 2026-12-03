/**
 * Hover title image trail.
 *
 * Moving the pointer across an editorial list row spawns a distance-gated ribbon of preview
 * cards along the cursor path, each titled and rotated from the travel vector before drifting
 * gently away.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 54; // px the pointer must travel inside a row before spawning the next card
const HOLD_DURATION = 1.15; // seconds a spawned frame holds before drifting out
const ENTER_DURATION = 0.36; // seconds for a frame to scale in
const EXIT_DURATION = 0.55; // seconds for a frame to settle and fade
const MAX_TILT = 11; // max degrees of velocity-driven rotation
const MAX_ACTIVE_CARDS = 14; // cap on simultaneous trail DOM nodes
// ---------------------------------------------------------------------------------------------

const SETS = [
  ['/assets/abstract-01.jpg', '/assets/abstract-05.jpg', '/assets/abstract-02.jpg', '/assets/abstract-07.jpg', '/assets/abstract-08.jpg'],
  ['/assets/abstract-03.jpg', '/assets/abstract-06.jpg', '/assets/abstract-04.jpg', '/assets/abstract-01.jpg'],
  ['/assets/abstract-02.jpg', '/assets/abstract-08.jpg', '/assets/abstract-05.jpg', '/assets/abstract-03.jpg'],
  ['/assets/abstract-07.jpg', '/assets/abstract-04.jpg', '/assets/abstract-06.jpg', '/assets/abstract-02.jpg'],
];

// Preload every artwork so spawned trail cards paint immediately.
const allSources = [...new Set(SETS.flat())];
allSources.forEach((src) => {
  const img = new Image();
  img.src = src;
});

const list = document.querySelector('[data-list]');
const rows = [...document.querySelectorAll('[data-row]')];
const trailLayer = document.querySelector('[data-trail]');
const countEl = document.querySelector('[data-count]');

let zOrder = 1;
let totalSpawned = 0;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function spawnCard(src, label, x, y, dx, dy) {
  const card = document.createElement('figure');
  card.className = 'trail-card';
  card.style.zIndex = String(++zOrder);

  const img = document.createElement('img');
  img.src = src;
  img.alt = '';

  const tag = document.createElement('figcaption');
  tag.className = 'trail-tag';
  tag.textContent = label;

  card.append(img, tag);
  trailLayer.appendChild(card);

  // Trim oldest cards if pointer sweeps rapidly.
  while (trailLayer.children.length > MAX_ACTIVE_CARDS) {
    trailLayer.firstElementChild.remove();
  }

  totalSpawned += 1;
  countEl.textContent = `${String(totalSpawned).padStart(2, '0')} FRAMES SURFACED`;

  const marginX = 142;
  const marginY = 98;
  const cx = clamp(x, marginX, window.innerWidth - marginX);
  const cy = clamp(y, marginY, window.innerHeight - marginY);
  const tilt = clamp(dx * 0.14 + (totalSpawned % 2 === 0 ? 3.5 : -3.5), -MAX_TILT, MAX_TILT);

  const tl = gsap.timeline({
    onComplete: () => card.remove(),
  });

  tl.fromTo(
    card,
    {
      x: cx - dx * 0.2,
      y: cy - dy * 0.2 + 16,
      scale: 0.72,
      rotation: tilt * 0.4,
      opacity: 0,
    },
    {
      x: cx,
      y: cy,
      scale: 1,
      rotation: tilt,
      opacity: 1,
      duration: ENTER_DURATION,
      ease: 'power3.out',
    },
    0,
  ).to(
    card,
    {
      y: cy + 28,
      scale: 0.88,
      rotation: tilt * 1.25,
      opacity: 0,
      duration: EXIT_DURATION,
      ease: 'power2.in',
    },
    ENTER_DURATION + HOLD_DURATION,
  );
}

rows.forEach((row) => {
  const setIndex = Number(row.dataset.set) || 0;
  const images = SETS[setIndex % SETS.length];
  let cursor = 0;
  let lastX = 0;
  let lastY = 0;
  let hasLast = false;

  const nextFrame = (x, y, dx, dy) => {
    const src = images[cursor % images.length];
    const label = `${String(setIndex + 1).padStart(2, '0')} · ${String((cursor % images.length) + 1).padStart(2, '0')}/${String(images.length).padStart(2, '0')}`;
    cursor += 1;
    spawnCard(src, label, x, y, dx, dy);
  };

  row.addEventListener('pointerenter', (event) => {
    list.classList.add('has-active');
    rows.forEach((item) => item.classList.toggle('is-active', item === row));
    lastX = event.clientX;
    lastY = event.clientY;
    hasLast = true;
    nextFrame(event.clientX, event.clientY, 18, -6);
  });

  row.addEventListener('pointermove', (event) => {
    if (!hasLast) {
      lastX = event.clientX;
      lastY = event.clientY;
      hasLast = true;
    }
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (Math.hypot(dx, dy) >= SPAWN_DISTANCE) {
      nextFrame(event.clientX, event.clientY, dx, dy);
      lastX = event.clientX;
      lastY = event.clientY;
    }
  });

  row.addEventListener('pointerleave', () => {
    hasLast = false;
    row.classList.remove('is-active');
    if (!rows.some((item) => item.classList.contains('is-active'))) {
      list.classList.remove('has-active');
    }
  });
});

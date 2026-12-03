/**
 * Hex Grid Wave Reveal.
 *
 * Generates a 3-ring (19-tile) pointy-top honeycomb cluster using axial hex coordinates.
 * Scroll scrubs one timeline that expands the cluster radially from the center nucleus
 * outward, with a gentle angular ripple within each ring.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the radial wave lags behind scroll
const RINGS = 2; // concentric rings around the center cell (2 => 19 hexes)
const RING_DELAY = 0.44; // timeline delay per radial ring
const ANGLE_RIPPLE = 0.14; // subtle clockwise ripple inside each ring
const TILE_SPAN = 0.36; // normalized duration for a single hex to scale into lock
const START_ROTATION = -18; // degrees each tile turns as it locks into place
const IMAGES = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-02.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-04.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-06.jpg',
  '/assets/abstract-07.jpg',
  '/assets/abstract-08.jpg',
];
// ---------------------------------------------------------------------------------------------

const hive = document.querySelector('[data-hive]');
const fill = document.querySelector('[data-fill]');
const ringRows = [...document.querySelectorAll('[data-ring-row]')];

// Axial coordinates (q, r) for hex radius RINGS.
const coords = [];
for (let q = -RINGS; q <= RINGS; q++) {
  const r1 = Math.max(-RINGS, -q - RINGS);
  const r2 = Math.min(RINGS, -q + RINGS);
  for (let r = r1; r <= r2; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
    const x = Math.sqrt(3) * (q + r / 2);
    const y = 1.5 * r;
    const angle = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    coords.push({ q, r, ring, x, y, angle });
  }
}

coords.sort((a, b) => a.ring - b.ring || a.angle - b.angle);

// Fit 5 hex widths across the square hive container (with breathing gap).
const hexRadiusPct = 9.7; // percentage of hive size
const stepScale = 1.07; // slight gap between adjacent tiles
const tileW = `${(Math.sqrt(3) * hexRadiusPct).toFixed(3)}%`;
const tileH = `${(2 * hexRadiusPct).toFixed(3)}%`;
hive.style.setProperty('--w', tileW);
hive.style.setProperty('--h', tileH);

const tiles = coords.map((cell, index) => {
  const tx = cell.x * hexRadiusPct * stepScale;
  const ty = cell.y * hexRadiusPct * stepScale;

  // Wireframe slot visible even before the tile arrives
  const slot = document.createElement('div');
  slot.className = 'hex-slot';
  slot.style.transform = `translate(${(tx / (Math.sqrt(3) * hexRadiusPct)) * 100}%, ${(ty / (2 * hexRadiusPct)) * 100}%)`;
  hive.appendChild(slot);

  const tile = document.createElement('div');
  tile.className = `hex-tile${cell.ring === 0 ? ' core' : ''}`;
  const img = document.createElement('img');
  img.src = IMAGES[index % IMAGES.length];
  img.alt = `Hex cell ${index + 1}`;
  tile.appendChild(img);

  if (cell.ring === 0 || index % 3 === 0) {
    const label = document.createElement('span');
    label.className = 'hex-label';
    label.textContent = cell.ring === 0 ? 'CORE · 00' : `R${cell.ring} · ${String(index).padStart(2, '0')}`;
    tile.appendChild(label);
  }

  hive.appendChild(tile);

  const xPct = (tx / (Math.sqrt(3) * hexRadiusPct)) * 100;
  const yPct = (ty / (2 * hexRadiusPct)) * 100;

  // Set clean initial state before creating the scrubbed timeline.
  if (cell.ring === 0) {
    gsap.set(tile, { xPercent: xPct, yPercent: yPct, scale: 0.94, opacity: 1, rotation: 0 });
  } else {
    gsap.set(tile, {
      xPercent: xPct,
      yPercent: yPct,
      scale: cell.ring === 1 ? 0.18 : 0.04,
      opacity: cell.ring === 1 ? 0.22 : 0,
      rotation: START_ROTATION,
    });
  }

  return { tile, cell };
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      ringRows[0].classList.toggle('active', true);
      ringRows[1].classList.toggle('active', p >= 0.22);
      ringRows[2].classList.toggle('active', p >= 0.62);
    },
  },
});

// Span the full 0..1 duration on a real DOM target so ScrollTrigger maps progress uniformly.
timeline.to(fill, { scaleX: 1, duration: 1, ease: 'none' }, 0);

tiles.forEach(({ tile, cell }) => {
  if (cell.ring === 0) {
    timeline.to(tile, { scale: 1, duration: 0.22, ease: 'power2.out' }, 0);
    return;
  }
  const ripple = (cell.angle / (Math.PI * 2)) * ANGLE_RIPPLE;
  const start = (cell.ring - 1) * RING_DELAY + 0.04 + ripple;
  timeline.to(
    tile,
    {
      scale: 1,
      opacity: 1,
      rotation: 0,
      duration: TILE_SPAN,
      ease: 'back.out(1.2)',
    },
    start,
  );
});

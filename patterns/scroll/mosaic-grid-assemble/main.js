/**
 * Sixteen scattered image tiles converging into a 4x4 mosaic and locking crisp on scroll.
 *
 * Each tile renders one exact 1/16 slice of the gallery image via background-position. During the
 * first half of scroll the scattered, rotated tiles pull into an aligned 4x4 grid with visible
 * tile borders and grout spacing; during the second half the remaining gaps close to zero and
 * the museum mat frame and archival caption lock into place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds tile convergence lags behind scroll
const COLS = 4;
const ROWS = 4;
const SCATTER_X = 215; // maximum initial horizontal scatter offset in px
const SCATTER_Y = 165; // maximum initial vertical scatter offset in px
const SCATTER_ROT = 26; // maximum initial tile rotation in degrees
const MID_GAP = 14; // per-cell expanded spacing at mid-scroll before locking seamless (px)
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const mount = document.querySelector('[data-mount]');
const caption = document.querySelector('[data-caption]');
const pill = document.querySelector('[data-pill]');
const statusEl = document.querySelector('[data-status]');
const gapReadout = document.querySelector('[data-gap-readout]');

// Deterministic pseudo-random sequence so scattered framing stays well balanced on every load.
let seed = 19;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const index = row * COLS + col;
    const tile = document.createElement('div');
    tile.className = 'tile';
    const bgX = (col / (COLS - 1)) * 100;
    const bgY = (row / (ROWS - 1)) * 100;
    tile.style.backgroundPosition = `${bgX.toFixed(3)}% ${bgY.toFixed(3)}%`;

    const badge = document.createElement('span');
    badge.className = 'tile-num';
    badge.textContent = String(index + 1).padStart(2, '0');
    tile.appendChild(badge);
    grid.appendChild(tile);

    // Outward radial bias plus deterministic jitter keeps the center balanced and clear of left copy.
    const cx = col - (COLS - 1) / 2;
    const cy = row - (ROWS - 1) / 2;
    const rawX = cx * (SCATTER_X * 0.52) + (rand() - 0.5) * SCATTER_X * 0.62;
    const startX = Math.max(-72, rawX + 26);
    const startY = cy * (SCATTER_Y * 0.62) + (rand() - 0.5) * SCATTER_Y * 0.66;
    const startRot = (rand() - 0.5) * 2 * SCATTER_ROT;
    const startScale = 0.74 + rand() * 0.14;

    const midX = cx * MID_GAP;
    const midY = cy * MID_GAP;
    const midRot = startRot * 0.12;

    tiles.push({ tile, badge, startX, startY, startRot, startScale, midX, midY, midRot });
  }
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const phase1 = Math.min(1, p / 0.56);
  const ease1 = 1 - (1 - phase1) ** 3;
  const phase2 = Math.max(0, Math.min(1, (p - 0.56) / 0.44));
  const ease2 = phase2 * phase2 * (3 - 2 * phase2);

  tiles.forEach((item) => {
    const x1 = item.startX + (item.midX - item.startX) * ease1;
    const y1 = item.startY + (item.midY - item.startY) * ease1;
    const r1 = item.startRot + (item.midRot - item.startRot) * ease1;
    const s1 = item.startScale + (0.94 - item.startScale) * ease1;

    const x = x1 * (1 - ease2);
    const y = y1 * (1 - ease2);
    const rot = r1 * (1 - ease2);
    const scale = s1 + (1 - s1) * ease2;

    gsap.set(item.tile, {
      x,
      y,
      rotation: rot,
      scale,
      borderColor: `rgba(255, 255, 255, ${(0.65 * (1 - ease2)).toFixed(3)})`,
      boxShadow:
        ease2 > 0.85
          ? 'none'
          : `0 ${(18 * (1 - ease2)).toFixed(1)}px ${(34 * (1 - ease2)).toFixed(1)}px -16px rgba(24, 18, 12, ${(0.48 * (1 - ease2)).toFixed(2)})`,
    });
    gsap.set(item.badge, { opacity: Math.max(0, 1 - phase2 * 1.45) });
  });

  const locked = p >= 0.88;
  mount.classList.toggle('is-locked', locked);
  pill.classList.toggle('is-locked', locked);
  gsap.set(caption, {
    opacity: Math.max(0, (p - 0.7) / 0.25),
    y: 18 * (1 - Math.max(0, Math.min(1, (p - 0.7) / 0.25))),
  });

  const pct = Math.round(p * 100);
  statusEl.textContent = locked
    ? 'LOCKED · 100%'
    : p < 0.35
      ? `SCATTERED · ${String(pct).padStart(2, '0')}%`
      : `CONVERGING · ${String(pct).padStart(2, '0')}%`;
  gapReadout.textContent = `SEAM OFFSET ${Math.round((1 - p) * 100)}%`;
}

// Render initial scroll 0 scattered layout synchronously before ScrollTrigger mounts.
render(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});

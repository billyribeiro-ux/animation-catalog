/**
 * Magnetic rotate toward: each node in a directional array measures the vector from its
 * rest center to the pointer, pulling smoothly along that vector with radial falloff while
 * rotating its compass needle and subtle card cant directly toward the cursor.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAGNETIC_RADIUS = 380; // px distance within which nodes pull toward the cursor
const MAX_PULL = 26; // px maximum translation toward the pointer
const CARD_TILT_DEG = 9; // max subtle rotation on the tile frame toward the pointer
const FOLLOW_SPEED = 11; // exponential response rate (higher snaps tighter)
const REST_ANGLE = -Math.PI / 4; // radians needles face when the pointer is away
const LABELS = [
  'North', 'Gallery', 'Atrium', 'Terrace', 'Archive',
  'Studio', 'Vault', 'Bridge', 'Press', 'Foundry',
  'Plinth', 'Draft', 'Light', 'Court', 'South',
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const beacon = document.querySelector('[data-beacon]');
const bearingOut = document.querySelector('[data-bearing]');
const pullOut = document.querySelector('[data-pull]');
const countOut = document.querySelector('[data-count]');

const pointer = { x: 0, y: 0, active: false, bx: 0, by: 0, alpha: 0 };

// Build the 15 directional tiles.
const tiles = LABELS.map((label, index) => {
  const el = document.createElement('article');
  el.className = 'tile';
  el.innerHTML = `
    <div class="tile-top">
      <span>${String(index + 1).padStart(2, '0')}</span>
      <span class="tile-deg" data-deg>315°</span>
    </div>
    <div class="dial">
      <div class="needle" data-needle>
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <line x1="5" y1="14" x2="22" y2="14" stroke="#161513" stroke-width="2" stroke-linecap="round" />
          <path d="M16 8L22.5 14L16 20" stroke="#161513" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="6" cy="14" r="2.2" fill="#d9481e" />
        </svg>
      </div>
    </div>
    <span class="tile-label">${label}</span>
  `;
  stage.appendChild(el);
  return {
    el,
    needle: el.querySelector('[data-needle]'),
    deg: el.querySelector('[data-deg]'),
    cx: 0,
    cy: 0,
    x: 0,
    y: 0,
    angle: REST_ANGLE,
    cardRot: 0,
    scale: 1,
    hot: false,
  };
});

function measure() {
  const stageRect = stage.getBoundingClientRect();
  tiles.forEach((tile) => {
    const rect = tile.el.getBoundingClientRect();
    tile.cx = rect.left - stageRect.left + rect.width * 0.5 - tile.x;
    tile.cy = rect.top - stageRect.top + rect.height * 0.5 - tile.y;
  });
}

function shortestDelta(from, to) {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function onMove(event) {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.bx = pointer.x;
    pointer.by = pointer.y;
  }
  pointer.active = true;
}

stage.addEventListener('pointerenter', onMove);
stage.addEventListener('pointermove', onMove);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});
window.addEventListener('resize', measure);

measure();

// Render initial rest orientation immediately.
tiles.forEach((tile) => {
  gsap.set(tile.needle, { rotation: (REST_ANGLE * 180) / Math.PI });
});

gsap.ticker.add((_, deltaMs) => {
  const dt = Math.min(0.25, deltaMs / 1000);
  const k = 1 - Math.exp(-FOLLOW_SPEED * dt);

  pointer.bx += (pointer.x - pointer.bx) * k;
  pointer.by += (pointer.y - pointer.by) * k;
  pointer.alpha += ((pointer.active ? 1 : 0) - pointer.alpha) * k;
  gsap.set(beacon, { x: pointer.bx, y: pointer.by, opacity: pointer.alpha });

  let engaged = 0;
  let peakPull = 0;
  let peakBearing = 315;

  tiles.forEach((tile) => {
    let tx = 0;
    let ty = 0;
    let targetAngle = REST_ANGLE;
    let targetCardRot = 0;
    let targetScale = 1;
    let isHot = false;

    if (pointer.active) {
      const dx = pointer.x - tile.cx;
      const dy = pointer.y - tile.cy;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      targetAngle = angle;

      if (dist < MAGNETIC_RADIUS) {
        const strength = 1 - dist / MAGNETIC_RADIUS;
        const eased = strength * strength * (3 - 2 * strength);
        const pull = MAX_PULL * eased;
        const nx = dist > 1 ? dx / dist : 0;
        const ny = dist > 1 ? dy / dist : 0;
        tx = nx * pull;
        ty = ny * pull;
        targetCardRot = Math.sin(angle) * Math.cos(angle) * CARD_TILT_DEG * eased * 2;
        targetScale = 1 + 0.045 * eased;
        engaged++;
        if (eased > 0.38) isHot = true;
        if (eased > peakPull) {
          peakPull = eased;
          peakBearing = ((Math.round((angle * 180) / Math.PI) % 360) + 360) % 360;
        }
      }
    }

    tile.x += (tx - tile.x) * k;
    tile.y += (ty - tile.y) * k;
    tile.angle += shortestDelta(tile.angle, targetAngle) * k;
    tile.cardRot += (targetCardRot - tile.cardRot) * k;
    tile.scale += (targetScale - tile.scale) * k;

    if (tile.hot !== isHot) {
      tile.hot = isHot;
      tile.el.classList.toggle('hot', isHot);
    }

    const degVal = ((Math.round((tile.angle * 180) / Math.PI) % 360) + 360) % 360;
    tile.deg.textContent = `${String(degVal).padStart(3, '0')}°`;

    gsap.set(tile.el, {
      x: tile.x,
      y: tile.y,
      rotation: tile.cardRot,
      scale: tile.scale,
      zIndex: isHot ? 2 : 1,
    });
    gsap.set(tile.needle, { rotation: (tile.angle * 180) / Math.PI });
  });

  bearingOut.textContent = `${String(peakBearing).padStart(3, '0')}°`;
  pullOut.textContent = `${String(Math.round(peakPull * 100)).padStart(2, '0')}%`;
  countOut.textContent = `${String(engaged).padStart(2, '0')} / ${tiles.length}`;
});

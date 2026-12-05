/**
 * Shake to scatter, calm to reassemble. A grid of launcher tiles sits in a spring
 * physics field. A slow pointer merely parts them: tiles inside the repel radius lean
 * away and ease back. Rapid pointer movement raises the shake energy and flings every
 * tile near the cursor outward with spin; when the gesture stops, each tile springs
 * back into its grid slot on a short stagger, overshooting once before it settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE = 92; // tile size in px
const GAP = 26; // gap between tiles
const COLS = 5; // grid columns
const ROWS = 4; // grid rows
const SHAKE_SPEED = 1050; // px/s of pointer movement that counts as shaking
const REPEL_RADIUS = 135; // px around the pointer where tiles lean away
const REPEL_FORCE = 3400; // strength of the lean-away push
const SCATTER_RADIUS = 300; // px around the pointer that get flung on a shake
const FLING_CAP = 850; // px/s ceiling on a tile's fling velocity
const REGROUP_DELAY = 0.05; // seconds of stagger between tiles springing home
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const field = document.querySelector('[data-field]');

const ICONS = [
  ['Home', '<path d="M4 11.5 12 4.5l8 7"/><path d="M6.5 10.5V20h11v-9.5"/><path d="M10.5 20v-4.5h3V20"/>'],
  ['Mail', '<rect x="3.5" y="6" width="17" height="13" rx="2"/><path d="m4.5 7.5 7.5 6 7.5-6"/>'],
  ['Camera', '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><circle cx="12" cy="13.5" r="3.4"/><path d="M8.5 7.5 10 5h4l1.5 2.5"/>'],
  ['Bolt', '<path d="M13 3 5.5 13.5H11L9.5 21 18 10h-5.5z"/>'],
  ['Heart', '<path d="M12 20s-7.5-4.8-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 3c0 5.2-7.5 10-7.5 10z"/>'],
  ['Star', '<path d="m12 4 2.3 4.9 5.2.6-3.9 3.6 1 5.2-4.6-2.6-4.6 2.6 1-5.2L4.5 9.5l5.2-.6z"/>'],
  ['Clock', '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>'],
  ['Cloud', '<path d="M7 17.5a3.5 3.5 0 0 1-.3-7 4.8 4.8 0 0 1 9.4-1 3.4 3.4 0 0 1-.6 8z"/>'],
  ['Moon', '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>'],
  ['Sun', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>'],
  ['Leaf', '<path d="M6 18C6 10 10 5 19 5c0 9-5 13-13 13z"/><path d="M6 18c3-5 6-8 10-10"/>'],
  ['Wave', '<path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/><path d="M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" opacity=".45"/>'],
  ['Flame', '<path d="M12 3.5c3.5 3.6 6 6.4 6 10a6 6 0 0 1-12 0c0-1.8.6-3.3 1.7-4.8.4 1 .9 1.7 1.8 2.3C9.3 8 10.5 5.6 12 3.5z"/>'],
  ['Book', '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15.5H7.5A2.5 2.5 0 0 0 5 21z"/><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19"/>'],
  ['Cup', '<path d="M5 8h11v7a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 15z"/><path d="M16 9.5h2.2a2.3 2.3 0 0 1 0 4.6H16"/><path d="M8 3.8c0 1-.8 1.2-.8 2.2M11.5 3.8c0 1-.8 1.2-.8 2.2"/>'],
  ['Bell', '<path d="M6 16.5h12c-1.2-1.4-1.8-2.6-1.8-5.2a4.2 4.2 0 0 0-8.4 0c0 2.6-.6 3.8-1.8 5.2z"/><path d="M10.3 19.5a1.8 1.8 0 0 0 3.4 0"/>'],
  ['Eye', '<path d="M3.5 12S7 6.5 12 6.5 20.5 12 20.5 12 17 17.5 12 17.5 3.5 12 3.5 12z"/><circle cx="12" cy="12" r="2.6"/>'],
  ['Note', '<path d="M9 17.5V6l9-1.8V15"/><circle cx="6.8" cy="17.5" r="2.2"/><circle cx="15.8" cy="15" r="2.2"/>'],
  ['Key', '<circle cx="8" cy="14.5" r="3.5"/><path d="M10.5 12 19 3.5M15.5 7l2.5 2.5M13 9.5 15.5 12"/>'],
  ['Compass', '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'],
];

const fieldW = COLS * TILE + (COLS - 1) * GAP;
const fieldH = ROWS * TILE + (ROWS - 1) * GAP;
field.style.width = `${fieldW}px`;
field.style.height = `${fieldH}px`;

const tiles = [];
ICONS.forEach(([label, shape], i) => {
  const el = document.createElement('div');
  el.className = 'tile';
  el.innerHTML =
    `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor"` +
    ` stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>` +
    `<span>${label}</span>`;
  field.appendChild(el);
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  tiles.push({
    el,
    hx: col * (TILE + GAP),
    hy: row * (TILE + GAP),
    x: col * (TILE + GAP),
    y: row * (TILE + GAP),
    vx: 0,
    vy: 0,
    rot: 0,
    phase: i * 0.7,
    delay: ((col + row) % (COLS - 1)) * REGROUP_DELAY,
  });
});

let fieldRect = field.getBoundingClientRect();
window.addEventListener('resize', () => {
  fieldRect = field.getBoundingClientRect();
});

const pointer = { x: -9999, y: -9999, t: 0, has: false };
let speed = 0; // smoothed pointer speed in px/s
let calmT = 10; // seconds since the pointer last looked agitated

hero.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (pointer.has) {
    const dtm = Math.max(1, now - pointer.t) / 1000;
    const inst = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) / dtm;
    speed += (inst - speed) * 0.35;
  }
  pointer.x = event.clientX - fieldRect.left;
  pointer.y = event.clientY - fieldRect.top;
  pointer.t = now;
  pointer.has = true;
});

function update(dt, t) {
  speed *= Math.exp(-dt * 4);
  const shaking = pointer.has && speed > SHAKE_SPEED;
  calmT = shaking ? 0 : calmT + dt;
  const energy = Math.max(0, Math.min(1, (speed - SHAKE_SPEED) / 1200));

  for (const tile of tiles) {
    const dx = tile.x + TILE / 2 - pointer.x;
    const dy = tile.y + TILE / 2 - pointer.y;
    const d = Math.hypot(dx, dy);

    if (shaking && d < SCATTER_RADIUS && d > 0.5) {
      const kick = energy * (300 + Math.random() * 360);
      tile.vx += (dx / d) * kick * dt * 10;
      tile.vy += (dy / d) * kick * dt * 10;
      tile.vx = Math.max(-FLING_CAP, Math.min(FLING_CAP, tile.vx));
      tile.vy = Math.max(-FLING_CAP, Math.min(FLING_CAP, tile.vy));
    }

    // Springs: loose while agitated, firm once the gesture has stopped (staggered).
    const settled = calmT > 0.3 + tile.delay;
    const K = settled ? 60 : 2.2;
    const D = settled ? 9 : 1.4;
    let ax = (tile.hx - tile.x) * K - tile.vx * D;
    let ay = (tile.hy - tile.y) * K - tile.vy * D;

    if (pointer.has && d < REPEL_RADIUS && d > 0.5) {
      const f = (1 - d / REPEL_RADIUS) ** 2;
      ax += (dx / d) * REPEL_FORCE * f;
      ay += (dy / d) * REPEL_FORCE * f;
    }

    tile.vx += ax * dt;
    tile.vy += ay * dt;
    tile.x += tile.vx * dt;
    tile.y += tile.vy * dt;

    // Keep the scatter on the desk: soft walls around the grid.
    const m = 46;
    if (tile.x < -m) {
      tile.x = -m;
      tile.vx *= -0.5;
    }
    if (tile.x > fieldW + m - TILE) {
      tile.x = fieldW + m - TILE;
      tile.vx *= -0.5;
    }
    if (tile.y < -m) {
      tile.y = -m;
      tile.vy *= -0.5;
    }
    if (tile.y > fieldH + m - TILE) {
      tile.y = fieldH + m - TILE;
      tile.vy *= -0.5;
    }

    const targetRot = Math.max(-12, Math.min(12, tile.vx * 0.02));
    tile.rot += (targetRot - tile.rot) * Math.min(1, dt * 8);

    const bobX = Math.sin(t * 1.25 + tile.phase) * 1.6;
    const bobY = Math.sin(t * 1.55 + tile.phase * 1.3) * 2;
    tile.el.style.transform =
      `translate3d(${(tile.x + bobX).toFixed(2)}px, ${(tile.y + bobY).toFixed(2)}px, 0) rotate(${tile.rot.toFixed(2)}deg)`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  update(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

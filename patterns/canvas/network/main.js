/**
 * Network. Nodes drift and slowly wander; any two closer than LINK_DIST are joined by a line
 * whose opacity falls with distance, so the mesh forms and dissolves on its own. The pointer
 * joins the graph as an extra node: everything within POINTER_DIST links to it in the accent
 * colour, warms up and is nudged gently away. Links are grouped into opacity levels so each
 * level is a single stroke.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODES = 96; // drifting nodes; the first HUBS of them are drawn larger, with a ring
const HUBS = 6;
const LINK_DIST = 135; // px: how close two nodes must be to connect
const LINK_ALPHA = 0.3; // opacity of the link between two nodes that are almost touching
const POINTER_DIST = 230; // px: nodes within this reach link to the pointer
const POINTER_PUSH = 620; // px/s²: how hard the pointer nudges nearby nodes away
const PUSH_LIMIT = 46; // px/s: top speed a nudged node may reach
const SPEED = [6, 20]; // px/s drift, slowest to fastest node
const STEPS = 8; // opacity levels; links and lit nodes sharing a level share a stroke
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MARGIN = 16;
const INK = [23, 21, 15];
const ACCENT = [217, 72, 15];
const CAPACITY = 420; // links that fit in one opacity level

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const rgba = (rgb, alpha) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
const inkStrokes = Array.from({ length: STEPS + 1 }, (_, level) => rgba(INK, (level / STEPS) * LINK_ALPHA));
const accentStrokes = Array.from({ length: STEPS + 1 }, (_, level) => rgba(ACCENT, (level / STEPS) * 0.9));
const accentFills = Array.from({ length: STEPS + 1 }, (_, level) => rgba(ACCENT, level / STEPS));
const INK_FILL = `rgb(${INK[0]}, ${INK[1]}, ${INK[2]})`;
const ACCENT_FILL = `rgb(${ACCENT[0]}, ${ACCENT[1]}, ${ACCENT[2]})`;

// A warm halo that follows the pointer.
const halo = (() => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 256;
  const g = sheet.getContext('2d');
  const gradient = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, rgba(ACCENT, 0.18));
  gradient.addColorStop(0.55, rgba(ACCENT, 0.07));
  gradient.addColorStop(1, rgba(ACCENT, 0));
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  return sheet;
})();

const x = new Float32Array(NODES);
const y = new Float32Array(NODES);
const vx = new Float32Array(NODES);
const vy = new Float32Array(NODES);
const pace = new Float32Array(NODES);
const radius = new Float32Array(NODES);
const turnPhase = new Float32Array(NODES);
const heat = new Float32Array(NODES); // 0 ink, 1 lit by the pointer

// Scratch: endpoints (x0, y0, x1, y1) per link, per opacity level.
const ends = new Float32Array((STEPS + 1) * CAPACITY * 4);
const slots = new Uint16Array(STEPS + 1);
const at = (level, slot) => (level * CAPACITY + slot) * 4;

const pointer = { x: 0, y: 0, active: false, scale: 0 };

let width = 0;
let height = 0;
let dpr = 1;
let elapsed = 0;

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let index = 0; index < NODES; index++) {
    x[index] = MARGIN + Math.random() * (width - MARGIN * 2);
    y[index] = MARGIN + Math.random() * (height - MARGIN * 2);
    const heading = Math.random() * TAU;
    pace[index] = SPEED[0] + Math.random() * (SPEED[1] - SPEED[0]);
    vx[index] = Math.cos(heading) * pace[index];
    vy[index] = Math.sin(heading) * pace[index];
    radius[index] = index < HUBS ? 5.2 : 2 + Math.random() * 1.6;
    turnPhase[index] = Math.random() * TAU;
    heat[index] = 0;
  }
  elapsed = 0;
  pointer.active = false;
  pointer.scale = 0;
  for (let tick = 0; tick < 120; tick++) step(1 / 60); // let the mesh settle before it is seen
}

function step(dt) {
  elapsed += dt;
  pointer.scale += ((pointer.active ? 1 : 0) - pointer.scale) * Math.min(1, dt * 12);
  const reach = POINTER_DIST;
  const reachSquared = reach * reach;

  for (let index = 0; index < NODES; index++) {
    // Wander: the heading turns by an amount that changes for each node over time.
    const turn = Math.sin(elapsed * 0.37 + turnPhase[index]) * 0.9 * dt;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    let motionX = vx[index] * cos - vy[index] * sin;
    let motionY = vx[index] * sin + vy[index] * cos;
    let lit = 0;

    if (pointer.scale > 0.01) {
      const awayX = x[index] - pointer.x;
      const awayY = y[index] - pointer.y;
      const distanceSquared = awayX * awayX + awayY * awayY;
      if (distanceSquared < reachSquared) {
        const distance = Math.sqrt(distanceSquared) || 1;
        const push = POINTER_PUSH * (1 - distance / reach) * dt * pointer.scale;
        motionX += (awayX / distance) * push;
        motionY += (awayY / distance) * push;
        lit = 1;
      }
    }
    // A nudged node glides outward at a bounded speed and eases back to its own pace.
    const speed = Math.hypot(motionX, motionY);
    const limit = pace[index] + PUSH_LIMIT * Math.max(lit, heat[index]);
    if (speed > limit) {
      const ease = Math.max(limit / speed, 1 - dt * 5);
      motionX *= ease;
      motionY *= ease;
    }
    heat[index] += (lit - heat[index]) * Math.min(1, dt * 11);

    let nextX = x[index] + motionX * dt;
    let nextY = y[index] + motionY * dt;
    if (nextX < MARGIN || nextX > width - MARGIN) {
      motionX = -motionX;
      nextX = Math.max(MARGIN, Math.min(width - MARGIN, nextX));
    }
    if (nextY < MARGIN || nextY > height - MARGIN) {
      motionY = -motionY;
      nextY = Math.max(MARGIN, Math.min(height - MARGIN, nextY));
    }
    vx[index] = motionX;
    vy[index] = motionY;
    x[index] = nextX;
    y[index] = nextY;
  }
}

// Stroke every link stored for an opacity level.
function strokeLevel(level, style, lineWidth) {
  const count = slots[level];
  if (!count) return;
  ctx.strokeStyle = style;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let slot = 0; slot < count; slot++) {
    const start = at(level, slot);
    ctx.moveTo(ends[start], ends[start + 1]);
    ctx.lineTo(ends[start + 2], ends[start + 3]);
  }
  ctx.stroke();
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  if (pointer.scale > 0.01) {
    ctx.globalAlpha = pointer.scale;
    ctx.drawImage(halo, pointer.x - 230, pointer.y - 230, 460, 460);
    ctx.globalAlpha = 1;
  }

  // The mesh.
  slots.fill(0);
  const limit = LINK_DIST * LINK_DIST;
  for (let a = 0; a < NODES; a++) {
    for (let b = a + 1; b < NODES; b++) {
      const dx = x[a] - x[b];
      const dy = y[a] - y[b];
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared >= limit) continue;
      const level = Math.min(STEPS, Math.round((1 - Math.sqrt(distanceSquared) / LINK_DIST) * STEPS));
      const slot = slots[level]++;
      if (slot >= CAPACITY) continue;
      const start = at(level, slot);
      ends[start] = x[a];
      ends[start + 1] = y[a];
      ends[start + 2] = x[b];
      ends[start + 3] = y[b];
    }
  }
  for (let level = 1; level <= STEPS; level++) strokeLevel(level, inkStrokes[level], 1);

  // Links from the pointer to every node it lights up.
  if (pointer.scale > 0.02) {
    slots.fill(0);
    for (let index = 0; index < NODES; index++) {
      if (heat[index] < 0.03) continue;
      const near = 1 - Math.hypot(x[index] - pointer.x, y[index] - pointer.y) / POINTER_DIST;
      if (near <= 0) continue;
      const level = Math.max(1, Math.min(STEPS, Math.round(near * heat[index] * STEPS)));
      const slot = slots[level]++;
      if (slot >= CAPACITY) continue;
      const start = at(level, slot);
      ends[start] = pointer.x;
      ends[start + 1] = pointer.y;
      ends[start + 2] = x[index];
      ends[start + 3] = y[index];
    }
    for (let level = 1; level <= STEPS; level++) strokeLevel(level, accentStrokes[level], 1.5);
  }

  // Nodes: ink bodies, then an accent wash by heat level so lit nodes warm up gradually.
  ctx.fillStyle = INK_FILL;
  ctx.beginPath();
  for (let index = 0; index < NODES; index++) {
    const r = radius[index] * (1 + 0.55 * heat[index]);
    ctx.moveTo(x[index] + r, y[index]);
    ctx.arc(x[index], y[index], r, 0, TAU);
  }
  ctx.fill();

  slots.fill(0);
  for (let index = 0; index < NODES; index++) {
    if (heat[index] < 0.06) continue;
    const level = Math.max(1, Math.min(STEPS, Math.round(heat[index] * STEPS)));
    const slot = slots[level]++;
    if (slot >= CAPACITY) continue;
    const start = at(level, slot);
    ends[start] = x[index];
    ends[start + 1] = y[index];
    ends[start + 2] = radius[index] * (1 + 0.55 * heat[index]);
  }
  for (let level = 1; level <= STEPS; level++) {
    const count = slots[level];
    if (!count) continue;
    ctx.fillStyle = accentFills[level];
    ctx.beginPath();
    for (let slot = 0; slot < count; slot++) {
      const start = at(level, slot);
      ctx.moveTo(ends[start] + ends[start + 2], ends[start + 1]);
      ctx.arc(ends[start], ends[start + 1], ends[start + 2], 0, TAU);
    }
    ctx.fill();
  }

  // Hub rings.
  ctx.strokeStyle = 'rgba(23, 21, 15, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let index = 0; index < HUBS; index++) {
    ctx.moveTo(x[index] + 11, y[index]);
    ctx.arc(x[index], y[index], 11, 0, TAU);
  }
  ctx.stroke();

  // The pointer's own node.
  if (pointer.scale > 0.02) {
    ctx.globalAlpha = pointer.scale;
    ctx.fillStyle = ACCENT_FILL;
    ctx.strokeStyle = ACCENT_FILL;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 5, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 13, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener(
  'pointermove',
  (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.active = false;
});
window.addEventListener('blur', () => {
  pointer.active = false;
});

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);

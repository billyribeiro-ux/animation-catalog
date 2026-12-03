/**
 * 3D depth-extruded text tilt. Eighteen identical typography slices are stacked back along
 * the Z-axis inside a preserve-3d rig and color-graded from a bright ivory face through warm
 * copper into deep violet-obsidian. Pointer motion tilts the stack smoothly in perspective
 * and subtly expands the layer spacing, revealing the solid extruded sidewalls from any angle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINE_ONE = 'MONOLITH';
const LINE_TWO = 'IN DEPTH';
const LAYERS = 18; // stacked depth slices behind the front face
const LAYER_GAP = 3.6; // base z-distance in px between consecutive slices
const MAX_PITCH = 34; // max rotateX angle in degrees
const MAX_YAW = 44; // max rotateY angle in degrees
const DAMPING = 7.5; // exponential tracking speed (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rig = document.querySelector('[data-rig]');
const stack = document.querySelector('[data-stack]');
const anglesEl = document.querySelector('[data-angles]');
const depthEl = document.querySelector('[data-depth]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Interpolate extrusion color from bright terracotta-copper near the front to obsidian rear.
const stops = [
  [242, 128, 80],
  [214, 72, 52],
  [118, 34, 62],
  [28, 22, 46],
];
function sliceColor(t) {
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * f);
  const g = Math.round(a[1] + (b[1] - a[1]) * f);
  const bl = Math.round(a[2] + (b[2] - a[2]) * f);
  return `rgb(${r}, ${g}, ${bl})`;
}

const markup = `<span class="word">${LINE_ONE}</span><span class="subword">${LINE_TWO}</span>`;
const slices = [];

// Rear cast shadow layer.
const shadow = document.createElement('div');
shadow.className = 'slice shadow';
shadow.setAttribute('aria-hidden', 'true');
shadow.innerHTML = markup;
stack.appendChild(shadow);

// Stacked depth layers from back to front so paint order matches physical Z depth.
for (let i = LAYERS; i >= 1; i--) {
  const el = document.createElement('div');
  el.className = 'slice';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = markup;
  el.style.color = sliceColor((i - 1) / Math.max(1, LAYERS - 1));
  stack.appendChild(el);
  slices.push({ el, depth: i });
}

// Crisp front face (accessible text).
const front = document.createElement('div');
front.className = 'slice front';
front.innerHTML = markup;
stack.appendChild(front);

// Resting studio tilt (before pointer enters) immediately reveals the full extruded stack.
const current = { rx: 20, ry: 26, spread: 0.92, lx: 58, ly: 42 };
const target = { rx: 20, ry: 26, spread: 0.92, lx: 58, ly: 42 };

function applyPose() {
  const gap = LAYER_GAP * current.spread;
  rig.style.transform = `rotateX(${current.rx.toFixed(2)}deg) rotateY(${current.ry.toFixed(2)}deg)`;
  for (const s of slices) {
    s.el.style.transform = `translateZ(${(-s.depth * gap).toFixed(2)}px)`;
  }
  const shadowZ = -(LAYERS + 4) * gap;
  shadow.style.transform = `translate3d(${(-current.ry * 0.7).toFixed(1)}px, ${(current.rx * 0.7 + 16).toFixed(1)}px, ${shadowZ.toFixed(1)}px)`;
  stage.style.setProperty('--lx', `${current.lx.toFixed(1)}%`);
  stage.style.setProperty('--ly', `${current.ly.toFixed(1)}%`);

  const fmt = (n) => `${n >= 0 ? '+' : ''}${Math.round(n)}°`;
  anglesEl.textContent = `PITCH ${fmt(current.rx)} · YAW ${fmt(current.ry)} · ${LAYERS} LAYERS`;
  depthEl.textContent = `${Math.round(LAYERS * gap)}px`;
}

applyPose();

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function updateTarget(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const u = (clientX - rect.left) / Math.max(1, rect.width);
  const v = (clientY - rect.top) / Math.max(1, rect.height);
  const nx = u * 2 - 1;
  const ny = v * 2 - 1;
  // Center of viewport tilts cleanly downward-right (-8, +12); moving toward bottom-left swings
  // across zero into opposite yaw and deeper pitch, revealing both sides of the extruded block.
  target.ry = clamp(12 + nx * MAX_YAW * 1.65, -MAX_YAW, MAX_YAW);
  target.rx = clamp(-8 - ny * MAX_PITCH * 1.15, -MAX_PITCH, MAX_PITCH);
  target.spread = 1.18 + Math.hypot(nx, ny) * 0.32;
  target.lx = u * 100;
  target.ly = v * 100;
}

stage.addEventListener('pointermove', (event) => {
  if (reduced) return;
  updateTarget(event.clientX, event.clientY);
});

stage.addEventListener('pointerleave', () => {
  target.rx = 20;
  target.ry = 26;
  target.spread = 0.92;
  target.lx = 58;
  target.ly = 42;
});

if (!reduced) {
  let last = performance.now();
  const frame = (ms) => {
    const dt = Math.min(0.25, Math.max(0.001, (ms - last) / 1000));
    last = ms;
    const k = 1 - Math.exp(-DAMPING * dt);
    current.rx += (target.rx - current.rx) * k;
    current.ry += (target.ry - current.ry) * k;
    current.spread += (target.spread - current.spread) * k;
    current.lx += (target.lx - current.lx) * k;
    current.ly += (target.ly - current.ly) * k;
    applyPose();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

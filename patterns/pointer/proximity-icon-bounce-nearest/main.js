/**
 * Proximity icon bounce nearest.
 *
 * Identifies the single icon closest to the pointer within an activation radius and gives
 * it an underdamped spring bounce and luminous glow, while neighboring icons rise subtly
 * and relax back to rest as the pointer moves away.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ACTIVATE_RADIUS = 240; // px distance within which the nearest icon activates
const BOUNCE_LIFT = 38; // px upward lift of the nearest bouncing icon
const MAX_SCALE = 0.28; // scale boost on the nearest icon
const NEIGHBOR_LIFT = 10; // px subtle sympathetic lift for nearby icons
const SPRING_K = 190; // spring stiffness for the bounce
const SPRING_DAMP = 13; // underdamped spring damping so the lift overshoots crisply
const PULSE_HZ = 2.4; // subtle live bounce oscillation while an icon remains nearest
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const readout = document.querySelector('[data-readout]');

const tools = [...field.querySelectorAll('[data-tool]')].map((el) => ({
  el,
  name: el.dataset.tool.toUpperCase(),
  pill: el.querySelector('[data-pill]'),
  aura: el.querySelector('[data-aura]'),
  label: el.querySelector('[data-label]'),
  cx: 0,
  cy: 0,
  y: 0,
  vy: 0,
  glow: 0,
  targetY: 0,
  targetGlow: 0,
  isNearest: false,
}));

const pointer = { x: 0, y: 0, active: false };
let currentNearest = null;

function measure() {
  for (const tool of tools) {
    const rect = tool.el.getBoundingClientRect();
    tool.cx = rect.left + rect.width * 0.5;
    tool.cy = rect.top + rect.height * 0.5;
  }
}

function updateTargets() {
  let nearest = null;
  let minDist = Infinity;

  if (pointer.active) {
    for (const tool of tools) {
      const dist = Math.hypot(pointer.x - tool.cx, pointer.y - tool.cy);
      if (dist < minDist) {
        minDist = dist;
        nearest = tool;
      }
    }
    if (minDist > ACTIVATE_RADIUS) nearest = null;
  }

  if (nearest !== currentNearest) {
    if (nearest) {
      // Give the newly selected nearest icon an upward impulse for a lively bounce
      nearest.vy -= 260;
    }
    currentNearest = nearest;
  }

  for (const tool of tools) {
    tool.isNearest = tool === nearest;
    if (!pointer.active) {
      tool.targetY = 0;
      tool.targetGlow = 0;
      continue;
    }
    const dist = Math.hypot(pointer.x - tool.cx, pointer.y - tool.cy);
    const falloff = Math.exp(-((dist / (ACTIVATE_RADIUS * 0.72)) ** 2));
    if (tool.isNearest) {
      tool.targetY = -BOUNCE_LIFT * (0.65 + 0.35 * falloff);
      tool.targetGlow = 0.72 + 0.28 * falloff;
    } else {
      tool.targetY = -NEIGHBOR_LIFT * falloff;
      tool.targetGlow = 0.16 * falloff;
    }
  }

  readout.textContent = nearest ? `${nearest.name} · ${Math.round(minDist)}PX` : 'NONE';
}

field.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  updateTargets();
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
  updateTargets();
});

window.addEventListener('resize', measure);
measure();

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

let lastTime = performance.now();

function frame(now) {
  const totalDt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  // Sub-step spring integration so software-rendered low FPS stays physically accurate
  const steps = Math.max(1, Math.min(12, Math.ceil(totalDt / 0.016)));
  const subDt = Math.min(totalDt, 0.25) / steps;
  const glowAlpha = 1 - Math.exp(-12 * totalDt);

  for (const tool of tools) {
    const hoverBob = tool.isNearest ? Math.sin(time * Math.PI * 2 * PULSE_HZ) * 4.5 : 0;
    const goalY = tool.targetY + hoverBob;

    for (let s = 0; s < steps; s++) {
      const accel = (goalY - tool.y) * SPRING_K - tool.vy * SPRING_DAMP;
      tool.vy += accel * subDt;
      tool.y += tool.vy * subDt;
    }

    tool.glow += (tool.targetGlow - tool.glow) * glowAlpha;
    const g = Math.max(0, Math.min(1, tool.glow));
    const liftRatio = Math.max(0, Math.min(1.25, -tool.y / BOUNCE_LIFT));
    const scale = 1 + MAX_SCALE * liftRatio;

    tool.pill.style.transform = `translate3d(0, ${tool.y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    tool.pill.style.backgroundColor = `rgb(${mix(246, 37, g)}, ${mix(247, 99, g)}, ${mix(250, 235, g)})`;
    tool.pill.style.color = `rgb(${mix(36, 255, g)}, ${mix(41, 255, g)}, ${mix(56, 255, g)})`;
    tool.pill.style.borderColor = `rgba(37, 99, 235, ${(0.1 + 0.7 * g).toFixed(3)})`;
    tool.pill.style.boxShadow =
      `0 ${Math.round(6 + 22 * liftRatio)}px ${Math.round(16 + 26 * liftRatio)}px rgba(37, 99, 235, ${(0.08 + 0.36 * g).toFixed(3)}), ` +
      `0 0 ${Math.round(32 * g)}px rgba(14, 165, 233, ${(0.45 * g).toFixed(3)})`;

    tool.aura.style.opacity = g.toFixed(3);
    tool.aura.style.transform = `translate3d(0, ${(tool.y * 0.92).toFixed(2)}px, 0) scale(${(0.75 + 0.55 * g).toFixed(3)})`;

    tool.label.style.color = `rgb(${mix(107, 37, g)}, ${mix(115, 99, g)}, ${mix(133, 235, g)})`;
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

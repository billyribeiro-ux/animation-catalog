/**
 * Magnetic Icon Dock.
 *
 * Each icon in the horizontal dock evaluates Gaussian proximity to the pointer and drives
 * spring-damped magnetic offset, vertical lift, scale magnification, inner SVG parallax,
 * and a soft glowing highlight that glides underneath the hovered icon.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INFLUENCE_RADIUS = 195; // px horizontal distance over which magnetic lift falls off
const MAX_LIFT = 26; // px upward lift at peak proximity
const MAX_PULL_X = 16; // px horizontal magnetic pull toward the pointer
const MAX_PULL_Y = 8; // px extra vertical follow toward the pointer
const MAX_SCALE = 1.38; // scale factor at peak proximity
const GLYPH_PARALLAX = 0.35; // inner SVG parallax ratio relative to icon pull
const SPRING_STIFFNESS = 230; // spring stiffness (N/m)
const SPRING_DAMPING = 20; // spring damping coefficient
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dock = document.querySelector('[data-dock]');
const glow = document.querySelector('[data-glow]');
const labelEl = document.querySelector('[data-label]');
const dotEl = document.querySelector('[data-dot]');
const coordEl = document.querySelector('[data-coord]');
const buttons = [...document.querySelectorAll('[data-item]')];

const items = buttons.map((el) => ({
  el,
  svg: el.querySelector('svg'),
  halo: el.querySelector('.halo'),
  pip: el.querySelector('.pip'),
  name: el.dataset.name,
  hue: el.dataset.hue,
  baseX: 0,
  baseY: 0,
  x: 0,
  y: 0,
  scale: 1,
  glowAlpha: 0,
  vx: 0,
  vy: 0,
  vs: 0,
  vg: 0,
}));

const pointer = { x: 0, y: 0, active: false };
const glowState = { x: 0, y: 0, opacity: 0, vx: 0, vy: 0, vo: 0 };
let dockRect = dock.getBoundingClientRect();

function measure() {
  dockRect = dock.getBoundingClientRect();
  for (const item of items) {
    item.el.style.transform = 'none';
    const rect = item.el.getBoundingClientRect();
    item.baseX = rect.left + rect.width * 0.5;
    item.baseY = rect.top + rect.height * 0.5;
  }
  if (!pointer.active) {
    glowState.x = dockRect.width * 0.5;
    glowState.y = dockRect.height * 0.5;
  }
}

measure();
window.addEventListener('resize', measure);

stage.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

stage.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function stepSpring(value, velocity, target, dt) {
  const force = (target - value) * SPRING_STIFFNESS - velocity * SPRING_DAMPING;
  const nextVel = velocity + force * dt;
  const nextVal = value + nextVel * dt;
  return [nextVal, nextVel];
}

let lastTime = performance.now();

function frame(now) {
  const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const steps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / steps;

  let nearest = null;
  let nearestWeight = 0;

  for (let s = 0; s < steps; s++) {
    for (const item of items) {
      let targetX = 0;
      let targetY = 0;
      let targetScale = 1;
      let targetGlow = 0;

      if (pointer.active) {
        const dx = pointer.x - item.baseX;
        const dy = pointer.y - item.baseY;
        const dist = Math.hypot(dx, dy * 0.65);
        const norm = dist / INFLUENCE_RADIUS;
        const weight = Math.exp(-(norm * norm) * 2.1);

        targetX = Math.max(-MAX_PULL_X, Math.min(MAX_PULL_X, dx * 0.24)) * weight;
        targetY = -MAX_LIFT * weight + Math.max(-MAX_PULL_Y, Math.min(MAX_PULL_Y, dy * 0.14)) * weight;
        targetScale = 1 + (MAX_SCALE - 1) * weight;
        targetGlow = weight;

        if (s === steps - 1 && weight > nearestWeight) {
          nearestWeight = weight;
          nearest = item;
        }
      }

      [item.x, item.vx] = stepSpring(item.x, item.vx, targetX, dt);
      [item.y, item.vy] = stepSpring(item.y, item.vy, targetY, dt);
      [item.scale, item.vs] = stepSpring(item.scale, item.vs, targetScale, dt);
      [item.glowAlpha, item.vg] = stepSpring(item.glowAlpha, item.vg, targetGlow, dt);
    }

    const glowTargetX = pointer.active
      ? Math.max(24, Math.min(dockRect.width - 24, pointer.x - dockRect.left))
      : dockRect.width * 0.5;
    const glowTargetY = pointer.active
      ? Math.max(12, Math.min(dockRect.height - 12, pointer.y - dockRect.top))
      : dockRect.height * 0.5;
    const glowTargetOpacity = pointer.active ? 0.95 : 0;

    [glowState.x, glowState.vx] = stepSpring(glowState.x, glowState.vx, glowTargetX, dt);
    [glowState.y, glowState.vy] = stepSpring(glowState.y, glowState.vy, glowTargetY, dt);
    [glowState.opacity, glowState.vo] = stepSpring(glowState.opacity, glowState.vo, glowTargetOpacity, dt);
  }

  for (const item of items) {
    const active = item === nearest && nearestWeight > 0.28;
    item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0) scale(${item.scale.toFixed(3)})`;
    item.svg.style.transform = `translate3d(${(item.x * GLYPH_PARALLAX).toFixed(2)}px, ${(item.y * GLYPH_PARALLAX * 0.45).toFixed(2)}px, 0)`;
    item.el.style.color = active ? item.hue : '#1d1c19';
    item.halo.style.opacity = Math.max(0, Math.min(1, item.glowAlpha * 1.15 - 0.15)).toFixed(3);
    item.halo.style.borderColor = item.hue;
    item.pip.style.opacity = Math.max(0, Math.min(1, item.glowAlpha * 1.3 - 0.35)).toFixed(3);
    item.pip.style.background = item.hue;
    item.pip.style.transform = `translateX(-50%) scale(${(0.5 + item.glowAlpha * 0.6).toFixed(3)})`;
  }

  glow.style.opacity = Math.max(0, Math.min(1, glowState.opacity)).toFixed(3);
  glow.style.transform = `translate3d(${glowState.x.toFixed(1)}px, ${glowState.y.toFixed(1)}px, 0) translate(-50%, -50%)`;

  if (nearest && nearestWeight > 0.24) {
    labelEl.textContent = nearest.name;
    dotEl.style.background = nearest.hue;
    coordEl.textContent = nearest.name.split(' · ')[0];
    glow.style.background = `radial-gradient(circle, ${nearest.hue}55 0%, ${nearest.hue}1a 46%, transparent 72%)`;
  } else {
    labelEl.textContent = 'Move across the dock to inspect tools';
    dotEl.style.background = '#c84b1f';
    coordEl.textContent = 'Idle';
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

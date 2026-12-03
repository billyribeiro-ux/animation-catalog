/**
 * Hover card border trace: tracks the pointer's exact local position and radial angle
 * relative to every card in the row, lighting up a crisp glowing border segment and
 * sympathetic proximity glow on neighboring cards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PROXIMITY_FALLOFF = 260; // pixels beyond a card's edge that still catch border glow
const GLOW_SMOOTH = 11; // exponential fade speed for border glow intensity
const ANGLE_SMOOTH = 14; // angular tracking speed for the conic border highlight
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-cards]');
const cards = [...document.querySelectorAll('[data-card]')];
const activeCardEl = document.querySelector('[data-active-card]');
const borderAngleEl = document.querySelector('[data-border-angle]');

const states = cards.map((el, index) => ({
  el,
  index,
  mx: 150,
  my: 150,
  angle: 0,
  targetAngle: 0,
  glow: 0,
  targetGlow: 0,
}));

const pointer = { x: 0, y: 0, inside: false };

function shortestDegDiff(from, to) {
  let d = ((to - from + 180) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

function updateTargets() {
  let closestIdx = -1;
  let closestDist = Infinity;

  for (const state of states) {
    const rect = state.el.getBoundingClientRect();
    const mx = pointer.x - rect.left;
    const my = pointer.y - rect.top;
    state.mx = mx;
    state.my = my;

    const dxEdge = Math.max(0, rect.left - pointer.x, pointer.x - rect.right);
    const dyEdge = Math.max(0, rect.top - pointer.y, pointer.y - rect.bottom);
    const edgeDist = Math.hypot(dxEdge, dyEdge);

    const cx = rect.width * 0.5;
    const cy = rect.height * 0.5;
    const deg = (Math.atan2(my - cy, mx - cx) * 180) / Math.PI + 90;
    state.targetAngle = deg;

    if (pointer.inside) {
      const proximity = Math.max(0, 1 - edgeDist / PROXIMITY_FALLOFF);
      state.targetGlow = edgeDist === 0 ? 1 : proximity * proximity * 0.72;
      if (edgeDist < closestDist) {
        closestDist = edgeDist;
        closestIdx = state.index;
      }
    } else {
      state.targetGlow = 0;
    }
  }

  if (pointer.inside && closestIdx >= 0) {
    activeCardEl.textContent = `Card 0${closestIdx + 1}`;
    const normalized = ((Math.round(states[closestIdx].targetAngle) % 360) + 360) % 360;
    borderAngleEl.textContent = `${String(normalized).padStart(3, '0')}°`;
  } else {
    activeCardEl.textContent = 'None';
    borderAngleEl.textContent = '---°';
  }
}

row.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.inside = true;
  updateTargets();
});

row.addEventListener('pointerleave', () => {
  pointer.inside = false;
  updateTargets();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;

  const glowAlpha = 1 - Math.exp(-GLOW_SMOOTH * dt);
  const angleAlpha = 1 - Math.exp(-ANGLE_SMOOTH * dt);

  for (const state of states) {
    state.glow += (state.targetGlow - state.glow) * glowAlpha;
    state.angle += shortestDegDiff(state.angle, state.targetAngle) * angleAlpha;

    state.el.style.setProperty('--mx', `${state.mx.toFixed(1)}px`);
    state.el.style.setProperty('--my', `${state.my.toFixed(1)}px`);
    state.el.style.setProperty('--angle', `${state.angle.toFixed(1)}deg`);
    state.el.style.setProperty('--glow', state.glow.toFixed(3));
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

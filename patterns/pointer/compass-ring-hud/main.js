/**
 * Compass ring HUD cursor.
 *
 * Builds a 36-tick SVG bezel around the pointer and smoothly rotates the ring to track
 * the live movement bearing angle computed from pointer velocity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_LERP = 0.18; // smoothing for bezel position tracking
const ANGLE_LERP = 0.14; // smoothing for bearing ring rotation
const MIN_SPEED = 2.0; // px threshold before updating target bearing
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const hud = document.querySelector('[data-hud]');
const ticksGroup = document.querySelector('[data-ticks]');
const hdgEl = document.querySelector('[data-hdg]');
const cardinalEl = document.querySelector('[data-cardinal]');
const pillEl = document.querySelector('[data-pill]');

const NS = 'http://www.w3.org/2000/svg';
const CARDINALS = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

// Build 36 graduated ticks (every 10 degrees) and cardinal labels.
for (let deg = 0; deg < 360; deg += 10) {
  const rad = ((deg - 90) * Math.PI) / 180;
  const major = deg % 90 === 0;
  const medium = deg % 30 === 0;
  const rOut = 84;
  const rIn = major ? 70 : medium ? 75 : 79;

  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (Math.cos(rad) * rIn).toFixed(2));
  line.setAttribute('y1', (Math.sin(rad) * rIn).toFixed(2));
  line.setAttribute('x2', (Math.cos(rad) * rOut).toFixed(2));
  line.setAttribute('y2', (Math.sin(rad) * rOut).toFixed(2));
  line.setAttribute('stroke', major ? '#38bdf8' : medium ? 'rgba(220,230,242,0.75)' : 'rgba(220,230,242,0.3)');
  line.setAttribute('stroke-width', major ? '1.8' : '1');
  ticksGroup.appendChild(line);

  if (major) {
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('x', (Math.cos(rad) * 57).toFixed(2));
    label.setAttribute('y', (Math.sin(rad) * 57 + 3.5).toFixed(2));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', deg === 0 ? '#38bdf8' : '#dce6f2');
    label.setAttribute('font-size', '10');
    label.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
    label.setAttribute('font-weight', '600');
    label.textContent = CARDINALS[deg];
    ticksGroup.appendChild(label);
  }
}

const state = {
  x: window.innerWidth * 0.68,
  y: window.innerHeight * 0.48,
  tx: window.innerWidth * 0.68,
  ty: window.innerHeight * 0.48,
  lastX: window.innerWidth * 0.68,
  lastY: window.innerHeight * 0.48,
  angle: 0,
  targetAngle: 0,
};

function toCardinal(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const dx = x - state.lastX;
  const dy = y - state.lastY;
  if (Math.hypot(dx, dy) >= MIN_SPEED) {
    // 0 deg = North (up), clockwise positive
    state.targetAngle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    state.lastX = x;
    state.lastY = y;
  }
  state.tx = x;
  state.ty = y;
});

function frame() {
  state.x += (state.tx - state.x) * FOLLOW_LERP;
  state.y += (state.ty - state.y) * FOLLOW_LERP;

  // Shortest-arc angular interpolation
  let diff = ((state.targetAngle - state.angle + 540) % 360) - 180;
  state.angle += diff * ANGLE_LERP;

  const heading = ((Math.round(state.angle) % 360) + 360) % 360;
  const hdgText = `${String(heading).padStart(3, '0')}°`;

  hud.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
  ticksGroup.setAttribute('transform', `rotate(${(-state.angle).toFixed(2)})`);
  hdgEl.textContent = hdgText;
  pillEl.textContent = `HDG ${hdgText}`;
  cardinalEl.textContent = toCardinal(heading);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/**
 * Vector Compass Rose: a centered multi-layer geometric compass rose tilts in 3D perspective
 * toward the pointer while its primary needle smoothly aligns to the cursor bearing along
 * the shortest angular path.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_DEG = 24; // maximum 3D perspective tilt in degrees
const NEEDLE_EASE = 0.16; // rotational follow speed per 60fps frame
const TILT_EASE = 0.14; // 3D tilt follow speed per 60fps frame
const LAYER_LIFT = 1.35; // Z-depth multiplier when pointer engages the compass
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const compassBox = document.querySelector('[data-compass-box]');
const compass3d = document.querySelector('[data-compass-3d]');
const needleGroup = document.querySelector('[data-needle]');
const bearingRing = document.querySelector('[data-bearing-ring]');
const ticksSvg = document.querySelector('[data-ticks-svg]');
const sheenEl = document.querySelector('[data-sheen]');
const headingEl = document.querySelector('[data-heading]');
const tiltEl = document.querySelector('[data-tilt]');
const modeEl = document.querySelector('[data-mode]');

// Build 72 crisp degree ticks + cardinal labels
(function buildDialTicks() {
  const parts = ['<circle cx="200" cy="200" r="184" fill="none" stroke="rgba(25,26,29,0.22)" stroke-width="1.2" />'];
  parts.push('<circle cx="200" cy="200" r="168" fill="none" stroke="rgba(25,26,29,0.12)" stroke-width="1" />');
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 30 === 0;
    const rOut = 183;
    const rIn = isCardinal ? 161 : isMajor ? 167 : 175;
    const x1 = 200 + Math.cos(rad) * rIn;
    const y1 = 200 + Math.sin(rad) * rIn;
    const x2 = 200 + Math.cos(rad) * rOut;
    const y2 = 200 + Math.sin(rad) * rOut;
    const stroke = deg === 0 ? '#c94324' : isMajor ? '#191a1d' : 'rgba(25,26,29,0.34)';
    const width = isCardinal ? 2 : isMajor ? 1.3 : 0.8;
    parts.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${stroke}" stroke-width="${width}" />`);

    if (isMajor && !isCardinal) {
      const lx = 200 + Math.cos(rad) * 150;
      const ly = 200 + Math.sin(rad) * 150 + 3.5;
      parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#777166" font-family="ui-monospace, monospace" font-size="9">${deg}</text>`);
    }
  }
  const cardinals = [
    ['N', 200, 146, '#c94324'],
    ['E', 256, 204, '#191a1d'],
    ['S', 200, 261, '#191a1d'],
    ['W', 144, 204, '#191a1d'],
  ];
  for (const [label, x, y, fill] of cardinals) {
    parts.push(`<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-family="Inter Var, sans-serif" font-weight="700" font-size="13" letter-spacing="1">${label}</text>`);
  }
  ticksSvg.innerHTML = parts.join('');
})();

const CARDINAL_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const state = {
  angle: 0,
  targetAngle: 0,
  rx: 0,
  ry: 0,
  targetRx: 0,
  targetRy: 0,
  lift: 1,
  targetLift: 1,
  active: false,
};

function shortestDelta(fromDeg, toDeg) {
  let diff = ((toDeg - fromDeg + 180) % 360 + 360) % 360 - 180;
  return diff;
}

function updatePointer(event) {
  const box = compassBox.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const cx = box.left + box.width * 0.5;
  const cy = box.top + box.height * 0.5;
  const dx = event.clientX - cx;
  const dy = event.clientY - cy;

  const bearingDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  state.targetAngle = state.angle + shortestDelta(state.angle, bearingDeg);

  const nx = Math.max(-1, Math.min(1, dx / (stageRect.width * 0.42)));
  const ny = Math.max(-1, Math.min(1, dy / (stageRect.height * 0.42)));
  state.targetRy = nx * MAX_TILT_DEG;
  state.targetRx = -ny * MAX_TILT_DEG - (Math.hypot(nx, ny) < 0.25 ? 8 : 0);
  state.targetLift = LAYER_LIFT;

  const sx = 50 + nx * 32;
  const sy = 50 + ny * 32;
  sheenEl.style.setProperty('--sx', `${sx.toFixed(1)}%`);
  sheenEl.style.setProperty('--sy', `${sy.toFixed(1)}%`);

  if (!state.active) {
    state.active = true;
    stage.classList.add('is-active');
    modeEl.textContent = 'TRACKING';
  }
}

function onLeave() {
  state.active = false;
  stage.classList.remove('is-active');
  state.targetAngle = state.angle + shortestDelta(state.angle, 0);
  state.targetRx = 0;
  state.targetRy = 0;
  state.targetLift = 1;
  modeEl.textContent = 'STANDBY';
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', onLeave);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const nBlend = 1 - Math.pow(1 - NEEDLE_EASE, dt * 60);
  const tBlend = 1 - Math.pow(1 - TILT_EASE, dt * 60);

  state.angle += (state.targetAngle - state.angle) * nBlend;
  state.rx += (state.targetRx - state.rx) * tBlend;
  state.ry += (state.targetRy - state.ry) * tBlend;
  state.lift += (state.targetLift - state.lift) * tBlend;

  compass3d.style.transform = `rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg) scale(${(1 + (state.lift - 1) * 0.14).toFixed(4)})`;
  needleGroup.style.transform = `rotate(${state.angle.toFixed(2)}deg)`;

  const normDeg = ((Math.round(state.angle) % 360) + 360) % 360;
  const dir = CARDINAL_DIRS[Math.round(normDeg / 45) % 8];
  headingEl.textContent = `${String(normDeg).padStart(3, '0')}° ${dir}`;

  const pitchSign = state.rx >= 0 ? '+' : '-';
  const rollSign = state.ry >= 0 ? '+' : '-';
  tiltEl.textContent = `${pitchSign}${String(Math.abs(Math.round(state.rx))).padStart(2, '0')}° / ${rollSign}${String(Math.abs(Math.round(state.ry))).padStart(2, '0')}°`;

  // Rotate highlight arc with needle
  const arcOffset = -((normDeg / 360) * 967.6) + 242;
  bearingRing.setAttribute('stroke-dashoffset', arcOffset.toFixed(1));
  bearingRing.setAttribute('opacity', state.active ? '0.92' : '0.22');

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

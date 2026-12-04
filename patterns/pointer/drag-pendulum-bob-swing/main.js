/**
 * Draggable pendulum. While held, the bob rides the pointer around the pivot at
 * a fixed arm length — the pointer's angle from the pivot becomes θ, and its
 * motion gives a smoothed ω. On release the arm is a damped pendulum under
 * gravity, integrated every frame: θ'' = −(g/L)·sin θ − c·ω, with a hard stop
 * at ±MAX_ANGLE where the string loses most of its speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 3200;    // px/s² effective gravitational acceleration
const DAMP = 0.55;       // angular damping; lower swings longer
const MAX_ANGLE = 82;    // hard stop of the arm, degrees from vertical
const STRING_KEEP = 0.3; // share of angular speed kept when the arm hits the stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rail = document.querySelector('[data-rail]');
const mount = document.querySelector('[data-mount]');
const guide = document.querySelector('[data-guide]');
const ticksG = document.querySelector('[data-ticks]');
const labelsG = document.querySelector('[data-labels]');
const angleArc = document.querySelector('[data-angle]');
const rod = document.querySelector('[data-rod]');
const bobEl = document.querySelector('[data-bob]');
const thetaOut = document.querySelector('[data-theta]');
const omegaOut = document.querySelector('[data-omega]');
const stateOut = document.querySelector('[data-state]');

const RAD = Math.PI / 180;
const MAX_RAD = MAX_ANGLE * RAD;
const pivot = { x: 0, y: 0 };
let L = 0;
let theta = 0;
let omega = 0;
let held = false;
let swinging = false;
let prevTheta = 0;
let lastMoveAt = 0;

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function dirOf(angle) {
  return { x: Math.sin(angle), y: Math.cos(angle) }; // 0 rad = straight down
}

function buildScale() {
  rail.setAttribute('x1', (pivot.x - W() * 0.4).toFixed(1));
  rail.setAttribute('y1', pivot.y.toFixed(1));
  rail.setAttribute('x2', (pivot.x + W() * 0.4).toFixed(1));
  rail.setAttribute('y2', pivot.y.toFixed(1));
  mount.setAttribute('x', (pivot.x - 24).toFixed(1));
  mount.setAttribute('y', (pivot.y - 7).toFixed(1));
  mount.setAttribute('width', '48');
  mount.setAttribute('height', '14');

  const a1 = -75 * RAD;
  const a2 = 75 * RAD;
  const d1 = dirOf(a1);
  const d2 = dirOf(a2);
  guide.setAttribute(
    'd',
    `M ${(pivot.x + d1.x * L).toFixed(1)} ${(pivot.y + d1.y * L).toFixed(1)} A ${L} ${L} 0 0 1 ${(pivot.x + d2.x * L).toFixed(1)} ${(pivot.y + d2.y * L).toFixed(1)}`
  );

  ticksG.innerHTML = '';
  labelsG.innerHTML = '';
  const ns = 'http://www.w3.org/2000/svg';
  for (let deg = -75; deg <= 75; deg += 15) {
    const d = dirOf(deg * RAD);
    const inner = L + 10;
    const outer = deg % 45 === 0 ? L + 22 : L + 16;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('class', 'tick');
    line.setAttribute('x1', (pivot.x + d.x * inner).toFixed(1));
    line.setAttribute('y1', (pivot.y + d.y * inner).toFixed(1));
    line.setAttribute('x2', (pivot.x + d.x * outer).toFixed(1));
    line.setAttribute('y2', (pivot.y + d.y * outer).toFixed(1));
    ticksG.appendChild(line);
    if (deg % 30 === 0) {
      const label = document.createElementNS(ns, 'text');
      label.setAttribute('class', 'tick-label');
      label.setAttribute('x', (pivot.x + d.x * (L + 40)).toFixed(1));
      label.setAttribute('y', (pivot.y + d.y * (L + 40)).toFixed(1));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('dominant-baseline', 'middle');
      label.textContent = `${deg < 0 ? '−' : ''}${Math.abs(deg)}°`;
      labelsG.appendChild(label);
    }
  }
}

function W() {
  return stage.clientWidth || window.innerWidth;
}

function measure() {
  pivot.x = W() * 0.5;
  pivot.y = Math.max(84, stage.clientHeight * 0.16);
  const nextL = Math.max(260, Math.min(430, stage.clientHeight * 0.5));
  const rebuild = nextL !== L;
  L = nextL;
  if (rebuild) buildScale();
  if (!held && !swinging) theta = 0;
  render();
}
measure();
new ResizeObserver(measure).observe(stage);

function render() {
  const d = dirOf(theta);
  const bx = pivot.x + d.x * L;
  const by = pivot.y + d.y * L;
  rod.setAttribute('x1', pivot.x.toFixed(1));
  rod.setAttribute('y1', pivot.y.toFixed(1));
  rod.setAttribute('x2', bx.toFixed(1));
  rod.setAttribute('y2', by.toFixed(1));
  bobEl.setAttribute('cx', bx.toFixed(1));
  bobEl.setAttribute('cy', by.toFixed(1));
  if (Math.abs(theta) > 0.012) {
    const ad = dirOf(theta);
    angleArc.setAttribute(
      'd',
      `M ${pivot.x.toFixed(1)} ${(pivot.y + 54).toFixed(1)} A 54 54 0 0 ${theta > 0 ? 1 : 0} ${(pivot.x + ad.x * 54).toFixed(1)} ${(pivot.y + ad.y * 54).toFixed(1)}`
    );
  } else if (angleArc.getAttribute('d')) {
    angleArc.setAttribute('d', '');
  }
  const deg = (theta / RAD).toFixed(1);
  setText(thetaOut, `${deg}°`);
  setText(omegaOut, omega.toFixed(2));
}

bobEl.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  held = true;
  swinging = false;
  omega = 0;
  prevTheta = theta;
  lastMoveAt = event.timeStamp;
  bobEl.classList.add('is-held');
  stateOut.textContent = 'held';
});

window.addEventListener('pointermove', (event) => {
  if (!held) return;
  const dt = Math.max(0.004, (event.timeStamp - lastMoveAt) / 1000);
  lastMoveAt = event.timeStamp;
  const raw = Math.atan2(event.clientX - pivot.x, event.clientY - pivot.y);
  theta = Math.max(-MAX_RAD, Math.min(MAX_RAD, raw));
  const inst = (theta - prevTheta) / dt;
  omega += (inst - omega) * 0.45;
  prevTheta = theta;
  render();
});

function release() {
  if (!held) return;
  held = false;
  bobEl.classList.remove('is-held');
  if (Math.abs(theta) > 0.004 || Math.abs(omega) > 0.05) {
    swinging = true;
    stateOut.textContent = 'swinging';
  } else {
    stateOut.textContent = 'resting';
  }
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (swinging) {
    const h = dt / 2;
    for (let step = 0; step < 2; step++) {
      const alpha = -(GRAVITY / L) * Math.sin(theta) - DAMP * omega;
      omega += alpha * h;
      theta += omega * h;
      if (Math.abs(theta) > MAX_RAD) {
        theta = Math.max(-MAX_RAD, Math.min(MAX_RAD, theta));
        omega *= -STRING_KEEP;
      }
    }
    if (Math.abs(theta) < 0.004 && Math.abs(omega) < 0.02) {
      theta = 0;
      omega = 0;
      swinging = false;
      stateOut.textContent = 'resting';
    }
    render();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

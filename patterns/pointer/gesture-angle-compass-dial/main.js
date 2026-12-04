/**
 * Azimuth dial. Pressing anywhere on the instrument and drawing a line around the central
 * hub rotates the tick ring: every pointer move adds its angular delta around the hub to
 * the ring's target angle, an exponential smoothing chases it, and releasing with spin
 * left coasts the ring until friction settles it. A degree readout and a linear tape
 * mirror the ring's rotation.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HUB_X = 0.375; // hub position as a share of the viewport width
const HUB_Y = 0.455; // hub position as a share of the viewport height
const SMOOTHING = 11; // per second — how fast the ring catches the dragged angle
const COAST_DECAY = 2.4; // per second — how quickly released spin bleeds off
const DEADZONE = 14; // px from the hub before angle tracking arms
const SPIN_MAX = 680; // deg/s cap on the release coast
const TAPE_PX = 2; // tape pixels per degree
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const ring = document.querySelector('[data-ring]');
const azValue = document.querySelector('[data-az]');
const tapeRun = document.querySelector('[data-tape]');

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attrs) => {
  const node = document.createElementNS(NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};

// Tick ring: minor ticks every 2°, medium every 10°, major every 30° with numerals.
for (let d = 0; d < 360; d += 2) {
  const major = d % 30 === 0;
  const mid = d % 10 === 0;
  const angle = (d * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const outer = 246;
  const inner = outer - (major ? 18 : mid ? 12 : 7);
  ring.appendChild(
    make('line', {
      x1: (280 + sin * inner).toFixed(2),
      y1: (280 - cos * inner).toFixed(2),
      x2: (280 + sin * outer).toFixed(2),
      y2: (280 - cos * outer).toFixed(2),
      stroke: major ? '#211e17' : 'rgba(33, 30, 23, 0.5)',
      'stroke-width': major ? 2 : 1,
    })
  );
}
for (let d = 0; d < 360; d += 30) {
  const angle = (d * Math.PI) / 180;
  const x = 280 + Math.sin(angle) * 202;
  const y = 280 - Math.cos(angle) * 202;
  const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d];
  const label = make('text', {
    x: x.toFixed(2),
    y: y.toFixed(2),
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
  });
  if (cardinal) {
    label.textContent = cardinal;
    label.setAttribute('font-family', "'Lora Var', Georgia, serif");
    label.setAttribute('font-size', cardinal === 'N' ? 21 : 18);
    label.setAttribute('fill', cardinal === 'N' ? '#b5451d' : '#211e17');
  } else {
    label.textContent = String(d).padStart(3, '0');
    label.setAttribute('font-family', "ui-monospace, SFMono-Regular, Menlo, monospace");
    label.setAttribute('font-size', 14);
    label.setAttribute('fill', 'rgba(33, 30, 23, 0.78)');
  }
  ring.appendChild(label);
}

// Linear tape: three wrapped cycles of 0–360° ticks and labels.
const CYCLE = 360 * TAPE_PX;
for (let c = 0; c < 3; c += 1) {
  for (let d = 0; d < 360; d += 5) {
    const x = c * CYCLE + d * TAPE_PX;
    const major = d % 30 === 0;
    const mid = d % 15 === 0;
    const tick = document.createElement('span');
    tick.className = 'tape-tick' + (major ? ' major' : mid ? ' mid' : '');
    tick.style.left = `${x}px`;
    tapeRun.appendChild(tick);
    if (major) {
      const tag = document.createElement('span');
      tag.className = 'tape-tag';
      tag.style.left = `${x}px`;
      tag.textContent = String(d).padStart(3, '0');
      tapeRun.appendChild(tag);
    }
  }
}

const hub = { x: 0, y: 0 };
const measure = () => {
  hub.x = window.innerWidth * HUB_X;
  hub.y = window.innerHeight * HUB_Y;
};
measure();
window.addEventListener('resize', measure);

let dragging = false;
let armed = false;
let lastAngle = 0;
let lastMoveAt = 0;
let target = 0;
let shown = 0;
let spin = 0;

const angleOf = (event) => (Math.atan2(event.clientY - hub.y, event.clientX - hub.x) * 180) / Math.PI;
const wrapDelta = (delta) => delta - Math.round(delta / 360) * 360;

field.addEventListener('pointerdown', (event) => {
  dragging = true;
  armed = false;
  spin = 0;
  field.setPointerCapture(event.pointerId);
  field.classList.add('grabbing');
  event.preventDefault();
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const radius = Math.hypot(event.clientX - hub.x, event.clientY - hub.y);
  const angle = angleOf(event);
  if (!armed) {
    // Arm tracking once the pointer sits far enough from the hub to define an angle.
    if (radius >= DEADZONE) {
      armed = true;
      lastAngle = angle;
      lastMoveAt = event.timeStamp;
    }
    return;
  }
  if (radius < DEADZONE * 0.6) return;
  const delta = wrapDelta(angle - lastAngle);
  const dt = Math.max(0.006, (event.timeStamp - lastMoveAt) / 1000);
  target += delta;
  spin += (delta / dt - spin) * 0.4;
  spin = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, spin));
  lastAngle = angle;
  lastMoveAt = event.timeStamp;
});

const release = () => {
  dragging = false;
  field.classList.remove('grabbing');
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!dragging) {
    if (Math.abs(spin) > 1.5) {
      target += spin * dt;
      spin *= Math.exp(-dt * COAST_DECAY);
    } else {
      spin = 0;
    }
  }
  shown += (target - shown) * (1 - Math.exp(-dt * SMOOTHING));
  ring.setAttribute('transform', `rotate(${shown.toFixed(3)} 280 280)`);
  const azimuth = ((shown % 360) + 360) % 360;
  azValue.textContent = `${azimuth.toFixed(1).padStart(5, '0')}°`;
  const shift = (((shown * TAPE_PX) % CYCLE) + CYCLE) % CYCLE;
  tapeRun.style.transform = `translateX(${(130 - CYCLE - shift).toFixed(2)}px)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

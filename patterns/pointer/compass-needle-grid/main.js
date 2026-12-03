/**
 * Compass needle grid: builds a 6x4 array of precision SVG compass dials whose needles
 * rotate smoothly along the shortest angular arc to align radially with the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // number of compass columns
const ROWS = 4; // number of compass rows
const NEEDLE_SMOOTH = 8.5; // rotational exponential smoothing speed
const TANGENT_OFFSET = 0; // degrees added to radial vector (0 = radial, 90 = tangent vortex)
const NEAR_RADIUS = 190; // pixel radius around pointer that highlights dial rings
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const beacon = document.querySelector('[data-beacon]');
const bearingEl = document.querySelector('[data-bearing]');
const SVG_NS = 'http://www.w3.org/2000/svg';

const needles = [];

function createDial() {
  const cell = document.createElement('div');
  cell.className = 'cell';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('class', 'dial');
  svg.setAttribute('aria-hidden', 'true');

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', '50');
  ring.setAttribute('cy', '50');
  ring.setAttribute('r', '42');
  ring.setAttribute('class', 'dial-ring');
  svg.appendChild(ring);

  const ticks = document.createElementNS(SVG_NS, 'path');
  ticks.setAttribute('d', 'M50 8v7 M50 85v7 M8 50h7 M85 50h7');
  ticks.setAttribute('class', 'ticks');
  svg.appendChild(ticks);

  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('class', 'needle-group');

  // Crimson north tip (pointing along +X at 0 deg, rotated to -90 deg at rest = North)
  const north = document.createElementNS(SVG_NS, 'polygon');
  north.setAttribute('points', '86,50 47,44.2 51,50 47,55.8');
  north.setAttribute('fill', '#d93f28');
  group.appendChild(north);

  // Deep navy counterweight tail
  const south = document.createElementNS(SVG_NS, 'polygon');
  south.setAttribute('points', '16,50 51,46 47,50 51,54');
  south.setAttribute('fill', '#162030');
  group.appendChild(south);

  const pivot = document.createElementNS(SVG_NS, 'circle');
  pivot.setAttribute('cx', '50');
  pivot.setAttribute('cy', '50');
  pivot.setAttribute('r', '4.2');
  pivot.setAttribute('fill', '#f1efe9');
  pivot.setAttribute('stroke', '#162030');
  pivot.setAttribute('stroke-width', '2');
  group.appendChild(pivot);

  svg.appendChild(group);
  cell.appendChild(svg);
  field.appendChild(cell);

  return {
    cell,
    group,
    cx: 0,
    cy: 0,
    angle: -90,
    targetAngle: -90,
    near: false,
  };
}

for (let i = 0; i < COLS * ROWS; i++) {
  needles.push(createDial());
}

const pointer = { x: 0, y: 0, active: false, energy: 0 };

function measure() {
  const fieldRect = field.getBoundingClientRect();
  for (const n of needles) {
    const r = n.cell.getBoundingClientRect();
    n.cx = r.left - fieldRect.left + r.width * 0.5;
    n.cy = r.top - fieldRect.top + r.height * 0.5;
  }
}

function shortestDegDiff(from, to) {
  let diff = ((to - from + 180) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

field.addEventListener('pointermove', (event) => {
  const rect = field.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(measure).observe(field);
measure();

function render(dt) {
  const targetEnergy = pointer.active ? 1 : 0;
  pointer.energy += (targetEnergy - pointer.energy) * (1 - Math.exp(-10 * dt));
  const follow = 1 - Math.exp(-NEEDLE_SMOOTH * dt);

  let sumSin = 0;
  let sumCos = 0;

  for (const n of needles) {
    if (pointer.active) {
      const dx = pointer.x - n.cx;
      const dy = pointer.y - n.cy;
      const dist = Math.hypot(dx, dy);
      n.targetAngle = (Math.atan2(dy, dx) * 180) / Math.PI + TANGENT_OFFSET;
      const isNear = dist < NEAR_RADIUS;
      if (isNear !== n.near) {
        n.near = isNear;
        n.cell.classList.toggle('near', isNear);
      }
    } else {
      n.targetAngle = -90;
      if (n.near) {
        n.near = false;
        n.cell.classList.remove('near');
      }
    }

    n.angle += shortestDegDiff(n.angle, n.targetAngle) * follow;
    n.group.style.transform = `rotate(${n.angle.toFixed(2)}deg)`;

    const rad = ((n.angle + 90) * Math.PI) / 180;
    sumSin += Math.sin(rad);
    sumCos += Math.cos(rad);
  }

  beacon.style.transform = `translate(${pointer.x.toFixed(1)}px, ${pointer.y.toFixed(1)}px) scale(${(0.75 + pointer.energy * 0.25).toFixed(3)})`;
  beacon.style.opacity = pointer.energy.toFixed(3);

  const meanDeg = ((Math.round((Math.atan2(sumSin, sumCos) * 180) / Math.PI) % 360) + 360) % 360;
  bearingEl.textContent = `${String(meanDeg).padStart(3, '0')}°`;
}

render(0.016);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

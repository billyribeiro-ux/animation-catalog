/**
 * Mechanical dial aim.
 *
 * A precision SVG brass bezel, vernier caliper sub-scale and counter-weighted needle track the
 * pointer bearing using shortest-arc damped spring dynamics.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_DEG = 52; // resting compass bearing (degrees clockwise from North)
const STIFFNESS = 68; // rotational spring stiffness
const DAMPING = 11.5; // rotational damping for crisp horological settle
const VERNIER_RATIO = 0.35; // secondary vernier bezel follow speed relative to needle
const ARC_RADIUS = 132; // radius of the illuminated azimuth sweep arc
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dialWrap = document.querySelector('[data-dial-wrap]');
const ticksGroup = document.querySelector('[data-ticks]');
const vernierTicks = document.querySelector('[data-vernier-ticks]');
const needleEl = document.querySelector('[data-needle]');
const vernierEl = document.querySelector('[data-vernier]');
const arcEl = document.querySelector('[data-arc]');
const rayEl = document.querySelector('[data-ray]');
const reticleEl = document.querySelector('[data-reticle]');
const degEl = document.querySelector('[data-deg]');
const cardinalEl = document.querySelector('[data-cardinal]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

// Build engraved 360-degree outer brass graduation ticks and numerals.
for (let deg = 0; deg < 360; deg += 2) {
  const rad = ((deg - 90) * Math.PI) / 180;
  const major = deg % 30 === 0;
  const mid = deg % 10 === 0;
  const rOut = 180;
  const rIn = major ? 160 : mid ? 168 : 174;
  ticksGroup.appendChild(
    svgEl('line', {
      x1: (Math.cos(rad) * rIn).toFixed(2),
      y1: (Math.sin(rad) * rIn).toFixed(2),
      x2: (Math.cos(rad) * rOut).toFixed(2),
      y2: (Math.sin(rad) * rOut).toFixed(2),
      stroke: major ? '#f3d285' : mid ? 'rgba(239, 233, 220, 0.56)' : 'rgba(239, 233, 220, 0.22)',
      'stroke-width': major ? 2 : mid ? 1.1 : 0.75,
    })
  );
  if (major) {
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg);
    const rTxt = 146;
    const text = svgEl('text', {
      x: (Math.cos(rad) * rTxt).toFixed(2),
      y: (Math.sin(rad) * rTxt + 4).toFixed(2),
      fill: deg % 90 === 0 ? '#f3d285' : 'rgba(239, 233, 220, 0.68)',
      'font-size': deg % 90 === 0 ? 13 : 10,
      'font-weight': deg % 90 === 0 ? 600 : 500,
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'text-anchor': 'middle',
    });
    text.textContent = label;
    ticksGroup.appendChild(text);
  }
}

// Vernier caliper sub-scale markings on the inner ring.
for (let i = -5; i <= 5; i++) {
  const deg = i * 3.6;
  const rad = ((deg - 90) * Math.PI) / 180;
  const zero = i === 0;
  vernierTicks.appendChild(
    svgEl('line', {
      x1: (Math.cos(rad) * 105).toFixed(2),
      y1: (Math.sin(rad) * 105).toFixed(2),
      x2: (Math.cos(rad) * 118).toFixed(2),
      y2: (Math.sin(rad) * 118).toFixed(2),
      stroke: zero ? '#e04832' : '#d4a853',
      'stroke-width': zero ? 2.2 : 1.1,
    })
  );
}

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

let targetDeg = INITIAL_DEG;
let currentDeg = INITIAL_DEG;
let angularVel = 0;
let vernierDeg = INITIAL_DEG;
let pointerActive = false;
let pointerX = 0;
let pointerY = 0;

function dialCenter() {
  const r = dialWrap.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function updateArc(deg) {
  const norm = ((deg % 360) + 360) % 360;
  const sweep = norm < 0.5 ? 0.5 : norm;
  const endRad = ((sweep - 90) * Math.PI) / 180;
  const x = Math.cos(endRad) * ARC_RADIUS;
  const y = Math.sin(endRad) * ARC_RADIUS;
  const large = sweep > 180 ? 1 : 0;
  arcEl.setAttribute('d', `M 0 ${-ARC_RADIUS} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)}`);
}

function renderDial() {
  const norm = ((currentDeg % 360) + 360) % 360;
  needleEl.setAttribute('transform', `rotate(${currentDeg.toFixed(2)})`);
  vernierEl.setAttribute('transform', `rotate(${vernierDeg.toFixed(2)})`);
  updateArc(norm);
  degEl.textContent = `${norm.toFixed(1).padStart(5, '0')}°`;
  cardinalEl.textContent = CARDINALS[Math.round(norm / 22.5) % 16];

  const c = dialCenter();
  const stageRect = stage.getBoundingClientRect();
  const cx = c.x - stageRect.left;
  const cy = c.y - stageRect.top;
  if (pointerActive) {
    rayEl.setAttribute('x1', cx.toFixed(1));
    rayEl.setAttribute('y1', cy.toFixed(1));
    rayEl.setAttribute('x2', pointerX.toFixed(1));
    rayEl.setAttribute('y2', pointerY.toFixed(1));
    rayEl.setAttribute('opacity', '1');
    reticleEl.setAttribute('cx', pointerX.toFixed(1));
    reticleEl.setAttribute('cy', pointerY.toFixed(1));
    reticleEl.setAttribute('opacity', '1');
  } else {
    const rad = ((norm - 90) * Math.PI) / 180;
    rayEl.setAttribute('x1', cx.toFixed(1));
    rayEl.setAttribute('y1', cy.toFixed(1));
    rayEl.setAttribute('x2', (cx + Math.cos(rad) * 280).toFixed(1));
    rayEl.setAttribute('y2', (cy + Math.sin(rad) * 280).toFixed(1));
    rayEl.setAttribute('opacity', '0.55');
    reticleEl.setAttribute('opacity', '0');
  }
}

stage.addEventListener('pointermove', (e) => {
  const c = dialCenter();
  const stageRect = stage.getBoundingClientRect();
  pointerX = e.clientX - stageRect.left;
  pointerY = e.clientY - stageRect.top;
  pointerActive = true;

  const dx = e.clientX - c.x;
  const dy = e.clientY - c.y;
  if (Math.hypot(dx, dy) > 4) {
    targetDeg = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
  }
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
});

renderDial();

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
  const dt = elapsed / steps;

  for (let s = 0; s < steps; s++) {
    // Shortest signed angular error across the 0/360 wrap boundary.
    const diff = ((((targetDeg - currentDeg) % 360) + 540) % 360) - 180;
    const acc = diff * STIFFNESS - angularVel * DAMPING;
    angularVel += acc * dt;
    currentDeg += angularVel * dt;

    const vDiff = ((((currentDeg - vernierDeg) % 360) + 540) % 360) - 180;
    vernierDeg += vDiff * (1 - Math.exp(-VERNIER_RATIO * 20 * dt));
  }

  renderDial();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

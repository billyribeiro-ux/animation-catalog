/**
 * Draggable tangent handles on a cubic Bezier.
 *
 * The curve runs between two fixed square anchors; each anchor owns one round tangent
 * handle. A press picks the nearest handle inside the grab radius (so a press anywhere
 * near a handle takes it), a move repositions that handle, and every frame the path,
 * its tangents, the dashed control polygon and a live readout of handle coordinates and
 * sampled curve length are rebuilt from the two handle positions.
 */

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('[data-svg]');
const curveEl = svg.querySelector('[data-curve]');
const polyEl = svg.querySelector('[data-poly]');
const ghostEl = svg.querySelector('[data-ghost]');
const t1El = svg.querySelector('[data-t1]');
const t2El = svg.querySelector('[data-t2]');
const anchors = [svg.querySelector('[data-a1]'), svg.querySelector('[data-a2]')];
const readC1 = document.querySelector('[data-c1v]');
const readC2 = document.querySelector('[data-c2v]');
const readLen = document.querySelector('[data-len]');

// --- Tunables ---------------------------------------------------------------------------------
const ANCHOR_A = { x: 300, y: 440 }; // fixed square anchor where the curve starts
const ANCHOR_B = { x: 985, y: 285 }; // fixed square anchor where the curve ends
const HANDLE_C1 = { x: 640, y: 360 }; // entry tangent handle, home at the centre of the stage
const HANDLE_C2 = { x: 832, y: 176 }; // exit tangent handle
const GRAB_RADIUS = 130; // px around a handle that count as a grab
const EDGE_PAD = 44; // handles stay this far inside the viewBox
const LENGTH_SAMPLES = 48; // samples used to measure the curve's length live
// ---------------------------------------------------------------------------------------------

const HOME_C1 = { ...HANDLE_C1 };

const handles = [
  { pt: HANDLE_C1, group: svg.querySelector('[data-h1]'), label: 'c1' },
  { pt: HANDLE_C2, group: svg.querySelector('[data-h2]'), label: 'c2' },
];

const cubicAt = (t) => {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * ANCHOR_A.x + b * HANDLE_C1.x + c * HANDLE_C2.x + d * ANCHOR_B.x,
    y: a * ANCHOR_A.y + b * HANDLE_C1.y + c * HANDLE_C2.y + d * ANCHOR_B.y,
  };
};

function curveLength() {
  let len = 0;
  let prev = cubicAt(0);
  for (let i = 1; i <= LENGTH_SAMPLES; i++) {
    const p = cubicAt(i / LENGTH_SAMPLES);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}

function render() {
  const d = `M ${ANCHOR_A.x} ${ANCHOR_A.y} C ${HANDLE_C1.x} ${HANDLE_C1.y}, ${HANDLE_C2.x} ${HANDLE_C2.y}, ${ANCHOR_B.x} ${ANCHOR_B.y}`;
  curveEl.setAttribute('d', d);
  polyEl.setAttribute(
    'd',
    `M ${ANCHOR_A.x} ${ANCHOR_A.y} L ${HANDLE_C1.x} ${HANDLE_C1.y} M ${ANCHOR_B.x} ${ANCHOR_B.y} L ${HANDLE_C2.x} ${HANDLE_C2.y}`
  );
  t1El.setAttribute('x1', ANCHOR_A.x);
  t1El.setAttribute('y1', ANCHOR_A.y);
  t1El.setAttribute('x2', HANDLE_C1.x);
  t1El.setAttribute('y2', HANDLE_C1.y);
  t2El.setAttribute('x1', ANCHOR_B.x);
  t2El.setAttribute('y1', ANCHOR_B.y);
  t2El.setAttribute('x2', HANDLE_C2.x);
  t2El.setAttribute('y2', HANDLE_C2.y);
  handles.forEach((h, i) => {
    h.group.setAttribute('transform', `translate(${h.pt.x} ${h.pt.y})`);
    const label = h.group.querySelector('[data-label]');
    label.setAttribute('x', 0);
    label.setAttribute('y', i === 0 ? 28 : -18);
    label.textContent = h.label;
  });
  anchors[0].setAttribute('transform', `translate(${ANCHOR_A.x} ${ANCHOR_A.y})`);
  anchors[1].setAttribute('transform', `translate(${ANCHOR_B.x} ${ANCHOR_B.y})`);
  readC1.textContent = `${Math.round(HANDLE_C1.x)} · ${Math.round(HANDLE_C1.y)}`;
  readC2.textContent = `${Math.round(HANDLE_C2.x)} · ${Math.round(HANDLE_C2.y)}`;
  readLen.textContent = `${Math.round(curveLength())} px`;
}

let dragging = null;
const grabOffset = { x: 0, y: 0 };

const toLocal = (e) => {
  const point = new DOMPoint(e.clientX, e.clientY);
  return point.matrixTransform(svg.getScreenCTM().inverse());
};

stage.addEventListener('pointerdown', (e) => {
  const p = toLocal(e);
  let best = null;
  let bestDist = GRAB_RADIUS;
  for (const h of handles) {
    const dist = Math.hypot(p.x - h.pt.x, p.y - h.pt.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = h;
    }
  }
  if (!best) return;
  dragging = best;
  grabOffset.x = p.x - best.pt.x;
  grabOffset.y = p.y - best.pt.y;
  best.group.classList.add('hot');
  stage.setPointerCapture(e.pointerId);
  e.preventDefault();
});

stage.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const p = toLocal(e);
  dragging.pt.x = Math.min(1280 - EDGE_PAD, Math.max(EDGE_PAD, p.x - grabOffset.x));
  dragging.pt.y = Math.min(720 - EDGE_PAD, Math.max(EDGE_PAD, p.y - grabOffset.y));
  render();
});

const release = () => {
  if (!dragging) return;
  dragging.group.classList.remove('hot');
  dragging = null;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

ghostEl.setAttribute(
  'd',
  `M ${ANCHOR_A.x} ${ANCHOR_A.y} C ${HOME_C1.x} ${HOME_C1.y}, ${HANDLE_C2.x} ${HANDLE_C2.y}, ${ANCHOR_B.x} ${ANCHOR_B.y}`
);
render();

/**
 * Hover Scale Pill Bar: a row of minimal category pills magnifies smoothly under the pointer
 * using a Gaussian falloff while spring physics compute neighbor spacing so expanded pills
 * push adjacent items apart cleanly without overlap.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SCALE = 1.46; // peak scale directly under the pointer
const FALLOFF_PX = 138; // horizontal Gaussian spread influencing neighboring pills
const LIFT_PX = 10; // upward vertical lift at peak scale
const PUSH_FACTOR = 0.62; // extra horizontal margin proportion around scaled pills
const STIFFNESS = 230; // spring stiffness for scale, lift and spacing
const DAMPING = 22; // spring damping ratio coefficient
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const pills = [...document.querySelectorAll('[data-pill]')];
const codeEl = document.querySelector('[data-detail-code]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const scaleEl = document.querySelector('[data-scale]');

const items = pills.map((el) => ({
  el,
  label: el.querySelector('span').textContent,
  code: el.dataset.code,
  note: el.dataset.note,
  restCenter: 0,
  width: 0,
  scale: 1,
  scaleVel: 0,
  targetScale: 1,
  x: 0,
  xVel: 0,
  targetX: 0,
  y: 0,
  yVel: 0,
  targetY: 0,
}));

let pointerX = null;
let focusedIndex = -1;

function measure() {
  const barRect = bar.getBoundingClientRect();
  items.forEach((item) => {
    const prev = item.el.style.transform;
    item.el.style.transform = 'none';
    const rect = item.el.getBoundingClientRect();
    item.restCenter = rect.left - barRect.left + rect.width * 0.5;
    item.width = rect.width;
    item.el.style.transform = prev;
  });
}

function computeTargets() {
  if (pointerX === null) {
    items.forEach((item) => {
      item.targetScale = 1;
      item.targetX = 0;
      item.targetY = 0;
    });
    setFocus(-1);
    return;
  }

  let bestIndex = -1;
  let bestInfluence = 0;

  items.forEach((item, index) => {
    const dist = pointerX - item.restCenter;
    const influence = Math.exp(-((dist / FALLOFF_PX) ** 2));
    item.targetScale = 1 + (MAX_SCALE - 1) * influence;
    item.targetY = -LIFT_PX * influence;
    if (influence > bestInfluence) {
      bestInfluence = influence;
      bestIndex = index;
    }
  });

  // Compute cumulative horizontal push from extra scaled widths, keeping row centered
  const extraWidths = items.map((item) => item.width * (item.targetScale - 1) * (0.5 + PUSH_FACTOR));
  const totalExtra = extraWidths.reduce((sum, w) => sum + w, 0);
  let cursor = -totalExtra * 0.5;
  items.forEach((item, index) => {
    const extra = extraWidths[index];
    item.targetX = cursor + extra * 0.5;
    cursor += extra;
  });

  setFocus(bestInfluence > 0.35 ? bestIndex : -1);
}

function setFocus(index) {
  if (index === focusedIndex) return;
  focusedIndex = index;
  items.forEach((item, i) => {
    item.el.classList.toggle('is-focus', i === index);
  });
  if (index >= 0) {
    const active = items[index];
    codeEl.textContent = `SECTOR ${active.code}`;
    titleEl.textContent = active.label;
    descEl.textContent = active.note;
  } else {
    codeEl.textContent = 'ALL DISCIPLINES';
    titleEl.textContent = 'Archive Overview';
    descEl.textContent = 'Seven indexed collections arranged on a magnetic spring rail. Hover any discipline pill to inspect its scope.';
  }
}

function onPointer(event) {
  const rect = bar.getBoundingClientRect();
  pointerX = event.clientX - rect.left;
  computeTargets();
}

function onLeave() {
  pointerX = null;
  computeTargets();
}

bar.addEventListener('pointerenter', onPointer);
bar.addEventListener('pointermove', onPointer);
bar.addEventListener('pointerleave', onLeave);
window.addEventListener('resize', () => {
  measure();
  computeTargets();
});

measure();

let lastTime = performance.now();
function stepSpring(value, velocity, target, dt) {
  const force = (target - value) * STIFFNESS - velocity * DAMPING;
  const nextVel = velocity + force * dt;
  const nextVal = value + nextVel * dt;
  return [nextVal, nextVel];
}

function frame(now) {
  const rawDt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const subSteps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / subSteps;

  let peakScale = 1;
  for (let s = 0; s < subSteps; s++) {
    for (const item of items) {
      [item.scale, item.scaleVel] = stepSpring(item.scale, item.scaleVel, item.targetScale, dt);
      [item.x, item.xVel] = stepSpring(item.x, item.xVel, item.targetX, dt);
      [item.y, item.yVel] = stepSpring(item.y, item.yVel, item.targetY, dt);
    }
  }

  for (const item of items) {
    if (item.scale > peakScale) peakScale = item.scale;
    item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0) scale(${item.scale.toFixed(4)})`;
    item.el.style.zIndex = item.scale > 1.15 ? '3' : item.scale > 1.04 ? '2' : '1';
  }
  scaleEl.textContent = `${peakScale.toFixed(2)}×`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

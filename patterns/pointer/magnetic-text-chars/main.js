/**
 * Magnetic text chars: individual glyphs of a display headline measure proximity to the
 * pointer, leaning, lifting and scaling smoothly with spring-damped recovery.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 290; // pixel radius around the pointer that pulls characters
const PULL_X = 0.24; // horizontal attraction ratio toward the cursor
const PULL_Y = 0.26; // vertical attraction ratio toward the cursor
const LIFT_Y = 26; // extra upward lift in pixels at peak proximity
const MAX_TILT = 14; // maximum lean angle in degrees
const MAX_SCALE = 0.16; // extra scale factor at peak proximity
const STIFFNESS = 135; // spring stiffness for smooth tracking and recovery
const DAMPING = 15; // spring damping coefficient
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wordEl = document.querySelector('[data-word]');
const subEl = document.querySelector('[data-sub]');
const ringEl = document.querySelector('[data-ring]');
const peakEl = document.querySelector('[data-peak]');

function splitIntoSpans(element, weight) {
  const text = element.textContent.trim();
  element.textContent = '';
  const items = [];
  for (const ch of text) {
    const span = document.createElement('span');
    span.className = 'char';
    span.textContent = ch === ' ' ? '\u00a0' : ch;
    span.setAttribute('aria-hidden', 'true');
    element.appendChild(span);
    items.push({
      el: span,
      weight,
      ox: 0,
      oy: 0,
      x: 0,
      y: 0,
      rot: 0,
      scale: 1,
      vx: 0,
      vy: 0,
      vrot: 0,
      vscale: 0,
      heat: 0,
    });
  }
  return items;
}

const chars = [...splitIntoSpans(wordEl, 1), ...splitIntoSpans(subEl, 0.45)];
const colorMix = gsap.utils.interpolate('#f3efe7', '#ff6b45');
const subColorMix = gsap.utils.interpolate('#9ba1b0', '#ff8e6e');

const pointer = { x: 0, y: 0, active: false, energy: 0 };

function measure() {
  const stageRect = stage.getBoundingClientRect();
  for (const item of chars) {
    gsap.set(item.el, { x: 0, y: 0, rotation: 0, scale: 1 });
  }
  for (const item of chars) {
    const r = item.el.getBoundingClientRect();
    item.ox = r.left - stageRect.left + r.width * 0.5;
    item.oy = r.top - stageRect.top + r.height * 0.5;
  }
  for (const item of chars) {
    gsap.set(item.el, { x: item.x, y: item.y, rotation: item.rot, scale: item.scale });
  }
}

document.fonts.ready.then(measure);
new ResizeObserver(measure).observe(stage);
measure();

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let last = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;

  const targetEnergy = pointer.active ? 1 : 0;
  pointer.energy += (targetEnergy - pointer.energy) * (1 - Math.exp(-9 * dt));

  const subSteps = Math.max(1, Math.min(4, Math.ceil(dt / 0.016)));
  const h = Math.min(0.02, dt / subSteps);
  let peakLift = 0;

  for (const item of chars) {
    let tx = 0;
    let ty = 0;
    let trot = 0;
    let tscale = 1;
    let heat = 0;

    if (pointer.energy > 0.002) {
      const dx = pointer.x - item.ox;
      const dy = pointer.y - item.oy;
      const dist = Math.hypot(dx, dy);
      if (dist < RADIUS) {
        const proximity = Math.pow(1 - dist / RADIUS, 1.65) * pointer.energy;
        const w = item.weight;
        tx = dx * PULL_X * proximity * w;
        ty = (dy * PULL_Y - LIFT_Y * proximity) * proximity * w;
        trot = Math.max(-MAX_TILT, Math.min(MAX_TILT, (dx / RADIUS) * MAX_TILT * 1.8)) * proximity * w;
        tscale = 1 + MAX_SCALE * proximity * w;
        heat = proximity;
      }
    }

    for (let s = 0; s < subSteps; s++) {
      item.vx += ((tx - item.x) * STIFFNESS - item.vx * DAMPING) * h;
      item.vy += ((ty - item.y) * STIFFNESS - item.vy * DAMPING) * h;
      item.vrot += ((trot - item.rot) * STIFFNESS - item.vrot * DAMPING) * h;
      item.vscale += ((tscale - item.scale) * STIFFNESS - item.vscale * DAMPING) * h;

      item.x += item.vx * h;
      item.y += item.vy * h;
      item.rot += item.vrot * h;
      item.scale += item.vscale * h;
    }

    item.heat += (heat - item.heat) * (1 - Math.exp(-10 * dt));
    const lift = Math.hypot(item.x, item.y);
    if (lift > peakLift) peakLift = lift;

    gsap.set(item.el, {
      x: item.x,
      y: item.y,
      rotation: item.rot,
      scale: item.scale,
      color: item.weight > 0.7 ? colorMix(item.heat) : subColorMix(item.heat),
    });
  }

  gsap.set(ringEl, {
    x: pointer.x,
    y: pointer.y,
    scale: 0.75 + pointer.energy * 0.25,
    opacity: pointer.energy * 0.85,
  });

  peakEl.textContent = `${peakLift.toFixed(1)}px`;
});

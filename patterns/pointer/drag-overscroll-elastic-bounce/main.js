/**
 * Elastic overscroll list with progressive row stretch and spring bounce-back.
 *
 * Dragging inside bounds scrolls the list directly. Pulling past the top or bottom limit
 * feeds the excess distance through a rubber-band resistance curve, arcs the top elastic
 * membrane, and fans adjacent rows apart proportionally; releasing triggers a damped spring
 * rebound back to the nearest bound.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 148; // asymptotic ceiling for rubber-band overscroll in px
const RESISTANCE = 180; // pull distance at which half of MAX_PULL is reached
const ROW_FAN = 0.28; // progressive extra spacing per row relative to overscroll
const SPRING_STIFFNESS = 220; // spring stiffness snapping overscroll back to boundary
const SPRING_DAMPING = 18; // spring damping controlling bounce settle
const INERTIA_FRICTION = 0.93; // velocity damping during free in-bounds scrolling
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const track = document.querySelector('[data-track]');
const rows = [...document.querySelectorAll('[data-row]')];
const membrane = document.querySelector('[data-membrane]');
const boundTag = document.querySelector('[data-tag]');
const stateEl = document.querySelector('[data-state]');
const tensionEl = document.querySelector('[data-tension]');
const pullEl = document.querySelector('[data-pull]');
const pctEl = document.querySelector('[data-pct]');

let minScroll = 0;
function measure() {
  minScroll = Math.min(0, viewport.clientHeight - track.scrollHeight);
}
measure();
window.addEventListener('resize', measure);

// Position `y` is in [minScroll, 0] when in bounds; > 0 is top overscroll, < minScroll is bottom.
let y = 0;
let vy = 0;
let dragging = false;
let grabY = 0;
let startRawY = 0;
let samples = [];

function rubberBand(excess) {
  const sign = Math.sign(excess);
  const abs = Math.abs(excess);
  return sign * ((abs * MAX_PULL) / (abs + RESISTANCE));
}

function unRubber(offset) {
  const sign = Math.sign(offset);
  const abs = Math.min(MAX_PULL - 1, Math.abs(offset));
  return sign * ((abs * RESISTANCE) / (MAX_PULL - abs));
}

viewport.addEventListener('pointerdown', (event) => {
  if (event.button > 0) return;
  dragging = true;
  viewport.classList.add('is-dragging');
  grabY = event.clientY;
  if (y > 0) startRawY = unRubber(y);
  else if (y < minScroll) startRawY = minScroll + unRubber(y - minScroll);
  else startRawY = y;
  vy = 0;
  samples = [{ y: event.clientY, t: performance.now() }];
  viewport.setPointerCapture(event.pointerId);
});

viewport.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const raw = startRawY + (event.clientY - grabY);

  if (raw > 0) {
    y = rubberBand(raw);
  } else if (raw < minScroll) {
    y = minScroll + rubberBand(raw - minScroll);
  } else {
    y = raw;
  }

  samples.push({ y: event.clientY, t: now });
  while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
  const span = Math.max(16, now - samples[0].t) / 1000;
  vy = (event.clientY - samples[0].y) / span;
});

function release() {
  if (!dragging) return;
  dragging = false;
  viewport.classList.remove('is-dragging');
}

viewport.addEventListener('pointerup', release);
viewport.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.08, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / steps;

  if (!dragging) {
    for (let i = 0; i < steps; i++) {
      if (y > 0 || y < minScroll) {
        const bound = y > 0 ? 0 : minScroll;
        const accel = -SPRING_STIFFNESS * (y - bound) - SPRING_DAMPING * vy;
        vy += accel * dt;
        y += vy * dt;
        if (Math.abs(y - bound) < 0.25 && Math.abs(vy) < 1.5) {
          y = bound;
          vy = 0;
        }
      } else if (Math.abs(vy) > 4) {
        y += vy * dt;
        vy *= Math.pow(INERTIA_FRICTION, dt * 60);
      } else {
        vy = 0;
      }
    }
  }

  const topOver = Math.max(0, y);
  const botOver = Math.max(0, minScroll - y);
  const over = Math.max(topOver, botOver);
  const ratio = Math.min(1, over / (MAX_PULL * 0.78));

  track.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;

  // Progressive elastic row fanning so cards near the pulled edge stretch apart more.
  rows.forEach((row, index) => {
    let shift = 0;
    let stretchY = 1;
    if (topOver > 0.2) {
      shift = topOver * ROW_FAN * index * 0.35;
      stretchY = 1 + (topOver / MAX_PULL) * 0.07 * Math.max(0.2, 1 - index * 0.12);
    } else if (botOver > 0.2) {
      const fromEnd = rows.length - 1 - index;
      shift = -botOver * ROW_FAN * fromEnd * 0.35;
      stretchY = 1 + (botOver / MAX_PULL) * 0.07 * Math.max(0.2, 1 - fromEnd * 0.12);
    }
    row.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0) scaleY(${stretchY.toFixed(4)})`;
  });

  // Update the elastic top membrane curve and tension telemetry.
  const bow = Math.min(155, topOver * 1.45);
  const edgeY = Math.min(82, topOver * 0.45);
  membrane.setAttribute('d', `M 0 0 L 460 0 L 460 ${edgeY.toFixed(1)} Q 230 ${bow.toFixed(1)} 0 ${edgeY.toFixed(1)} Z`);
  membrane.setAttribute('opacity', topOver > 2 ? '1' : '0');

  boundTag.style.opacity = `${Math.min(1, Math.max(0, (topOver - 14) / 42)).toFixed(2)}`;
  boundTag.style.transform = `translate(-50%, ${(topOver * 0.24).toFixed(1)}px)`;

  tensionEl.style.transform = `scaleX(${ratio.toFixed(3)})`;
  pullEl.textContent = `Overscroll ${Math.round(over)}px`;
  pctEl.textContent = `Stretch ${Math.round(ratio * 100)}%`;

  const hot = over > 8;
  stateEl.classList.toggle('is-hot', hot);
  if (topOver > 2) {
    stateEl.textContent = dragging ? 'Top Overscroll · Pulling' : 'Top Overscroll · Bouncing';
  } else if (botOver > 2) {
    stateEl.textContent = dragging ? 'Bottom Overscroll · Pulling' : 'Bottom Overscroll · Bouncing';
  } else {
    stateEl.textContent = y < -4 ? 'Scrolling In Bounds' : 'At Top · Resting';
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

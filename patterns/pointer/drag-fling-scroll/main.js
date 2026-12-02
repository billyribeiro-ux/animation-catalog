/**
 * Fling-scrolling list with momentum. Dragging vertically tracks pointer velocity and launches
 * exponential-friction coasting on release, with elastic overscroll springs at both ends and
 * subtle velocity-linked skew on cards. Hovering runs a timed synthetic momentum fling.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FRICTION = 3.2; // exponential decay constant (1/s) during free coasting
const SPRING_K = 95; // spring stiffness pulling elastic overscroll back into bounds
const OVERSCROLL_DAMP = 0.34; // drag multiplier past top or bottom limits
const MAX_SKEW = 4.2; // maximum card skew in degrees during fast flings
const SKEW_GAIN = 0.0042; // degrees of skew per px/s of scroll velocity
const AMBIENT_DECAY = 1.05; // decay constant for the hover fling curve
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const track = document.querySelector('[data-track]');
const cards = [...document.querySelectorAll('.edition')];
const rail = document.querySelector('[data-rail]');
const thumb = document.querySelector('[data-thumb]');
const velEl = document.querySelector('[data-vel]');
const velFill = document.querySelector('[data-vel-fill]');
const offsetEl = document.querySelector('[data-offset]');
const indexEl = document.querySelector('[data-index]');

const state = {
  y: 0,
  velocity: 0,
  dragging: false,
  hovering: false,
  manual: false,
  hoverStart: 0,
  lastY: 0,
  lastTime: 0,
  maxScroll: 1,
};

function measure() {
  state.maxScroll = Math.max(1, track.scrollHeight - viewport.clientHeight);
}

function render(y, velocity) {
  track.style.transform = `translate3d(0, ${(-y).toFixed(1)}px, 0)`;

  const skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, -velocity * SKEW_GAIN));
  cards.forEach((card) => {
    card.style.transform = `skewY(${skew.toFixed(2)}deg)`;
  });

  const progress = Math.max(0, Math.min(1, y / state.maxScroll));
  const railTravel = Math.max(0, rail.clientHeight - thumb.clientHeight);
  thumb.style.transform = `translate3d(0, ${(progress * railTravel).toFixed(1)}px, 0)`;

  const speed = Math.abs(velocity);
  velEl.textContent = `${String(Math.round(speed)).padStart(4, '0')} px/s`;
  velFill.style.transform = `scaleX(${Math.min(1, speed / 950).toFixed(3)})`;
  offsetEl.textContent = `${String(Math.round(Math.max(0, y))).padStart(3, '0')} px`;
  const activeIdx = Math.min(cards.length, Math.max(1, Math.round(progress * (cards.length - 1)) + 1));
  indexEl.textContent = `${String(activeIdx).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
}

viewport.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  state.manual = true;
  state.dragging = true;
  state.velocity = 0;
  state.lastY = event.clientY;
  state.lastTime = performance.now();
  viewport.setPointerCapture(event.pointerId);
});

viewport.addEventListener('pointermove', (event) => {
  if (!state.dragging) return;
  const now = performance.now();
  const dt = Math.max(8, now - state.lastTime) / 1000;
  let dy = state.lastY - event.clientY;

  if ((state.y < 0 && dy < 0) || (state.y > state.maxScroll && dy > 0)) {
    dy *= OVERSCROLL_DAMP;
  }

  state.y += dy;
  const instantV = dy / dt;
  state.velocity = state.velocity * 0.45 + instantV * 0.55;
  state.lastY = event.clientY;
  state.lastTime = now;
});

function releaseDrag(event) {
  if (!state.dragging) return;
  state.dragging = false;
  if (viewport.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId);
  }
}

viewport.addEventListener('pointerup', releaseDrag);
viewport.addEventListener('pointercancel', releaseDrag);

viewport.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    state.manual = true;
    state.velocity += event.deltaY * 7.5;
  },
  { passive: false },
);

viewport.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manual = false;
  state.hoverStart = performance.now();
});

viewport.addEventListener('pointerleave', () => {
  state.hovering = false;
  if (!state.manual) {
    gsap.to(state, { y: 0, velocity: 0, duration: 0.65, ease: 'power3.out' });
  }
});

measure();
render(0, 0);

let lastFrame = performance.now();
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;

  if (state.hovering && !state.manual && !state.dragging) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    const leg = 2.15;
    const cycle = leg * 2;
    const t = elapsed % cycle;
    const travel = state.maxScroll;
    if (t < leg) {
      const exp = Math.exp(-AMBIENT_DECAY * t);
      const norm = (1 - exp) / (1 - Math.exp(-AMBIENT_DECAY * leg));
      state.y = travel * norm;
      state.velocity = (travel * AMBIENT_DECAY * exp) / (1 - Math.exp(-AMBIENT_DECAY * leg));
    } else {
      const local = t - leg;
      const exp = Math.exp(-AMBIENT_DECAY * local);
      const norm = (1 - exp) / (1 - Math.exp(-AMBIENT_DECAY * leg));
      state.y = travel * (1 - norm);
      state.velocity = -(travel * AMBIENT_DECAY * exp) / (1 - Math.exp(-AMBIENT_DECAY * leg));
    }
  } else if (!state.dragging) {
    state.y += state.velocity * dt;
    state.velocity *= Math.exp(-FRICTION * dt);

    if (state.y < 0) {
      state.velocity += -state.y * SPRING_K * dt;
      state.velocity *= Math.exp(-10 * dt);
      if (Math.abs(state.y) < 0.4 && Math.abs(state.velocity) < 5) {
        state.y = 0;
        state.velocity = 0;
      }
    } else if (state.y > state.maxScroll) {
      const excess = state.y - state.maxScroll;
      state.velocity += -excess * SPRING_K * dt;
      state.velocity *= Math.exp(-10 * dt);
      if (Math.abs(excess) < 0.4 && Math.abs(state.velocity) < 5) {
        state.y = state.maxScroll;
        state.velocity = 0;
      }
    }
  }

  render(state.y, state.velocity);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

window.addEventListener('resize', () => {
  measure();
  state.y = Math.max(0, Math.min(state.maxScroll, state.y));
  render(state.y, state.velocity);
});

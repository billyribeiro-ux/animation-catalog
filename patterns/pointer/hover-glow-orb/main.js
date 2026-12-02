/**
 * Hover glow orb: a dual-lobe luminous orb lags behind the pointer beneath frosted content cards.
 * While hovered, a slow breathing pulse and secondary halo orbit keep the light alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 4.2; // exponential follow rate for the warm core (1/s)
const HALO_SPEED = 1.9; // slower follow rate for the cool outer halo (1/s)
const IDLE_POS = [0.16, 0.24]; // resting viewport fraction before pointer enters
const BREATHE_SPEED = 2.4; // ambient glow pulse frequency while hovered (rad/s)
const HALO_ORBIT = 64; // px offset radius of the secondary halo drift while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const orbEl = document.querySelector('[data-orb]');
const haloEl = document.querySelector('[data-halo]');
const readout = document.querySelector('[data-readout]');
const cards = [...document.querySelectorAll('[data-card]')];

const state = {
  width: window.innerWidth,
  height: window.innerHeight,
  hovered: false,
  hoverElapsed: 0,
  targetX: window.innerWidth * IDLE_POS[0],
  targetY: window.innerHeight * IDLE_POS[1],
  orbX: window.innerWidth * IDLE_POS[0],
  orbY: window.innerHeight * IDLE_POS[1],
  haloX: window.innerWidth * IDLE_POS[0] + 40,
  haloY: window.innerHeight * IDLE_POS[1] + 24,
  intensity: 0.42,
  scale: 0.72,
};

gsap.set(orbEl, { x: state.orbX, y: state.orbY, scale: state.scale, opacity: state.intensity });
gsap.set(haloEl, { x: state.haloX, y: state.haloY, scale: 0.78, opacity: 0.34 });

function updateCardHighlights() {
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dist = Math.hypot(state.orbX - cx, state.orbY - cy);
    card.classList.toggle('is-lit', state.hovered && dist < rect.width * 0.9);
  }
}

function onPointerMove(event) {
  state.targetX = event.clientX;
  state.targetY = event.clientY;
  if (!state.hovered) {
    state.hovered = true;
    state.hoverElapsed = 0;
    gsap.to(state, { intensity: 0.98, scale: 1.12, duration: 0.8, ease: 'power2.out', overwrite: true });
  }
}

function onPointerLeave() {
  state.hovered = false;
  state.targetX = state.width * IDLE_POS[0];
  state.targetY = state.height * IDLE_POS[1];
  gsap.to(state, { intensity: 0.42, scale: 0.72, duration: 0.9, ease: 'power2.out', overwrite: true });
}

stage.addEventListener('pointerenter', onPointerMove);
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerleave', onPointerLeave);

window.addEventListener('resize', () => {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  if (!state.hovered) {
    state.targetX = state.width * IDLE_POS[0];
    state.targetY = state.height * IDLE_POS[1];
  }
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (state.hovered) state.hoverElapsed += dt;

  const orbAlpha = 1 - Math.exp(-FOLLOW_SPEED * dt);
  const haloAlpha = 1 - Math.exp(-HALO_SPEED * dt);

  const driftX = state.hovered ? Math.cos(state.hoverElapsed * 1.8) * 34 : 0;
  const driftY = state.hovered ? Math.sin(state.hoverElapsed * 2.3) * 26 : 0;
  const haloOrbitX = state.hovered ? Math.cos(state.hoverElapsed * 1.4 + 1.1) * HALO_ORBIT : 40;
  const haloOrbitY = state.hovered ? Math.sin(state.hoverElapsed * 1.7 + 0.5) * HALO_ORBIT : 24;

  state.orbX += (state.targetX + driftX - state.orbX) * orbAlpha;
  state.orbY += (state.targetY + driftY - state.orbY) * orbAlpha;
  state.haloX += (state.targetX + haloOrbitX - state.haloX) * haloAlpha;
  state.haloY += (state.targetY + haloOrbitY - state.haloY) * haloAlpha;

  const pulse = state.hovered ? Math.sin(state.hoverElapsed * BREATHE_SPEED) : 0;
  const orbScale = state.scale + pulse * 0.14;
  const orbOpacity = Math.max(0.2, Math.min(1, state.intensity + pulse * 0.1));
  const haloScale = state.scale * 1.08 - pulse * 0.12;
  const haloOpacity = state.hovered ? 0.62 - pulse * 0.14 : 0.34;

  orbEl.style.transform = `translate3d(${state.orbX.toFixed(1)}px, ${state.orbY.toFixed(1)}px, 0) scale(${orbScale.toFixed(3)})`;
  orbEl.style.opacity = orbOpacity.toFixed(3);
  haloEl.style.transform = `translate3d(${state.haloX.toFixed(1)}px, ${state.haloY.toFixed(1)}px, 0) scale(${haloScale.toFixed(3)})`;
  haloEl.style.opacity = haloOpacity.toFixed(3);

  const lumPct = String(Math.round(orbOpacity * 100)).padStart(3, '0');
  readout.textContent = `LUM ${lumPct}% · ${Math.round(state.orbX)}, ${Math.round(state.orbY)}`;
  updateCardHighlights();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

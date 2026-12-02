/**
 * Hover pan-to-cursor: hovering the artwork magnifies it inside its clipped frame and
 * translates it opposite the cursor offset so the region under the pointer pans smoothly
 * into view, paired with a live viewport navigator.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAN_ZOOM = 1.52; // magnification while hovered (creates overflow to pan across)
const ENTER_DURATION = 1.3; // seconds for the initial zoom and pan glide on hover
const FOLLOW_DURATION = 0.45; // seconds for subsequent cursor steering once magnified
const LEAVE_DURATION = 0.8; // seconds to settle back to the uncropped resting frame
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const photo = document.querySelector('[data-photo]');
const reticle = document.querySelector('[data-reticle]');
const box = document.querySelector('[data-box]');
const coordsLabel = document.querySelector('[data-coords]');
const zoomLabel = document.querySelector('[data-zoom]');

const state = {
  nx: 0, // normalized horizontal cursor position (-1 .. +1)
  ny: 0, // normalized vertical cursor position (-1 .. +1)
  zoom: 1, // current magnification factor
  active: 0, // reticle visibility (0 .. 1)
};

function render() {
  const width = frame.clientWidth || 1;
  const height = frame.clientHeight || 1;
  const maxX = width * (state.zoom - 1) * 0.5;
  const maxY = height * (state.zoom - 1) * 0.5;
  const tx = -state.nx * maxX;
  const ty = -state.ny * maxY;

  photo.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${state.zoom.toFixed(4)})`;

  // Position the reticle at the tracked normalized pointer coordinates.
  reticle.style.left = `${((state.nx * 0.5 + 0.5) * 100).toFixed(2)}%`;
  reticle.style.top = `${((state.ny * 0.5 + 0.5) * 100).toFixed(2)}%`;
  reticle.style.opacity = state.active.toFixed(3);

  // Sync the sidebar minimap box with the visible cropped region.
  const boxFrac = 1 / state.zoom;
  const span = 1 - boxFrac;
  const leftPct = (state.nx * 0.5 + 0.5) * span * 100;
  const topPct = (state.ny * 0.5 + 0.5) * span * 100;
  box.style.width = `${(boxFrac * 100).toFixed(2)}%`;
  box.style.height = `${(boxFrac * 100).toFixed(2)}%`;
  box.style.left = `${leftPct.toFixed(2)}%`;
  box.style.top = `${topPct.toFixed(2)}%`;

  const sx = state.nx >= 0 ? `+${state.nx.toFixed(2)}` : state.nx.toFixed(2);
  const sy = state.ny >= 0 ? `+${state.ny.toFixed(2)}` : state.ny.toFixed(2);
  coordsLabel.textContent = `X ${sx} · Y ${sy}`;
  zoomLabel.textContent = `Magnification · ${state.zoom.toFixed(2)}×`;
}

render();

function steerFromEvent(event) {
  const rect = frame.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
  const v = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
  const nx = u * 2 - 1;
  const ny = v * 2 - 1;
  const duration = state.zoom > 1.38 ? FOLLOW_DURATION : ENTER_DURATION;

  gsap.to(state, {
    nx,
    ny,
    duration,
    ease: state.zoom > 1.38 ? 'power3.out' : EASE,
    overwrite: 'auto',
    onUpdate: render,
  });
}

frame.addEventListener('pointerenter', (event) => {
  gsap.to(state, {
    zoom: PAN_ZOOM,
    active: 1,
    duration: ENTER_DURATION,
    ease: EASE,
    overwrite: 'auto',
    onUpdate: render,
  });
  steerFromEvent(event);
});

frame.addEventListener('pointermove', steerFromEvent);

frame.addEventListener('pointerleave', () => {
  gsap.to(state, {
    nx: 0,
    ny: 0,
    zoom: 1,
    active: 0,
    duration: LEAVE_DURATION,
    ease: 'power2.inOut',
    overwrite: true,
    onUpdate: render,
  });
});

window.addEventListener('resize', render);

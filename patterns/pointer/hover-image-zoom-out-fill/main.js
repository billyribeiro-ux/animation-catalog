/**
 * Hover image zoom-out from fill: starts tightly cropped at full bleed, then pulls both
 * the inner image scale and outer print plate back on hover to reveal the complete uncropped
 * composition framed inside a dark gallery mat with corner registration marks.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST_IMG_SCALE = 1.52; // tight full-bleed crop scale at rest
const HOVER_IMG_SCALE = 1.0; // uncropped image scale on hover
const HOVER_PLATE_SCALE = 0.78; // print frame scale inside the mat when zoomed out
const ZOOM_DURATION = 1.4; // seconds for the zoom-out pullback
const LEAVE_DURATION = 0.75; // seconds to return to tight full-bleed crop
const PAN_RANGE = 22; // subtle pointer pan displacement on the zoomed-out print
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-zoom-card]');
const plate = frame.querySelector('[data-plate]');
const img = frame.querySelector('[data-img]');
const meta = [...frame.querySelectorAll('[data-mat-meta]')];
const corners = [...frame.querySelectorAll('[data-corner]')];
const readout = document.querySelector('[data-readout]');

const state = {
  imgScale: REST_IMG_SCALE,
  plateScale: 1,
  panX: 0,
  panY: 0,
};

function render() {
  plate.style.transform = `translate3d(${state.panX.toFixed(1)}px, ${state.panY.toFixed(1)}px, 0) scale(${state.plateScale.toFixed(4)})`;
  img.style.transform = `scale(${state.imgScale.toFixed(4)})`;
  readout.textContent = `${state.imgScale.toFixed(2)}×`;
}

const panXTo = gsap.quickTo(state, 'panX', { duration: 0.55, ease: 'power3.out', onUpdate: render });
const panYTo = gsap.quickTo(state, 'panY', { duration: 0.55, ease: 'power3.out', onUpdate: render });
let tl = null;

function trackPointer(event) {
  const rect = frame.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  panXTo((nx - 0.5) * PAN_RANGE * 2);
  panYTo((ny - 0.5) * PAN_RANGE * 2);
}

frame.addEventListener('pointerenter', (event) => {
  trackPointer(event);
  tl?.kill();
  tl = gsap.timeline();
  tl.to(state, { imgScale: HOVER_IMG_SCALE, plateScale: HOVER_PLATE_SCALE, duration: ZOOM_DURATION, ease: 'power2.out', onUpdate: render }, 0)
    .to(corners, { opacity: 1, duration: ZOOM_DURATION * 0.7, ease: 'power2.out' }, 0.12)
    .to(meta, { opacity: 1, duration: ZOOM_DURATION * 0.75, ease: 'power2.out' }, 0.18);
});

frame.addEventListener('pointermove', trackPointer);

frame.addEventListener('pointerleave', () => {
  tl?.kill();
  panXTo(0);
  panYTo(0);
  tl = gsap.timeline();
  tl.to(state, { imgScale: REST_IMG_SCALE, plateScale: 1, duration: LEAVE_DURATION, ease: 'power3.out', onUpdate: render }, 0)
    .to([...corners, ...meta], { opacity: 0, duration: LEAVE_DURATION * 0.5, ease: 'power2.out' }, 0);
});

render();

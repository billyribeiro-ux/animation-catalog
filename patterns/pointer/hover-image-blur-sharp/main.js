/**
 * Hover image blur-sharp: resting crisp at full focus, hovering softly blurs and scales
 * the plate behind a dark scrim while revealing a staggered editorial caption and subtle
 * pointer-tracked sheen and parallax.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLUR_PX = 22; // maximum Gaussian blur radius on hover
const IMAGE_SCALE = 1.09; // slight scale-up to conceal soft blur edges
const SCRIM_OPACITY = 0.62; // contrast veil behind revealed caption
const ENTER_DURATION = 1.35; // seconds for blur and caption reveal to settle
const LEAVE_DURATION = 0.65; // seconds to snap back to sharp state
const PARALLAX_PX = 20; // pointer parallax travel on the caption and image
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-blur-card]');
const img = card.querySelector('[data-img]');
const scrim = card.querySelector('[data-scrim]');
const sheen = card.querySelector('[data-sheen]');
const caption = card.querySelector('[data-caption]');
const lines = [...card.querySelectorAll('[data-reveal]')];
const status = document.querySelector('[data-status]');

const state = { blur: 0, scale: 1, shiftX: 0, shiftY: 0 };

function applyImage() {
  img.style.filter = `blur(${state.blur.toFixed(2)}px)`;
  img.style.transform = `translate3d(${(-state.shiftX * 0.7).toFixed(1)}px, ${(-state.shiftY * 0.7).toFixed(1)}px, 0) scale(${state.scale.toFixed(4)})`;
  caption.style.transform = `translate3d(${(state.shiftX * 0.45).toFixed(1)}px, ${(state.shiftY * 0.45).toFixed(1)}px, 0)`;
  status.textContent = state.blur > 0.4 ? `Blurred · ${state.blur.toFixed(1)}px` : 'Sharp · 0.0px';
}

const shiftXTo = gsap.quickTo(state, 'shiftX', { duration: 0.5, ease: 'power3.out', onUpdate: applyImage });
const shiftYTo = gsap.quickTo(state, 'shiftY', { duration: 0.5, ease: 'power3.out', onUpdate: applyImage });
let hoverTween = null;

function updatePointer(event) {
  const rect = card.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  card.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
  card.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
  shiftXTo((nx - 0.5) * PARALLAX_PX * 2);
  shiftYTo((ny - 0.5) * PARALLAX_PX * 2);
}

card.addEventListener('pointerenter', (event) => {
  updatePointer(event);
  hoverTween?.kill();
  hoverTween = gsap.timeline();
  hoverTween
    .to(state, { blur: BLUR_PX, scale: IMAGE_SCALE, duration: ENTER_DURATION, ease: 'power2.out', onUpdate: applyImage }, 0)
    .to(scrim, { opacity: SCRIM_OPACITY, duration: ENTER_DURATION * 0.85, ease: 'power2.out' }, 0)
    .to(sheen, { opacity: 1, duration: ENTER_DURATION * 0.8, ease: 'power2.out' }, 0)
    .to(lines, { opacity: 1, y: 0, duration: ENTER_DURATION * 0.82, stagger: 0.09, ease: 'power3.out' }, 0.08);
});

card.addEventListener('pointermove', updatePointer);

card.addEventListener('pointerleave', () => {
  hoverTween?.kill();
  shiftXTo(0);
  shiftYTo(0);
  hoverTween = gsap.timeline();
  hoverTween
    .to(state, { blur: 0, scale: 1, duration: LEAVE_DURATION, ease: 'power3.out', onUpdate: applyImage }, 0)
    .to([scrim, sheen], { opacity: 0, duration: LEAVE_DURATION * 0.8, ease: 'power2.out' }, 0)
    .to(lines, { opacity: 0, y: 26, duration: LEAVE_DURATION * 0.65, stagger: 0.03, ease: 'power2.in' }, 0);
});

applyImage();

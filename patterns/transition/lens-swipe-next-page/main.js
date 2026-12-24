/**
 * Lens swipe next page: dragging an orange-sized optical glass lens across the viewport
 * magnifies and refracts the ivory next page inside the glass while rolling the next page
 * open behind the lens's trail.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_DIAMETER = 168; // px, size of an orange on a 1280px stage
const MAGNIFICATION = 1.38; // optical magnification inside the glass
const START_FRAC = 0.11; // resting X on the left as a fraction of viewport width
const END_FRAC = 0.89; // parked X on the right as a fraction of viewport width
const FINISH_THRESHOLD = 0.94; // progress at which the trail completes to 100% width
const VERTICAL_SWAY = 56; // max px vertical follow while dragging
const RESET_DURATION = 0.75; // seconds for the reset button to roll back
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const newPage = document.querySelector('[data-new-page]');
const seam = document.querySelector('[data-seam]');
const lens = document.querySelector('[data-lens]');
const refractedHost = document.querySelector('[data-refracted]');
const gripLabel = document.querySelector('[data-grip]');
const oldProgress = document.querySelector('[data-old-progress]');
const newProgress = document.querySelector('[data-new-progress]');
const resetBtn = document.querySelector('[data-reset]');

// Clone the new page once into the lens aperture so the magnified view stays in sync.
const clone = newPage.cloneNode(true);
clone.removeAttribute('data-new-page');
clone.setAttribute('aria-hidden', 'true');
clone.querySelectorAll('[data-reset]').forEach((el) => el.removeAttribute('data-reset'));
refractedHost.appendChild(clone);

const state = {
  progress: 0,
  yOffset: 0,
  dragging: false,
  pointerId: null,
  dragStartClientX: 0,
  dragStartClientY: 0,
  dragStartProgress: 0,
  dragStartYOffset: 0,
};

const metrics = () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const startX = Math.max(LENS_DIAMETER * 0.62, width * START_FRAC);
  const endX = Math.min(width - LENS_DIAMETER * 0.62, width * END_FRAC);
  const centerY = height * 0.5;
  return { width, height, startX, endX, span: Math.max(1, endX - startX), centerY };
};

function render() {
  const { width, startX, endX, centerY } = metrics();
  const p = gsap.utils.clamp(0, 1, state.progress);
  const lensX = startX + (endX - startX) * p;
  const lensY = centerY + state.yOffset;
  const radius = LENS_DIAMETER * 0.5;

  lens.style.left = `${lensX}px`;
  lens.style.top = `${lensY}px`;
  lens.setAttribute('aria-valuenow', String(Math.round(p * 100)));

  // Align the magnified ivory page inside the lens with the exact point beneath the lens.
  const tx = radius - lensX * MAGNIFICATION;
  const ty = radius - lensY * MAGNIFICATION;
  refractedHost.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${MAGNIFICATION})`;

  // Reveal trail behind the lens: 0 at rest, follows lens center mid-swipe, full width at end.
  let revealX = 0;
  if (p <= 0.002) {
    revealX = 0;
  } else if (p >= FINISH_THRESHOLD) {
    const tail = gsap.utils.clamp(0, 1, (p - FINISH_THRESHOLD) / (1 - FINISH_THRESHOLD));
    const easedTail = tail * tail * (3 - 2 * tail);
    revealX = lensX + (width - lensX) * easedTail;
  } else {
    revealX = lensX;
  }

  const rightInset = Math.max(0, width - revealX);
  newPage.style.clipPath = rightInset <= 0.5 ? 'inset(0 0px 0 0)' : `inset(0 ${rightInset.toFixed(1)}px 0 0)`;

  const showSeam = p > 0.01 && p < 0.985;
  seam.style.opacity = showSeam ? '1' : '0';
  seam.style.left = `${revealX}px`;

  const pct = String(Math.round(p * 100)).padStart(3, '0') + '%';
  oldProgress.textContent = pct;
  newProgress.textContent = pct;
  gripLabel.textContent = p >= 0.94 ? 'Settled' : p > 0.05 ? `${Math.round(p * 100)}%` : 'Drag →';
}

lens.addEventListener('pointerdown', (event) => {
  gsap.killTweensOf(state);
  state.dragging = true;
  state.pointerId = event.pointerId;
  state.dragStartClientX = event.clientX;
  state.dragStartClientY = event.clientY;
  state.dragStartProgress = state.progress;
  state.dragStartYOffset = state.yOffset;
  lens.classList.add('is-dragging');
  lens.setPointerCapture(event.pointerId);
});

lens.addEventListener('pointermove', (event) => {
  if (!state.dragging || event.pointerId !== state.pointerId) return;
  const { span } = metrics();
  const dx = event.clientX - state.dragStartClientX;
  const dy = event.clientY - state.dragStartClientY;
  state.progress = gsap.utils.clamp(0, 1, state.dragStartProgress + dx / span);
  state.yOffset = gsap.utils.clamp(-VERTICAL_SWAY, VERTICAL_SWAY, state.dragStartYOffset + dy * 0.35);
  render();
});

const endDrag = (event) => {
  if (!state.dragging || event.pointerId !== state.pointerId) return;
  state.dragging = false;
  state.pointerId = null;
  lens.classList.remove('is-dragging');

  if (reduced) {
    state.yOffset = 0;
    render();
    return;
  }
  gsap.to(state, {
    yOffset: 0,
    duration: 0.45,
    ease: 'power3.out',
    onUpdate: render,
  });
};

lens.addEventListener('pointerup', endDrag);
lens.addEventListener('pointercancel', endDrag);

lens.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 0.25 : -0.25;
    const next = gsap.utils.clamp(0, 1, state.progress + delta);
    if (reduced) {
      state.progress = next;
      render();
    } else {
      gsap.to(state, { progress: next, duration: 0.4, ease: 'power2.out', onUpdate: render });
    }
  }
});

resetBtn.addEventListener('click', () => {
  gsap.killTweensOf(state);
  if (reduced) {
    state.progress = 0;
    state.yOffset = 0;
    render();
    return;
  }
  gsap.to(state, {
    progress: 0,
    yOffset: 0,
    duration: RESET_DURATION,
    ease: 'power3.inOut',
    onUpdate: render,
  });
});

window.addEventListener('resize', render);
render();

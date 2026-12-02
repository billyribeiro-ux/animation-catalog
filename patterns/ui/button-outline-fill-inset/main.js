/**
 * Outline fill inset button: a crisp 2px inset border expands inward from all four sides
 * on hover via an animated inset box-shadow spread, filling the button solid and inverting
 * the label color.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 1.45; // seconds for the outline to fill inward
const FILL_EASE = 'power2.inOut';
const STROKE_REST = 2; // px outline thickness at rest
const ACCENT = '#d8b878';
const INK_ACTIVE = '#0d0f12';
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-inset-btn]');
const state = { spread: STROKE_REST };
let activeTween = null;

function applySpread() {
  button.style.boxShadow = `inset 0 0 0 ${state.spread.toFixed(1)}px ${ACCENT}`;
}

function animateFill(entering) {
  if (activeTween) activeTween.kill();
  const fullSpread = Math.ceil(button.offsetHeight / 2) + 2;

  activeTween = gsap.timeline();
  activeTween
    .to(state, {
      spread: entering ? fullSpread : STROKE_REST,
      duration: FILL_DURATION,
      ease: FILL_EASE,
      onUpdate: applySpread,
    }, 0)
    .to(button, {
      color: entering ? INK_ACTIVE : ACCENT,
      duration: FILL_DURATION * 0.6,
      ease: 'power2.inOut',
    }, entering ? FILL_DURATION * 0.25 : 0);
}

applySpread();

button.addEventListener('pointerenter', () => animateFill(true));
button.addEventListener('pointerleave', () => animateFill(false));
button.addEventListener('focus', () => animateFill(true));
button.addEventListener('blur', () => animateFill(false));

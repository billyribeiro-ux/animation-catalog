/**
 * Hover card corner peek: hovering a card clips its bottom-right corner back along a 45° fold
 * and raises a matched paper-back triangle flap to reveal the contrasting specification sheet
 * underneath. Moving the pointer lower across the card pulls the corner curl open further.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEEL_BASE = 122; // px corner peel size when hovered near the centre
const PEEL_MAX = 196; // px maximum peel size as the pointer moves toward the bottom corner
const PEEL_MIN = 92; // px minimum peel size near the top edge while hovered
const DURATION = 0.55; // seconds for the corner lift and fold settle
const EASE = 'power3.out'; // easing curve for the paper curl
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-peek-card]').forEach((card) => {
  const state = { peel: 0 };

  const applyPeel = () => {
    card.style.setProperty('--peel', `${state.peel.toFixed(1)}px`);
  };

  const tweenPeel = (target, duration = DURATION) => {
    gsap.to(state, {
      peel: target,
      duration,
      ease: EASE,
      overwrite: true,
      onUpdate: applyPeel,
    });
  };

  card.addEventListener('pointerenter', () => {
    tweenPeel(PEEL_BASE, DURATION);
  });

  card.addEventListener('pointermove', (event) => {
    const rect = card.getBoundingClientRect();
    const ny = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / rect.height);
    const nx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / rect.width);
    const pull = ny * 0.85 + nx * 0.15;
    const target = PEEL_MIN + Math.pow(pull, 1.25) * (PEEL_MAX - PEEL_MIN);
    tweenPeel(target, 0.45);
  });

  card.addEventListener('pointerleave', () => {
    tweenPeel(0, 0.42);
  });
});

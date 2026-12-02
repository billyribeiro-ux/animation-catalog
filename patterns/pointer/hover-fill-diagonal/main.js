/**
 * Hover fill diagonal: a slanted 5-vertex polygon clip-path sweeps smoothly across an
 * inverted twin face from bottom-left to top-right, with an SVG accent line tracking the
 * exact diagonal cut edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLANT = 64; // percentage offset between bottom and top diagonal intercepts
const ENTER_DURATION = 0.98; // seconds to sweep the diagonal fill across the card
const LEAVE_DURATION = 0.72; // seconds to retract the diagonal fill back to bottom-left
const ENTER_EASE = 'power2.out';
const LEAVE_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

document.querySelectorAll('[data-card]').forEach((card) => {
  const fill = card.querySelector('[data-fill]');
  const edge = card.querySelector('[data-edge]');
  const state = { p: 0 };
  let tween = null;

  function render() {
    const lead = state.p * (100 + SLANT);
    const yLeft = clamp(100 - (lead / SLANT) * 100, 0, 100);
    const xTop = clamp(lead - SLANT, 0, 100);
    const xBot = clamp(lead, 0, 100);
    const yRight = lead > 100 ? clamp(100 - ((lead - 100) / SLANT) * 100, 0, 100) : 100;
    const p3y = yLeft > 0 ? yLeft : 0;

    fill.style.clipPath = `polygon(0% 100%, 0% ${yLeft.toFixed(2)}%, ${xTop.toFixed(2)}% ${p3y.toFixed(2)}%, ${xBot.toFixed(2)}% ${yRight.toFixed(2)}%, ${xBot.toFixed(2)}% 100%)`;

    const visible = state.p > 0.02 && state.p < 0.98;
    edge.setAttribute('x1', xTop.toFixed(2));
    edge.setAttribute('y1', p3y.toFixed(2));
    edge.setAttribute('x2', xBot.toFixed(2));
    edge.setAttribute('y2', yRight.toFixed(2));
    edge.setAttribute('opacity', visible ? '0.9' : '0');
  }

  card.addEventListener('pointerenter', () => {
    tween?.kill();
    tween = gsap.to(state, {
      p: 1,
      duration: ENTER_DURATION,
      ease: ENTER_EASE,
      onUpdate: render,
    });
  });

  card.addEventListener('pointerleave', () => {
    tween?.kill();
    tween = gsap.to(state, {
      p: 0,
      duration: LEAVE_DURATION,
      ease: LEAVE_EASE,
      onUpdate: render,
    });
  });
});

/**
 * Copy feedback. A compact icon button flips on its X axis from the clipboard glyph to a
 * checkmark that draws itself in, while a tooltip rises above the button and lingers before
 * everything settles back. Each button is wired independently so several can share a page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 0.75; // seconds for the half-turn to the checkmark
const DRAW = 1.4; // seconds the checkmark stroke takes to draw
const TOOLTIP_HOLD = 1.5; // seconds the tooltip stays after the draw before fading
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-copy]').forEach((btn) => {
  const flip = btn.querySelector('.flip');
  const checkPath = btn.querySelector('.face-check path');
  const tooltip = btn.querySelector('.tooltip');
  const dashLen = checkPath.getTotalLength();
  gsap.set(checkPath, { strokeDasharray: dashLen, strokeDashoffset: dashLen });
  let busy = false;

  btn.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    if (navigator.clipboard) navigator.clipboard.writeText(btn.dataset.copy || '').catch(() => {});

    const start = gsap.getProperty(flip, 'rotationX');
    gsap
      .timeline({ onComplete() { busy = false; } })
      .set(checkPath, { strokeDashoffset: dashLen }, 0)
      .to(flip, { rotationX: start - 180, duration: FLIP, ease: 'power3.inOut' }, 0)
      .to(checkPath, { strokeDashoffset: 0, duration: DRAW, ease: 'power1.inOut' }, FLIP * 0.6)
      .fromTo(tooltip, { autoAlpha: 0, y: 9 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, FLIP * 0.45)
      .to(tooltip, { autoAlpha: 0, y: -7, duration: 0.5, ease: 'power2.in' }, FLIP * 0.6 + DRAW + TOOLTIP_HOLD)
      .to(flip, { rotationX: start - 360, duration: 0.55, ease: 'power3.inOut' }, FLIP * 0.6 + DRAW + TOOLTIP_HOLD + 0.2);
  });
});

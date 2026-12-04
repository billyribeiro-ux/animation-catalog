/**
 * Copy-to-clipboard confirm. The copy glyph 3D-flips into a green check while a "Copied to
 * clipboard" tooltip pops in beside it and the code frame's border glows green, then the
 * whole state resets a beat later so the gesture can be replayed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 0.85; // seconds for the copy → check flip
const TOOLTIP_AT = 0.55; // delay before the tooltip pops in
const HOLD = 1.9; // seconds the tooltip and glow hold before resetting
const BORDER_REST = 'rgba(255, 255, 255, 0.09)'; // frame border when idle
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-copy]');
const inner = button.querySelector('.flip-inner');
const tip = button.querySelector('[data-tip]');
const frame = document.querySelector('[data-frame]');
let timer = null;

function reset() {
  timer = null;
  gsap.to(inner, { rotationY: 0, duration: 0.55, ease: 'power3.inOut' });
  gsap.to(tip, { autoAlpha: 0, y: 6, duration: 0.3, ease: 'power1.in' });
}

button.addEventListener('click', () => {
  if (timer) clearTimeout(timer);
  gsap.killTweensOf([inner, tip, frame]);
  if (navigator.clipboard) navigator.clipboard.writeText('npm install -g @medici/cli').catch(() => {});
  gsap.fromTo(inner, { rotationY: 0 }, { rotationY: 180, duration: FLIP, ease: 'power3.inOut' });
  gsap.fromTo(tip, { autoAlpha: 0, y: 8, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.38, ease: 'back.out(2.2)', delay: TOOLTIP_AT });
  gsap.fromTo(frame, { borderColor: 'rgba(62, 207, 122, 0.55)' }, { borderColor: BORDER_REST, duration: HOLD + 0.6, ease: 'power2.inOut', delay: 0.15 });
  timer = setTimeout(reset, (TOOLTIP_AT + 0.38 + HOLD) * 1000);
});

/**
 * Aspect-ratio morph. The frame holds a constant width while its height tweens between
 * 16:9, 4:3 and 1:1; the crop pans to a keyed focus per ratio and the photograph swells
 * slightly mid-move, so the reframe reads as one continuous gesture rather than a jump.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.9; // seconds for one crop change
const EASE = 'power3.inOut';
const SWELL = 1.07; // peak scale of the photograph mid-morph
const RATIOS = {
  '4:3': { factor: 3 / 4, pos: '50% 38%' },
  '1:1': { factor: 1, pos: '50% 45%' },
  '16:9': { factor: 9 / 16, pos: '50% 62%' },
};
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const img = document.querySelector('[data-img]');
const label = document.querySelector('[data-ratio-label]');
const dims = document.querySelector('[data-dims]');
const buttons = [...document.querySelectorAll('.seg')];

let active = '16:9';
let animating = false;

function texts(ratio) {
  const width = frame.clientWidth;
  const height = Math.round(width * RATIOS[ratio].factor);
  label.textContent = ratio.replace(':', ' : ');
  dims.textContent = `frame ${Math.round(width)} × ${height} px · ${ratio}`;
}

function apply(ratio, animate) {
  const height = Math.round(frame.clientWidth * RATIOS[ratio].factor);
  if (animate) {
    animating = true;
    gsap.to(frame, { height, duration: MORPH_DURATION, ease: EASE, onComplete: () => (animating = false) });
    gsap.to(img, { objectPosition: RATIOS[ratio].pos, duration: MORPH_DURATION, ease: EASE });
    gsap
      .timeline()
      .to(img, { scale: SWELL, duration: MORPH_DURATION * 0.5, ease: 'power2.in' })
      .to(img, { scale: 1, duration: MORPH_DURATION * 0.5, ease: 'power2.out' });
    gsap.delayedCall(MORPH_DURATION * 0.45, () => texts(ratio));
  } else {
    gsap.set(frame, { height });
    gsap.set(img, { objectPosition: RATIOS[ratio].pos });
    texts(ratio);
  }
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const ratio = btn.dataset.ratio;
    if (ratio === active || animating) return;
    active = ratio;
    buttons.forEach((b) => b.classList.toggle('active', b === btn));
    apply(ratio, true);
  });
});

window.addEventListener('resize', () => apply(active, false));
apply(active, false);

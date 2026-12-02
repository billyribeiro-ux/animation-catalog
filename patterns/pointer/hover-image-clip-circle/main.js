/**
 * Hover image clip circle: a circular CSS clip-path aperture tracks the pointer across a
 * monochrome proof sheet to reveal the full-color plate beneath, paired with a hairline
 * reticle ring and live coordinate readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 175; // radius of the circular color aperture in pixels
const FOLLOW_DURATION = 0.4; // seconds the circle lags smoothly behind the pointer
const OPEN_DURATION = 0.5; // seconds for the aperture to expand on enter
const CLOSE_DURATION = 0.45; // seconds for the aperture to collapse on leave
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-clip-stage]');
const revealImg = stage.querySelector('[data-reveal-img]');
const ring = stage.querySelector('[data-ring]');
const hint = stage.querySelector('[data-hint]');
const coords = document.querySelector('[data-coords]');

const lens = { x: 0, y: 0, r: 0, alpha: 0 };

function syncCenter() {
  const rect = stage.getBoundingClientRect();
  if (lens.r === 0) {
    lens.x = rect.width / 2;
    lens.y = rect.height / 2;
    render();
  }
}

function render() {
  const x = lens.x.toFixed(1);
  const y = lens.y.toFixed(1);
  const r = Math.max(0, lens.r).toFixed(1);
  revealImg.style.clipPath = `circle(${r}px at ${x}px ${y}px)`;
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = `${(lens.r * 2).toFixed(1)}px`;
  ring.style.height = `${(lens.r * 2).toFixed(1)}px`;
  ring.style.opacity = lens.alpha.toFixed(3);
  coords.textContent = `X ${String(Math.round(lens.x)).padStart(3, '0')} · Y ${String(Math.round(lens.y)).padStart(3, '0')} · R ${String(Math.round(lens.r)).padStart(3, '0')}PX`;
}

const xTo = gsap.quickTo(lens, 'x', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });
const yTo = gsap.quickTo(lens, 'y', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });

function pointerPoint(event) {
  const rect = stage.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(rect.width, event.clientX - rect.left)),
    y: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
  };
}

stage.addEventListener('pointerenter', (event) => {
  const pt = pointerPoint(event);
  lens.x = pt.x;
  lens.y = pt.y;
  xTo(pt.x);
  yTo(pt.y);
  gsap.to(lens, { r: LENS_RADIUS, alpha: 1, duration: OPEN_DURATION, ease: 'power3.out', overwrite: 'auto', onUpdate: render });
  gsap.to(hint, { opacity: 0, duration: 0.3, ease: 'power2.out' });
});

stage.addEventListener('pointermove', (event) => {
  const pt = pointerPoint(event);
  xTo(pt.x);
  yTo(pt.y);
});

stage.addEventListener('pointerleave', () => {
  gsap.to(lens, { r: 0, alpha: 0, duration: CLOSE_DURATION, ease: 'power3.inOut', overwrite: 'auto', onUpdate: render });
  gsap.to(hint, { opacity: 1, duration: 0.35, ease: 'power2.out' });
});

window.addEventListener('resize', syncCenter);
syncCenter();

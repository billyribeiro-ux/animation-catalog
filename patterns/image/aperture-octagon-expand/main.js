/**
 * Aperture octagon expand.
 *
 * An 8-sided polygon clip-path scales outward from the viewport center while rotating 45
 * degrees into alignment, mirrored by a hairline SVG octagon outline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the aperture lags behind the scroll
const START_RADIUS = 110; // initial octagon radius in px
const ROTATE_DEG = 45; // degrees rotated from start to aligned
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const photo = document.querySelector('[data-photo]');
const overlay = document.querySelector('[data-overlay]');
const outline = document.querySelector('[data-outline]');
const fstopOut = document.querySelector('[data-fstop]');
const state = { progress: 0 };

function draw(progress) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  overlay.setAttribute('width', String(w));
  overlay.setAttribute('height', String(h));

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy) * 1.12;
  const ease = progress * progress * (3 - 2 * progress);
  const r = START_RADIUS + (maxR - START_RADIUS) * ease;
  const deg = ROTATE_DEG * (1 - ease);
  const baseRad = ((deg + 22.5) * Math.PI) / 180;

  const cssPts = [];
  const svgPts = [];
  for (let i = 0; i < 8; i++) {
    const a = baseRad + (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    cssPts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    svgPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  photo.style.clipPath = `polygon(${cssPts.join(', ')})`;
  outline.setAttribute('points', svgPts.join(' '));

  const f = (16 - 14.6 * ease).toFixed(1);
  fstopOut.textContent = `f/${f} · ${Math.round(deg)}°`;
}

draw(0);

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => draw(state.progress),
});

window.addEventListener('resize', () => draw(state.progress));

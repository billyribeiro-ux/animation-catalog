/**
 * Radial burst reveal: twelve wedge masks anchored at the viewport center expand in angular
 * width simultaneously, unveiling a full-bleed photograph. Each wedge is a full-stage layer
 * carrying the same cover-fitted image, clipped to a triangle from the center out past the
 * corners, so the assembled wedges reproduce the photograph exactly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WEDGES = 12; // wedges around the center
const SCRUB = 0.8; // seconds the expansion lags behind the scroll
const MIN_HALF = 0.7; // resting half-width of a wedge, in degrees
const IMAGE_SRC = '/assets/abstract-04.jpg';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const raysBox = document.querySelector('[data-rays]');
const exposureOut = document.querySelector('[data-exposure]');
const state = { progress: 0 };
const rays = [];

for (let i = 0; i < WEDGES; i++) {
  const ray = document.createElement('div');
  ray.className = 'ray';
  ray.style.backgroundImage = `url(${IMAGE_SRC})`;
  raysBox.appendChild(ray);
  rays.push(ray);

  const guide = document.createElement('div');
  guide.className = 'guide';
  guide.style.transform = `rotate(${(i * 360) / WEDGES}deg)`;
  raysBox.appendChild(guide);
}

function layout() {
  // Each ray is a full-stage layer; background-size cover on the stage box keeps every slice
  // aligned, so no per-wedge fitting is needed.
  rays.forEach((ray) => {
    ray.style.backgroundSize = 'cover';
  });
}

function drawWedges(progress) {
  const cx = stage.clientWidth / 2;
  const cy = stage.clientHeight / 2;
  const reach = Math.hypot(cx, cy) * 1.08; // cover the farthest corner from center
  const step = 360 / WEDGES;
  const eased = progress * progress * (3 - 2 * progress);

  for (let i = 0; i < WEDGES; i++) {
    const center = i * step - 90;
    const half = MIN_HALF + (step / 2 - MIN_HALF) * eased;
    const a1 = ((center - half) * Math.PI) / 180;
    const a2 = ((center + half) * Math.PI) / 180;
    const x1 = cx + Math.cos(a1) * reach;
    const y1 = cy + Math.sin(a1) * reach;
    const x2 = cx + Math.cos(a2) * reach;
    const y2 = cy + Math.sin(a2) * reach;
    rays[i].style.clipPath = `polygon(50% 50%, ${x1.toFixed(1)}px ${y1.toFixed(1)}px, ${x2.toFixed(1)}px ${y2.toFixed(1)}px)`;
  }

  exposureOut.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
}

layout();
drawWedges(0);

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
tl.to(state, { progress: 1, duration: 1, ease: 'none', onUpdate: () => drawWedges(state.progress) }, 0);

window.addEventListener('resize', () => drawWedges(state.progress));

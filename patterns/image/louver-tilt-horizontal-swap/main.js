/**
 * Louver tilt horizontal swap.
 *
 * Six wide horizontal blades divide a studio plate. Each blade is a 3D double-sided louver
 * whose front and back faces slice two different photographs via background-position.
 * A single scrubbed ScrollTrigger timeline rotates the blades 180 degrees in staggered
 * sequence while dynamically shading each face near edge-on angles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the louver tilt lags behind scroll
const LOUVER_COUNT = 6; // number of horizontal 3D blades
const STAGGER = 0.075; // normalized timeline offset between successive louvers
const MAX_SHADE = 0.52; // peak darkening opacity when a blade passes edge-on
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const louvers = [];
for (let i = 0; i < LOUVER_COUNT; i++) {
  const slot = document.createElement('div');
  slot.className = 'louver-slot';

  const blade = document.createElement('div');
  blade.className = 'louver';

  const posY = (i / (LOUVER_COUNT - 1)) * 100;

  const faceA = document.createElement('div');
  faceA.className = 'face face-a';
  faceA.style.backgroundPosition = `50% ${posY}%`;
  const shadeA = document.createElement('div');
  shadeA.className = 'shade';
  faceA.appendChild(shadeA);

  const faceB = document.createElement('div');
  faceB.className = 'face face-b';
  faceB.style.backgroundPosition = `50% ${posY}%`;
  const shadeB = document.createElement('div');
  shadeB.className = 'shade';
  faceB.appendChild(shadeB);

  blade.append(faceA, faceB);
  slot.appendChild(blade);
  stage.appendChild(slot);

  louvers.push({ blade, shadeA, shadeB, start: i * STAGGER });
}

const bladeDuration = 1 - STAGGER * (LOUVER_COUNT - 1);
const state = { progress: 0 };

function updateLouvers() {
  const p = state.progress;
  for (let i = 0; i < louvers.length; i++) {
    const item = louvers[i];
    const local = Math.max(0, Math.min(1, (p - item.start) / bladeDuration));
    // Smooth cubic in-out curve per blade.
    const eased = local < 0.5 ? 4 * local * local * local : 1 - Math.pow(-2 * local + 2, 3) / 2;
    const deg = -180 * eased;
    const edgeFactor = Math.sin(eased * Math.PI);

    item.blade.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
    item.shadeA.style.opacity = (edgeFactor * MAX_SHADE).toFixed(3);
    item.shadeB.style.opacity = (edgeFactor * MAX_SHADE).toFixed(3);
  }

  const avgDeg = String(Math.round(p * 180)).padStart(3, '0');
  const label = p < 0.14 ? 'PLATE A' : p > 0.86 ? 'PLATE B' : 'ROTATING';
  readout.textContent = `${avgDeg}° · ${label}`;
}

updateLouvers();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: updateLouvers }, 0);

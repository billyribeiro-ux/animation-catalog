/**
 * 3D cylinder photo carousel: eight plates are positioned around a circular Y-axis ring
 * in CSS 3D space. Scrubbing rotates the ring while dynamically updating each panel's
 * luminance and opacity from its angular distance to the front focal plane.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the cylinder rotation lags behind scroll
const RADIUS = 500; // cylinder radius in pixels
const TOTAL_ROTATION = 270; // total degrees rotated across the scroll track (0 -> plate 7)
const MIN_OPACITY = 0.28; // opacity of rear-facing panels on the far side of the ring
const MIN_BRIGHTNESS = 0.42; // brightness filter on rear-facing panels
const PLATES = [
  { src: '/assets/abstract-01.jpg', title: 'Chromatic Drift', note: 'Mesh gradient luminance study' },
  { src: '/assets/abstract-02.jpg', title: 'Vaulted Arcs', note: 'Curved shadow relief' },
  { src: '/assets/abstract-03.jpg', title: 'Linear Cadence', note: 'High-contrast stripe field' },
  { src: '/assets/abstract-04.jpg', title: 'Halftone Lattice', note: 'Modulated dot grid matrix' },
  { src: '/assets/abstract-05.jpg', title: 'Ochre Dunes', note: 'Sculpted ridge contours' },
  { src: '/assets/abstract-06.jpg', title: 'Signal Fracture', note: 'Chromatic scanline drift' },
  { src: '/assets/abstract-07.jpg', title: 'Orbital Rings', note: 'Concentric harmonic circles' },
  { src: '/assets/abstract-08.jpg', title: 'Tessera Mosaic', note: 'Faceted ceramic geometry' },
];
// ---------------------------------------------------------------------------------------------

const cylinder = document.querySelector('[data-cylinder]');
const dotsWrap = document.querySelector('[data-dots]');
const angleEl = document.querySelector('[data-angle]');
const indexEl = document.querySelector('[data-index]');
const plateNumEl = document.querySelector('[data-plate-num]');
const plateTitleEl = document.querySelector('[data-plate-title]');
const plateNoteEl = document.querySelector('[data-plate-note]');

const stepDeg = 360 / PLATES.length;

const panels = PLATES.map((plate, index) => {
  const el = document.createElement('figure');
  el.className = 'panel';
  el.style.transform = `rotateY(${index * stepDeg}deg) translateZ(${RADIUS}px)`;
  el.innerHTML = `
    <img src="${plate.src}" alt="${plate.title}" />
    <figcaption class="panel-meta">
      <span>${plate.title}</span>
      <small>${String(index + 1).padStart(2, '0')}</small>
    </figcaption>
  `;
  cylinder.appendChild(el);
  return el;
});

const dots = PLATES.map(() => {
  const dot = document.createElement('span');
  dot.className = 'dot';
  dotsWrap.appendChild(dot);
  return dot;
});

const state = { angle: 0 };

function updateFocus(angleDeg) {
  gsap.set(cylinder, { rotationY: -angleDeg });

  let bestIndex = 0;
  let bestFocus = -2;

  panels.forEach((panel, index) => {
    const panelDeg = index * stepDeg - angleDeg;
    const rad = (panelDeg * Math.PI) / 180;
    const facing = Math.cos(rad); // 1 at front, -1 at rear
    const focus = (facing + 1) * 0.5;
    const opacity = MIN_OPACITY + (1 - MIN_OPACITY) * Math.pow(focus, 1.35);
    const brightness = MIN_BRIGHTNESS + (1.04 - MIN_BRIGHTNESS) * Math.pow(focus, 1.2);

    panel.style.opacity = opacity.toFixed(3);
    panel.style.filter = `brightness(${brightness.toFixed(3)})`;
    panel.style.zIndex = String(Math.round(focus * 100));

    if (facing > bestFocus) {
      bestFocus = facing;
      bestIndex = index;
    }
  });

  const active = PLATES[bestIndex];
  const padded = String(bestIndex + 1).padStart(2, '0');
  angleEl.textContent = `${String(Math.round(angleDeg)).padStart(3, '0')}°`;
  indexEl.textContent = `${padded} / ${String(PLATES.length).padStart(2, '0')}`;
  plateNumEl.textContent = `PLATE ${padded}`;
  plateTitleEl.textContent = active.title;
  plateNoteEl.textContent = active.note;
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === bestIndex));
}

// Render initial scroll-0 state synchronously before the ScrollTrigger timeline runs.
updateFocus(0);

gsap.to(state, {
  angle: TOTAL_ROTATION,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => updateFocus(state.angle),
});

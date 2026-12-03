/**
 * Micro Grid Zoom Inspect: a viewfinder reticle hops smoothly between four focal detail
 * coordinates on a micro-gridded contact plate, pairing subtle plate zoom with a synchronized
 * macro loupe inset in a continuous inspection loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOCALS = [
  { id: 'F01', label: 'UPPER ARC', x: 0.25, y: 0.26, zoom: 1.18 },
  { id: 'F02', label: 'EAST NODE', x: 0.74, y: 0.30, zoom: 1.24 },
  { id: 'F03', label: 'CORE RING', x: 0.68, y: 0.72, zoom: 1.21 },
  { id: 'F04', label: 'WEST CREST', x: 0.28, y: 0.68, zoom: 1.19 },
];
const HOP_DURATION = 0.78; // seconds for the reticle and plate zoom to glide between details
const DWELL_DURATION = 0.55; // seconds holding lock on each focal detail
const LOUPE_MAG = 2.6; // magnification inside the companion macro loupe
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const plateWrap = document.querySelector('[data-plate-wrap]');
const plateZoom = document.querySelector('[data-plate-zoom]');
const anchorsEl = document.querySelector('[data-anchors]');
const reticle = document.querySelector('[data-reticle]');
const tagEl = document.querySelector('[data-tag]');
const coordsEl = document.querySelector('[data-coords]');
const loupe = document.querySelector('[data-loupe]');
const loupeImg = document.querySelector('[data-loupe-img]');
const pills = [...document.querySelectorAll('.focal-pill')];

// Place static reference markers for all four focal targets on the contact plate.
FOCALS.forEach((f) => {
  const dot = document.createElement('div');
  dot.className = 'anchor-dot';
  dot.style.left = `${f.x * 100}%`;
  dot.style.top = `${f.y * 100}%`;
  dot.innerHTML = `<span>${f.id}</span>`;
  anchorsEl.appendChild(dot);
});

const cameraState = {
  x: FOCALS[0].x,
  y: FOCALS[0].y,
  zoom: FOCALS[0].zoom,
  activeIdx: 0,
};

function render() {
  const w = Math.max(1, plateWrap.clientWidth);
  const h = Math.max(1, plateWrap.clientHeight);

  const rx = cameraState.x * w;
  const ry = cameraState.y * h;
  reticle.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;

  // Subtle plate zoom pulls the active detail slightly toward the viewport center.
  const panX = (0.5 - cameraState.x) * w * (cameraState.zoom - 1) * 0.75;
  const panY = (0.5 - cameraState.y) * h * (cameraState.zoom - 1) * 0.75;
  plateZoom.style.transform = `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${cameraState.zoom.toFixed(4)})`;

  // Companion macro loupe centers the exact reticle coordinate at LOUPE_MAG magnification.
  const lw = Math.max(1, loupe.clientWidth);
  const lh = Math.max(1, loupe.clientHeight);
  const imgW = lw * LOUPE_MAG;
  const imgH = lh * LOUPE_MAG;
  loupeImg.style.width = `${imgW}px`;
  loupeImg.style.height = `${imgH}px`;
  const lx = lw * 0.5 - cameraState.x * imgW;
  const ly = lh * 0.5 - cameraState.y * imgH;
  loupeImg.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;

  const active = FOCALS[cameraState.activeIdx];
  tagEl.textContent = `${active.id} · ${cameraState.zoom.toFixed(2)}×`;
  coordsEl.textContent = `X ${String(Math.round(cameraState.x * 100)).padStart(2, '0')}% · Y ${String(Math.round(cameraState.y * 100)).padStart(2, '0')}%`;
  pills.forEach((pill, i) => pill.classList.toggle('is-active', i === cameraState.activeIdx));
}

const tl = gsap.timeline({ repeat: -1 });
let t = 0;

for (let i = 0; i < FOCALS.length; i++) {
  const nextIdx = (i + 1) % FOCALS.length;
  const next = FOCALS[nextIdx];
  t += DWELL_DURATION;
  tl.to(
    cameraState,
    {
      x: next.x,
      y: next.y,
      zoom: next.zoom,
      duration: HOP_DURATION,
      ease: EASE,
      onStart() {
        cameraState.activeIdx = nextIdx;
      },
      onUpdate: render,
    },
    t,
  );
  t += HOP_DURATION;
}
tl.set(cameraState, { x: FOCALS[0].x }, t);

render();
new ResizeObserver(render).observe(plateWrap);

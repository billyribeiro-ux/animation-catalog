/**
 * Film sprocket frame advance: a 35mm cinema strip steps frame-by-frame across a central
 * projector gate on scroll, with die-cut sprocket holes, keykode labels and gate settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAMES = [
  { src: '/assets/abstract-01.jpg', code: '24A', title: '01 — Chromatic Dusk Study' },
  { src: '/assets/abstract-05.jpg', code: '25A', title: '02 — Ridge Shadow Relief' },
  { src: '/assets/abstract-02.jpg', code: '26A', title: '03 — Vaulted Arc Elevation' },
  { src: '/assets/depth-color.jpg', code: '27A', title: '04 — Highland Panorama' },
  { src: '/assets/abstract-07.jpg', code: '28A', title: '05 — Concentric Studio Plate' },
];
const FRAME_COUNT = FRAMES.length;
const HOLD_RATIO = 0.24; // fraction of each step spent seated in the gate
const GATE_SETTLE = 4.5; // vertical mechanical settle bounce in pixels
const SCRUB = 0.7; // seconds of scroll lag
const SPROCKETS_PER_FRAME = 8; // perforations along top and bottom rails of each frame
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const gate = document.querySelector('[data-gate]');
const frameEl = document.querySelector('[data-frame]');
const codeEl = document.querySelector('[data-code]');
const tcEl = document.querySelector('[data-tc]');
const captionEl = document.querySelector('[data-caption]');

function makeRail(cls, leftText, rightText) {
  const rail = document.createElement('div');
  rail.className = `rail ${cls}`;
  const holes = document.createElement('div');
  holes.className = 'sprockets';
  for (let i = 0; i < SPROCKETS_PER_FRAME; i++) {
    const hole = document.createElement('span');
    hole.className = 'hole';
    holes.appendChild(hole);
  }
  const edge = document.createElement('div');
  edge.className = 'edge-code';
  edge.innerHTML = `<span>${leftText}</span><span>${rightText}</span>`;
  rail.appendChild(holes);
  rail.appendChild(edge);
  return rail;
}

const cells = FRAMES.map((item, idx) => {
  const cell = document.createElement('article');
  cell.className = 'cell';
  cell.appendChild(makeRail('top', `KODAK 5219 · 500T`, `▸ ${item.code}`));
  const ap = document.createElement('div');
  ap.className = 'aperture';
  const img = document.createElement('img');
  img.src = item.src;
  img.alt = item.title;
  ap.appendChild(img);
  cell.appendChild(ap);
  cell.appendChild(makeRail('bottom', `REEL 01 · ${String(idx + 1).padStart(2, '0')}`, `${item.code} ▸`));
  strip.appendChild(cell);
  return cell;
});

let cellW = 620;
let currentProgress = 0;

function layout() {
  const vw = window.innerWidth;
  cellW = Math.max(320, Math.min(640, Math.round(vw * 0.52)));
  cells.forEach((cell) => {
    cell.style.width = `${cellW}px`;
  });
  gate.style.width = `${cellW - 22}px`;
  applyProgress(currentProgress);
}

// Compute frame-by-frame transport with dwell hold, crisp pull-down, and subtle gate settle.
function applyProgress(progress) {
  currentProgress = progress;
  const spans = FRAME_COUNT - 1;
  const scaled = Math.max(0, Math.min(spans, progress * spans));
  const seg = Math.min(spans - 1, Math.floor(scaled));
  const local = scaled - seg;

  const moveEnd = 1 - HOLD_RATIO * 0.65;
  let stepPos = seg;
  let settleY = 0;
  let shutter = 1;

  if (local <= HOLD_RATIO) {
    stepPos = seg;
  } else if (local < moveEnd) {
    const t = (local - HOLD_RATIO) / (moveEnd - HOLD_RATIO);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
    stepPos = seg + eased;
    shutter = 1 - 0.12 * Math.sin(t * Math.PI);
  } else {
    const u = (local - moveEnd) / (1 - moveEnd);
    stepPos = seg + 1 + Math.sin(u * Math.PI) * 0.012 * (1 - u);
    settleY = Math.sin(u * Math.PI * 1.5) * GATE_SETTLE * (1 - u);
  }

  const vw = window.innerWidth;
  const x = vw * 0.5 - cellW * 0.5 - stepPos * cellW;
  gsap.set(strip, { x, y: settleY, opacity: shutter });

  const nearest = Math.min(FRAME_COUNT - 1, Math.max(0, Math.round(stepPos)));
  frameEl.textContent = `${String(nearest + 1).padStart(2, '0')} / ${String(FRAME_COUNT).padStart(2, '0')}`;
  codeEl.textContent = FRAMES[nearest].code;
  captionEl.textContent = FRAMES[nearest].title;
  const totalFrames = Math.round(stepPos * 24);
  const sec = 1 + Math.floor(totalFrames / 24);
  const f = totalFrames % 24;
  tcEl.textContent = `00:00:${String(sec).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

layout();
window.addEventListener('resize', layout);

const transport = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      applyProgress(transport.progress);
    },
  },
});

timeline.to(transport, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => applyProgress(transport.progress),
}, 0);

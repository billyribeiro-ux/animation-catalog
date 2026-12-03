/**
 * Magnify reticle corner hop.
 * A square optical viewfinder smoothly hops between three detail zones on a photograph while
 * computing exact cover-fit coordinates for the interior magnified lens layer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ZONES = [
  { id: 'Z-01', label: 'North-West Grid', x: 0.24, y: 0.28 },
  { id: 'Z-02', label: 'South-East Core', x: 0.75, y: 0.72 },
  { id: 'Z-03', label: 'North-East Edge', x: 0.74, y: 0.27 },
];
const ZOOM = 2.4; // magnification factor inside the square reticle
const RETICLE_SIZE = 224; // px width and height of the viewfinder aperture
const DWELL_SEC = 0.7; // seconds the reticle lingers over a zone with micro-drift
const HOP_SEC = 1.05; // seconds to glide from one zone to the next
const DRIFT_PX = 6; // subtle optical micro-drift radius while inspecting
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const baseImg = document.querySelector('[data-base]');
const reticle = document.querySelector('[data-reticle]');
const lens = document.querySelector('[data-lens]');
const zonesEl = document.querySelector('[data-zones]');
const markersEl = document.querySelector('[data-markers]');
const hudZone = document.querySelector('[data-hud-zone]');
const outX = document.querySelector('[data-x]');
const outY = document.querySelector('[data-y]');
const outZoom = document.querySelector('[data-zoom]');

reticle.style.width = `${RETICLE_SIZE}px`;
reticle.style.height = `${RETICLE_SIZE}px`;
outZoom.textContent = `${ZOOM.toFixed(2)}×`;

const buttons = ZONES.map((z, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'zone-btn';
  btn.innerHTML = `<span>${z.id} · ${z.label}</span><span>${Math.round(z.x * 100)}, ${Math.round(z.y * 100)}</span>`;
  btn.addEventListener('click', () => {
    manualIndex = idx;
    manualUntil = performance.now() / 1000 + 4;
  });
  zonesEl.appendChild(btn);

  const marker = document.createElement('span');
  marker.className = 'marker';
  marker.dataset.tag = z.id;
  marker.style.left = `${z.x * 100}%`;
  marker.style.top = `${z.y * 100}%`;
  markersEl.appendChild(marker);
  return btn;
});

let frameW = 800;
let frameH = 520;
let imgNatW = 1600;
let imgNatH = 1000;
let coverW = 800;
let coverH = 520;
let coverOffX = 0;
let coverOffY = 0;
let manualIndex = -1;
let manualUntil = 0;

function measure() {
  const rect = frame.getBoundingClientRect();
  frameW = Math.max(1, rect.width);
  frameH = Math.max(1, rect.height);
  if (baseImg.naturalWidth > 0) {
    imgNatW = baseImg.naturalWidth;
    imgNatH = baseImg.naturalHeight;
  }
  const scale = Math.max(frameW / imgNatW, frameH / imgNatH);
  coverW = imgNatW * scale;
  coverH = imgNatH * scale;
  coverOffX = (frameW - coverW) * 0.5;
  coverOffY = (frameH - coverH) * 0.5;
  lens.style.backgroundSize = `${(coverW * ZOOM).toFixed(2)}px ${(coverH * ZOOM).toFixed(2)}px`;
}

baseImg.addEventListener('load', measure);
new ResizeObserver(measure).observe(frame);
measure();

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const SEGMENT = DWELL_SEC + HOP_SEC;
const CYCLE = SEGMENT * ZONES.length;

function render(nowSec) {
  let nx;
  let ny;
  let activeIdx;

  if (manualIndex >= 0 && nowSec < manualUntil) {
    activeIdx = manualIndex;
    nx = ZONES[activeIdx].x;
    ny = ZONES[activeIdx].y;
  } else {
    manualIndex = -1;
    const t = nowSec % CYCLE;
    const seg = Math.floor(t / SEGMENT);
    const local = t - seg * SEGMENT;
    const from = ZONES[seg];
    const to = ZONES[(seg + 1) % ZONES.length];

    if (local < DWELL_SEC) {
      nx = from.x;
      ny = from.y;
      activeIdx = seg;
    } else {
      const k = easeInOutCubic((local - DWELL_SEC) / HOP_SEC);
      nx = from.x + (to.x - from.x) * k;
      ny = from.y + (to.y - from.y) * k;
      activeIdx = k > 0.5 ? (seg + 1) % ZONES.length : seg;
    }
  }

  const cx = nx * frameW + Math.cos(nowSec * 1.9) * DRIFT_PX;
  const cy = ny * frameH + Math.sin(nowSec * 1.5) * DRIFT_PX;
  const half = RETICLE_SIZE / 2;
  const left = Math.max(12, Math.min(frameW - RETICLE_SIZE - 12, cx - half));
  const top = Math.max(12, Math.min(frameH - RETICLE_SIZE - 12, cy - half));

  const centerX = left + half;
  const centerY = top + half;

  reticle.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0)`;

  const bgX = half - (centerX - coverOffX) * ZOOM;
  const bgY = half - (centerY - coverOffY) * ZOOM;
  lens.style.backgroundPosition = `${bgX.toFixed(2)}px ${bgY.toFixed(2)}px`;

  hudZone.textContent = ZONES[activeIdx].id;
  outX.textContent = (centerX / frameW).toFixed(3);
  outY.textContent = (centerY / frameH).toFixed(3);
  buttons.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
}

render(0);

function tick(now) {
  render(now / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

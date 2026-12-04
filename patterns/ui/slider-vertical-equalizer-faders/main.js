/**
 * Vertical equalizer faders.
 *
 * Five audio-style faders share one bank: each slot carries a glowing level fill from the
 * bottom and a cap the pointer drags, and a smooth catmull-rom curve is redrawn through the
 * five cap centres on every change so moving one band reshapes the whole response. Presets
 * glide every fader to its stored level; the dB readouts track each value.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DB_RANGE = 12; // dB span; faders run -DB_RANGE..+DB_RANGE
const EDGE_INSET = 14; // px kept free at the top and bottom of a slot
const CAP_HEIGHT = 20;
const PRESET_DURATION = 0.6; // seconds a preset takes to glide every fader
const DRAG_DURATION = 0.22; // seconds the level trails the pointer while dragging
const PRESETS = {
  flat: [0, 0, 0, 0, 0],
  vocal: [-3, -1, 4, 5, 2],
  bass: [7, 5, 1, -1, -2],
};
const BANDS = [
  { label: '60', start: 3 },
  { label: '230', start: -1 },
  { label: '910', start: -4 },
  { label: '3.6k', start: 2 },
  { label: '14k', start: 4 },
];
// ---------------------------------------------------------------------------------------------

const lanes = document.querySelector('[data-lanes]');
const curve = document.querySelector('[data-curve]');
const caps = [...document.querySelectorAll('.cap')];
const fills = [...document.querySelectorAll('.fill')];
const dbs = [...document.querySelectorAll('[data-db]')];
const presetBtns = [...document.querySelectorAll('.preset')];

const bands = BANDS.map((band, i) => ({
  v: band.start,
  y: 0,
  cap: caps[i],
  fill: fills[i],
  dbEl: dbs[i],
}));

let lanesH = 200;

const yFor = (v) => {
  const f = (v + DB_RANGE) / (DB_RANGE * 2);
  return EDGE_INSET + (1 - f) * (lanesH - EDGE_INSET * 2);
};

const smoothPath = (pts) => {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

function draw() {
  bands.forEach((band) => {
    gsap.set(band.cap, { y: band.y - CAP_HEIGHT / 2 });
    gsap.set(band.fill, { height: Math.max(2, lanesH - EDGE_INSET - band.y) });
  });
  const lanesRect = lanes.getBoundingClientRect();
  const pts = bands.map((band) => {
    const r = band.cap.getBoundingClientRect();
    return { x: r.left + r.width / 2 - lanesRect.left, y: band.y };
  });
  curve.setAttribute('d', smoothPath(pts));
}

function moveBand(band, value, duration, ease) {
  band.v = gsap.utils.clamp(-DB_RANGE, DB_RANGE, value);
  band.dbEl.textContent = `${band.v >= 0 ? '+' : ''}${band.v.toFixed(1)}`;
  gsap.to(band, { y: yFor(band.v), duration, ease, overwrite: true, onUpdate: draw });
}

caps.forEach((cap, i) => {
  cap.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const move = (ev) => {
      const rect = lanes.getBoundingClientRect();
      const y = gsap.utils.clamp(EDGE_INSET, rect.height - EDGE_INSET, ev.clientY - rect.top);
      const v = ((rect.height - EDGE_INSET - y) / Math.max(1, rect.height - EDGE_INSET * 2)) * (DB_RANGE * 2) - DB_RANGE;
      moveBand(bands[i], v, DRAG_DURATION, 'power2.out');
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    move(event);
  });
});

document.querySelector('[data-presets]').addEventListener('click', (event) => {
  const btn = event.target.closest('.preset');
  if (!btn) return;
  const values = PRESETS[btn.dataset.preset];
  if (!values) return;
  presetBtns.forEach((b) => b.classList.toggle('on', b === btn));
  bands.forEach((band, i) => moveBand(band, values[i], PRESET_DURATION, 'power3.inOut'));
});

function layout() {
  lanesH = Math.max(40, lanes.clientHeight);
  bands.forEach((band) => {
    band.y = yFor(band.v);
  });
  draw();
}
window.addEventListener('resize', layout);
bands.forEach((band) => {
  band.dbEl.textContent = `${band.v >= 0 ? '+' : ''}${band.v.toFixed(1)}`;
});
layout();

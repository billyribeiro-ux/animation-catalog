/**
 * Vectorscope register.
 *
 * The photograph's chroma is plotted as a fuzzy RGB phosphor cloud on a vectorscope graticule
 * with six target boxes. Clicking re-runs the register pass: the grade drifts off-axis so the
 * cloud smears past its boxes while the plate takes a violent cast, then the grade snaps home
 * with a phosphor bloom as the plate returns to true colour and the register tag stamps on.
 * The graticule lives on a static backdrop layer; the trace is drawn with persistence over it,
 * so motion leaves real phosphor trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLE_W = 120; // chroma sampling grid
const SAMPLE_H = 74;
const DRIFT_DEG = -54; // how far off-axis the grade drifts
const DRIFT_SAT = 1.9; // saturation pushed into the drifted grade
const T_DRIFT = 0.58; // seconds to reach full drift
const T_HOLD = 1.15; // seconds until the grade snaps home
const T_SNAP = 1.28; // seconds when the snap has landed
const BLOOM_TAIL = 0.62; // seconds the lock bloom takes to fade
const PERSIST = 0.42; // per-frame pull toward the backdrop (phosphor persistence)
const BOX_R = 0.62; // radius of the target boxes, as a fraction of the scope radius
// ---------------------------------------------------------------------------------------------

const scope = document.querySelector('[data-scope]');
const ctx = scope.getContext('2d');
const plate = document.querySelector('[data-plate]');
const statusOut = document.querySelector('[data-status]');
const hueOut = document.querySelector('[data-hue]');
const regOut = document.querySelector('[data-reg]');
const castOut = document.querySelector('[data-cast]');
const button = document.querySelector('.calibrate');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

let sw = 1;
let sh = 1;
let radius = 1;
let cx = 1;
let cy = 1;
let face = null; // static backdrop: face glow, graticule, target boxes
function buildFace() {
  face = document.createElement('canvas');
  face.width = scope.width;
  face.height = scope.height;
  const f = face.getContext('2d');
  f.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = f.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.02);
  g.addColorStop(0, '#123524');
  g.addColorStop(0.7, '#0c2a1b');
  g.addColorStop(1, '#081c12');
  f.fillStyle = g;
  f.beginPath();
  f.arc(cx, cy, radius * 1.02, 0, Math.PI * 2);
  f.fill();
  f.lineWidth = 1;
  f.strokeStyle = 'rgba(126, 255, 170, 0.22)';
  for (const ring of [0.25, 0.5, 0.75]) {
    f.beginPath();
    f.arc(cx, cy, radius * ring, 0, Math.PI * 2);
    f.stroke();
  }
  f.strokeStyle = 'rgba(126, 255, 170, 0.5)';
  f.lineWidth = 1.5;
  f.beginPath();
  f.arc(cx, cy, radius * 0.98, 0, Math.PI * 2);
  f.stroke();
  f.strokeStyle = 'rgba(126, 255, 170, 0.25)';
  f.beginPath();
  f.moveTo(cx - radius, cy);
  f.lineTo(cx + radius, cy);
  f.moveTo(cx, cy - radius);
  f.lineTo(cx, cy + radius);
  f.stroke();
  f.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  f.textAlign = 'center';
  f.textBaseline = 'middle';
  for (const [label, angle] of TARGETS) {
    const a = (angle * Math.PI) / 180;
    const bx = cx + Math.cos(a) * radius * BOX_R;
    const by = cy - Math.sin(a) * radius * BOX_R;
    f.strokeStyle = 'rgba(235, 255, 242, 0.8)';
    f.strokeRect(bx - 8, by - 8, 16, 16);
    f.fillStyle = 'rgba(205, 240, 215, 0.9)';
    f.fillText(label, cx + Math.cos(a) * radius * 1.08, cy - Math.sin(a) * radius * 1.08);
  }
}
function size() {
  sw = Math.max(1, scope.clientWidth);
  sh = Math.max(1, scope.clientHeight);
  scope.width = Math.round(sw * DPR);
  scope.height = Math.round(sh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  radius = Math.min(sw, sh) * 0.42;
  cx = sw / 2;
  cy = sh / 2;
  buildFace();
  convergedAt = performance.now();
}
window.addEventListener('resize', () => {
  size();
});

// Sample the plate into chroma points, bucketed by hue for the RGB cloud.
const BUCKETS = 12;
const buckets = [];
for (let b = 0; b < BUCKETS; b++) buckets.push({ style: `hsla(${b * 30}, 92%, 62%, 0.26)`, pts: [] });
let maxMag = 0.001;
let ptsReady = false;
const image = new Image();
image.onload = () => {
  const smp = document.createElement('canvas');
  smp.width = SAMPLE_W;
  smp.height = SAMPLE_H;
  const sctx = smp.getContext('2d', { willReadFrequently: true });
  const ar = image.width / image.height;
  let dw = SAMPLE_W;
  let dh = SAMPLE_W / ar;
  if (dh < SAMPLE_H) {
    dh = SAMPLE_H;
    dw = SAMPLE_H * ar;
  }
  sctx.drawImage(image, (SAMPLE_W - dw) / 2, (SAMPLE_H - dh) / 2, dw, dh);
  const data = sctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  for (let i = 0, p = 0; i < SAMPLE_W * SAMPLE_H; i++, p += 4) {
    const r = data[p] / 255;
    const g = data[p + 1] / 255;
    const b = data[p + 2] / 255;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const u = b - y;
    const v = r - y;
    const mag = Math.hypot(u, v);
    if (mag > maxMag) maxMag = mag;
    const hue = ((Math.atan2(v, u) * 180) / Math.PI + 360) % 360;
    buckets[Math.floor((hue / 360) * BUCKETS) % BUCKETS].pts.push({ u, v });
  }
  ptsReady = true;
  convergedAt = performance.now();
};
image.src = '/assets/abstract-07.jpg';

// Standard vectorscope target boxes, in degrees from the +U axis.
const TARGETS = [
  ['R', 103.5],
  ['Mg', 61.5],
  ['B', 347.5],
  ['Cy', 283.5],
  ['G', 241.5],
  ['Yl', 167.5],
];

// The register pass: idle, drift out, smeared hold, snap home with a bloom.
let t0 = -1;
let convergedAt = 0;
function phase(t) {
  if (t < 0.14) return { hue: 0, sat: 1, bloom: 0, label: 'DRIFTING' };
  if (t < T_DRIFT) {
    const k = smooth((t - 0.14) / (T_DRIFT - 0.14));
    return { hue: DRIFT_DEG * k, sat: 1 + (DRIFT_SAT - 1) * k, bloom: 0, label: 'DRIFTING' };
  }
  if (t < T_HOLD) {
    const wob = Math.sin((t - T_DRIFT) * 19) * 1.8;
    return { hue: DRIFT_DEG + wob, sat: DRIFT_SAT, bloom: 0, label: 'DRIFTING' };
  }
  if (t < T_SNAP) {
    const k = smooth((t - T_HOLD) / (T_SNAP - T_HOLD));
    return {
      hue: DRIFT_DEG * (1 - k),
      sat: 1 + (DRIFT_SAT - 1) * (1 - k),
      bloom: 0.35 + 0.65 * k,
      label: 'LOCKING',
    };
  }
  return {
    hue: 0,
    sat: 1,
    bloom: Math.max(0, 1 - (t - T_SNAP) / BLOOM_TAIL),
    label: 'IN REGISTER',
  };
}

function applyPlate(hue, sat, label) {
  if (label === 'IN REGISTER') plate.style.filter = 'saturate(1.18) contrast(1.07)';
  else if (label === 'UNREGISTERED') plate.style.filter = 'saturate(0.6) contrast(0.9) brightness(0.96)';
  else
    plate.style.filter =
      `hue-rotate(${hue.toFixed(1)}deg) saturate(${(0.95 * sat).toFixed(2)}) ` +
      `contrast(1.08) brightness(1.06)`;
  castOut.style.opacity = (label === 'DRIFTING' || label === 'LOCKING' ? Math.min(1, Math.abs(hue) / 54) : 0).toFixed(2);
}

function draw(hue, sat, bloom) {
  // phosphor persistence: pull the whole tube toward the static backdrop
  ctx.globalAlpha = PERSIST;
  ctx.drawImage(face, 0, 0, sw, sh);
  ctx.globalAlpha = 1;

  // the chroma cloud, rotated and pushed by the grade
  if (ptsReady) {
    const theta = (hue * Math.PI) / 180;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const k = (radius * 0.82) / maxMag;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.98, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    for (const bucket of buckets) {
      if (!bucket.pts.length) continue;
      ctx.fillStyle = bucket.style;
      for (const pt of bucket.pts) {
        const u = (pt.u * cosT - pt.v * sinT) * sat;
        const v = (pt.u * sinT + pt.v * cosT) * sat;
        ctx.fillRect(cx + u * k - 1.5, cy - v * k - 1.5, 3, 3);
      }
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
  }

  // phosphor bloom on the lock
  if (bloom > 0.01) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.85);
    g.addColorStop(0, `rgba(150, 255, 180, ${0.5 * bloom})`);
    g.addColorStop(1, 'rgba(150, 255, 180, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sw, sh);
    ctx.strokeStyle = `rgba(200, 255, 220, ${0.4 * bloom})`;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.2 + 0.55 * bloom), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  } else {
    ctx.globalCompositeOperation = 'source-over';
  }
}

size();

let lastLabel = 'UNREGISTERED';
statusOut.textContent = 'UNREGISTERED';
applyPlate(0, 1, 'UNREGISTERED');
function frame(now) {
  requestAnimationFrame(frame);
  const t = t0 < 0 ? -1 : (now - t0) / 1000;
  const active = t >= 0 && t < T_SNAP + BLOOM_TAIL;
  if (active || now - convergedAt < 1100) {
    const g = active ? phase(t) : { hue: 0, sat: 1, bloom: 0, label: lastLabel };
    draw(g.hue, g.sat, g.bloom);
    if (active) {
      applyPlate(g.hue, g.sat, g.label);
      statusOut.textContent = g.label;
      statusOut.classList.toggle('locked', g.label === 'IN REGISTER');
      regOut.classList.toggle('on', g.label === 'IN REGISTER');
      hueOut.textContent = `ΔHUE ${g.hue >= 0 ? '+' : ''}${g.hue.toFixed(1)}°`;
      lastLabel = g.label;
    }
    convergedAt = now;
  }
}
requestAnimationFrame(frame);

button.addEventListener('click', () => {
  t0 = performance.now();
  convergedAt = t0;
});

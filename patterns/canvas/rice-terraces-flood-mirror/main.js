/**
 * Rice-terrace flood mirror. An amphitheater of terraced paddies drawn as warped contour
 * bands on one 2D canvas, under a dusk sky. Scroll is the flood: a water front travels
 * paddy to paddy from the ridge to the valley floor, pouring over each levee and filling
 * the paddy from its top down. Every flooded paddy is repainted as a slice of a single
 * dusk-sky ramp, so the valley becomes one continuous sky mirror with a sun trail across
 * the water. The whole scene is a pure function of scroll progress, so the page settles
 * the moment the scrolling stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TERRACES = 12; // paddy rows from the ridge to the valley floor
const SKY_SHARE = 0.16; // stage height given to the dusk sky above the ridge
const TRACK_VH = 460; // scroll track length in viewport heights
const SUN_X = 0.72; // sun position across the stage; the water sun-trail follows it
const SPILL_X = 0.24; // where the spill cascade crosses each levee
const PLANTERS = 18; // figures dotted along the levees
const SEGMENTS = 44; // polyline samples per terrace boundary
const DRAW_EPSILON = 0.0004; // smallest scroll change that triggers a repaint
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const track = document.querySelector('[data-track]');
const phases = [...document.querySelectorAll('.phase')];
const PHASE_CENTERS = [0.02, 0.5, 0.98];

track.style.height = `${TRACK_VH}vh`;

// Dusk ramp: deep indigo up top through violet and rose to horizon amber. The sky strip
// samples its first half; each flooded paddy samples a slice of the rest, so the mirrors
// read as one continuous sheet of sky.
const DUSK = [
  [0.0, 34, 27, 82],
  [0.28, 88, 58, 132],
  [0.52, 182, 94, 140],
  [0.78, 226, 110, 96],
  [1.0, 238, 124, 88],
];

function rampCss(u) {
  let k = 0;
  while (k < DUSK.length - 2 && u > DUSK[k + 1][0]) k++;
  const a = DUSK[k];
  const b = DUSK[k + 1];
  const t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])));
  const r = Math.round(a[1] + (b[1] - a[1]) * t);
  const g = Math.round(a[2] + (b[2] - a[2]) * t);
  const bl = Math.round(a[3] + (b[3] - a[3]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let W = 1;
let H = 1;
let skyH = 0;
let boundaries = [];
let ridgeTop = null;
let bands = [];
let planters = [];
let birds = [];
let glow = null;
let sunX = 0;
let sunY = 0;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  skyH = H * SKY_SHARE;
  const ridgeH = H * 0.028;
  const fieldTop = skyH + ridgeH;
  const fieldH = H - fieldTop;

  // Cumulative band tops with perspective: rows grow toward the viewer.
  const weights = [];
  let total = 0;
  for (let i = 0; i < TERRACES; i++) {
    const wgt = 0.62 + (i / (TERRACES - 1)) * 1.15;
    weights.push(wgt);
    total += wgt;
  }
  const tops = [];
  let acc = 0;
  for (let i = 0; i <= TERRACES; i++) {
    tops.push(fieldTop + (acc / total) * fieldH);
    if (i < TERRACES) acc += weights[i];
  }

  // Boundary polylines: one shared bowl bow plus a small per-line warp keeps the rows
  // organic without letting neighbours cross.
  const rnd = makeRandom(20261205);
  boundaries = [];
  for (let j = 0; j <= TERRACES; j++) {
    const pts = new Float32Array(SEGMENTS + 1);
    const span = tops[Math.min(j + 1, TERRACES)] - tops[Math.max(j - 1, 0)];
    const amp = Math.min((span / 2) * 0.26, H * 0.016) * (0.55 + 0.45 * (j / TERRACES));
    const phase = rnd() * Math.PI * 2;
    const freq = 2.2 + rnd() * 2.4;
    for (let s = 0; s <= SEGMENTS; s++) {
      const u = s / SEGMENTS;
      const bow = Math.sin(Math.PI * u) * H * 0.028;
      const warp =
        Math.sin(u * Math.PI * freq + phase) * amp +
        Math.sin(u * Math.PI * freq * 2.3 + phase * 1.7) * amp * 0.45;
      pts[s] = tops[j] + bow + warp;
    }
    boundaries.push(pts);
  }

  ridgeTop = new Float32Array(SEGMENTS + 1);
  for (let s = 0; s <= SEGMENTS; s++) {
    const u = s / SEGMENTS;
    ridgeTop[s] =
      skyH +
      ridgeH *
        (0.35 + 0.4 * Math.sin(u * 9.2 + 1.2) * Math.sin(u * 3.7 + 0.4) + 0.25 * Math.sin(u * 21));
  }

  bands = [];
  for (let i = 0; i < TERRACES; i++) {
    const top = boundaries[i];
    const bot = boundaries[i + 1];
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let s = 0; s <= SEGMENTS; s++) {
      if (top[s] < y0) y0 = top[s];
      if (bot[s] > y1) y1 = bot[s];
    }
    const hue = 42 + rnd() * 12;
    const light = 58 + (i / TERRACES) * 7 + (rnd() - 0.5) * 9;
    bands.push({
      top,
      bot,
      y0,
      y1,
      dry: `hsl(${hue.toFixed(0)} ${(48 + rnd() * 16).toFixed(0)}% ${light.toFixed(0)}%)`,
      stubble: `hsl(${hue.toFixed(0)} ${(58 + rnd() * 10).toFixed(0)}% ${(light - 15).toFixed(0)}%)`,
      waterTop: rampCss(0.52 + 0.48 * (i / TERRACES)),
      waterBot: rampCss(0.52 + 0.48 * ((i + 1) / TERRACES)),
      glint: 0.5 + 0.4 * ((i + 0.5) / TERRACES),
      t: (i + 0.5) / TERRACES,
    });
  }

  planters = [];
  for (let k = 0; k < PLANTERS; k++) {
    const j = 2 + Math.floor(rnd() * (TERRACES - 1));
    planters.push({
      j,
      u: 0.07 + rnd() * 0.86,
      scale: (0.75 + (j / TERRACES) * 0.85) * (H / 720),
      tint: rnd(),
    });
  }

  birds = [];
  for (let k = 0; k < 4; k++) {
    birds.push({ x: (0.12 + rnd() * 0.6) * W, y: skyH * (0.16 + rnd() * 0.45), s: 3 + rnd() * 3 });
  }

  sunX = SUN_X * W;
  sunY = skyH * 0.55;

  glow = document.createElement('canvas');
  glow.width = 128;
  glow.height = 128;
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 240, 210, 0.95)');
  grad.addColorStop(0.3, 'rgba(255, 196, 128, 0.5)');
  grad.addColorStop(1, 'rgba(255, 150, 90, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}

function boundaryY(j, x) {
  const pts = boundaries[j];
  const f = Math.min(SEGMENTS - 0.001, Math.max(0, (x / W) * SEGMENTS));
  const s = Math.floor(f);
  return pts[s] + (pts[s + 1] - pts[s]) * (f - s);
}

function strokeBoundary(j, offset) {
  ctx.beginPath();
  for (let s = 0; s <= SEGMENTS; s++) {
    const x = (s / SEGMENTS) * W;
    const y = boundaries[j][s] + offset;
    if (s === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function bandPath(i) {
  const b = bands[i];
  ctx.beginPath();
  for (let s = 0; s <= SEGMENTS; s++) {
    const x = (s / SEGMENTS) * W;
    if (s === 0) ctx.moveTo(x, b.top[s]);
    else ctx.lineTo(x, b.top[s]);
  }
  for (let s = SEGMENTS; s >= 0; s--) ctx.lineTo((s / SEGMENTS) * W, b.bot[s]);
  ctx.closePath();
}

function paintWater(i, yFront) {
  const b = bands[i];
  const wg = ctx.createLinearGradient(0, b.y0, 0, b.y1);
  wg.addColorStop(0, b.waterTop);
  wg.addColorStop(1, b.waterBot);
  ctx.fillStyle = wg;
  ctx.fillRect(0, b.y0, W, yFront - b.y0);
  const gw = W * (0.1 + 0.08 * b.t);
  const gh = (b.y1 - b.y0) * 1.7;
  ctx.globalAlpha = b.glint;
  ctx.drawImage(glow, sunX - gw / 2, (b.y0 + yFront) / 2 - gh / 2, gw, gh);
  ctx.globalAlpha = 1;
}

function spillGlow(y, t) {
  const x = SPILL_X * W;
  const r = 9 + t * 15;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(glow, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function phaseOpacity(p, c) {
  const d = Math.abs(p - c);
  return Math.max(0, Math.min(1, 1 - (d - 0.13) / 0.12));
}

let lastText = '';
let lastBar = '';
let lastPhase = [-1, -1, -1];

function drawScene(p) {
  const front = p * (TERRACES + 0.35); // water level measured in paddy rows

  // Sky, clouds, sun, birds.
  const sky = ctx.createLinearGradient(0, 0, 0, skyH);
  sky.addColorStop(0, rampCss(0));
  sky.addColorStop(0.55, rampCss(0.26));
  sky.addColorStop(1, rampCss(0.52));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, skyH + 2);
  ctx.fillStyle = 'rgba(46, 30, 76, 0.38)';
  ctx.beginPath();
  ctx.ellipse(W * 0.3, skyH * 0.34, W * 0.16, skyH * 0.05, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W * 0.58, skyH * 0.62, W * 0.2, skyH * 0.042, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(glow, sunX - skyH * 0.75, sunY - skyH * 0.75, skyH * 1.5, skyH * 1.5);
  ctx.fillStyle = '#fff2da';
  ctx.beginPath();
  ctx.arc(sunX, sunY, skyH * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 60, 0.8)';
  ctx.lineWidth = 1.4;
  for (const bird of birds) {
    ctx.beginPath();
    ctx.moveTo(bird.x - bird.s, bird.y);
    ctx.quadraticCurveTo(bird.x - bird.s * 0.4, bird.y - bird.s * 0.7, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + bird.s * 0.4, bird.y - bird.s * 0.7, bird.x + bird.s, bird.y);
    ctx.stroke();
  }

  // Ridge silhouette sits right on the first paddy line, so no gap can open under it.
  ctx.beginPath();
  ctx.moveTo(0, ridgeTop[0]);
  for (let s = 1; s <= SEGMENTS; s++) ctx.lineTo((s / SEGMENTS) * W, ridgeTop[s]);
  for (let s = SEGMENTS; s >= 0; s--) ctx.lineTo((s / SEGMENTS) * W, boundaries[0][s]);
  ctx.closePath();
  ctx.fillStyle = '#2f1f3d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 170, 120, 0.22)';
  ctx.lineWidth = 2;
  strokeBoundary(0, 0);

  // Paddies: dry gold everywhere, then water poured from each paddy's top down.
  for (let i = 0; i < TERRACES; i++) {
    const b = bands[i];
    bandPath(i);
    ctx.fillStyle = b.dry;
    ctx.fill();

    if (front >= i + 1) {
      ctx.save();
      bandPath(i);
      ctx.clip();
      paintWater(i, b.y1);
      ctx.restore();
    } else if (front > i) {
      const f = front - i;
      const yFront = b.y0 + (b.y1 - b.y0) * f;
      ctx.save();
      bandPath(i);
      ctx.clip();
      paintWater(i, yFront);
      ctx.strokeStyle = 'rgba(255, 238, 210, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, yFront);
      ctx.lineTo(W, yFront);
      ctx.stroke();
      ctx.restore();
      spillGlow(boundaryY(i, SPILL_X * W), b.t);
    } else {
      // Dry: cut-straw rows following the paddy curve.
      ctx.strokeStyle = b.stubble;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([16, 26]);
      ctx.globalAlpha = 0.5;
      for (let r = 1; r <= 3; r++) {
        const share = (r / 4) * 0.75;
        ctx.beginPath();
        for (let s = 0; s <= SEGMENTS; s++) {
          const x = (s / SEGMENTS) * W;
          const y = b.top[s] + (b.bot[s] - b.top[s]) * share;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  // Levees between paddies, catching a little light on their crest.
  for (let j = 1; j < TERRACES; j++) {
    const width = 1.6 + (j / TERRACES) * 1.8;
    ctx.strokeStyle = '#5a3f24';
    ctx.lineWidth = width;
    strokeBoundary(j, 0);
    ctx.strokeStyle = 'rgba(255, 216, 158, 0.3)';
    ctx.lineWidth = 1;
    strokeBoundary(j, -width * 0.4);
  }

  // Planters and seedlings on the levees.
  for (const pl of planters) {
    const x = pl.u * W;
    const y = boundaryY(pl.j, x) - 1;
    const s = pl.scale;
    ctx.fillStyle = pl.tint > 0.5 ? '#8fc45c' : '#5f9e3e';
    ctx.beginPath();
    ctx.arc(x - 7 * s, y + 3 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.arc(x + 5 * s, y + 4.5 * s, 1.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b1c12';
    ctx.beginPath();
    ctx.arc(x, y - 7.5 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 1.6 * s, y - 6 * s, 3.2 * s, 6.5 * s);
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(x - 3.6 * s, y - 7 * s);
    ctx.lineTo(x + 3.6 * s, y - 7 * s);
    ctx.lineTo(x, y - 10.5 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Readouts and phase copy, written only when they change so the page settles.
  const pct = Math.round(p * 100);
  const rows = Math.min(TERRACES, Math.max(0, Math.floor(front + 0.0001)));
  const text = `${String(pct).padStart(3, '0')} · ${String(rows).padStart(2, '0')}/${TERRACES}`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  const bar = `scaleX(${p.toFixed(4)})`;
  if (bar !== lastBar) {
    fill.style.transform = bar;
    lastBar = bar;
  }
  for (let k = 0; k < 3; k++) {
    const o = phaseOpacity(p, PHASE_CENTERS[k]);
    if (Math.abs(o - lastPhase[k]) > 0.02) {
      phases[k].style.opacity = o.toFixed(2);
      lastPhase[k] = o;
    }
  }
}

function currentProgress() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  return range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
}

let lastP = -1;
let needsDraw = true;

function frame() {
  const p = currentProgress();
  if (needsDraw || Math.abs(p - lastP) > DRAW_EPSILON) {
    drawScene(p);
    lastP = p;
    needsDraw = false;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  needsDraw = true;
});

layout();
drawScene(currentProgress());
lastP = currentProgress();
requestAnimationFrame(frame);

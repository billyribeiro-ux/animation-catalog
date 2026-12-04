/**
 * Seasons turn on a single silhouette tree.
 *
 * The whole hero is a pure function of scroll progress drawn on canvas: the sky, hills and
 * ground crossfade between four seasonal palettes, a procedurally grown tree swaps its
 * canopy (blossom, full leaf, autumn colour, bare with snow caps), and petals, leaves and
 * snow fall as the scrub advances. There is no clock and no animation loop, so every frame
 * settles the moment the scroll does.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the scene lags behind the scroll
const BOUNDARIES = [0.15, 0.38, 0.65]; // spring | summer | autumn | winter switches
const BLEND = 0.055; // scroll width of the crossfade between seasons
const PARTICLES = 72; // falling petals + leaves + snowflakes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const words = [...document.querySelectorAll('[data-word]')];
const monthEl = document.querySelector('[data-month]');
const dayEl = document.querySelector('[data-day]');
const tempEl = document.querySelector('[data-temp]');
const noteEl = document.querySelector('[data-note]');
const fill = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const SEASONS = [
  {
    skyTop: '#f4e3ea', skyMid: '#f9efe0', horizon: '#e7f0dd',
    hillFar: '#cfe0c2', hillNear: '#b5d0a8', ground: '#90b878',
    canopy: ['#e8a9bd', '#f6d5e0', '#d98aa8'], sun: '#fff2e3', sunAlpha: 0.55,
  },
  {
    skyTop: '#a8cfe8', skyMid: '#cfe6ea', horizon: '#f2f0d8',
    hillFar: '#9fbf8f', hillNear: '#7ea86f', ground: '#5f964f',
    canopy: ['#4f8a3e', '#6aa54f', '#3d6e33'], sun: '#fff6cc', sunAlpha: 0.9,
  },
  {
    skyTop: '#e8c9a4', skyMid: '#f2ddb8', horizon: '#f6ecd4',
    hillFar: '#d9b184', hillNear: '#c0956a', ground: '#c19158',
    canopy: ['#d97e2e', '#c8552a', '#e8a83c'], sun: '#ffb26b', sunAlpha: 0.8,
  },
  {
    skyTop: '#ccd6e2', skyMid: '#e2e8ee', horizon: '#f2f4f6',
    hillFar: '#dfe6ec', hillNear: '#eef2f5', ground: '#f2f5f8',
    canopy: ['#ffffff', '#f2f6fa', '#dfe8ef'], sun: '#ffffff', sunAlpha: 0.15,
  },
].map((season) => {
  const out = { sun: hex(season.sun), sunAlpha: season.sunAlpha };
  for (const key of ['skyTop', 'skyMid', 'horizon', 'hillFar', 'hillNear', 'ground']) out[key] = hex(season[key]);
  out.canopy = season.canopy.map(hex);
  return out;
});
const CANOPY_SCALE = [0.75, 1.2, 1.0, 0]; // canopy size per season
const INK = '#2a251d';

// Season weights: each season holds 1 between its boundaries and crossfades over BLEND.
function seasonWeights(p) {
  return [0, 1, 2, 3].map((k) => {
    const lo = k === 0 ? -1 : BOUNDARIES[k - 1];
    const hi = k === 3 ? 2 : BOUNDARIES[k];
    return clamp01((p - lo) / BLEND) * clamp01((hi - p) / BLEND);
  });
}
const mix = (weights, pick) => {
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const c = [0, 1, 2];
  c.forEach((i) => {
    c[i] = weights.reduce((sum, w, k) => sum + w * pick(SEASONS[k])[i], 0) / total;
  });
  return `rgb(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0})`;
};
const mixN = (weights, pick) => {
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.reduce((sum, w, k) => sum + w * pick(SEASONS[k]), 0) / total;
};

// --- Procedural tree: tapered curved segments, tips become canopy clusters --------------------
const segments = [];
const clusters = [];
(function buildTree() {
  const rand = rng(17);
  const grow = (x, y, angle, len, width, depth) => {
    const bend = (rand() - 0.5) * 0.5;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    const cx = x + Math.cos(angle + bend) * len * 0.55;
    const cy = y + Math.sin(angle + bend) * len * 0.55;
    segments.push({ x1: x, y1: y, cx, cy, x2, y2, w: width });
    if (depth === 0) {
      if (y2 < 0.7 && !clusters.some((c) => Math.abs(c.x - x2) < 0.05 && Math.abs(c.y - y2) < 0.05)) {
        const rand2 = rng(100 + clusters.length * 7);
        clusters.push({
          x: x2, y: y2,
          top: clamp01((0.7 - y2) / 0.45),
          jitter: rand2() * 2 - 1,
          puffs: Array.from({ length: 5 }, () => [(rand2() - 0.5) * 1.6, (rand2() - 0.5) * 1.2, 0.55 + rand2() * 0.5]),
          dots: Array.from({ length: 3 }, () => [(rand2() - 0.5) * 2, (rand2() - 0.5) * 1.6]),
        });
      }
      return;
    }
    const children = rand() < 0.82 ? 2 : 3;
    for (let i = 0; i < children; i++) {
      const spread = (i - (children - 1) / 2) * (0.5 + rand() * 0.35) + (rand() - 0.5) * 0.3;
      const up = -Math.PI / 2;
      const childAngle = angle + spread + (up - (angle + spread)) * 0.18;
      grow(x2, y2, childAngle, len * (0.66 + rand() * 0.12), width * 0.62, depth - 1);
    }
  };
  grow(0.62, 0.8, -Math.PI / 2 + 0.04, 0.17, 0.02, 5);
})();

// --- Static landscape contours, in fractions of the stage -------------------------------------
const FAR_HILL = [[0, 0.66], [0.3, 0.6], [0.62, 0.65], [1, 0.61]];
const NEAR_HILL = [[0, 0.72], [0.4, 0.68], [0.7, 0.71], [1, 0.69]];
const GROUND = [[0, 0.8], [0.22, 0.775], [0.5, 0.79], [0.75, 0.762], [1, 0.786]];
const groundYat = (fx) => {
  for (let i = 1; i < GROUND.length; i++) {
    if (fx <= GROUND[i][0]) {
      const [x0, y0] = GROUND[i - 1];
      const [x1, y1] = GROUND[i];
      return y0 + ((fx - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return GROUND[GROUND.length - 1][1];
};
const grassRand = rng(51);
const grass = Array.from({ length: 26 }, (_, i) => ({
  x: 0.04 + (i / 25) * 0.92,
  h: 10 + grassRand() * 16,
  flower: grassRand() < 0.45,
  lean: (grassRand() - 0.5) * 0.8,
}));

// --- Falling particles: petals, leaves, snow ---------------------------------------------------
const PARTICLE_TYPES = [
  { type: 'petal', season: 0, from: 0.0, to: 0.2 },
  { type: 'leaf', season: 2, from: 0.42, to: 0.66 },
  { type: 'snow', season: 3, from: 0.68, to: 1.0 },
];
const particleRand = rng(29);
const LEAF_COLORS = ['#c8552a', '#d97e2e', '#e8a83c'].map(hex);
const particles = Array.from({ length: PARTICLES }, (_, i) => {
  const meta = PARTICLE_TYPES[i % 3];
  return {
    ...meta,
    x0: 0.3 + particleRand() * 0.62,
    y0: 0.14 + particleRand() * 0.16,
    phase: particleRand(),
    sway: 0.015 + particleRand() * 0.045,
    size: meta.type === 'snow' ? 1.4 + particleRand() * 1.6 : 3 + particleRand() * 3,
    color: meta.type === 'leaf' ? LEAF_COLORS[i % 3] : meta.type === 'petal' ? hex('#f6cfdd') : hex('#ffffff'),
  };
});

const DATE_KEYS = [
  { p: 0, month: 'Apr', day: 12, temp: 14 },
  { p: 0.265, month: 'Jul', day: 8, temp: 26 },
  { p: 0.515, month: 'Oct', day: 14, temp: 12 },
  { p: 0.825, month: 'Dec', day: 21, temp: -3 },
  { p: 1.0, month: 'Dec', day: 28, temp: -6 },
];
const NOTES = ['petals lifting off the ridge', 'canopy at full leaf', 'the whole ridge turning', 'first settling snow'];

let width = 1;
let height = 1;
let lastProgress = 0;

function trace(pts) {
  const P = pts.map(([x, y]) => [x * width, y * height]);
  ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length - 1; i++) {
    const mx = (P[i][0] + P[i + 1][0]) / 2;
    const my = (P[i][1] + P[i + 1][1]) / 2;
    ctx.quadraticCurveTo(P[i][0], P[i][1], mx, my);
  }
  ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
}

function draw(p) {
  lastProgress = p;
  const w = seasonWeights(p);
  const ref = Math.min(width, height);
  const sunX = 0.82 * width;
  const sunY = 0.2 * height;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, mix(w, (s) => s.skyTop));
  sky.addColorStop(0.55, mix(w, (s) => s.skyMid));
  sky.addColorStop(0.85, mix(w, (s) => s.horizon));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Sun
  const sunAlpha = mixN(w, (s) => s.sunAlpha);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, ref * 0.28);
  const sunRGB = w.reduce(([r, g, b, t], wk, k) => {
    const c = SEASONS[k].sun;
    return [r + c[0] * wk, g + c[1] * wk, b + c[2] * wk, t + wk];
  }, [0, 0, 0, 0]);
  const sr = Math.round(sunRGB[0] / (sunRGB[3] || 1));
  const sg = Math.round(sunRGB[1] / (sunRGB[3] || 1));
  const sb = Math.round(sunRGB[2] / (sunRGB[3] || 1));
  glow.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, ${sunAlpha})`);
  glow.addColorStop(0.25, `rgba(${sr}, ${sg}, ${sb}, ${0.35 * sunAlpha})`);
  glow.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - ref * 0.3, sunY - ref * 0.3, ref * 0.6, ref * 0.6);
  ctx.globalAlpha = sunAlpha;
  ctx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
  ctx.beginPath();
  ctx.arc(sunX, sunY, ref * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Hills and ground
  ctx.fillStyle = mix(w, (s) => s.hillFar);
  ctx.beginPath();
  trace(FAR_HILL);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  ctx.fillStyle = mix(w, (s) => s.hillNear);
  ctx.beginPath();
  trace(NEAR_HILL);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  ctx.fillStyle = mix(w, (s) => s.ground);
  ctx.beginPath();
  trace(GROUND);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();

  // Winter: a crisp snow line settling along the ground contour
  if (w[3] > 0.02) {
    ctx.strokeStyle = `rgba(255,255,255,${0.9 * w[3]})`;
    ctx.lineWidth = 10 * w[3] + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    trace(GROUND);
    ctx.stroke();
  }

  // Spring grass and flowers
  if (w[0] > 0.02) {
    ctx.strokeStyle = `rgba(74, 122, 58, ${0.85 * w[0]})`;
    ctx.fillStyle = `rgba(240, 214, 224, ${0.9 * w[0]})`;
    ctx.lineWidth = 2;
    for (const tuft of grass) {
      const x = tuft.x * width;
      const y = groundYat(tuft.x) * height + 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + tuft.lean * 6, y - tuft.h * 0.6, x + tuft.lean * 12, y - tuft.h);
      ctx.stroke();
      if (tuft.flower) {
        ctx.beginPath();
        ctx.arc(x + tuft.lean * 12, y - tuft.h - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Tree silhouette
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  for (const seg of segments) {
    ctx.lineWidth = Math.max(1.2, seg.w * height);
    ctx.beginPath();
    ctx.moveTo(seg.x1 * width, seg.y1 * height);
    ctx.quadraticCurveTo(seg.cx * width, seg.cy * height, seg.x2 * width, seg.y2 * height);
    ctx.stroke();
  }

  // Canopy: clusters sized and coloured by the season mix
  const canopyR = 0.05 * ref * mixN(w, (s, k) => CANOPY_SCALE[k]);
  if (canopyR > 2) {
    for (const cluster of clusters) {
      const shifted = [...w];
      // Nudge the colour away from the base palette per cluster for depth.
      shifted[1] = Math.max(0, shifted[1] + cluster.jitter * 0.3);
      const color = mix(shifted, (s) => s.canopy[cluster.jitter > 0 ? 1 : 2]);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = color;
      for (const [dx, dy, rs] of cluster.puffs) {
        ctx.beginPath();
        ctx.arc(cluster.x * width + dx * canopyR, cluster.y * height + dy * canopyR, canopyR * rs, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Winter snow caps on the upper branches
  if (w[3] > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${0.95 * w[3]})`;
    for (const cluster of clusters) {
      if (cluster.top < 0.45) continue;
      ctx.beginPath();
      ctx.arc(cluster.x * width, cluster.y * height - 2, (0.026 * ref) * cluster.top, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Spring blossom dots
  if (w[0] > 0.02 && canopyR > 2) {
    ctx.fillStyle = `rgba(251, 240, 243, ${0.95 * w[0]})`;
    for (const cluster of clusters) {
      for (const [dx, dy] of cluster.dots) {
        ctx.beginPath();
        ctx.arc(cluster.x * width + dx * canopyR, cluster.y * height + dy * canopyR, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Falling petals, leaves and snow — each particle owns a season window.
  for (const particle of particles) {
    const weight = w[particle.season];
    if (weight < 0.02) continue;
    const local = (particle.phase + (p - particle.from) / (particle.to - particle.from)) % 1;
    const env = Math.sin(local * Math.PI);
    if (env <= 0.01) continue;
    const x = (particle.x0 + Math.sin(local * 9 + particle.phase * 12) * particle.sway) * width;
    const y = (particle.y0 + local * 0.58) * height;
    const [r, g, b] = particle.color;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${env * weight})`;
    if (particle.type === 'snow') {
      ctx.beginPath();
      ctx.arc(x, y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(local * 4 + particle.phase * 6);
      ctx.beginPath();
      ctx.ellipse(0, 0, particle.size * 1.6, particle.size * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function updateHud(p) {
  const w = seasonWeights(p);
  words.forEach((word, k) => gsap.set(word, { autoAlpha: w[k], yPercent: (1 - w[k]) * 12 }));

  const active = w.indexOf(Math.max(...w));
  noteEl.textContent = NOTES[active];

  let a = DATE_KEYS[0];
  let b = DATE_KEYS[DATE_KEYS.length - 1];
  for (let i = 1; i < DATE_KEYS.length; i++) {
    if (p <= DATE_KEYS[i].p) {
      a = DATE_KEYS[i - 1];
      b = DATE_KEYS[i];
      break;
    }
  }
  const t = (p - a.p) / (b.p - a.p || 1);
  monthEl.textContent = a.month;
  dayEl.textContent = Math.round(a.day + (b.day - a.day) * t);
  tempEl.textContent = Math.round(a.temp + (b.temp - a.temp) * t);
  gsap.set(fill, { scaleX: p });
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw(lastProgress);
}

new ResizeObserver(resize).observe(stage);
resize();

gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      draw(self.progress);
      updateHud(self.progress);
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

draw(0);
updateHud(0);

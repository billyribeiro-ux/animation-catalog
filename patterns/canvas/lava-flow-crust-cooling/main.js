/**
 * Lava flowing downhill, cooling into crust plates.
 *
 * A cellular flow: thickness pours from a surging vent and runs downhill over a noise
 * terrain, hot cells cooling through a blackbody ramp into dark crust. Crust is divided into
 * Voronoi plates; where plates meet, the seams keep glowing for a while after burial, and
 * fresh hot inflow re-melts crust so plates break apart as the front advances. The state is
 * rendered into a 192×108 ImageData buffer and scaled up with smoothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GW = 192; // sim columns
const GH = 108; // sim rows
const SIM_DT = 1 / 30; // fixed simulation step
const MAX_STEPS = 3; // sim steps per frame at most
const FLOW = 0.16; // flux gain downhill
const COOL = 0.9925; // temperature kept per step
const RAD = 0.0022; // radiative loss per step
const CRUST_T = 0.26; // below this temperature a cell is crust
const SURGE_EVERY = 2.4; // seconds between vent surges
const PLATES = 30; // Voronoi crust plates
const EMBER_MAX = 60; // live ember particles
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const crustOut = document.querySelector('[data-crust]');
const ventOut = document.querySelector('[data-vent]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = GW * GH;
const terr = new Float32Array(N);
const h = new Float32Array(N);
const h2 = new Float32Array(N);
const temp = new Float32Array(N);
const glow = new Float32Array(N);
const heatIn = new Float32Array(N);
const plate = new Uint8Array(N);
const plateShade = new Float32Array(PLATES);
const rockC = new Uint8Array(N * 3);
const sources = [];
const seeds = [];
const embers = [];
const path = [];

let W = 1;
let H = 1;
let simCanvas = document.createElement('canvas');
let simCtx = simCanvas.getContext('2d');
let img = null;
let vignette = null;
let glowSprite = null;
let simT = 0;
let crustPct = 0;

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (t0(a)) >>> 15, 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  function t0(x) {
    return x;
  }
}

function hash2(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  return (
    hash2(xi, yi) * (1 - sx) * (1 - sy) +
    hash2(xi + 1, yi) * sx * (1 - sy) +
    hash2(xi, yi + 1) * (1 - sx) * sy +
    hash2(xi + 1, yi + 1) * sx * sy
  );
}

// blackbody-ish ramp LUT for hot lava
const LUT = [];
{
  const stops = [
    [1.0, [255, 246, 220]],
    [0.85, [255, 214, 84]],
    [0.6, [255, 150, 40]],
    [0.42, [230, 84, 26]],
    [CRUST_T, [130, 36, 14]],
  ];
  for (let k = 0; k < 64; k++) {
    const tp = (k / 63) * 1.0;
    let c = stops[stops.length - 1][1];
    for (let s = 0; s < stops.length - 1; s++) {
      const [t0, c0] = stops[s];
      const [t1, c1] = stops[s + 1];
      if (tp <= t0 && tp >= t1) {
        const f = (t0 - tp) / (t0 - t1 || 1);
        c = [
          c0[0] + (c1[0] - c0[0]) * f,
          c0[1] + (c1[1] - c0[1]) * f,
          c0[2] + (c1[2] - c0[2]) * f,
        ];
        break;
      }
    }
    LUT.push([Math.round(c[0]), Math.round(c[1]), Math.round(c[2])]);
  }
}

function initSim() {
  const rng = mulberry(5);
  for (let p = 0; p < PLATES; p++) {
    seeds.push({ x: rng() * GW, y: rng() * GH });
    plateShade[p] = rng();
  }
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const id = j * GW + i;
      terr[id] =
        (i / GW) * 30 + (j / GH) * 52 + vnoise(i * 0.05, j * 0.05) * 8 + vnoise(i * 0.13 + 7, j * 0.13 + 3) * 3;
      let best = 0;
      let bd = 1e9;
      for (let p = 0; p < PLATES; p++) {
        const dx = i - seeds[p].x;
        const dy = j - seeds[p].y;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      plate[id] = best;
      const iu = Math.max(0, i - 1);
      const ju = Math.max(0, j - 1);
      const grad = terr[id] - terr[ju * GW + iu];
      const light = Math.max(0.6, Math.min(1.3, 1.05 - grad * 0.09));
      rockC[id * 3] = Math.round(46 * light);
      rockC[id * 3 + 1] = Math.round(38 * light);
      rockC[id * 3 + 2] = Math.round(32 * light);
    }
  }
  // pre-fill a winding channel downhill from the vent so the first paint is a live river
  let x = Math.round(GW * 0.14);
  let y = Math.round(GH * 0.16);
  const total = 150;
  for (let step = 0; step < total; step++) {
    const frac = step / total;
    path.push({ x, y, frac });
    for (let dj = -2; dj <= 2; dj++) {
      for (let di = -2; di <= 2; di++) {
        const ii = x + di;
        const jj = y + dj;
        if (ii < 1 || ii >= GW - 1 || jj < 1 || jj >= GH - 1) continue;
        if (di * di + dj * dj > 6.5) continue;
        const id = jj * GW + ii;
        h[id] = Math.max(h[id], 1.25 - frac * 0.8);
        temp[id] = Math.max(temp[id], Math.min(1, 1.04 - frac * 0.78));
        glow[id] = Math.max(glow[id], temp[id]);
      }
    }
    if (step === 40 || step === 95) {
      for (let dj = -5; dj <= 5; dj++) {
        for (let di = -5; di <= 5; di++) {
          const ii = x + di;
          const jj = y + dj;
          if (ii < 1 || ii >= GW - 1 || jj < 1 || jj >= GH - 1) continue;
          if (di * di + dj * dj > 22) continue;
          const id = jj * GW + ii;
          h[id] = Math.max(h[id], 1.1 - frac * 0.6);
          temp[id] = Math.max(temp[id], 0.95 - frac * 0.6);
        }
      }
    }
    x += 1;
    y += rng() < 0.58 ? 1 : rng() < 0.4 ? 0 : -1;
    y = Math.max(2, Math.min(GH - 3, y));
    if (x >= GW - 4 || y >= GH - 3) break;
  }
  const sx = Math.round(GW * 0.14);
  const sy = Math.round(GH * 0.16);
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      sources.push((sy + dj) * GW + (sx + di));
    }
  }
}

function substep() {
  const surge = 0.4 + 1.35 * Math.pow(Math.max(0, Math.sin((simT % SURGE_EVERY) / SURGE_EVERY * Math.PI)), 2);
  h2.set(h);
  heatIn.fill(0);
  for (const s of sources) {
    h[s] += 0.5 * surge;
    temp[s] = 1;
    glow[s] = 1;
  }
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const id = j * GW + i;
      const hc = h[id];
      if (hc <= 0.005) continue;
      const myH = terr[id] + hc;
      const visc = 0.25 + temp[id] * temp[id] * 1.5;
      for (let dir = 0; dir < 4; dir++) {
        const ii = i + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
        const jj = j + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
        if (ii < 0 || ii >= GW || jj < 0 || jj >= GH) continue;
        const nid = jj * GW + ii;
        const dh = myH - (terr[nid] + h[nid]);
        if (dh <= 0.001) continue;
        const f = Math.min(hc * 0.26, dh * FLOW * visc);
        h2[id] -= f;
        h2[nid] += f;
        if (temp[id] > heatIn[nid]) heatIn[nid] = temp[id];
      }
    }
  }
  for (let id = 0; id < N; id++) {
    h[id] = h2[id];
    if (heatIn[id] > 0.55 && temp[id] < 0.9) temp[id] = 0.9;
    temp[id] = Math.max(0, temp[id] * COOL - RAD);
    if (temp[id] > 0.5) glow[id] = temp[id];
    else glow[id] *= 0.9985;
  }
  simT += SIM_DT;
}

function renderSim() {
  const d = img.data;
  let o = 0;
  let lavaCells = 0;
  let crustCells = 0;
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const id = j * GW + i;
      const hc = h[id];
      let r;
      let g;
      let b;
      if (hc > 0.02) {
        lavaCells++;
        const tp = temp[id];
        if (tp > CRUST_T) {
          const c = LUT[Math.min(63, Math.round(tp * 63))];
          r = c[0];
          g = c[1];
          b = c[2];
        } else {
          crustCells++;
          const sh = 0.75 + plateShade[plate[id]] * 0.55;
          r = 26 * sh;
          g = 20 * sh;
          b = 19 * sh;
          const pl = plate[id];
          const left = i > 0 ? plate[id - 1] : pl;
          const up = j > 0 ? plate[id - GW] : pl;
          if ((left !== pl || up !== pl) && glow[id] > 0.04) {
            const gl = Math.min(1, glow[id]);
            r += (255 - r) * gl * 0.85;
            g += (150 - g) * gl * 0.85;
            b += (60 - b) * gl * 0.85;
          }
        }
      } else {
        r = rockC[id * 3];
        g = rockC[id * 3 + 1];
        b = rockC[id * 3 + 2];
      }
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
      o += 4;
    }
  }
  simCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(simCanvas, 0, 0, W, H);
  ctx.drawImage(vignette, 0, 0, W, H);
  if ((lavaCells && crustCells) && lavaCells > 100) crustPct = crustCells / lavaCells;
  return { lavaCells, crustCells };
}

function spawnEmbers() {
  for (let k = 0; k < 6 && embers.length < EMBER_MAX; k++) {
    const id = Math.floor(Math.random() * N);
    if (temp[id] > 0.7 && h[id] > 0.05) {
      embers.push({
        x: ((id % GW) + 0.5) / GW * W,
        y: (Math.floor(id / GW) + 0.5) / GH * H,
        vx: (Math.random() - 0.5) * 14,
        vy: -(30 + Math.random() * 42),
        life: 1.2 + Math.random() * 0.7,
        max: 1.9,
      });
    }
  }
}

function drawEmbers(dt, t) {
  for (let k = embers.length - 1; k >= 0; k--) {
    const p = embers[k];
    p.life -= dt;
    if (p.life <= 0) {
      embers.splice(k, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(t * 5 + p.y * 0.05) * 10) * dt;
    p.y += p.vy * dt;
    ctx.fillStyle = `rgba(255, 176, 88, ${Math.min(1, p.life / p.max) * 1.6})`;
    ctx.fillRect(p.x, p.y, 2.2, 2.2);
  }
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vignette = document.createElement('canvas');
  vignette.width = Math.max(2, Math.round(W / 2));
  vignette.height = Math.max(2, Math.round(H / 2));
  const g = vignette.getContext('2d');
  const vg = g.createRadialGradient(W / 4, H / 4, H * 0.15, W / 4, H / 4, Math.max(W, H) / 2 * 0.75);
  vg.addColorStop(0, 'rgba(10, 6, 4, 0)');
  vg.addColorStop(1, 'rgba(10, 6, 4, 0.5)');
  g.fillStyle = vg;
  g.fillRect(0, 0, vignette.width, vignette.height);
  glowSprite = document.createElement('canvas');
  glowSprite.width = 160;
  glowSprite.height = 160;
  const gg = glowSprite.getContext('2d');
  const rg = gg.createRadialGradient(80, 80, 0, 80, 80, 80);
  rg.addColorStop(0, 'rgba(255, 170, 60, 0.6)');
  rg.addColorStop(0.4, 'rgba(255, 110, 30, 0.22)');
  rg.addColorStop(1, 'rgba(255, 110, 30, 0)');
  gg.fillStyle = rg;
  gg.fillRect(0, 0, 160, 160);
}

let last = 0;
let acc = 0;
let frameCount = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, last ? t - last : SIM_DT);
  last = t;
  acc += dt;
  let steps = 0;
  while (acc >= SIM_DT && steps < MAX_STEPS) {
    substep();
    acc -= SIM_DT;
    steps++;
  }
  renderSim();
  const sx = (GW * 0.14 + 0.5) / GW * W;
  const sy = (GH * 0.16 + 0.5) / GH * H;
  const surge = Math.max(0, Math.sin((simT % SURGE_EVERY) / SURGE_EVERY * Math.PI));
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5 + surge * 0.35;
  ctx.drawImage(glowSprite, sx - 110, sy - 110, 220, 220);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  spawnEmbers();
  drawEmbers(dt, t);
  frameCount++;
  if (frameCount % 20 === 0) {
    crustOut.textContent = Math.round(crustPct * 100) + '%';
    ventOut.textContent = surge > 0.75 ? 'SURGE' : 'STEADY';
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
simCanvas.width = GW;
simCanvas.height = GH;
img = simCtx.createImageData(GW, GH);
initSim();
for (let k = 0; k < 80; k++) substep();
renderSim();
requestAnimationFrame(frame);

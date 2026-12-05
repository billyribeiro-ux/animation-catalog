/**
 * Stable-fluids ink stir.
 *
 * A Jos Stam style solver on a coarse grid: forces are splatted by the pointer and by three
 * ambient emitters, velocity is advected semi-Lagrangian, curl is re-injected with vorticity
 * confinement, and a Jacobi pressure solve keeps the field incompressible. Three dye channels
 * ride the same field and are tone-mapped into a luminous image.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 12; // screen px per fluid cell at the reference width
const SIM_DT = 1 / 60; // fixed physics step, seconds
const JACOBI = 12; // pressure solve iterations
const VORTICITY = 9.5; // curl re-injection strength
const DYE_DECAY = 0.955; // dye kept per step
const FLOW_DECAY = 0.985; // velocity kept per step
const SPLAT_RADIUS = 3.8; // pointer splat radius, cells
const SPLAT_FORCE = 0.26; // share of pointer velocity given to the field
const SPLAT_DYE = 0.18; // ink released per pointer splat
const EXPOSURE = 0.7; // tone-map gain on the dye
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const vortOut = document.querySelector('[data-vort]');
const splatsOut = document.querySelector('[data-splats]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let GW = 1;
let GH = 1;
let NC = 0;
let u;
let v;
let u2;
let v2;
let p;
let divField;
let curlF;
let dr;
let dg;
let db;
let dr2;
let dg2;
let db2;
const off = document.createElement('canvas');
const octx = off.getContext('2d');
let img = null;

let splats = 0;
let hueBase = 24;
const pending = [];

const pointer = { x: -9999, y: -9999, lastT: 0 };

function allocate() {
  u = new Float32Array(NC);
  v = new Float32Array(NC);
  u2 = new Float32Array(NC);
  v2 = new Float32Array(NC);
  p = new Float32Array(NC);
  divField = new Float32Array(NC);
  curlF = new Float32Array(NC);
  dr = new Float32Array(NC);
  dg = new Float32Array(NC);
  db = new Float32Array(NC);
  dr2 = new Float32Array(NC);
  dg2 = new Float32Array(NC);
  db2 = new Float32Array(NC);
}

function sample(f, x, y) {
  x = Math.max(0, Math.min(GW - 1.001, x));
  y = Math.max(0, Math.min(GH - 1.001, y));
  const x0 = x | 0;
  const y0 = y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const i = x0 + y0 * GW;
  const a = f[i];
  const b = f[i + 1];
  const c = f[i + GW];
  const d = f[i + GW + 1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function advect(dst, src, decay) {
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = x + y * GW;
      dst[i] = sample(src, x - u[i] * SIM_DT, y - v[i] * SIM_DT) * decay;
    }
  }
}

function vorticityConfinement() {
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = x + y * GW;
      curlF[i] = 0.5 * (v[i + 1] - v[i - 1] - (u[i + GW] - u[i - GW]));
    }
  }
  for (let y = 2; y < GH - 2; y++) {
    for (let x = 2; x < GW - 2; x++) {
      const i = x + y * GW;
      const dxw = 0.5 * (Math.abs(curlF[i + 1]) - Math.abs(curlF[i - 1]));
      const dyw = 0.5 * (Math.abs(curlF[i + GW]) - Math.abs(curlF[i - GW]));
      const len = Math.hypot(dxw, dyw) + 1e-5;
      const w = curlF[i] * VORTICITY * SIM_DT;
      u[i] += (dyw / len) * w;
      v[i] -= (dxw / len) * w;
    }
  }
}

function project() {
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = x + y * GW;
      divField[i] = 0.5 * (u[i + 1] - u[i - 1] + v[i + GW] - v[i - GW]);
    }
  }
  p.fill(0);
  for (let k = 0; k < JACOBI; k++) {
    for (let y = 1; y < GH - 1; y++) {
      for (let x = 1; x < GW - 1; x++) {
        const i = x + y * GW;
        p[i] = (p[i - 1] + p[i + 1] + p[i - GW] + p[i + GW] - divField[i]) * 0.25;
      }
    }
  }
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = x + y * GW;
      u[i] -= 0.5 * (p[i + 1] - p[i - 1]);
      v[i] -= 0.5 * (p[i + GW] - p[i - GW]);
    }
  }
}

const EMITTERS = [
  { speed: 0.42, phase: 0.0, rx: 0.3, ry: 0.22, hue: 12 },
  { speed: 0.31, phase: 2.1, rx: 0.34, ry: 0.27, hue: 172 },
  { speed: 0.5, phase: 4.2, rx: 0.24, ry: 0.29, hue: 288 },
];

function emit(t) {
  for (let k = 0; k < EMITTERS.length; k++) {
    const em = EMITTERS[k];
    const a = t * em.speed + em.phase;
    const cx = GW * (0.5 + Math.cos(a) * em.rx);
    const cy = GH * (0.52 + Math.sin(a * 1.3 + em.phase) * em.ry);
    const tx = -Math.sin(a);
    const ty = Math.cos(a);
    const hue = (t * 26 + em.hue) % 360;
    const [r, g, b] = hsl(hue, 0.85, 0.6);
    const R = 3.4;
    const x0 = Math.max(1, (cx - R * 2) | 0);
    const x1 = Math.min(GW - 2, (cx + R * 2) | 0);
    const y0 = Math.max(1, (cy - R * 2) | 0);
    const y1 = Math.min(GH - 2, (cy + R * 2) | 0);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const fall = Math.exp(-(dx * dx + dy * dy) / (R * R));
        const i = x + y * GW;
        u[i] += tx * 80 * fall * SIM_DT;
        v[i] += ty * 80 * fall * SIM_DT;
        dr[i] += r * fall * 0.022;
        dg[i] += g * fall * 0.022;
        db[i] += b * fall * 0.022;
      }
    }
  }
}

function splat(cx, cy, vx, vy, hue) {
  const [r, g, b] = hsl(hue, 0.88, 0.58);
  const R = SPLAT_RADIUS * 2;
  const x0 = Math.max(1, (cx - R) | 0);
  const x1 = Math.min(GW - 2, (cx + R) | 0);
  const y0 = Math.max(1, (cy - R) | 0);
  const y1 = Math.min(GH - 2, (cy + R) | 0);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const fall = Math.exp(-(dx * dx + dy * dy) / (SPLAT_RADIUS * SPLAT_RADIUS));
      const i = x + y * GW;
      u[i] += vx * SPLAT_FORCE * fall;
      v[i] += vy * SPLAT_FORCE * fall;
      dr[i] += r * SPLAT_DYE * fall;
      dg[i] += g * SPLAT_DYE * fall;
      db[i] += b * SPLAT_DYE * fall;
    }
  }
  splats++;
}

function clampFields() {
  for (let i = 0; i < NC; i++) {
    u[i] = Math.max(-180, Math.min(180, u[i]));
    v[i] = Math.max(-180, Math.min(180, v[i]));
  }
}

function walls() {
  for (let x = 0; x < GW; x++) {
    u[x] = 0;
    v[x] = 0;
    u[x + (GH - 1) * GW] = 0;
    v[x + (GH - 1) * GW] = 0;
  }
  for (let y = 0; y < GH; y++) {
    u[y * GW] = 0;
    v[y * GW] = 0;
    u[GW - 1 + y * GW] = 0;
    v[GW - 1 + y * GW] = 0;
  }
}

function simulate(t) {
  emit(t);
  for (const s of pending.splice(0, pending.length)) splat(s.x, s.y, s.vx, s.vy, s.hue);
  clampFields();
  vorticityConfinement();
  advect(u2, u, FLOW_DECAY);
  advect(v2, v, FLOW_DECAY);
  [u, u2] = [u2, u];
  [v, v2] = [v2, v];
  project();
  walls();
  advect(dr2, dr, DYE_DECAY);
  advect(dg2, dg, DYE_DECAY);
  advect(db2, db, DYE_DECAY);
  [dr, dr2] = [dr2, dr];
  [dg, dg2] = [dg2, dg];
  [db, db2] = [db2, db];
}

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const scale = Math.min(1, W / 1280);
  const cell = Math.max(8, Math.round(CELL * scale));
  GW = Math.max(24, Math.round(W / cell));
  GH = Math.max(16, Math.round(H / cell));
  NC = GW * GH;
  off.width = GW;
  off.height = GH;
  img = octx.createImageData(GW, GH);
  allocate();
}

function render() {
  const data = img.data;
  for (let i = 0; i < NC; i++) {
    const j = i * 4;
    // Hue-preserving tone map: scale by the strongest channel so dense ink
    // saturates to its own colour instead of clipping to white.
    const m = Math.max(dr[i], dg[i], db[i], 1e-4);
    const scale = (1 - Math.exp(-m * EXPOSURE)) / m;
    data[j] = Math.min(255, dr[i] * scale * 255 + 7);
    data[j + 1] = Math.min(255, dg[i] * scale * 255 + 9);
    data[j + 2] = Math.min(255, db[i] * scale * 255 + 18);
    data[j + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(off, 0, 0, W, H);
}

let frameCount = 0;

function frame(now) {
  const t = now / 1000;
  simulate(t);
  render();
  frameCount++;
  if (frameCount % 14 === 0) {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < NC; i += 7) {
      sum += Math.abs(curlF[i]);
      n++;
    }
    vortOut.textContent = ((sum / (n || 1)) * 9).toFixed(2);
    splatsOut.textContent = String(splats);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  if (pointer.x > -9000) {
    const scale = W / GW;
    pending.push({
      x: event.clientX / scale,
      y: event.clientY / scale,
      vx: Math.max(-600, Math.min(600, (event.clientX - pointer.x) / dt / scale)),
      vy: Math.max(-600, Math.min(600, (event.clientY - pointer.y) / dt / scale)),
      hue: hueBase,
    });
    hueBase = (hueBase + 24) % 360;
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', () => {
  layout();
  // A fresh grid starts empty; seed a few bursts so the page never looks blank.
  for (let k = 0; k < 4; k++) {
    splat(GW * (0.3 + 0.4 * Math.random()), GH * (0.3 + 0.4 * Math.random()), 0, 0, hueBase);
    hueBase = (hueBase + 90) % 360;
  }
});

layout();
// Warm the sim so the first captured frame already shows colour and curl.
for (let k = 0; k < 4; k++) {
  splat(GW * (0.3 + 0.4 * Math.random()), GH * (0.3 + 0.4 * Math.random()), (Math.random() - 0.5) * 80, (Math.random() - 0.5) * 80, hueBase);
  hueBase = (hueBase + 90) % 360;
}
for (let k = 0; k < 45; k++) simulate(k * SIM_DT);
requestAnimationFrame(frame);

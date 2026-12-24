/**
 * Rayleigh–Taylor instability, drawn as a poster. A heavy amber fluid sits on a light
 * teal one. The interface is a pure function of the clock: seeded modes grow with the
 * linear Rayleigh–Taylor rate (exponential, surface-tension-limited), saturate into
 * descending spikes whose stems pinch narrower with depth, and each tip past the cap
 * threshold grows a rolling vortex cap — a cream spiral that turns as the cap descends.
 * Entrained teal flecks rise into the amber, amber droplets drop out below, and a second
 * generation of small fingers grows between the primaries: the late frames are the mixed
 * state. Everything is derived from t, so the captured stops land on planned beats.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INTERFACE_H = 0.525; // resting interface height, share of frame height
const DEPTH_MAX_H = 0.34; // deepest spike descent, share of frame height
const T_GROWTH = 3.9; // clock time (s) at which primaries reach full depth
const TAU = 0.85; // exponential growth time (s)
const SPIKE_US = [0.42, 0.6, 0.765, 0.915]; // primary spike positions, share of width
const CAP_ON_H = 0.0625; // tip depth that forms a rolling cap
const ROLL_RATE = 3.4; // rad/s of a rolling cap
const SEC_T0 = 4.5; // clock time (s) the second generation of fingers starts
const COLUMNS = 129; // columns sampling the interface
const CREAM = '#f3e9d2';
const AMBER_FLAT = '#cf7d2e';
// ---------------------------------------------------------------------------------------------

const MODE_K = [3.3, 5.1, 7.6, 11.2, 16.4];
const MODE_A0 = [3.5, 2.6, 2.0, 1.5, 1.1];
const MODE_MAX = [18, 14, 11, 8, 6];

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const PHASE = MODE_K.map(() => rnd() * Math.PI * 2);
const DRIFT = MODE_K.map(() => (rnd() - 0.5) * 0.5);
const CRESTS = [];
for (let i = 0; i < SPIKE_US.length - 1; i++) CRESTS.push((SPIKE_US[i] + SPIKE_US[i + 1]) / 2);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chipEl = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const TAU2PI = Math.PI * 2;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pad2 = (n) => String(n).padStart(2, '0');

let W = 1;
let H = 1;
let DPR = 1;
let y0 = 0;
let DMAX = 1;
let RMAX = 1;
let CAP_T0 = 0;
let SEC_CAP_T0 = 0;
let BLOB_D = 1;
let DROP_D = 1;
let lampx = 1;
let amberGrad = null;
let tealGrad = null;
const events = [];
const ys = new Float64Array(COLUMNS);
const t0 = performance.now();

function depth(t) {
  return DMAX * Math.min(1, Math.exp((t - T_GROWTH) / TAU));
}
const timeAt = (d) => T_GROWTH + TAU * Math.log(d / DMAX);

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  y0 = Math.round(H * INTERFACE_H);
  DMAX = DEPTH_MAX_H * H;
  const lambdaU = (SPIKE_US[SPIKE_US.length - 1] - SPIKE_US[0]) / (SPIKE_US.length - 1);
  lampx = lambdaU * W;
  RMAX = lampx * 0.38;
  CAP_T0 = timeAt(CAP_ON_H * H);
  SEC_CAP_T0 = SEC_T0 + 0.75 * Math.log(20 / (0.086 * H));
  BLOB_D = 0.167 * H;
  DROP_D = 0.208 * H;
  amberGrad = ctx.createLinearGradient(0, 0, 0, y0);
  amberGrad.addColorStop(0, '#e09a48');
  amberGrad.addColorStop(1, '#c1762c');
  tealGrad = ctx.createLinearGradient(0, y0, 0, H);
  tealGrad.addColorStop(0, '#137079');
  tealGrad.addColorStop(1, '#0a4e58');
  events.length = 0;
  SPIKE_US.forEach((u, i) => {
    const side = i % 2 ? 1 : -1;
    events.push({ kind: 'blob', u, side, t0: timeAt(BLOB_D), rise: 18 });
    events.push({ kind: 'drop', u, side: -side, t0: timeAt(DROP_D), fall: 12 });
    events.push({ kind: 'drop', u, side, t0: timeAt(DROP_D * 1.18), fall: 10 });
  });
}

function drawCap(cx, cy, r, roll, tilt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.05, r * 0.62, 0, 0, TAU2PI);
  ctx.fillStyle = AMBER_FLAT;
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.stroke();
  ctx.rotate(roll * 0.55);
  ctx.beginPath();
  const turns = 1.8;
  const steps = 44;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * TAU2PI;
    const rad = r * 0.78 * (i / steps);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad * 0.62;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = Math.max(1.2, r * 0.026);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const D = depth(t);
  const sig = 0.05 * (1 - 0.55 * clamp01(D / DMAX));
  const crestA = -Math.min(0.285 * DMAX, 0.3 * D);
  for (let j = 0; j < COLUMNS; j++) {
    const u = j / (COLUMNS - 1);
    let d = 0;
    for (const su of SPIKE_US) {
      const dx = (u - su) / sig;
      d += D * Math.exp(-dx * dx);
      const nx = dx * 2.6;
      d += 0.35 * D * Math.exp(-nx * nx);
    }
    for (const cu of CRESTS) {
      const cx2 = (u - cu) / 0.05;
      d += crestA * Math.exp(-cx2 * cx2);
    }
    const win = 0.22 + 0.78 * smooth(0.14, 0.3, u);
    for (let m = 0; m < MODE_K.length; m++) {
      const amp = Math.min(MODE_MAX[m], MODE_A0[m] * Math.exp(t / 0.9));
      d += amp * win * Math.sin(TAU2PI * MODE_K[m] * u + PHASE[m] + DRIFT[m] * t);
    }
    ys[j] = y0 + d;
  }
  const trace = (shift, from, to) => {
    ctx.moveTo(0, ys[0] + shift);
    for (let j = 1; j < COLUMNS; j++) ctx.lineTo((j / (COLUMNS - 1)) * W, ys[j] + shift);
    if (from !== undefined) {
      ctx.lineTo(W, to);
      ctx.lineTo(0, from);
      ctx.closePath();
    }
  };
  // amber above the interface
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, ys[COLUMNS - 1]);
  trace(0, 0, ys[COLUMNS - 1]);
  ctx.fillStyle = amberGrad;
  ctx.fill();
  // teal below
  ctx.beginPath();
  trace(0);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = tealGrad;
  ctx.fill();
  // parallel contour lines and the cream interface
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  trace(-20);
  ctx.stroke();
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  trace(18);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3;
  ctx.beginPath();
  trace(0);
  ctx.stroke();
  // crest curls
  ctx.strokeStyle = CREAM;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 2;
  for (const cu of CRESTS) {
    if (crestA < -34) {
      ctx.beginPath();
      ctx.arc(cu * W, y0 + crestA + 8, 14, Math.PI * 0.15, Math.PI * 0.95);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // rolling caps on the primary spikes
  let fingers = 0;
  SPIKE_US.forEach((su, i) => {
    if (D > CAP_ON_H * H) {
      const r = RMAX * clamp01((D - CAP_ON_H * H) / (DMAX * 0.72 - CAP_ON_H * H));
      const cx = su * W + Math.sin(t * 0.5 + i * 2.1) * 8;
      const cy = y0 + D - r * 0.55;
      drawCap(cx, cy, r, ROLL_RATE * (t - CAP_T0), Math.sin(t * 0.5 + i) * 0.06);
      fingers++;
      // second-generation fingers beside each stem
      const D2 = 0.086 * H * Math.min(1, Math.exp((t - SEC_T0) / 0.75));
      if (t > SEC_T0 && D2 > 8) {
        const r2 = 0.033 * H * clamp01((D2 - 20) / (0.086 * H - 20));
        for (const side of [-1, 1]) {
          drawCap(cx + side * RMAX * 0.72, y0 + D2 * 0.9, r2, 2.2 * (t - SEC_CAP_T0), side * 0.1);
          fingers++;
        }
      }
    }
  });
  // entrained teal flecks rising, amber droplets falling
  for (const e of events) {
    const age = t - e.t0;
    if (age <= 0) continue;
    const x = e.u * W + e.side * RMAX * (e.kind === 'blob' ? 0.85 : 0.45);
    const y = e.kind === 'blob' ? y0 + BLOB_D * 0.5 - e.rise * age : y0 + DROP_D + RMAX * 0.9 + e.fall * age;
    const grow = 0.7 + 0.3 * Math.min(1, age * 2);
    const rx = RMAX * (e.kind === 'blob' ? 0.3 : 0.24) * grow;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.74, 0, 0, TAU2PI);
    ctx.fillStyle = e.kind === 'blob' ? '#127079' : AMBER_FLAT;
    ctx.fill();
    ctx.strokeStyle = CREAM;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  chipEl.textContent = `T ${t.toFixed(2)} S · FINGERS ${pad2(fingers)} · λ ${Math.round(lampx)} PX`;
}

function frame(now) {
  const t = Math.max(0, (now - t0) / 1000);
  draw(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
draw(0);
requestAnimationFrame(frame);

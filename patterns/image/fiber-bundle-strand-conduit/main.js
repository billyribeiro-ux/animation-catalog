/**
 * Fibre bundle strand conduit.
 *
 * An image crosses a coherent fibre bundle: at load, thousands of fibre dots swirl into
 * order on the input face while the picture resolves as a grid on the output face. A share
 * of strands sits broken and dark. Pressing the output face and dragging left runs a repair
 * front along the face: each strand it passes is scheduled, flashes white and relights, so
 * the picture heals fibre by fibre while the pointer moves. Light pulses ride the bundle
 * between captures, so the conduit never goes still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 74;           // fibres across each face
const BROKEN_SHARE = 0.11; // share of strands that start broken and dark
const CLUSTERS = 6;        // break clusters scattered over the bundle
const FRONT_EASE = 0.15;   // seconds the repair front lags the pointer
const FLASH = 0.3;         // seconds a healed fibre glows white
const INTRO = 2.2;         // seconds the fibres take to swirl into order at load
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const hit = document.querySelector('[data-hit]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sstep = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

let W = 1;
let H = 1;
let os = 10;
let ox0 = 0;
let oy0 = 0;
let isz = 10;
let ix0 = 0;
let iy0 = 0;
let cs = 1;
let cis = 1;

const fibreN = GRID * GRID;
const cx = new Float32Array(fibreN);
const cy = new Float32Array(fibreN);
const ipx = new Float32Array(fibreN);
const ipy = new Float32Array(fibreN);
const offx = new Float32Array(fibreN);
const offy = new Float32Array(fibreN);
const colR = new Float32Array(fibreN);
const colG = new Float32Array(fibreN);
const colB = new Float32Array(fibreN);
const lum = new Float32Array(fibreN);
const status = new Uint8Array(fibreN); // 0 intact, 1 broken, 2 scheduled, 3 healed
const healAt = new Float32Array(fibreN);
const flashAt = new Float32Array(fibreN).fill(-1e9);
const dly = new Float32Array(fibreN);
const phase = new Float32Array(fibreN);
const spd = new Float32Array(fibreN);
let initialBroken = 0;
let healedCount = 0;

// Breaks cluster along a few strands, with sprinkles between them.
(function breakStrands() {
  const rand = mulberry32(7407);
  const centres = [];
  for (let k = 0; k < CLUSTERS; k++) {
    centres.push([rand() * GRID, rand() * GRID, 4.5 + rand() * 5]);
  }
  for (let i = 0; i < fibreN; i++) {
    const fx = (i % GRID) + 0.5;
    const fy = Math.floor(i / GRID) + 0.5;
    let broken = rand() < BROKEN_SHARE * 0.32;
    for (const [bx, by, br] of centres) {
      const d = Math.hypot(fx - bx, fy - by);
      if (d < br && rand() < 1 - (d / br) * 0.55) broken = true;
    }
    if (broken) {
      status[i] = 1;
      initialBroken++;
    }
    dly[i] = rand();
    phase[i] = rand() * TAU;
    spd[i] = 0.7 + rand() * 0.8;
  }
})();

// The image the bundle carries: one frame of the turning chrome form.
const sample = document.createElement('canvas');
sample.width = GRID;
sample.height = GRID;
function paintFallback() {
  const g = sample.getContext('2d');
  const grd = g.createLinearGradient(0, 0, GRID, GRID);
  grd.addColorStop(0, '#232a33');
  grd.addColorStop(1, '#11151b');
  g.fillStyle = grd;
  g.fillRect(0, 0, GRID, GRID);
  const halo = g.createRadialGradient(GRID * 0.42, GRID * 0.4, 2, GRID * 0.42, GRID * 0.4, GRID * 0.44);
  halo.addColorStop(0, '#ffe4b0');
  halo.addColorStop(0.35, '#c78d4e');
  halo.addColorStop(1, 'rgba(60, 48, 30, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, GRID, GRID);
  g.strokeStyle = 'rgba(230, 226, 214, 0.5)';
  g.lineWidth = 1.4;
  for (let k = 1; k <= 4; k++) {
    g.beginPath();
    g.arc(GRID * 0.42, GRID * 0.4, k * GRID * 0.075, 0.4, 4.6);
    g.stroke();
  }
}
function buildColors() {
  const g = sample.getContext('2d');
  if (img.complete && img.naturalWidth > 0) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const side = Math.min(iw, ih);
    g.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, GRID, GRID);
  }
  const data = g.getImageData(0, 0, GRID, GRID).data;
  for (let i = 0; i < fibreN; i++) {
    const k = i * 4;
    const r = Math.min(255, data[k] * 1.16 + 14);
    const gg2 = Math.min(255, data[k + 1] * 1.16 + 14);
    const b = Math.min(255, data[k + 2] * 1.16 + 14);
    colR[i] = r;
    colG[i] = gg2;
    colB[i] = b;
    lum[i] = (0.2126 * r + 0.7152 * gg2 + 0.0722 * b) / 255;
  }
}
const img = new Image();
img.onload = () => buildColors();
img.onerror = () => { paintFallback(); buildColors(); };
paintFallback();
buildColors();
img.src = '/assets/sequence/frame-010.jpg';

// Faint strands the pulses can ride, sampled across the bundle.
let curves = [];
const pulses = [];
(function makePulses() {
  const rand = mulberry32(313);
  for (let k = 0; k < 26; k++) {
    pulses.push({ c: k % 100, sp: 0.22 + rand() * 0.3, ph: rand() });
  }
})();

function buildCurves() {
  curves = [];
  const inCx = ix0 + isz / 2;
  const inCy = iy0 + isz / 2;
  for (let gy2 = 0; gy2 < GRID; gy2 += 8) {
    for (let gx2 = 0; gx2 < GRID; gx2 += 8) {
      const i = gy2 * GRID + gx2;
      const x0 = ipx[i];
      const y0 = ipy[i];
      const x1 = cx[i];
      const y1 = cy[i];
      const mx = (x0 + x1) / 2 - inCx * 0.2;
      const my = (y0 + y1) / 2;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.max(1, Math.hypot(dx, dy));
      // Every strand bows above the straight line so the whole fan stays clear
      // of the copy block in the lower left; long spans are clamped so no
      // strand arcs out of the frame.
      const side = -1;
      const bow = Math.min(len * 0.22, H * 0.165);
      curves.push({
        x0, y0, x1, y1,
        cx2: mx + (-dy / len) * bow * side,
        cy2: my + (dx / len) * bow * side,
      });
    }
  }
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  os = Math.min(H * 0.5, W * 0.29);
  ox0 = W * 0.78 - os / 2;
  oy0 = H * 0.375 - os / 2;
  cs = os / GRID;
  isz = os * 0.56;
  ix0 = W * 0.185 - isz / 2;
  iy0 = H * 0.135;
  cis = isz / GRID;
  const inCx = ix0 + isz / 2;
  const inCy = iy0 + isz / 2;
  for (let gy2 = 0; gy2 < GRID; gy2++) {
    for (let gx2 = 0; gx2 < GRID; gx2++) {
      const i = gy2 * GRID + gx2;
      cx[i] = ox0 + (gx2 + 0.5) * cs;
      cy[i] = oy0 + (gy2 + 0.5) * cs;
      ipx[i] = ix0 + (gx2 + 0.5) * cis;
      ipy[i] = iy0 + (gy2 + 0.5) * cis;
      offx[i] = ipx[i] - inCx;
      offy[i] = ipy[i] - inCy;
    }
  }
  buildCurves();
  hit.style.left = `${ox0}px`;
  hit.style.top = `${oy0}px`;
  hit.style.width = `${os}px`;
  hit.style.height = `${os}px`;
  front = ox0 + os + 60;
  targetX = front;
}

// Repair front: nothing heals until the pointer drags it across the face.
let front = 1e9;
let targetX = 1e9;
let dragging = false;
hit.addEventListener('pointerdown', (e) => {
  dragging = true;
  hit.setPointerCapture(e.pointerId);
  targetX = Math.min(targetX, e.clientX);
  e.preventDefault();
});
hit.addEventListener('pointermove', (e) => {
  if (dragging) targetX = Math.min(targetX, e.clientX);
});
const endDrag = () => { dragging = false; };
hit.addEventListener('pointerup', endDrag);
hit.addEventListener('pointercancel', endDrag);

function pad3(v) {
  return String(Math.max(0, Math.round(v))).padStart(3, '0');
}

function qpoint(c, u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * (1 - u) * u;
  const d = u * u;
  return [a * c.x0 + b * c.cx2 + d * c.x1, a * c.y0 + b * c.cy2 + d * c.y1];
}

const t0Ms = performance.now();
let lastMs = null;

function render(nowMs) {
  // One clock, in seconds, divided from milliseconds exactly once.
  const t = (nowMs - t0Ms) / 1000 + 0.1;
  const dt = lastMs == null ? 0.016 : Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  // The repair front eases toward the pointer and never moves back.
  const desired = Math.min(front, targetX);
  front += (desired - front) * (1 - Math.exp(-dt / FRONT_EASE));
  for (let i = 0; i < fibreN; i++) {
    if (status[i] === 1 && cx[i] > front - 10) {
      status[i] = 2;
      healAt[i] = t + dly[i] * 0.15;
    }
    if (status[i] === 2 && t >= healAt[i]) {
      status[i] = 3;
      flashAt[i] = t;
      healedCount++;
    }
  }
  const faults = initialBroken - healedCount;
  const frac = initialBroken > 0 ? healedCount / initialBroken : 1;

  // Room.
  ctx.fillStyle = '#0d1014';
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.3, -H * 0.1, 10, W * 0.3, -H * 0.1, Math.max(W, H));
  glow.addColorStop(0, 'rgba(74, 96, 118, 0.16)');
  glow.addColorStop(1, 'rgba(74, 96, 118, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Strands across the gutter, with pulses riding them.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(148, 176, 196, 0.10)';
  for (const c of curves) {
    ctx.beginPath();
    ctx.moveTo(c.x0, c.y0);
    ctx.quadraticCurveTo(c.cx2, c.cy2, c.x1, c.y1);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of pulses) {
    const c = curves[p.c % curves.length];
    if (!c) continue;
    const u = (t * p.sp + p.ph) % 1;
    const [px, py] = qpoint(c, u);
    const [tx, ty] = qpoint(c, Math.max(0, u - 0.04));
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 224, 170, 0.6)';
    ctx.beginPath();
    ctx.arc(px, py, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  const introK = (i) => sstep((t - 0.15 - dly[i] * (INTRO - 1.3)) / 1.3);

  // ---- Input face: dots swirl into order ----
  ctx.fillStyle = '#141920';
  ctx.beginPath();
  ctx.roundRect(ix0, iy0, isz, isz, 8);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(160, 190, 210, 0.18)';
  ctx.beginPath();
  ctx.roundRect(ix0 + 0.5, iy0 + 0.5, isz - 1, isz - 1, 8);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ix0, iy0, isz, isz, 8);
  ctx.clip();
  const inCx = ix0 + isz / 2;
  const inCy = iy0 + isz / 2;
  const dot = Math.max(1.4, cis * 0.66);
  for (let i = 0; i < fibreN; i++) {
    const e = introK(i);
    if (e <= 0.01) continue;
    const ang = phase[i] + t * spd[i];
    const rad = 1 + 0.5 * Math.sin(t * 1.2 + phase[i]);
    const sxp = inCx + (offx[i] * Math.cos(ang) - offy[i] * Math.sin(ang)) * rad;
    const syp = inCy + (offx[i] * Math.sin(ang) + offy[i] * Math.cos(ang)) * rad * 0.92;
    const px2 = sxp + (ipx[i] - sxp) * e;
    const py2 = syp + (ipy[i] - syp) * e;
    const health = status[i] >= 1 && status[i] <= 2 ? 0.22 : 1;
    const v = lum[i] * (0.2 + 0.8 * lum[i]) * (0.3 + 0.7 * e) * health;
    ctx.fillStyle = `rgb(${(22 + 170 * v) | 0},${(26 + 178 * v) | 0},${(32 + 196 * v) | 0})`;
    ctx.fillRect(px2 - dot / 2, py2 - dot / 2, dot, dot);
    if (status[i] === 1 || status[i] === 2) {
      ctx.strokeStyle = 'rgba(255, 164, 64, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px2, py2, dot * 0.95, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();

  // ---- Output face: the picture resolves as a grid ----
  ctx.fillStyle = '#0b0e12';
  ctx.beginPath();
  ctx.roundRect(ox0, oy0, os, os, 10);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(150, 180, 200, ${0.16 + 0.06 * Math.sin(t * 0.9)})`;
  ctx.beginPath();
  ctx.roundRect(ox0 + 0.5, oy0 + 0.5, os - 1, os - 1, 10);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ox0, oy0, os, os, 10);
  ctx.clip();
  for (let i = 0; i < fibreN; i++) {
    const e = introK(i);
    if (e <= 0.01) continue;
    const x = ox0 + (i % GRID) * cs;
    const y = oy0 + Math.floor(i / GRID) * cs;
    if (status[i] === 1 || status[i] === 2) {
      ctx.fillStyle = 'rgb(11, 13, 16)';
      ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
      continue;
    }
    let k = 0;
    if (status[i] === 3) {
      const fk = 1 - (t - flashAt[i]) / FLASH;
      if (fk > 0) k = fk;
    }
    const shim = 1 + 0.05 * Math.sin(t * 1.7 + phase[i]);
    const r2 = Math.min(255, colR[i] * shim * e + 255 * k);
    const g2 = Math.min(255, colG[i] * shim * e + 255 * k);
    const b2 = Math.min(255, colB[i] * shim * e + 255 * k);
    ctx.fillStyle = `rgb(${r2 | 0},${g2 | 0},${b2 | 0})`;
    ctx.fillRect(x, y, cs + 0.5, cs + 0.5);
  }
  ctx.restore();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.12)';
  ctx.beginPath();
  ctx.roundRect(ox0 + 7, oy0 + 7, os - 14, os - 14, 6);
  ctx.stroke();

  // ---- Labels and readouts ----
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7e8a97';
  ctx.fillText(`INPUT FACE · ${fibreN.toLocaleString('en-US')} FIBRES`, ix0 + isz / 2, iy0 - 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7e8a97';
  ctx.fillText('OUTPUT FACE — PICTURE REFORMED', ox0, oy0 + os + 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = faults > 0 ? '#ffb454' : '#7de08a';
  // The healed line is too long to share the label row at the smaller face,
  // so it drops to its own row just above the repair bar.
  const faultsY = faults > 0 ? oy0 + os + 26 : oy0 + os + 44;
  ctx.fillText(faults > 0 ? `FAULTS ${pad3(faults)}` : `FAULTS 000 · BUNDLE INTACT`, ox0 + os, faultsY);

  const barY = oy0 + os + 62;
  const barW = os * 0.62;
  ctx.fillStyle = 'rgba(150, 180, 200, 0.16)';
  ctx.fillRect(ox0, barY, barW, 3);
  ctx.fillStyle = faults > 0 ? '#ffb454' : '#7de08a';
  ctx.fillRect(ox0, barY, barW * Math.max(0.001, frac), 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5c6875';
  ctx.fillText(`REPAIR ${pad3(frac * 100)}%`, ox0 + barW + 14, barY + 9);

  // Vignette.
  const vig = ctx.createRadialGradient(W * 0.45, H * 0.45, Math.min(W, H) * 0.35, W * 0.45, H * 0.45, Math.hypot(W, H) * 0.6);
  vig.addColorStop(0, 'rgba(4, 6, 8, 0)');
  vig.addColorStop(1, 'rgba(4, 6, 8, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

// Heal bookkeeping lives in the arrays declared with the rest of the fibre state.

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
render(t0Ms + 700);
requestAnimationFrame(frame);

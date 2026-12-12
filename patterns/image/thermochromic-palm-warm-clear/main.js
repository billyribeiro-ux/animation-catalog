/**
 * Thermochromic veil over a photograph.
 *
 * The plate carries a heat field. Pressing and dragging stamps body heat into it, and wherever
 * the field passes a threshold the black veil clears and the drawing beneath shows through,
 * tinted warm at the melt front. The field decays slowly — the material's memory — so trails linger
 * and close again over several seconds. Rendering is a pure function of the heat field.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 210; // heat-field resolution
const CELL_H = 128;
const BRUSH = 0.26; // palm radius as a fraction of the plate width
const COOL_TAU = 2.4; // seconds — how long the material remembers the hand
const MELT_LAG = 0.35; // seconds the veil lags behind the heat while it clears
const CLEAR_LOW = 0.15; // heat where the veil starts to clear
const CLEAR_HIGH = 0.6; // heat where it is fully clear
const COOL_FLOOR = 0.003; // heat below this counts as cold
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.plate-stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tempOut = document.querySelector('[data-temp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const heat = new Float32Array(CELL_W * CELL_H);
const melt = new Float32Array(CELL_W * CELL_H); // the cleared state, lagging the heat
const noise = new Float32Array(CELL_W * CELL_H);
let seed = 91;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < noise.length; i++) noise[i] = rand();

const veil = document.createElement('canvas');
veil.width = CELL_W;
veil.height = CELL_H;
const vctx = veil.getContext('2d');
const veilData = vctx.createImageData(CELL_W, CELL_H);
const sharpMask = document.createElement('canvas');
sharpMask.width = CELL_W;
sharpMask.height = CELL_H;
const sharpCtx = sharpMask.getContext('2d');
const sharpData = sharpCtx.createImageData(CELL_W, CELL_H);

let pw = 1;
let ph = 1;
let dirty = true;
function size() {
  pw = Math.max(1, stage.clientWidth);
  ph = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(pw * DPR);
  canvas.height = Math.round(ph * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildArt();
  dirty = true;
}

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

// The under-plate picture is drawn, not loaded: a herbarium plate in green ink and rust on
// aged paper, rendered once per size at full resolution. A blurred copy sits underneath, and
// a per-cell sharpness mask (built alongside the veil) lets the sharp drawing through only
// where the melt has cleared — sharp inside the melt, soft at its edge.
const art = document.createElement('canvas');
const artSoft = document.createElement('canvas');
const artMix = document.createElement('canvas');
const mixCtx = artMix.getContext('2d');

function quadAt(bx, by, mx, my, tx, ty, t) {
  const s = 1 - t;
  return [s * s * bx + 2 * s * t * mx + t * t * tx, s * s * by + 2 * s * t * my + t * t * ty];
}

function renderArt(w, h) {
  const g = art.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);

  // aged paper
  g.fillStyle = '#ebe1cb';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const r = (0.015 + rand() * 0.08) * w;
    g.fillStyle =
      rand() > 0.5
        ? `rgba(211, 193, 158, ${0.05 + rand() * 0.08})`
        : `rgba(249, 243, 228, ${0.06 + rand() * 0.1})`;
    g.beginPath();
    g.arc(rand() * w, rand() * h, r, 0, Math.PI * 2);
    g.fill();
  }
  const vg = g.createRadialGradient(
    w * 0.5, h * 0.5, Math.min(w, h) * 0.25,
    w * 0.5, h * 0.5, Math.max(w, h) * 0.72,
  );
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(114, 88, 52, 0.2)');
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);

  // plate rules
  const mx = 0.045 * w;
  const my = 0.05 * h;
  g.strokeStyle = 'rgba(96, 76, 46, 0.5)';
  g.lineWidth = Math.max(1, w * 0.0015);
  g.strokeRect(mx, my, w - 2 * mx, h - 2 * my);
  g.strokeRect(mx + 5, my + 5, w - 2 * mx - 10, h - 2 * my - 10);

  const ink = 'rgba(47, 66, 40, 0.9)';
  const vein = 'rgba(28, 48, 30, 0.55)';
  const leaf = (bx, by, tx, ty, wd, fill) => {
    const dx = tx - bx;
    const dy = ty - by;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const lx = (bx + tx) / 2;
    const ly = (by + ty) / 2;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(lx + nx * wd, ly + ny * wd, tx, ty);
    g.quadraticCurveTo(lx - nx * wd, ly - ny * wd, bx, by);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = Math.max(1, w * 0.0011);
    g.stroke();
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(lx, ly, tx, ty);
    g.strokeStyle = vein;
    g.lineWidth = Math.max(1, w * 0.0009);
    g.stroke();
    g.strokeStyle = 'rgba(28, 48, 30, 0.3)';
    for (let s = 0.22; s < 0.85; s += 0.16) {
      const [px, py] = quadAt(bx, by, lx, ly, tx, ty, s);
      const [qx, qy] = quadAt(bx, by, lx + nx * wd, ly + ny * wd, tx, ty, s);
      const [rx, ry] = quadAt(bx, by, lx - nx * wd, ly - ny * wd, tx, ty, s);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(qx, qy);
      g.moveTo(px, py);
      g.lineTo(rx, ry);
      g.stroke();
    }
  };

  // main stem
  g.strokeStyle = ink;
  g.lineWidth = Math.max(1.5, w * 0.005);
  g.beginPath();
  g.moveTo(0.34 * w, 0.955 * h);
  g.bezierCurveTo(0.28 * w, 0.72 * h, 0.54 * w, 0.5 * h, 0.46 * w, 0.16 * h);
  g.stroke();

  // alternating leaves
  leaf(0.335 * w, 0.8 * h, 0.1 * w, 0.66 * h, 0.048 * w, '#3a6340');
  leaf(0.345 * w, 0.7 * h, 0.6 * w, 0.585 * h, 0.05 * w, '#2f5637');
  leaf(0.36 * w, 0.585 * h, 0.12 * w, 0.46 * h, 0.05 * w, '#35603c');
  leaf(0.385 * w, 0.475 * h, 0.64 * w, 0.395 * h, 0.048 * w, '#2c5234');
  leaf(0.41 * w, 0.37 * h, 0.14 * w, 0.275 * h, 0.043 * w, '#3a6340');
  leaf(0.435 * w, 0.265 * h, 0.62 * w, 0.215 * h, 0.04 * w, '#2f5637');

  // rust seed-head umbel at the tip
  const tipX = 0.46 * w;
  const tipY = 0.16 * h;
  g.strokeStyle = 'rgba(122, 74, 40, 0.85)';
  g.lineWidth = Math.max(1, w * 0.0022);
  const RAYS = 7;
  for (let i = 0; i < RAYS; i++) {
    const a = -Math.PI / 2 + ((i - (RAYS - 1) / 2) / RAYS) * Math.PI * 0.9;
    const ex = tipX + Math.cos(a) * 0.085 * w;
    const ey = tipY + Math.sin(a) * 0.11 * h;
    g.beginPath();
    g.moveTo(tipX, tipY);
    g.quadraticCurveTo((tipX + ex) / 2, (tipY + ey) / 2 - 0.02 * h, ex, ey);
    g.stroke();
    g.fillStyle = '#a3492a';
    g.beginPath();
    g.arc(ex, ey, 0.016 * w, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5f2c18';
    g.beginPath();
    g.arc(ex, ey, 0.006 * w, 0, Math.PI * 2);
    g.fill();
  }

  // roots
  g.strokeStyle = 'rgba(110, 88, 56, 0.8)';
  g.lineWidth = Math.max(1, w * 0.002);
  for (const [ex, ey, bend] of [
    [0.26, 0.985, 0.3],
    [0.32, 1.0, 0.34],
    [0.39, 1.0, 0.36],
    [0.44, 0.98, 0.4],
  ]) {
    g.beginPath();
    g.moveTo(0.34 * w, 0.95 * h);
    g.quadraticCurveTo(bend * w, 0.965 * h, ex * w, ey * h);
    g.stroke();
  }

  // pencil annotation
  g.fillStyle = 'rgba(96, 72, 44, 0.85)';
  g.font = `italic ${Math.round(0.04 * h)}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText('Rhus glabra', 0.09 * w, 0.125 * h);
  g.fillStyle = 'rgba(96, 72, 44, 0.68)';
  g.font = `${Math.round(0.027 * h)}px Georgia, 'Times New Roman', serif`;
  g.fillText('herbarium plate VII — sap stains rust', 0.09 * w, 0.17 * h);
}

function buildArt() {
  const w = Math.max(2, Math.round(pw * DPR));
  const h = Math.max(2, Math.round(ph * DPR));
  if (art.width === w && art.height === h) return;
  for (const c of [art, artSoft, artMix]) {
    c.width = w;
    c.height = h;
  }
  renderArt(w, h);
  const s = artSoft.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, w, h);
  s.filter = `blur(${Math.max(3, Math.round(w * 0.013))}px)`;
  s.drawImage(art, 0, 0);
  s.filter = 'none';
}

new ResizeObserver(size).observe(stage);
size();

// Pointer → heat
let dragging = false;
let lastX = 0;
let lastY = 0;
let palmX = -1;
let palmY = -1;
let palmLife = 0;

function stamp(clientX, clientY) {
  const box = canvas.getBoundingClientRect();
  const cx = ((clientX - box.left) / box.width) * CELL_W;
  const cy = ((clientY - box.top) / box.height) * CELL_H;
  const r = BRUSH * CELL_W;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(CELL_W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(CELL_H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const f = Math.exp(-(dx * dx + dy * dy) / (r * r * 0.5));
      const i = y * CELL_W + x;
      if (f > heat[i]) heat[i] = f;
    }
  }
  dirty = true;
  live = true;
}

stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  try {
    stage.setPointerCapture(e.pointerId);
  } catch (err) {
    /* the drag still works without capture */
  }
  lastX = e.clientX;
  lastY = e.clientY;
  palmX = e.clientX;
  palmY = e.clientY;
  palmLife = 1;
  stamp(e.clientX, e.clientY);
});
stage.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 9));
  for (let s = 1; s <= steps; s++) {
    stamp(lastX + (dx * s) / steps, lastY + (dy * s) / steps);
  }
  lastX = e.clientX;
  lastY = e.clientY;
  palmX = e.clientX;
  palmY = e.clientY;
  palmLife = 1;
});
const lift = () => {
  dragging = false;
};
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);

function compose() {
  ctx.clearRect(0, 0, pw, ph);

  // veil and sharpness mask, both pure functions of the melt field
  const data = veilData.data;
  const sdata = sharpData.data;
  for (let i = 0, p = 0; i < melt.length; i++, p += 4) {
    const hh = melt[i];
    const clear = smooth((hh - CLEAR_LOW) / (CLEAR_HIGH - CLEAR_LOW));
    const warm = smooth((hh - 0.03) / 0.4) * (1 - clear);
    data[p] = 15 + warm * 150;
    data[p + 1] = 10 + warm * 60;
    data[p + 2] = 9 + warm * 30;
    data[p + 3] = Math.round(255 * Math.min(0.98, (1 - clear) * (0.93 + noise[i] * 0.09)));
    sdata[p] = sdata[p + 1] = sdata[p + 2] = 255;
    sdata[p + 3] = Math.round(255 * clear);
  }
  vctx.putImageData(veilData, 0, 0);
  sharpCtx.putImageData(sharpData, 0, 0);

  // under the veil: blurred drawing as the base, sharp drawing through the melt mask
  ctx.drawImage(artSoft, 0, 0, pw, ph);
  mixCtx.globalCompositeOperation = 'source-over';
  mixCtx.clearRect(0, 0, artMix.width, artMix.height);
  mixCtx.drawImage(art, 0, 0);
  mixCtx.globalCompositeOperation = 'destination-in';
  mixCtx.drawImage(sharpMask, 0, 0, artMix.width, artMix.height);
  ctx.drawImage(artMix, 0, 0, pw, ph);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(veil, 0, 0, pw, ph);

  if (palmLife > 0 && palmX >= 0) {
    const box = canvas.getBoundingClientRect();
    const px = palmX - box.left;
    const py = palmY - box.top;
    const r = BRUSH * pw * 1.5;
    ctx.globalCompositeOperation = 'screen';
    const glow = ctx.createRadialGradient(px, py, 0, px, py, r);
    glow.addColorStop(0, `rgba(255, 140, 54, ${0.38 * palmLife})`);
    glow.addColorStop(1, 'rgba(255, 140, 54, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
}

let last = performance.now();
let live = false; // any heat above the floor
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  let maxHeat = 0;
  if (live) {
    const decay = Math.exp(-dt / COOL_TAU);
    const ease = 1 - Math.exp(-dt / MELT_LAG);
    let maxMelt = 0;
    for (let i = 0; i < heat.length; i++) {
      let v = heat[i] * decay;
      if (v < COOL_FLOOR) v = 0;
      heat[i] = v;
      let m = melt[i] + (v - melt[i]) * ease;
      if (m < COOL_FLOOR) m = 0;
      melt[i] = m;
      if (v > maxHeat) maxHeat = v;
      if (m > maxMelt) maxMelt = m;
    }
    dirty = true;
    tempOut.textContent = `SURFACE ${(22.4 + Math.max(maxHeat, maxMelt) * 58).toFixed(1)}°C`;
    live = maxHeat > 0 || maxMelt > 0;
  }
  if (palmLife > 0 && !dragging) {
    palmLife = Math.max(0, palmLife - dt * 1.1);
    dirty = true;
  }
  if (dirty) {
    compose();
    dirty = false;
  }
}
requestAnimationFrame(frame);

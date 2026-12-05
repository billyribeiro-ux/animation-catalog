/**
 * Metal-detector sweep.
 *
 * A survey map hides five finds. A detector coil lags behind the pointer; each target's
 * signal is a smoothstep of its distance to the coil, scaled by how large a return it gives.
 * Signal drives everything: ring pulses spawn faster and burn brighter, a glow warms the
 * soil, the gauge arc at the coil sweeps, and above a threshold the find uncovers itself
 * with a label while the side log lists every live reading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 300; // px of the coil's reach
const RING_LIFE = 1.5; // seconds a ring lives
const COIL_LERP = 10; // how tightly the coil follows the pointer (1/s)
const REVEAL_AT = 0.86; // signal that uncovers a find
const TARGET_DATA = [
  { fx: 0.52, fy: 0.44, code: 'T-1', find: 'iron hoard', depth: '0.4 m', power: 1 },
  { fx: 0.3, fy: 0.7, code: 'T-2', find: 'silver coin', depth: '0.2 m', power: 0.9 },
  { fx: 0.76, fy: 0.3, code: 'T-3', find: 'church bell', depth: '0.9 m', power: 0.55 },
  { fx: 0.12, fy: 0.46, code: 'T-4', find: 'wedding ring', depth: '0.1 m', power: 0.8 },
  { fx: 0.84, fy: 0.72, code: 'T-5', find: 'field drain', depth: '1.2 m', power: 0.4 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const peakEl = document.querySelector('[data-peak]');
const rows = new Map(
  [...document.querySelectorAll('[data-row]')].map((el) => [
    el.dataset.row,
    { el, bar: el.querySelector('.bar b'), sig: el.querySelector('.sig') },
  ])
);

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let bg = null;

const targets = TARGET_DATA.map((t) => ({ ...t, x: 0, y: 0, acc: 0, p: 0 }));
const rings = [];

const glow = document.createElement('canvas');
glow.width = 128;
glow.height = 128;
{
  const gctx = glow.getContext('2d');
  const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(214, 92, 40, 0.7)');
  grad.addColorStop(1, 'rgba(214, 92, 40, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
}

function drawMap() {
  bg = document.createElement('canvas');
  bg.width = Math.round(w * DPR);
  bg.height = Math.round(h * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#efe6d2';
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < 9; k++) {
    g.beginPath();
    for (let x = 0; x <= w + 16; x += 16) {
      const y = h * (0.12 + k * 0.095) + Math.sin(x * 0.006 + k * 1.7) * 36 + Math.sin(x * 0.0135 + k * 0.6) * 15;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = k % 3 === 0 ? 'rgba(148, 112, 66, 0.38)' : 'rgba(148, 112, 66, 0.22)';
    g.lineWidth = 1;
    g.stroke();
  }
  g.strokeStyle = 'rgba(120, 92, 54, 0.35)';
  g.fillStyle = 'rgba(120, 92, 54, 0.5)';
  g.font = '10px ui-monospace, Menlo, monospace';
  g.lineWidth = 1;
  for (let x = 60; x < w; x += 130) {
    for (let y = 60; y < h; y += 130) {
      g.beginPath();
      g.moveTo(x - 5, y);
      g.lineTo(x + 5, y);
      g.moveTo(x, y - 5);
      g.lineTo(x, y + 5);
      g.stroke();
      g.fillText(`${x},${y}`, x + 8, y - 6);
    }
  }
  const cxx = w - 64;
  const cyy = h - 64;
  g.strokeStyle = 'rgba(90, 70, 40, 0.6)';
  g.beginPath();
  g.arc(cxx, cyy, 24, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(176, 69, 30, 0.8)';
  g.beginPath();
  g.moveTo(cxx, cyy + 12);
  g.lineTo(cxx, cyy - 16);
  g.stroke();
  g.fillStyle = 'rgba(90, 70, 40, 0.8)';
  g.font = '600 10px ui-monospace, Menlo, monospace';
  g.fillText('N', cxx - 3, cyy - 26);
}

function resize() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const t of targets) {
    t.x = t.fx * w;
    t.y = t.fy * h;
  }
  drawMap();
}
new ResizeObserver(resize).observe(hero);
resize();

let px = 0;
let py = 0;
let cx = 0;
let cy = 0;
let pointerSeen = false;
window.addEventListener('pointermove', (event) => {
  pointerSeen = true;
  px = event.clientX;
  py = event.clientY;
});
if (!pointerSeen) {
  px = w / 2;
  py = h / 2;
  cx = px;
  cy = py;
}

const GA0 = -Math.PI * 1.25;
const GA_SPAN = Math.PI * 1.5;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  const k = Math.min(1, dt * COIL_LERP);
  cx += (px - cx) * k;
  cy += (py - cy) * k;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bg, 0, 0, w, h);

  let peak = 0;
  for (const t of targets) {
    const d = Math.hypot(cx - t.x, cy - t.y);
    const fall = Math.max(0, 1 - d / RANGE);
    t.p = t.power * fall * fall * (3 - 2 * fall);
    peak = Math.max(peak, t.p);
    t.acc += dt * (0.55 + 2.6 * t.p);
    if (t.acc >= 1) {
      t.acc -= 1;
      rings.push({ t, age: 0 });
    }
    if (t.p > 0.02) {
      const gs = 70 + t.p * 150;
      ctx.globalAlpha = t.p * 0.5;
      ctx.drawImage(glow, t.x - gs / 2, t.y - gs / 2, gs, gs);
    }
  }
  ctx.globalAlpha = 1;

  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    ring.age += dt;
    if (ring.age >= RING_LIFE) {
      rings.splice(i, 1);
      continue;
    }
    const life = ring.age / RING_LIFE;
    ctx.globalAlpha = (1 - life) * (0.2 + 0.55 * ring.t.p);
    ctx.strokeStyle = '#b0451e';
    ctx.lineWidth = 2 - life * 1.2;
    ctx.beginPath();
    ctx.arc(ring.t.x, ring.t.y, 14 + ring.age * 95, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const t of targets) {
    if (t.p > REVEAL_AT) {
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = `${t.code} · ${t.find} · ${t.depth}`;
      ctx.font = '600 11px ui-monospace, Menlo, monospace';
      const tw = ctx.measureText(label).width;
      const chipX = t.x > w - 320 ? t.x - 38 - tw - 14 : t.x + 38;
      ctx.fillStyle = 'rgba(247, 240, 223, 0.88)';
      ctx.fillRect(chipX, t.y - 26, tw + 14, 20);
      ctx.fillStyle = '#6e4318';
      ctx.fillText(label, chipX + 7, t.y - 12);
    }
  }

  ctx.strokeStyle = 'rgba(46, 38, 24, 0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 26, cy - 26);
  ctx.lineTo(cx + 108, cy - 158);
  ctx.stroke();

  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -(now * 0.03) % 18;
  ctx.strokeStyle = 'rgba(46, 38, 24, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(46, 38, 24, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2 + Math.PI / 4;
    ctx.moveTo(cx + Math.cos(ang) * 34, cy + Math.sin(ang) * 34);
    ctx.lineTo(cx + Math.cos(ang) * 46, cy + Math.sin(ang) * 46);
  }
  ctx.stroke();
  ctx.fillStyle = '#b0451e';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(90, 55, 20, 0.25)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 58, GA0, GA0 + GA_SPAN);
  ctx.stroke();
  ctx.strokeStyle = '#b0451e';
  ctx.beginPath();
  ctx.arc(cx, cy, 58, GA0, GA0 + GA_SPAN * peak);
  ctx.stroke();

  for (const t of targets) {
    const row = rows.get(t.code);
    if (!row) continue;
    row.bar.style.transform = `scaleX(${t.p.toFixed(3)})`;
    const sig = `${Math.round(t.p * 100)}%`;
    if (row.sig.textContent !== sig) row.sig.textContent = sig;
    row.el.classList.toggle('hot', t.p > 0.5);
  }
  const peakText = `${Math.round(peak * 100)}%`;
  if (peakEl.textContent !== peakText) peakEl.textContent = peakText;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

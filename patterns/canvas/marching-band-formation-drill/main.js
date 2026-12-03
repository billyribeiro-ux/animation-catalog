/**
 * Marching band drill. 132 marchers hold one formation, then step off and
 * re-form into the next: each member's travel is quantised into STEPS counts
 * with a bounce on every step, and a rank ripple delays members so the move
 * sweeps across the band like a real drill. Field, yard lines and numbers are
 * baked to an offscreen backdrop; only the dots redraw each frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MEMBERS = 132;
const HOLD = 1.6; // seconds marking time in a chart
const MOVE = 3.8; // seconds to march into the next chart
const STEPS = 9; // marching counts per transition
const CHARTS = ['block', 'wedge', 'circle', 'star'];
const DOT_R = 5.2; // px at scale 1
const BRASS = '#1f2a4a';
const GUARD = '#d1552e';
const NAMES = { block: 'Block', wedge: 'Wedge', circle: 'Circle', star: 'Star' };
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-chart]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let fx0 = 0;
let fy0 = 0;
let fw = 0;
let fh = 0;
let backdrop = null;

function chartPoints(name, n) {
  const pts = [];
  if (name === 'block') {
    const cols = 22;
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) pts.push([0.1 + (c / (cols - 1)) * 0.8, 0.18 + (r / (rows - 1)) * 0.64]);
    }
  } else if (name === 'wedge') {
    const per = n / 2;
    for (let i = 0; i < per; i++) {
      const u = i / (per - 1);
      pts.push([0.5 - u * 0.4, 0.12 + u * 0.76]);
      pts.push([0.5 + u * 0.4, 0.12 + u * 0.76]);
    }
  } else if (name === 'circle') {
    const rings = [
      [0.46, 58],
      [0.31, 42],
      [0.16, 26],
    ];
    for (const [rr, count] of rings) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        pts.push([0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr * 0.82]);
      }
    }
    while (pts.length < n) {
      const k = pts.length;
      pts.push([0.5 + ((k % 5) - 2) * 0.014, 0.5 + ((Math.floor(k / 5) % 3) - 1) * 0.014]);
    }
  } else {
    const verts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? 0.46 : 0.2;
      verts.push([0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr * 0.9]);
    }
    const lens = [];
    let per = 0;
    for (let i = 0; i < 10; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % 10];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      lens.push(l);
      per += l;
    }
    for (let i = 0; i < n; i++) {
      const d = (i / n) * per;
      let acc2 = 0;
      let k = 0;
      while (acc2 + lens[k] < d) {
        acc2 += lens[k];
        k++;
      }
      const f = (d - acc2) / lens[k];
      const a = verts[k];
      const b = verts[(k + 1) % 10];
      pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
  }
  return pts;
}

const charts = CHARTS.map((name) => chartPoints(name, MEMBERS));
const order = charts.map((pts) => {
  const idx = pts.map((_, i) => i);
  idx.sort((a, b) => pts[a][1] * 4 + pts[a][0] * 0.001 - (pts[b][1] * 4 + pts[b][0] * 0.001));
  return idx;
});

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.4, Math.min(W / 1280, H / 720)));
  fx0 = W * 0.07;
  fy0 = H * 0.16;
  fw = W * 0.86;
  fh = H * 0.76;

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const b = backdrop.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  b.fillStyle = '#2f7a44';
  b.fillRect(0, 0, W, H);
  b.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < 12; i += 2) b.fillRect(fx0 + (i / 12) * fw, fy0, fw / 12, fh);
  b.fillStyle = 'rgba(209, 85, 46, 0.1)';
  b.fillRect(fx0, fy0, fw * 0.083, fh);
  b.fillRect(fx0 + fw * 0.917, fy0, fw * 0.083, fh);

  const yardX = (yd) => fx0 + ((yd + 10) / 120) * fw;
  b.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  b.lineWidth = 2;
  for (let yd = 0; yd <= 100; yd += 5) {
    b.beginPath();
    b.moveTo(yardX(yd), fy0);
    b.lineTo(yardX(yd), fy0 + fh);
    b.stroke();
  }
  b.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  b.lineWidth = 3;
  b.strokeRect(fx0, fy0, fw, fh);
  b.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  b.lineWidth = 1.5;
  for (let yd = 5; yd < 100; yd += 5) {
    for (const hy of [fy0 + fh * 0.28, fy0 + fh * 0.72]) {
      b.beginPath();
      b.moveTo(yardX(yd), hy - 4);
      b.lineTo(yardX(yd), hy + 4);
      b.stroke();
    }
  }

  b.fillStyle = 'rgba(255, 255, 255, 0.55)';
  b.textAlign = 'center';
  b.font = `700 ${Math.round(20 * unit)}px "Inter Var", sans-serif`;
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    b.fillText(label, yardX(yd), fy0 + fh * 0.14);
    b.fillText(label, yardX(yd), fy0 + fh * 0.9);
  }
  b.beginPath();
  b.arc(fx0 + fw / 2, fy0 + fh / 2, 24 * unit, 0, Math.PI * 2);
  b.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  b.lineWidth = 2;
  b.stroke();
  b.textAlign = 'left';
}

let lastChart = '';

function render(now) {
  const t = now / 1000;
  const step = HOLD + MOVE;
  const k = Math.floor(t / step) % charts.length;
  const within = t % step;
  const moving = within >= HOLD;
  const next = (k + 1) % charts.length;

  ctx.drawImage(backdrop, 0, 0, W, H);

  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let m = 0; m < MEMBERS; m++) {
      const isGuard = m % 5 === 2;
      if ((pass === 0) === isGuard) continue;
      const A = charts[k][order[k][m]];
      let nx;
      let ny;
      let bounce;
      if (!moving) {
        nx = A[0];
        ny = A[1];
        bounce = Math.abs(Math.sin(t * Math.PI * 2 * 1.85 + m * 0.61)) * 0.0075;
      } else {
        const p = (within - HOLD) / MOVE;
        const rank = m / (MEMBERS - 1);
        const rp = Math.max(0, Math.min(1, (p - rank * 0.22) / 0.78));
        const sp = rp * STEPS;
        const seg = Math.floor(sp);
        const f = sp - seg;
        const eased = (seg + f * f * (3 - 2 * f)) / STEPS;
        const B = charts[next][order[next][m]];
        nx = A[0] + (B[0] - A[0]) * eased;
        ny = A[1] + (B[1] - A[1]) * eased;
        bounce = Math.abs(Math.sin(sp * Math.PI)) * 0.009;
      }
      const x = fx0 + nx * fw;
      const y = fy0 + (ny - bounce) * fh;
      ctx.moveTo(x + DOT_R * unit, y);
      ctx.arc(x, y, DOT_R * unit, 0, Math.PI * 2);
    }
    ctx.fillStyle = pass === 0 ? BRASS : GUARD;
    ctx.fill();
  }

  const label = moving ? `${NAMES[CHARTS[next]]} — on the move` : NAMES[CHARTS[k]];
  if (label !== lastChart) {
    lastChart = label;
    readout.textContent = label;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
render(performance.now());
document.fonts.load(`700 ${Math.round(20 * unit)}px "Inter Var"`).then(build).catch(() => {});
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);

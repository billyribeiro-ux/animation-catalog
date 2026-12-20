/**
 * Compost bin cutaway through one season, scrubbed by scroll. Progress is the season: green
 * and brown layers stack up by the forkful, the working middle heats — steam curls rise
 * while the core gauge reads hot — then the heap sinks and turns to dark crumb as the fork
 * plants for the last turn. Every frame is a pure function of scroll progress, and the core
 * gauge reads from the same hot-phase bell that drives the steam, so they never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PEAK = 0.55; // scroll fraction where the heap is fullest before it sinks
const HEAP_LOW = 0.18; // heap height as a share of the bin at the first forkful
const HEAP_FULL = 0.96; // share of the bin at the peak of the season
const HEAP_END = 0.5; // share of the bin left as finished loam (informational)
const STEAM_PEAK = 0.5; // centre of the hot, steaming phase
const STEAM_WIDTH = 0.24; // spread of the hot phase
const CORE_COLD = 18; // deg C at either end of the season
const CORE_HOT = 62; // deg C at the peak of the hot phase
const WEEKS = 32; // weeks in the season readout
const DARK_IN = [0.6, 0.95]; // scroll range over which the heap turns to loam
const FORK_IN = [0.8, 0.92]; // scroll range over which the fork lands its last turn
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tempOut = document.querySelector('[data-temp]');
const weekOut = document.querySelector('[data-week]');

let W = 1;
let H = 1;
let unit = 1;

function resize() {
  W = Math.max(1, canvas.parentElement.clientWidth);
  H = Math.max(1, canvas.parentElement.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
}

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function mixCol(a, b, t) {
  const ca = hex(a);
  const cb = hex(b);
  return `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * t)}, ${Math.round(ca[1] + (cb[1] - ca[1]) * t)}, ${Math.round(ca[2] + (cb[2] - ca[2]) * t)})`;
}

const PALETTE = ['#c2a05e', '#7ba83a', '#8a5f33', '#5e8f2e', '#b8904c', '#6f9c33', '#7a5230', '#597f2a'];
const LOAM = ['#33291b', '#3a2f20', '#2e2517', '#362b1c', '#31281a', '#382d1e', '#2c2315', '#352b1b'];

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function draw() {
  const p = progress();
  const k = unit;

  const binW = Math.min(W * 0.42, 520 * k);
  const binX = W * 0.36;
  const binTop = H * 0.24;
  const binBot = H * 0.84;
  const floorY = binBot - 24 * k;
  const innerL = binX - binW / 2 + 10 * k;
  const innerR = binX + binW / 2 - 10 * k;
  const groundY = binBot + 6 * k;

  ctx.clearRect(0, 0, W, H);

  // Ground the bin stands on.
  ctx.fillStyle = '#12160c';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, groundY, W, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(binX, groundY + 10 * k, binW * 0.62, 16 * k, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back wall of the bin, planked.
  ctx.fillStyle = '#3a2d1f';
  ctx.fillRect(innerL, binTop, innerR - innerL, floorY - binTop);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  for (let px = innerL + 44 * k; px < innerR; px += 44 * k) {
    ctx.beginPath();
    ctx.moveTo(px, binTop);
    ctx.lineTo(px, floorY);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(innerL, binTop, innerR - innerL, 2);

  // Front bottom lip: the lowest slat stayed on, the cutaway starts above it.
  ctx.fillStyle = '#8a6a48';
  ctx.fillRect(innerL, floorY, innerR - innerL, 24 * k);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(innerL, floorY, innerR - innerL, 2);

  // Side posts with their screws.
  for (const side of [-1, 1]) {
    const px = side < 0 ? innerL - 22 * k : innerR;
    ctx.fillStyle = '#7a5c3e';
    ctx.fillRect(px, binTop - 8 * k, 22 * k, binBot - binTop + 8 * k);
    ctx.strokeStyle = '#5a4530';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, binTop - 8 * k + 1, 22 * k - 2, binBot - binTop + 8 * k - 2);
    ctx.fillStyle = '#4a3826';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 11 * k, binTop + 24 * k + i * ((binBot - binTop - 40 * k) / 2), 2.6 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Heap: stacked layers that build, then sink and darken into loam.
  const build = Math.min(1, p / PEAK);
  const rise = 1 - (1 - build) * (1 - build);
  const sink = p <= PEAK ? 0 : smooth(PEAK, 1, p);
  const frac = HEAP_LOW + (HEAP_FULL - HEAP_LOW) * rise - (HEAP_FULL - HEAP_LOW) * 0.58 * sink;
  const innerH = floorY - binTop - 6 * k;
  const heapH = Math.max(20 * k, frac * innerH);
  const heapTop = floorY - heapH;
  const nB = p < 0.02 ? 3 : Math.min(8, 3 + Math.floor((p / 0.5) * 5));
  const darkT = smooth(DARK_IN[0], DARK_IN[1], p);

  const boundY = (j, x) => heapTop + (j / nB) * heapH + Math.sin(x * 0.014 + j * 1.9) * 5 * k;
  const steps = 14;
  const dx = (innerR - innerL) / steps;

  for (let b = 0; b < nB; b++) {
    const topJ = nB - b - 1;
    const botJ = nB - b;
    ctx.fillStyle = mixCol(PALETTE[b % 8], LOAM[b % 8], darkT);
    ctx.beginPath();
    ctx.moveTo(innerL, boundY(topJ, innerL));
    for (let i = 1; i <= steps; i++) {
      const x = innerL + i * dx;
      ctx.lineTo(x, boundY(topJ, x));
    }
    for (let i = steps; i >= 0; i--) {
      const x = innerL + i * dx;
      ctx.lineTo(x, botJ === nB ? floorY : boundY(botJ, x));
    }
    ctx.closePath();
    ctx.fill();

    // Crumb and fleck texture, seeded per band.
    seed = 100 + b * 7;
    for (let i = 0; i < 26; i++) {
      const x = innerL + rnd() * (innerR - innerL);
      const yt = boundY(topJ, x);
      const yb = botJ === nB ? floorY : boundY(botJ, x);
      const y = yt + rnd() * Math.max(1, yb - yt);
      ctx.fillStyle = darkT > 0.5 ? (rnd() > 0.5 ? '#1a140b' : '#55452e') : rnd() > 0.5 ? 'rgba(230, 219, 168, 0.4)' : 'rgba(90, 122, 44, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, (1.4 + rnd() * 2.4) * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Striation lines along every layer boundary.
  ctx.strokeStyle = 'rgba(30, 24, 12, 0.3)';
  ctx.lineWidth = 2;
  for (let j = 1; j < nB; j++) {
    ctx.beginPath();
    ctx.moveTo(innerL, boundY(j, innerL));
    for (let i = 1; i <= steps; i++) ctx.lineTo(innerL + i * dx, boundY(j, innerL + i * dx));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(240, 235, 210, 0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(innerL, boundY(0, innerL));
  for (let i = 1; i <= steps; i++) ctx.lineTo(innerL + i * dx, boundY(0, innerL + i * dx));
  ctx.stroke();

  // Worms work the middle third of the heap once it is alive.
  const wormN = p < 0.18 ? 0 : p < 0.85 ? 4 : 2;
  const zTop = heapTop + heapH * 0.34;
  const zBot = floorY - heapH * 0.12;
  for (let i = 0; i < wormN; i++) {
    const fx = innerL + (0.16 + 0.21 * i) * (innerR - innerL);
    let fy = zTop + ((i * 0.37) % 0.55) * (zBot - zTop) + Math.sin(p * 9 + i * 1.7) * 5 * k;
    fy = Math.min(zBot - 8 * k, Math.max(zTop, fy));
    const pts = [];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      pts.push([fx - 23 * k + t * 46 * k, fy + Math.sin(t * 9.4 + p * 12 + i * 2.4) * 4.5 * k]);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d18d7c';
    ctx.lineWidth = 4.5 * k;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 74, 58, 0.85)';
    ctx.lineWidth = 1.6 * k;
    for (let s = 1; s < 9; s++) {
      const [x, y] = pts[s];
      ctx.beginPath();
      ctx.moveTo(x, y - 3.4 * k);
      ctx.lineTo(x, y + 3.4 * k);
      ctx.stroke();
    }
    const [hx, hy] = pts[10];
    ctx.fillStyle = '#a35a48';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.8 * k, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steam curls during the hot phase, pale grey with a held core on the dark ground.
  const bell = Math.exp(-(((p - STEAM_PEAK) / STEAM_WIDTH) ** 2));
  if (bell > 0.06) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const bx = binX - binW * 0.27 + i * binW * 0.18;
      const by = boundY(0, bx) - 4 * k;
      const len = (60 + 110 * bell) * k * (0.85 + 0.15 * ((i * 7) % 3));
      const segs = [];
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        segs.push([bx + Math.sin(t * 6.2 + i * 2.1) * 10 * k * t + t * 8 * k, by - t * len]);
      }
      for (const [lw, col] of [[8 * k, `rgba(216, 226, 214, ${0.2 * bell})`], [2.4 * k, `rgba(230, 238, 228, ${0.85 * bell})`]]) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(segs[0][0], segs[0][1]);
        segs.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.stroke();
      }
      const [tx, ty] = segs[14];
      ctx.strokeStyle = `rgba(230, 238, 228, ${0.7 * bell})`;
      ctx.lineWidth = 2 * k;
      ctx.beginPath();
      ctx.arc(tx + 4 * k, ty - 2 * k, 5 * k, Math.PI * 0.2, Math.PI * 1.4);
      ctx.stroke();
    }
  }

  // The fork lands its last turn near the end of the season and rests there.
  const f = smooth(FORK_IN[0], FORK_IN[1], p);
  if (f > 0.01) {
    const ease = 1 - Math.pow(1 - f, 3);
    const fx = binX + binW * 0.18;
    const baseY = boundY(0, fx) - 6 * k - (1 - ease) * 320 * k;
    ctx.save();
    ctx.translate(fx, baseY);
    ctx.rotate(-0.2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#a5793f';
    ctx.lineWidth = 10 * k;
    ctx.beginPath();
    ctx.moveTo(0, -6 * k);
    ctx.lineTo(0, -196 * k);
    ctx.stroke();
    ctx.strokeStyle = '#8a6232';
    ctx.lineWidth = 8 * k;
    ctx.beginPath();
    ctx.arc(0, -192 * k, 16 * k, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6e675a';
    ctx.fillRect(-6 * k, -34 * k, 12 * k, 30 * k);
    ctx.fillStyle = '#4d545e';
    ctx.beginPath();
    ctx.roundRect(-26 * k, -12 * k, 52 * k, 13 * k, 5 * k);
    ctx.fill();
    ctx.strokeStyle = '#59616c';
    ctx.lineWidth = 5.5 * k;
    for (let i = 0; i < 4; i++) {
      const tx = -19.5 * k + i * 13 * k;
      ctx.beginPath();
      ctx.moveTo(tx, 0);
      ctx.quadraticCurveTo(tx - 2 * k, 20 * k, tx - 6 * k, 44 * k);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crumbs that have spilled beside the bin as the heap turns to loam.
  if (darkT > 0.05) {
    seed = 77;
    ctx.fillStyle = `rgba(42, 33, 20, ${darkT})`;
    for (let i = 0; i < 10; i++) {
      const x = binX + (rnd() - 0.5) * binW * 1.35;
      const y = groundY + 6 * k + rnd() * 20 * k;
      ctx.beginPath();
      ctx.arc(x, y, (1.6 + rnd() * 2.4) * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gauges: the core reads the same bell that drives the steam.
  const temp = Math.round(CORE_COLD + (CORE_HOT - CORE_COLD) * bell);
  tempOut.textContent = `${temp}°C`;
  weekOut.textContent = `WEEK ${1 + Math.round(p * (WEEKS - 1))}`;
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
frame();

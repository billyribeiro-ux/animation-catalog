/**
 * Hygroscopic pine cone. Twelve rows of woody scales around a spindle, each row staggered
 * around the axis. Scroll is the weather: dry air lifts every scale into an open lattice,
 * fog rolls in and the scales creep shut until the cone is sealed in mist. Every frame is
 * a pure function of scroll progress, so the page settles the moment scrolling stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 12; // rows of scales from apex to base
const PER_ROW = 7; // scales in each row around the axis
const DRY = [0.1, 0.82]; // progress window over which the scales creep shut
const FOG = [0.3, 0.86]; // progress window over which the fog rolls in
const CONE_H = 0.68; // cone height as a share of viewport height
const CONE_W = 0.46; // cone width as a share of viewport height
const TRACK_VH = 520; // scroll length in viewport heights
// ---------------------------------------------------------------------------------------------

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixa = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const SKY_TOP = [rgb('#f5e9cb'), rgb('#ccd6d4')];
const SKY_BOT = [rgb('#e7cf9c'), rgb('#b0bfbd')];
const WOOD_BACK = rgb('#5a3f22');
const WOOD_FRONT = rgb('#d6a866');

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const val = document.querySelector('[data-val]');
const bar = document.querySelector('[data-fill]');
const stateLine = document.querySelector('[data-state]');

let W = 1;
let H = 1;
let range = 1;
let cx = 0;
let cy = 0;
let Hc = 1;
let Rm = 1;
let scales = [];
let core = null;
let fogSprite = null;
let sunSprite = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}

const profile = (t) => Rm * (0.3 + 0.7 * Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, t)), 0.9)));

function build() {
  cx = W * 0.64;
  cy = H * 0.47;
  Hc = H * CONE_H;
  Rm = (H * CONE_W) / 2;
  scales = [];
  for (let i = 0; i < ROWS; i++) {
    const t = (i + 0.5) / ROWS;
    const r = profile(t);
    const yRow = cy + (t - 0.5) * Hc;
    for (let j = 0; j < PER_ROW; j++) {
      const ang = (j / PER_ROW) * Math.PI * 2 + i * 0.42;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const lit = 0.5 + 0.5 * sa;
      const len = Rm * 0.5 * (0.62 + 0.5 * Math.max(0, sa));
      scales.push({
        x: cx + ca * r * 0.9,
        y: yRow + sa * r * 0.26,
        ca,
        len,
        wid: len * 0.6,
        fill: css(mixa(WOOD_BACK, WOOD_FRONT, 0.3 + 0.7 * lit)),
        tip: css(mixa(rgb('#33241a'), rgb('#8a6434'), 0.3 + 0.7 * lit)),
        edge: 'rgba(46, 32, 16, 0.85)',
        grain: 'rgba(58, 40, 20, 0.5)',
        order: sa * 10 - t * 0.5,
      });
    }
  }
  scales.sort((a, b) => a.order - b.order);
  core = new Path2D();
  for (let k = 0; k <= 26; k++) {
    const t = k / 26;
    const y = cy + (t - 0.5) * Hc;
    const x = cx + profile(t) * 0.85;
    if (k === 0) core.moveTo(x, y);
    else core.lineTo(x, y);
  }
  for (let k = 26; k >= 0; k--) {
    const t = k / 26;
    const y = cy + (t - 0.5) * Hc;
    core.lineTo(cx - profile(t) * 0.85, y);
  }
  core.closePath();
  fogSprite = makeGlow(180, [[0, 'rgba(240, 244, 242, 0.85)'], [0.5, 'rgba(228, 234, 230, 0.35)'], [1, 'rgba(220, 228, 224, 0)']]);
  sunSprite = makeGlow(160, [[0, 'rgba(255, 214, 140, 0.9)'], [0.5, 'rgba(250, 190, 110, 0.3)'], [1, 'rgba(240, 170, 90, 0)']]);
}

function draw(p) {
  const dry = 1 - smooth(DRY[0], DRY[1], p);
  const fog = smooth(FOG[0], FOG[1], p);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(mixa(SKY_TOP[0], SKY_TOP[1], fog)));
  grad.addColorStop(1, css(mixa(SKY_BOT[0], SKY_BOT[1], fog)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.globalAlpha = (1 - fog) * 0.8;
  const sw = Math.max(W, H) * 0.5;
  ctx.drawImage(sunSprite, W * 0.14 - sw / 2, H * 0.14 - sw / 2, sw, sw);
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(70, 50, 25, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + Hc * 0.5 + Rm * 0.14, Rm * 1.6, Rm * 0.16, 0, 0, 6.2832);
  ctx.fill();

  ctx.fillStyle = '#2e2318';
  ctx.fill(core);

  for (const s of scales) {
    const wx = s.ca * 0.35;
    const wy = 1;
    const dx = s.ca;
    const dy = 0.55 - 0.7 * Math.abs(s.ca);
    const rot = Math.atan2(wy + (dy - wy) * dry, wx + (dx - wx) * dry);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(s.len * 0.3, -s.wid * 0.55, s.len * 0.75, -s.wid * 0.5, s.len, -s.wid * 0.08);
    ctx.bezierCurveTo(s.len * 0.78, s.wid * 0.42, s.len * 0.3, s.wid * 0.6, 0, s.wid * 0.14);
    ctx.closePath();
    ctx.fillStyle = s.fill;
    ctx.fill();
    ctx.strokeStyle = s.edge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = s.grain;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.len * 0.12, -s.wid * 0.08);
    ctx.quadraticCurveTo(s.len * 0.5, -s.wid * 0.24, s.len * 0.84, -s.wid * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.len * 0.12, s.wid * 0.12);
    ctx.quadraticCurveTo(s.len * 0.52, s.wid * 0.18, s.len * 0.84, s.wid * 0.04);
    ctx.stroke();
    ctx.fillStyle = s.tip;
    ctx.beginPath();
    ctx.ellipse(s.len * 0.88, -s.wid * 0.02, s.len * 0.09, s.wid * 0.13, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'screen';
  const banks = [[0.3, 1.25, 0.42], [0.52, 1.45, 0.55], [0.72, 1.6, 0.7], [0.9, 2.0, 0.85]];
  for (const [fy, fw, fa] of banks) {
    ctx.globalAlpha = fog * fa * 0.45;
    const bw = W * fw;
    const bh = H * 0.2 * (fw / 1.25);
    ctx.drawImage(fogSprite, W * 0.5 - bw / 2, H * fy - bh / 2, bw, bh);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(206, 215, 211, ' + (fog * 0.24).toFixed(3) + ')';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(226, 232, 229, ' + (fog * 0.14).toFixed(3) + ')';
  ctx.fillRect(0, H * 0.55, W, H * 0.45);

  const rh = Math.round(14 + 81 * fog);
  val.textContent = String(rh).padStart(2, '0') + '% RH';
  stateLine.textContent =
    dry > 0.85 ? 'Scales open · air dry' : dry < 0.12 ? 'Cone sealed' : fog > 0.4 ? 'Fog rising · scales closing' : 'Scales closing';
  bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

const progress = () => Math.min(1, Math.max(0, window.scrollY / range));

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  range = Math.max(1, document.documentElement.scrollHeight - H);
  build();
  draw(progress());
}

let last = -1;
function frame() {
  const p = progress();
  if (p !== last) {
    last = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

document.querySelector('.scroll-track').style.height = TRACK_VH + 'vh';
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

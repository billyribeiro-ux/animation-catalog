/**
 * Nectar-guide bullseye. A six-petal bloom seen head on. Scroll first crosses the flower
 * from visible light into false-colour ultraviolet, where dark veins and a bullseye of
 * nectar guides surface around the disc, then brings a bee in along a dashed approach to
 * land dead-centre. Every frame is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const UV_IN = [0.26, 0.46]; // progress window of the visible → ultraviolet crossfade
const BEE_IN = [0.62, 0.88]; // progress window of the bee's approach
const PETALS = 6; // petals around the central disc
const SPECKS = 110; // background specks: pollen in visible light, noise in ultraviolet
const TRACK_VH = 520; // scroll length in viewport heights
// ---------------------------------------------------------------------------------------------

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixa = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a) =>
  a === undefined
    ? `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
    : `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const SKY_TOP = [rgb('#f7efdf'), rgb('#140a22')];
const SKY_BOT = [rgb('#ecd9b6'), rgb('#0a0514')];
const PETAL = [rgb('#ea8aa9'), rgb('#dcd7f5')];
const EDGE = [rgb('#b95a80'), rgb('#8f84cc')];
const VEIN = [rgb('#a34e72'), rgb('#220f42')];
const DISC = [rgb('#eebd49'), rgb('#2a1638')];
const RIM = [rgb('#c98f2e'), rgb('#5a3d84')];
const STAMEN = [rgb('#a8751f'), rgb('#8f7ec4')];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const val = document.querySelector('[data-val]');
const bar = document.querySelector('[data-fill]');
const specLine = document.querySelector('[data-spec]');
const stateLine = document.querySelector('[data-state]');

let W = 1;
let H = 1;
let range = 1;
let cx = 0;
let cy = 0;
let R = 1;
let pw = 1;
let petalPaths = [];
let specks = [];
let P0 = [0, 0];
let P1 = [0, 0];
let P2 = [0, 0];
let glow = null;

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

function build() {
  cx = W * 0.655;
  cy = H * 0.53;
  R = Math.min(H * 0.35, W * 0.27);
  pw = R * 0.34;
  petalPaths = [];
  for (let k = 0; k < PETALS; k++) {
    const rot = (k / PETALS) * Math.PI * 2;
    const body = new Path2D();
    body.moveTo(0, 0);
    body.bezierCurveTo(R * 0.22, -pw, R * 0.78, -pw * 0.92, R, 0);
    body.bezierCurveTo(R * 0.78, pw * 0.92, R * 0.22, pw, 0, 0);
    body.closePath();
    const veins = new Path2D();
    veins.moveTo(R * 0.08, 0);
    veins.quadraticCurveTo(R * 0.5, 0, R * 0.88, 0);
    veins.moveTo(R * 0.08, 0);
    veins.quadraticCurveTo(R * 0.45, -pw * 0.38, R * 0.86, -pw * 0.42);
    veins.moveTo(R * 0.08, 0);
    veins.quadraticCurveTo(R * 0.45, pw * 0.38, R * 0.86, pw * 0.42);
    petalPaths.push({ body, veins, rot });
  }
  specks = [];
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < SPECKS; i++) specks.push({ x: rnd() * W, y: rnd() * H, r: 1 + rnd() * 2.2 });
  P0 = [W * 1.0, H * 0.96];
  P1 = [cx + R * 1.2, cy - R * 1.3];
  P2 = [cx, cy];
  glow = makeGlow(128, [[0, 'rgba(244, 240, 200, 0.8)'], [0.45, 'rgba(220, 210, 160, 0.25)'], [1, 'rgba(200, 190, 140, 0)']]);
}

function drawBee(x, y, ang, wing, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(246, 243, 255, 0.75)';
  ctx.save();
  ctx.translate(-4, -13);
  ctx.rotate(-0.85 + wing);
  ctx.beginPath();
  ctx.ellipse(-14, 0, 21, 8.5, 0, 0, 6.2832);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(-2, 13);
  ctx.rotate(0.75 + wing * 0.8);
  ctx.beginPath();
  ctx.ellipse(-14, 0, 18, 7, 0, 0, 6.2832);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(-22, 0, 26, 17, 0, 0, 6.2832);
  ctx.fillStyle = '#e6b04a';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#443014';
  ctx.fillRect(-48, -20, 9, 40);
  ctx.fillRect(-33, -20, 9, 40);
  ctx.fillRect(-19, -20, 8, 40);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(4, -2, 16, 0, 6.2832);
  ctx.fillStyle = '#7d5626';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 241, 214, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 238, 205, 0.65)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const a2 = -2.4 + i * 0.5;
    ctx.beginPath();
    ctx.moveTo(4 + Math.cos(a2) * 15, -2 + Math.sin(a2) * 15);
    ctx.lineTo(4 + Math.cos(a2) * 19, -2 + Math.sin(a2) * 19);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(21, -4, 10, 0, 6.2832);
  ctx.fillStyle = '#241a10';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(24, -7, 2.6, 0, 6.2832);
  ctx.fillStyle = 'rgba(235, 240, 255, 0.85)';
  ctx.fill();
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(27, -11);
  ctx.quadraticCurveTo(34, -20, 41, -17);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(24, -13);
  ctx.quadraticCurveTo(29, -24, 36, -23);
  ctx.stroke();
  ctx.restore();
}

function draw(p) {
  const uv = smooth(UV_IN[0], UV_IN[1], p);
  const beeU = smooth(BEE_IN[0], BEE_IN[1], p);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(mixa(SKY_TOP[0], SKY_TOP[1], uv)));
  grad.addColorStop(1, css(mixa(SKY_BOT[0], SKY_BOT[1], uv)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (const s of specks) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, 6.2832);
    ctx.fillStyle = css([185, 141, 85], 0.34 * (1 - uv));
    ctx.fill();
  }
  if (uv > 0.02) {
    for (const s of specks) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fillStyle = css([207, 200, 255], 0.2 * uv);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(60, 30, 20, 0.1)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.98, R * 0.8, R * 0.14, 0, 0, 6.2832);
  ctx.fill();

  const petalFill = css(mixa(PETAL[0], PETAL[1], uv));
  for (let k = 0; k < petalPaths.length; k++) {
    const part = petalPaths[k];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(part.rot);
    ctx.fillStyle = petalFill;
    ctx.fill(part.body);
    ctx.strokeStyle = css(mixa(EDGE[0], EDGE[1], uv), 0.55);
    ctx.lineWidth = 2;
    ctx.stroke(part.body);
    ctx.strokeStyle = css(mixa(VEIN[0], VEIN[1], uv), 0.16 + 0.72 * uv);
    ctx.lineWidth = 1.6 + 1.8 * uv;
    ctx.stroke(part.veins);
    if (uv > 0.02) {
      ctx.fillStyle = css(VEIN[1], 0.85 * uv);
      ctx.beginPath();
      ctx.ellipse(R * 0.16, 0, R * 0.15, pw * 0.55, 0, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.26, 0, 6.2832);
  ctx.fillStyle = css(mixa(DISC[0], DISC[1], uv));
  ctx.fill();
  ctx.lineWidth = Math.max(2, R * 0.02);
  ctx.strokeStyle = css(mixa(RIM[0], RIM[1], uv), 0.9);
  ctx.stroke();
  ctx.fillStyle = css(mixa(STAMEN[0], STAMEN[1], uv), 0.8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832 + 0.26;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * R * 0.155, cy + Math.sin(a) * R * 0.155, Math.max(2, R * 0.022), 0, 6.2832);
    ctx.fill();
  }

  if (uv > 0.01) {
    ctx.globalAlpha = uv;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.55, 0, 6.2832);
    ctx.lineWidth = R * 0.055;
    ctx.strokeStyle = '#1c0d33';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.78, 0, 6.2832);
    ctx.lineWidth = R * 0.04;
    ctx.strokeStyle = '#efe89e';
    ctx.stroke();
    ctx.globalAlpha = uv * 0.4;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.95, 0, 6.2832);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f2eeff';
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.55 * uv;
    const gr = R * 1.1;
    ctx.drawImage(glow, cx - gr / 2, cy - gr / 2, gr, gr);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = css([238, 234, 210], 0.45 * uv * (1 - beeU));
    ctx.beginPath();
    ctx.moveTo(P0[0], P0[1]);
    ctx.quadraticCurveTo(P1[0], P1[1], P2[0], P2[1]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (beeU > 0) {
    const t = beeU;
    const mt = 1 - t;
    const x = mt * mt * P0[0] + 2 * mt * t * P1[0] + t * t * P2[0];
    const y = mt * mt * P0[1] + 2 * mt * t * P1[1] + t * t * P2[1];
    const dx = 2 * mt * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
    const dy = 2 * mt * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    if (t > 0.9) {
      ctx.globalAlpha = 0.22 * smooth(0.9, 1, t);
      ctx.fillStyle = '#0a0514';
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 38, 62, 16, 0, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawBee(x, y, Math.atan2(dy, dx), t < 1 ? Math.sin(t * 34) * 0.5 : 0, R / 132);
  }

  specLine.textContent =
    uv <= 0.02 ? 'Visible · 400–700 nm' : p < BEE_IN[0] ? 'UV-A · false colour' : beeU >= 1 ? 'Apis mellifera · landed' : 'Apis mellifera · inbound';
  stateLine.textContent =
    uv <= 0.02 ? 'Guides hidden from our eyes' : beeU >= 1 ? 'On the bullseye · at rest' : p < BEE_IN[0] ? 'Bullseye revealed' : 'Bee flying in';
  val.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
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
